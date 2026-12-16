import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import {
    enabledIndexes,
    moveHighlight,
    renderListboxOption,
    revealOption,
} from '../shared/listbox.js';
import { listboxStyles } from '../shared/listbox.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { PositionController } from '../shared/positioning.js';
import { styles } from './combobox.styles.js';

/** One option of a combobox. */
export interface ComboboxOption {
    /** The value the combobox takes, and submits, when this option is chosen. */
    value: string;
    /** The text shown in the field once chosen and in the list, and matched while filtering. Plain text, or the fallback of the `label-<value>` slot in the list. */
    label: string;
    /** A secondary line under the label: plain text, or the fallback of the `description-<value>` slot. */
    description?: string;
    /** This option cannot be chosen. @default false */
    disabled?: boolean;
}

/** A predicate that says whether an option matches what was typed. */
export type ComboboxFilterFn = (
    option: ComboboxOption,
    query: string,
) => boolean;

/** How the typed text filters the options. */
export type ComboboxFilter =
    | 'includes'
    | 'startsWith'
    | 'none'
    | ComboboxFilterFn;

/** Detail of `hmi-change`: the value the combobox now holds, `''` when it was cleared. */
export interface ComboboxChangeDetail {
    value: string;
}

/** Detail of `hmi-input`: the text now in the field. */
export interface ComboboxInputDetail {
    value: string;
}

/** Detail of `hmi-open-change`. */
export interface ComboboxOpenChangeDetail {
    /** Whether the list is open now. */
    open: boolean;
}

const clearIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M4 4l8 8M12 4l-8 8" />
</svg>`;

const chevron = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M4 6l4 4 4-4" />
</svg>`;

const keepFocus = (event: Event) => event.preventDefault();

/* Text as it is compared: without case and accents, so "zurich" finds
   "Zürich". */
const fold = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Editable single-select: a text field that filters a list of options as you type,
 * and a list under it. The list is a `popover="manual"` panel in the top layer, so
 * no overflowing ancestor clips it, placed under the field, or above it where there
 * is more room, as wide as it, and no taller than the screen has room for. Focus
 * stays in the field: the field is the `combobox`, and the highlighted option is
 * its `aria-activedescendant`. The list's rows are the select's: the chosen option
 * carries a check mark. For a short list without typing, use `hmi-select`.
 *
 * A native form control: it submits `name=value` for the chosen option (nothing
 * while none is chosen), `form.reset()` restores `default-value`, and `required`
 * makes an empty choice invalid, with `required-message` as the text. A non-empty
 * `error` makes it invalid with that message. After a failed submit or
 * `reportValidity()` it draws and reads invalid, and matches
 * `:state(user-invalid)`, until the user chooses. Enter on the closed combobox
 * submits its form, as a native text field does.
 *
 * The element owns `value`: choosing a different option, or clearing the field,
 * sets it and fires `hmi-change` with `{ value }`, `''` for none; to veto a change,
 * set `value` back from a listener. The text in the field follows the value: it is
 * the chosen option's label. Leaving the field, by Tab or a press elsewhere, with
 * text that is exactly one option's label, ignoring case and accents, chooses that
 * option; any other text goes back to the chosen label, as it does on Escape, so
 * the field never shows text the value does not match. With `auto-select`, Tab
 * also chooses the highlighted option. The text also follows a `value` set from
 * code, and `options` that arrive after it.
 *
 * `hmi-input` fires with `{ value }` for every keystroke and for the clear button,
 * and `query` is the text, so a consumer can search a server and set `options` in
 * response (with `filter="none"`, so the element does not filter again), and set
 * `loading` while it searches: the list then shows `loading-message` instead of
 * `empty-message`, and is busy. A choice or a close that puts the label back into
 * the field changes `query` without firing `hmi-input`.
 *
 * The element owns `open`, which follows the user: typing, ArrowDown, ArrowUp,
 * Alt+ArrowDown and a press on the field open the list, and a press on the arrow
 * opens or closes it; focus alone doesn't, so a click on the label only focuses
 * it. A choice, Escape, Alt+ArrowUp, an outside press, leaving the field and the
 * field scrolled out of view close it; each fires `hmi-open-change`. Setting
 * `open` from code opens or closes it and fires nothing. The list opens on the
 * chosen option, in its middle. The arrows,
 * PageUp and PageDown move the highlight over the options that are not disabled,
 * without wrapping, and the pointer moves it too; Home and End move the caret in
 * the text. Enter chooses the highlighted option, but not while an input method
 * is composing.
 *
 * `filter` is `includes` (the default: the label contains the text, ignoring case
 * and accents), `startsWith`, `none`, or, set as a property, a function of the
 * option and the text. While the field still shows the chosen option's label,
 * every option is listed, as a list that shrank to the one chosen would feel
 * broken. When nothing matches, the list shows `empty-message`, read out by a
 * screen reader.
 *
 * An option's `label` and `description` are text. For richer content, slot an
 * element named `label-<value>` or `description-<value>`, and for an icon one
 * named `icon-<value>`; the field shows the label text.
 *
 * It is named by `label`, else by an `aria-label` or `aria-labelledby` on the
 * host, else by a `<label>` on the page, as a native field is; the hint, the
 * error and the host's `aria-describedby` or `aria-description` describe it.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-combobox
 * @slot empty - Rich content shown when no option matches. Defaults to `empty-message`.
 * @slot loading - Rich content shown while `loading`. Defaults to `loading-message`.
 * @slot label-<value> - Rich label for the option with that value, in the list.
 * @slot description-<value> - Rich description for the option with that value, in the list.
 * @slot icon-<value> - Icon for the option with that value, in the list.
 * @fires {CustomEvent<ComboboxChangeDetail>} hmi-change - The user chose a different option, or cleared the field.
 * @fires {CustomEvent<ComboboxInputDetail>} hmi-input - The text in the field changed by typing or by the clear button.
 * @fires {CustomEvent<ComboboxOpenChangeDetail>} hmi-open-change - The user opened or closed the list. Not cancelable, and not fired when `open` is set from code.
 * @csspart base - The bordered field.
 * @csspart input - The native text input.
 * @csspart clear - The clear button.
 * @csspart chevron - The arrow in the field.
 * @csspart panel - The floating list.
 * @csspart option - One option's row.
 * @csspart check - The leading column of a row, which holds the chosen option's check mark.
 * @csspart icon - An option's icon.
 * @csspart option-label - An option's label.
 * @csspart description - An option's description.
 * @csspart empty - The message shown when no option matches, or while loading.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * const combobox = document.querySelector('hmi-combobox');
 * combobox.options = [{ value: 'paris', label: 'Paris', description: 'France' }];
 * combobox.addEventListener('hmi-change', (e) => console.log(e.detail.value));
 */
@customElement('hmi-combobox')
export class HmiCombobox extends HmiFormField {
    static override styles = [baseStyles, formStyles, listboxStyles, styles];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'text';

    /** The options, in order. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: readonly ComboboxOption[] = [];

    /** The chosen option's value, or `''` for none. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** The text in the field. It follows `value`: the chosen option's label, unless the user has typed something else. Setting it filters the list. @default '' */
    @property() accessor query = '';

    /** Field placeholder. @default 'Search…' */
    @property() accessor placeholder = 'Search…';

    /** How the text filters the options: `includes`, `startsWith`, `none` or, as a property, a function of the option and the text. @default 'includes' */
    @property() accessor filter: ComboboxFilter = 'includes';

    /** Text shown when no option matches, or the `empty` slot. @default 'No matches' */
    @property({ attribute: 'empty-message' }) accessor emptyMessage =
        'No matches';

    /** The options are on their way, such as from a server: the list shows `loading-message` and is busy. @default false */
    @property({ type: Boolean }) accessor loading = false;

    /** Text shown while `loading`, or the `loading` slot. @default 'Searching…' */
    @property({ attribute: 'loading-message' }) accessor loadingMessage =
        'Searching…';

    /** Tab chooses the highlighted option, as a select does, besides an exact label. @default false */
    @property({ type: Boolean, attribute: 'auto-select' }) accessor autoSelect =
        false;

    /** Accessible name of the clear button. @default 'Clear' */
    @property({ attribute: 'clear-label' }) accessor clearLabel = 'Clear';

    /** Whether the list is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** Text of the error a `required` combobox reports while nothing is chosen. @default 'Please select an option.' */
    @property({ attribute: 'required-message' }) accessor requiredMessage =
        'Please select an option.';

    // The highlighted position in the listed options, or -1 for "not chosen yet":
    // the chosen option then, else the first one that is not disabled.
    @state() private accessor highlight = -1;
    // Whether the keyboard moved the highlight last, which draws the ring.
    @state() private accessor byKeyboard = false;

    @query('.base') private accessor field!: HTMLElement;
    @query('.input') private accessor input!: HTMLInputElement;
    @query('.panel') private accessor panel!: HTMLElement;
    @query('.listbox') private accessor listbox!: HTMLElement;

    readonly #position = new PositionController(this, {
        anchor: () => this.field,
        panel: () => this.panel,
        offset: 6,
        matchWidth: true,
        // The list closes, and the field keeps what was typed.
        onAnchorHidden: (hidden) => {
            if (hidden) this.#setOpen(false);
        },
    });

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.input,
        () => ({
            // Without the host's own, the field names the list by id: `updated`.
            'aria-controls':
                this.listbox && this.hasAttribute('aria-controls')
                    ? [this.listbox]
                    : [],
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#ownLabels,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.internals,
        () => Boolean(this.invalid),
    );

    #initialValue = '';
    // The label last put in the field by the value: a field that still shows it is
    // not being edited, so `options` arriving later may change it.
    #synced = '';
    // The document listeners that close the list on an outside press and Escape;
    // they live while it is open.
    #listeners: AbortController | undefined;
    // How the highlight is scrolled into view after the next update: to the
    // middle of the list as it opens, else only as far as it takes.
    #reveal: 'center' | 'nearest' | undefined;
    /* Whether the last render drew the field invalid. */
    #drawnInvalid: 'true' | undefined;

    /* The visible label names the field, unless the host's own ARIA does;
       without one, a <label> on the page. On the server, which has no
       element references, the label names it by its id. */
    get #ownLabels(): Element[] {
        if (
            this.hasAttribute('aria-label') ||
            this.hasAttribute('aria-labelledby')
        )
            return [];
        const label = this.label
            ? this.renderRoot?.querySelector('#label')
            : null;
        return label ? [label] : this.#pageLabel.references;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        // A panel taken out of the document leaves the top layer: show it again
        // when it comes back still open.
        if (!isServer && this.hasUpdated && this.open) this.#sync();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected get formValue(): string | null {
        return this.value || null;
    }

    /* The input validates the text, not the choice: `syncForm` reports validity itself. */
    protected get control(): null {
        return null;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#resync();
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.value = state;
    }

    /** Reports the chosen value, and a missing choice or an error anchored on the input. */
    protected override syncForm(): void {
        this.internals.setFormValue(this.formValue);
        const anchor = this.input ?? undefined;
        if (this.hasError) {
            this.internals.setValidity(
                { customError: true },
                this.error,
                anchor,
            );
        } else if (this.required && !this.value && this.requiredMessage) {
            this.internals.setValidity(
                { valueMissing: true },
                this.requiredMessage,
                anchor,
            );
        } else {
            this.internals.setValidity({});
        }
    }

    /** A fieldset that disables the combobox closes the list too. */
    override formDisabledCallback(disabled: boolean): void {
        super.formDisabledCallback(disabled);
        if (disabled) this.open = false;
    }

    // The label of the chosen option: what the field shows when it is not edited.
    #labelOf(value: string): string {
        if (!value) return '';
        return (
            this.options.find((option) => option.value === value)?.label ?? ''
        );
    }

    // Puts the chosen option's label back into the field.
    #resync(): void {
        const label = this.#labelOf(this.value);
        this.query = label;
        this.#synced = label;
    }

    // The options the text leaves in the list.
    #listed(): readonly ComboboxOption[] {
        const text = this.query;
        const filter = this.filter;
        if (!text || filter === 'none') return this.options;
        // While the field shows the chosen label verbatim it is not a search.
        if (this.value && text === this.#labelOf(this.value)) {
            return this.options;
        }
        if (typeof filter === 'function') {
            return this.options.filter((option) => filter(option, text));
        }
        const needle = fold(text);
        const label = (option: ComboboxOption) => fold(option.label);
        return filter === 'startsWith'
            ? this.options.filter((option) => label(option).startsWith(needle))
            : this.options.filter((option) => label(option).includes(needle));
    }

    // The one option whose label is the text, ignoring case and accents.
    #exactMatch(text: string): ComboboxOption | undefined {
        const needle = fold(text.trim());
        if (!needle) return undefined;
        const matches = this.options.filter(
            (option) => fold(option.label.trim()) === needle,
        );
        const [match] = matches;
        return matches.length === 1 && !match?.disabled ? match : undefined;
    }

    // The highlighted position: the one the user moved to, else the chosen option's,
    // else the first that is not disabled.
    #active(listed: readonly ComboboxOption[]): number {
        const moved = listed[this.highlight];
        if (moved && !moved.disabled) return this.highlight;
        const chosen = this.value
            ? listed.findIndex(
                  (option) => option.value === this.value && !option.disabled,
              )
            : -1;
        return chosen >= 0 ? chosen : (enabledIndexes(listed)[0] ?? -1);
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
            const label = this.#labelOf(this.value);
            if (this.query === '') this.query = label;
            this.#synced = label;
        } else if (changed.has('value')) {
            this.#resync();
        } else if (changed.has('options') && this.query === this.#synced) {
            this.#resync();
        }
        // A disabled combobox is closed, and cannot be opened from code. Only
        // `disabled` itself is read here: `isDisabled` still says disabled for one
        // update after it is set to false.
        if (this.disabled && this.open) this.open = false;
        // However it closes, it opens next on the chosen option, in the middle,
        // unless typing opened it on the first match.
        if (changed.has('open') && !this.open) {
            this.highlight = -1;
            this.#reveal = undefined;
        } else if (changed.has('open')) {
            this.#reveal ??= 'center';
        }
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues): void {
        super.updated(changed);
        if (isServer) return;
        // The list is named as the field is.
        const input = this.input as HTMLInputElement & {
            ariaLabelledByElements?: readonly Element[] | null;
        };
        const listbox = this.listbox as HTMLElement & {
            ariaLabelledByElements?: readonly Element[] | null;
        };
        if (input && listbox) {
            listbox.ariaLabelledByElements =
                input.ariaLabelledByElements ?? null;
            // The field controls the list by its id, so checkers that read the
            // attribute, such as axe, see the scrolling list as its popup. The
            // host's own `aria-controls` reaches the field as elements instead.
            if (!this.hasAttribute('aria-controls')) {
                input.setAttribute('aria-controls', 'listbox');
            }
        }
        // A choice that makes the combobox valid draws it valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
        if (changed.has('open')) this.#sync();
        // Once placed, the highlight is scrolled into view.
        const block = this.#reveal;
        this.#reveal = undefined;
        if (block && this.open) {
            revealOption(this.renderRoot, this.#active(this.#listed()), block);
        }
    }

    // Brings the panel in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        const native = supportsPopover();
        if (this.open) {
            if (native && !panel.matches(':popover-open')) panel.showPopover();
            this.#position.start();
            this.#listen();
        } else {
            if (native && panel.matches(':popover-open')) panel.hidePopover();
            this.#position.stop();
            this.#listeners?.abort();
            this.#listeners = undefined;
        }
    }

    // An outside press and Escape close the list, from wherever focus is.
    #listen(): void {
        this.#listeners?.abort();
        this.#listeners = new AbortController();
        const { signal } = this.#listeners;
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (!event.composedPath().includes(this)) this.#leave();
            },
            { capture: true, signal },
        );
        document.addEventListener(
            'keydown',
            (event) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                this.#dismiss();
            },
            { signal },
        );
    }

    // A change the user made: it is told to the consumer. Nothing is told for a
    // change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<ComboboxOpenChangeDetail>(this, 'hmi-open-change', { open });
    }

    // The list closes without a choice: the field goes back to the chosen label.
    #dismiss(): void {
        this.#setOpen(false);
        this.#resync();
    }

    // The user leaves the field: text that is one option's label chooses it.
    #leave(): void {
        const match =
            this.query !== this.#synced
                ? this.#exactMatch(this.query)
                : undefined;
        if (match) this.#commit(match);
        else this.#dismiss();
    }

    #commit(option: ComboboxOption): void {
        if (option.disabled) return;
        if (option.value !== this.value) {
            this.value = option.value;
            this.#userInvalid.commit();
            emit<ComboboxChangeDetail>(this, 'hmi-change', {
                value: this.value,
            });
        }
        this.#resync();
        this.#setOpen(false);
    }

    // The text empties first, then the value, in the order typing reports them.
    #clear(): void {
        this.query = '';
        this.#synced = '';
        this.highlight = -1;
        emit<ComboboxInputDetail>(this, 'hmi-input', { value: '' });
        if (this.value !== '') {
            this.value = '';
            this.#userInvalid.commit();
            emit<ComboboxChangeDetail>(this, 'hmi-change', { value: '' });
        }
        this.input?.focus();
    }

    #onInput(event: Event): void {
        const text = (event.target as HTMLInputElement).value;
        this.query = text;
        emit<ComboboxInputDetail>(this, 'hmi-input', { value: text });
        if (text === '' && this.value !== '') {
            this.value = '';
            this.#userInvalid.commit();
            emit<ComboboxChangeDetail>(this, 'hmi-change', { value: '' });
        }
        this.#setOpen(true);
        this.highlight = enabledIndexes(this.#listed())[0] ?? -1;
        this.byKeyboard = true;
        this.#reveal = 'nearest';
    }

    // Leaving the field closes the list. A press on the list or the clear button
    // never gets here: it does not take focus.
    #onBlur(): void {
        this.#leave();
    }

    #onKeydown(event: KeyboardEvent): void {
        if (event.ctrlKey || event.metaKey || event.isComposing) return;
        const { key } = event;
        if (event.altKey) {
            if (key === 'ArrowDown' && !this.open) {
                event.preventDefault();
                this.byKeyboard = true;
                this.#setOpen(true);
            } else if (key === 'ArrowUp' && this.open) {
                event.preventDefault();
                this.#dismiss();
            }
            return;
        }
        if (!this.open) {
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault();
                this.byKeyboard = true;
                this.#setOpen(true);
            } else {
                submitOnEnter(this, event);
            }
            return;
        }
        const listed = this.#listed();
        const active = this.#active(listed);
        const option = listed[active];
        if (key === 'Enter') {
            if (option) {
                event.preventDefault();
                this.#commit(option);
            }
            return;
        }
        if (key === 'Tab') {
            // Focus moves on; with `auto-select` it takes the highlighted option.
            // The list is hidden now, before the browser moves focus: a list
            // that scrolls can take focus, and would close under it.
            if (this.autoSelect && option) this.#commit(option);
            else this.#leave();
            this.#sync();
            return;
        }
        // Home and End stay with the text, to move the caret.
        if (key === 'Home' || key === 'End') return;
        const next = moveHighlight(key, enabledIndexes(listed), active);
        if (next === undefined) return;
        event.preventDefault();
        this.highlight = next;
        this.byKeyboard = true;
        this.#reveal = 'nearest';
    }

    // A press on the field's padding or the arrow keeps focus in the text.
    #onFieldMouseDown(event: MouseEvent): void {
        const target = event.composedPath()[0];
        if (target === this.input || this.isDisabled) return;
        event.preventDefault();
        this.input?.focus();
    }

    // A press on the field opens the list; one on the arrow opens or closes it.
    #onFieldClick(event: MouseEvent): void {
        if (this.isDisabled) return;
        const path = event.composedPath();
        if (path.some((node) => (node as Element).classList?.contains('clear')))
            return;
        const onArrow = path.some((node) =>
            (node as Element).classList?.contains('chevron'),
        );
        if (onArrow && this.open) {
            this.#dismiss();
        } else if (!this.open) {
            this.byKeyboard = false;
            this.#setOpen(true);
        }
    }

    // A click on the combobox's own label focuses the field, as a native
    // field's label does, without opening the list.
    #onLabelClick(event: MouseEvent): void {
        event.preventDefault();
        if (!this.isDisabled) this.input?.focus();
    }

    /** The label names the field by reference. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<label
                  id="label"
                  part="label"
                  class="label"
                  for="control"
                  @click=${this.#onLabelClick}
                  >${this.label}${
                      this.required && this.marksRequired
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</label
              >`
            : nothing;
    }

    #onHover = (index: number): void => {
        this.highlight = index;
        this.byKeyboard = false;
    };

    #onPick = (index: number): void => {
        const option = this.#listed()[index];
        if (option) this.#commit(option);
    };

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    #renderMessage(listed: readonly ComboboxOption[]): TemplateResult {
        const message = this.loading
            ? html`<slot name="loading">${this.loadingMessage}</slot>`
            : listed.length === 0
              ? html`<slot name="empty">${this.emptyMessage}</slot>`
              : nothing;
        return html`<div
            part="empty"
            class=${message === nothing ? 'empty idle' : 'empty'}
            role="status"
        >
            ${message}
        </div>`;
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const listed = this.#listed();
        const active = this.#active(listed);
        const showing = this.open && !this.isDisabled;
        const label = this.#pageLabel.text ?? this.#aria.aria('aria-label');
        const classes = ['base'];
        if (this.invalid) classes.push('invalid');
        if (this.isDisabled) classes.push('disabled');
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classes.join(' ')}
                @mousedown=${this.#onFieldMouseDown}
                @click=${this.#onFieldClick}
            >
                <input
                    id="control"
                    part="input"
                    class="input"
                    type="text"
                    role="combobox"
                    autocomplete="off"
                    aria-label=${label}
                    aria-description=${this.#aria.aria('aria-description')}
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-controls=${ifDefined(isServer ? 'listbox' : undefined)}
                    aria-expanded=${showing ? 'true' : 'false'}
                    aria-autocomplete="list"
                    aria-activedescendant=${ifDefined(
                        showing && active >= 0 ? `option-${active}` : undefined,
                    )}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-required=${ifDefined(this.required ? 'true' : undefined)}
                    .value=${live(this.query)}
                    placeholder=${this.placeholder}
                    ?disabled=${this.isDisabled}
                    @input=${this.#onInput}
                    @blur=${this.#onBlur}
                    @keydown=${this.#onKeydown}
                />
                ${
                    this.query && !this.isDisabled
                        ? html`<button
                              part="clear"
                              class="clear"
                              type="button"
                              aria-label=${this.clearLabel}
                              @mousedown=${keepFocus}
                              @click=${this.#clear}
                          >
                              ${clearIcon}
                          </button>`
                        : nothing
                }
                <span part="chevron" class="chevron">${chevron}</span>
            </div>
            <div
                part="panel"
                class="panel"
                popover="manual"
                @mousedown=${keepFocus}
            >
                ${renderLiquidFilter()}
                <div
                    id="listbox"
                    class="listbox"
                    role="listbox"
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-label=${label}
                    aria-busy=${ifDefined(this.loading ? 'true' : undefined)}
                    ?hidden=${listed.length === 0}
                >
                    ${listed.map((option, index) =>
                        renderListboxOption(option, {
                            index,
                            chosen: option.value === this.value,
                            active: showing && index === active,
                            ring: this.byKeyboard,
                            described: true,
                            onHover: this.#onHover,
                            onPick: this.#onPick,
                        }),
                    )}
                </div>
                ${this.#renderMessage(listed)}
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-combobox': HmiCombobox;
    }
}
