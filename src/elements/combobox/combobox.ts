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
import { repeat } from 'lit/directives/repeat.js';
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
import { applyTemplate } from '../shared/format.js';
import {
    enabledIndexes,
    moveHighlight,
    renderListboxOption,
    revealOption,
} from '../shared/listbox.js';
import { listboxStyles } from '../shared/listbox.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { PositionController } from '../shared/positioning.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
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

/** Detail of `hmi-change`: the value the combobox now holds. With `multiple`, every chosen value, in the order chosen; else the chosen value, `''` when it was cleared. */
export interface ComboboxChangeDetail {
    value: string | readonly string[];
}

/** Where `multiple` puts its chips: in the field, before the text, or in a row under it. */
export type ComboboxChipPosition = 'inside' | 'outside';

/** Detail of `hmi-commit`: the value the user leaves the combobox with, as `hmi-change` gives it. */
export interface ComboboxCommitDetail {
    value: string | readonly string[];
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

const plusIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    aria-hidden="true"
>
    <path d="M8 3v10M3 8h10" />
</svg>`;

const keepFocus = (event: Event) => event.preventDefault();

/* A row of the list: an option, or, with `creatable`, the row that adds the
   typed text. */
type Row = ComboboxOption & { create?: true };

/* The values a value holds: a list with `multiple`, else one or none. */
const valuesOf = (value: string | readonly string[]): readonly string[] =>
    typeof value === 'string' ? (value ? [value] : []) : value;

const sameValue = (
    a: string | readonly string[],
    b: string | readonly string[],
) => {
    const x = valuesOf(a);
    const y = valuesOf(b);
    return x.length === y.length && x.every((value, i) => value === y[i]);
};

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
 * With `multiple`, the combobox holds several values: `value` is a list, in
 * the order they were chosen, set as a property (the attribute is one initial
 * value). Each choice becomes a chip in the field, before the text, and the
 * list stays open: a choice adds the option, or removes it when it is already
 * chosen, and each row carries a box, ticked while chosen. The typed text stays
 * after a choice, so several matches can be chosen in a row; Escape and leaving
 * the field clear it, and leaving never chooses. A chip's remove button, named
 * `remove-label` and the chip's label ("Remove Ada Lovelace"), removes it, and
 * Backspace in an empty field removes the last one. ArrowLeft at the start of
 * the text (ArrowRight in right-to-left text) moves into the chips, out of the
 * Tab order; the arrows move along them, Delete, Backspace, Enter and Space
 * remove the one focused, and Escape goes back to the text. A screen reader
 * hears `removed-message` for each chip removed, and the field is described by
 * the chosen labels. The clear button empties the text and every chip. The form
 * gets one entry per value under `name`, as a native `select multiple` does,
 * and `required` asks for one at least. `auto-select` does nothing here.
 *
 * `chip-position="outside"` moves the chips out of the field into a row under
 * it, so the field stays one line and keeps its placeholder. `max-chips` shows
 * that many chips, the first chosen, and a button, `show-all-label` with
 * `{count}` replaced by the number chosen, that shows the rest: on a line of
 * its own under the chips and the text inside the field, after the chips
 * outside it. It then reads `show-fewer-label` and folds them back. `0`, the
 * default, shows every chip.
 * The arrows into the chips show them all first, the field is still described
 * by every chosen label, and Backspace still removes the last one chosen.
 *
 * With `multiple` and `creatable`, text that is no option's label, and no chip's,
 * can become a value of its own: the list ends with a row, `create-label` with
 * `{text}` replaced by the text, and choosing it adds the text, trimmed, as a
 * value and a chip, then empties the field. A created value is its own label;
 * a page that wants it in the list adds it to `options`.
 *
 * `hmi-change` fires for each choice and removal. `hmi-commit` fires once the
 * user is done: when the list closes by a choice without `multiple`, by Escape,
 * Alt+ArrowUp, the arrow or a press outside, or when focus leaves the
 * combobox, and only if the value is not the one the user started from. A page
 * that saves or searches on a change listens for it, once, rather than for each
 * chip.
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
 * @fires {CustomEvent<ComboboxChangeDetail>} hmi-change - The user chose a different option, or cleared the field; with `multiple`, added or removed a value.
 * @fires {CustomEvent<ComboboxCommitDetail>} hmi-commit - The user is done: the list closed or focus left the combobox, with a value other than the one they started from.
 * @fires {CustomEvent<ComboboxInputDetail>} hmi-input - The text in the field changed by typing or by the clear button.
 * @fires {CustomEvent<ComboboxOpenChangeDetail>} hmi-open-change - The user opened or closed the list. Not cancelable, and not fired when `open` is set from code.
 * @csspart base - The bordered field.
 * @csspart chips - With `multiple`, the row of chips: with the text, inside the field; under it, with `chip-position="outside"`.
 * @csspart chip - With `multiple`, one chosen value's chip.
 * @csspart chip-remove - A chip's remove button.
 * @csspart chips-toggle - The button that shows every chip past `max-chips`, or folds them back.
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
    static override styles = [
        baseStyles,
        formStyles,
        listboxStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'text';

    /** The options, in order. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: readonly ComboboxOption[] = [];

    /** The chosen option's value, or `''` for none; with `multiple`, the list of chosen values, set as a property. The attribute is the initial value. @default '' */
    @property() accessor value: string | readonly string[] = '';

    /** Initial value, and what `form.reset()` restores; with `multiple`, a list, or one value as the attribute. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | readonly string[]
        | undefined;

    /** Several options can be chosen, each shown as a chip in the field. @default false */
    @property({ type: Boolean, reflect: true }) accessor multiple = false;

    /** With `multiple`, typed text that is no option's label can be added as a value of its own. @default false */
    @property({ type: Boolean, reflect: true }) accessor creatable = false;

    /** With `multiple`, where the chips go: `inside` the field, before the text, or `outside`, in a row under a one-line field. @default 'inside' */
    @property({ reflect: true, attribute: 'chip-position' })
    accessor chipPosition: ComboboxChipPosition = 'inside';

    /** With `multiple`, how many chips show before a button shows them all; `0` shows every chip. @default 0 */
    @property({ type: Number, attribute: 'max-chips' }) accessor maxChips = 0;

    /** Text of the button that shows every chip, past `max-chips`: `{count}` is replaced by the number chosen. @default 'Show all {count}' */
    @property({ attribute: 'show-all-label' }) accessor showAllLabel =
        'Show all {count}';

    /** Text of the button that folds the chips back to `max-chips`. @default 'Show fewer' */
    @property({ attribute: 'show-fewer-label' }) accessor showFewerLabel =
        'Show fewer';

    /** Text of the row that adds the typed text, with `creatable`: `{text}` is replaced by it. @default 'Add “{text}”' */
    @property({ attribute: 'create-label' }) accessor createLabel =
        'Add “{text}”';

    /** Accessible name of a chip's remove button, read before the chip's label: "Remove Ada Lovelace". @default 'Remove' */
    @property({ attribute: 'remove-label' }) accessor removeLabel = 'Remove';

    /** What a screen reader hears when a chip is removed: `{label}` is replaced by its label. @default '{label} removed' */
    @property({ attribute: 'removed-message' }) accessor removedMessage =
        '{label} removed';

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
    // What the live region says: the chip last removed.
    @state() private accessor announcement = '';
    // Whether every chip shows, past `max-chips`.
    @state() private accessor chipsExpanded = false;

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
            'aria-describedby': [
                ...this.#pickedSummary,
                ...this.describedByElements,
            ],
            'aria-labelledby': this.#ownLabels,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.internals,
        () => Boolean(this.invalid),
    );

    #initialValue: string | readonly string[] = '';
    // The value before the user's first change since they were last done, and
    // whether they have changed it since: `hmi-commit` compares the two.
    #before: string | readonly string[] = '';
    #dirty = false;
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

    /* With `multiple`, one entry per value under the name, as a native
       `select multiple` submits. */
    protected get formValue(): string | FormData | null {
        if (!this.multiple) return this.#single || null;
        const picked = this.#picked;
        if (!this.name || picked.length === 0) return null;
        const data = new FormData();
        for (const value of picked) data.append(this.name, value);
        return data;
    }

    /* The input validates the text, not the choice: `syncForm` reports validity itself. */
    protected get control(): null {
        return null;
    }

    protected resetFormValue(): void {
        this.value = this.#normalise(this.defaultValue ?? this.#initialValue);
        this.#dirty = false;
        this.#resync();
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.value = state;
        else if (state instanceof FormData && this.multiple) {
            this.value = state
                .getAll(this.name)
                .filter((value): value is string => typeof value === 'string');
        }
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
        } else if (
            this.required &&
            this.#picked.length === 0 &&
            this.requiredMessage
        ) {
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

    // The chosen values: a list with `multiple`, else one or none.
    get #picked(): readonly string[] {
        return valuesOf(this.value);
    }

    // The chosen value without `multiple`; with it, the first one chosen.
    get #single(): string {
        return this.#picked[0] ?? '';
    }

    // A value in the shape the mode takes: a list with `multiple`, else one.
    #normalise(value: string | readonly string[]): string | readonly string[] {
        if (this.multiple)
            return typeof value === 'string' ? valuesOf(value) : value;
        return typeof value === 'string' ? value : (value[0] ?? '');
    }

    // The hidden list of chosen labels that describes the field, with `multiple`.
    get #pickedSummary(): Element[] {
        const summary = this.renderRoot?.querySelector('#picked');
        return summary ? [summary] : [];
    }

    // Whether there are more chips than `max-chips` lets show.
    get #overLimit(): boolean {
        return (
            this.multiple &&
            this.maxChips > 0 &&
            this.#picked.length > this.maxChips
        );
    }

    // How many chips `max-chips` hides now: none once they are all shown.
    get #hiddenChips(): number {
        return this.#overLimit && !this.chipsExpanded
            ? this.#picked.length - this.maxChips
            : 0;
    }

    // Whether the text runs right to left, which turns the arrows around.
    get #rtl(): boolean {
        return this.matches(':dir(rtl)');
    }

    // The label of the chosen option: what the field shows when it is not edited.
    #labelOf(value: string): string {
        if (!value) return '';
        return (
            this.options.find((option) => option.value === value)?.label ?? ''
        );
    }

    // A chip's label: its option's, or, for a value no option has, the value.
    #chipLabel(value: string): string {
        return (
            this.options.find((option) => option.value === value)?.label ??
            value
        );
    }

    // Puts the chosen option's label back into the field; with `multiple`,
    // which shows chips, empties it.
    #resync(): void {
        const label = this.multiple ? '' : this.#labelOf(this.#single);
        this.query = label;
        this.#synced = label;
    }

    // The rows of the list: the options the text leaves, then, with
    // `creatable`, the row that adds the text.
    #rows(): readonly Row[] {
        const listed = this.#listed();
        const create = this.#createRow();
        return create ? [...listed, create] : listed;
    }

    // The row that adds the typed text, while it is no option's label and no
    // chip's.
    #createRow(): Row | undefined {
        if (!this.multiple || !this.creatable) return undefined;
        const text = this.query.trim();
        if (!text) return undefined;
        const needle = fold(text);
        const taken = (label: string) => fold(label.trim()) === needle;
        if (this.options.some((option) => taken(option.label)))
            return undefined;
        if (this.#picked.some((value) => taken(this.#chipLabel(value)))) {
            return undefined;
        }
        return {
            value: '',
            label: applyTemplate(this.createLabel, { text }),
            create: true,
        };
    }

    // The options the text leaves in the list.
    #listed(): readonly ComboboxOption[] {
        const text = this.query;
        const filter = this.filter;
        if (!text || filter === 'none') return this.options;
        // While the field shows the chosen label verbatim it is not a search.
        if (
            !this.multiple &&
            this.#single &&
            text === this.#labelOf(this.#single)
        ) {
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
    #active(listed: readonly Row[]): number {
        const moved = listed[this.highlight];
        if (moved && !moved.disabled) return this.highlight;
        const first = this.#single;
        const chosen = first
            ? listed.findIndex(
                  (option) =>
                      !option.create &&
                      option.value === first &&
                      !option.disabled,
              )
            : -1;
        return chosen >= 0 ? chosen : (enabledIndexes(listed)[0] ?? -1);
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (
                this.defaultValue !== undefined &&
                valuesOf(this.value).length === 0
            ) {
                this.value = this.defaultValue;
            }
            this.value = this.#normalise(this.value);
            this.#initialValue = this.value;
            const label = this.multiple ? '' : this.#labelOf(this.#single);
            if (this.query === '') this.query = label;
            this.#synced = label;
        } else {
            if (changed.has('value') || changed.has('multiple')) {
                this.value = this.#normalise(this.value);
            }
            // With `multiple` the text is a search, never a value's label.
            if (this.multiple) {
                if (changed.has('multiple')) this.#resync();
            } else if (changed.has('value') || changed.has('multiple')) {
                this.#resync();
            } else if (changed.has('options') && this.query === this.#synced) {
                this.#resync();
            }
        }
        // Chips that fit under `max-chips` again fold next time they pass it.
        if (!this.#overLimit) this.chipsExpanded = false;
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
            revealOption(this.renderRoot, this.#active(this.#rows()), block);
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

    // The list closes without a choice: the field goes back to the chosen
    // label, and the user is done.
    #dismiss(): void {
        this.#setOpen(false);
        this.#resync();
        this.#settle();
    }

    // The user leaves the field: text that is one option's label chooses it,
    // unless several can be chosen.
    #leave(): void {
        const match =
            !this.multiple && this.query !== this.#synced
                ? this.#exactMatch(this.query)
                : undefined;
        if (match) this.#commit(match);
        else this.#dismiss();
    }

    // The user changes the value: it is told at once, and remembered for
    // `hmi-commit`.
    #change(value: string | readonly string[]): void {
        if (!this.#dirty) {
            this.#before = this.value;
            this.#dirty = true;
        }
        this.value = value;
        this.#userInvalid.commit();
        emit<ComboboxChangeDetail>(this, 'hmi-change', { value });
    }

    // The user is done: `hmi-commit`, when the value is not the one they
    // started from.
    #settle(): void {
        if (!this.#dirty) return;
        this.#dirty = false;
        if (sameValue(this.#before, this.value)) return;
        emit<ComboboxCommitDetail>(this, 'hmi-commit', { value: this.value });
    }

    #commit(option: Row): void {
        if (option.disabled) return;
        if (this.multiple) {
            this.#toggle(option);
            return;
        }
        if (option.value !== this.#single) this.#change(option.value);
        this.#resync();
        this.#setOpen(false);
        this.#settle();
    }

    // With `multiple`, a choice adds the option, or removes it when it is
    // already chosen, and the list stays open; the row that adds the text adds
    // it, and empties the field.
    #toggle(option: Row): void {
        const picked = this.#picked;
        if (option.create) {
            this.#change([...picked, this.query.trim()]);
            this.query = '';
            this.#synced = '';
            this.highlight = -1;
            return;
        }
        this.announcement = '';
        this.#change(
            picked.includes(option.value)
                ? picked.filter((value) => value !== option.value)
                : [...picked, option.value],
        );
    }

    // Removes the chip at `index`, and says so. Focus goes to the chip that
    // takes its place, or the text after the last one; before the chip goes,
    // so focus never falls out of the combobox.
    #remove(index: number, moveFocus: boolean): void {
        const picked = this.#picked;
        const value = picked[index];
        if (value === undefined || this.isDisabled) return;
        if (moveFocus) {
            const next = this.#chipButtons()[index + 1];
            (next ?? this.input)?.focus();
        }
        this.#change(picked.filter((_, i) => i !== index));
        this.announcement = applyTemplate(this.removedMessage, {
            label: this.#chipLabel(value),
        });
    }

    #chipButtons(): HTMLButtonElement[] {
        return Array.from(
            this.renderRoot.querySelectorAll<HTMLButtonElement>('.chip-remove'),
        );
    }

    // The text empties first, then the value, in the order typing reports them.
    #clear(): void {
        const hadText = this.query !== '';
        this.query = '';
        this.#synced = '';
        this.highlight = -1;
        if (hadText)
            emit<ComboboxInputDetail>(this, 'hmi-input', { value: '' });
        if (this.#picked.length > 0) this.#change(this.multiple ? [] : '');
        this.input?.focus();
    }

    #onInput(event: Event): void {
        const text = (event.target as HTMLInputElement).value;
        this.query = text;
        this.announcement = '';
        emit<ComboboxInputDetail>(this, 'hmi-input', { value: text });
        if (!this.multiple && text === '' && this.#single !== '') {
            this.#change('');
        }
        this.#setOpen(true);
        this.highlight = enabledIndexes(this.#rows())[0] ?? -1;
        this.byKeyboard = true;
        this.#reveal = 'nearest';
    }

    // Leaving the combobox closes the list. A press on the list or the clear
    // button never gets here: it does not take focus. Focus that moves between
    // the text and the chips stays inside.
    #onFocusOut(event: FocusEvent): void {
        const to = event.relatedTarget as Node | null;
        if (to && this.renderRoot.contains(to)) return;
        this.#leave();
    }

    // Moves focus to the chip at `index`, the list closing. A chip that
    // `max-chips` hides shows every chip first, so the arrows reach them all.
    async #focusChip(index: number): Promise<void> {
        this.#setOpen(false);
        if (index >= this.#picked.length - this.#hiddenChips) {
            this.chipsExpanded = true;
            await this.updateComplete;
        }
        this.#chipButtons()[index]?.focus();
    }

    #toggleChips(): void {
        this.chipsExpanded = !this.chipsExpanded;
    }

    // The keys on a chip: the arrows move along the chips and back to the
    // text, and Delete, Backspace, Enter and Space remove it.
    #onChipKeydown(event: KeyboardEvent, index: number): void {
        const back = this.#rtl ? 'ArrowRight' : 'ArrowLeft';
        const forward = this.#rtl ? 'ArrowLeft' : 'ArrowRight';
        switch (event.key) {
            case back:
                this.#focusChip(Math.max(0, index - 1));
                break;
            case forward:
                if (index + 1 < this.#picked.length) this.#focusChip(index + 1);
                else this.input?.focus();
                break;
            case 'Delete':
            case 'Backspace':
            case 'Enter':
            case ' ':
                this.#remove(index, true);
                break;
            case 'Escape':
                this.input?.focus();
                break;
            default:
                return;
        }
        event.preventDefault();
    }

    // With `multiple`, Backspace in an empty field removes the last chip, and
    // the back arrow at the start of the text moves into the chips.
    #onChipKeys(event: KeyboardEvent): boolean {
        const count = this.#picked.length;
        if (!this.multiple || count === 0) return false;
        const field = this.input;
        const atStart =
            field?.selectionStart === 0 && field?.selectionEnd === 0;
        if (event.key === 'Backspace' && this.query === '') {
            this.#remove(count - 1, false);
        } else if (
            event.key === (this.#rtl ? 'ArrowRight' : 'ArrowLeft') &&
            atStart
        ) {
            this.#focusChip(count - 1);
        } else {
            return false;
        }
        event.preventDefault();
        return true;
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
        if (this.#onChipKeys(event)) return;
        if (!this.open) {
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault();
                this.byKeyboard = true;
                this.#setOpen(true);
            } else {
                // The user is done before the form is.
                if (key === 'Enter') this.#settle();
                submitOnEnter(this, event);
            }
            return;
        }
        const listed = this.#rows();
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
            if (this.autoSelect && !this.multiple && option) {
                this.#commit(option);
            } else {
                this.#leave();
            }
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
        const on = (name: string) =>
            path.some((node) => (node as Element).classList?.contains(name));
        if (on('clear') || on('chip-remove') || on('chips-toggle')) return;
        const onArrow = on('chevron');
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
        const option = this.#rows()[index];
        if (option) this.#commit(option);
    };

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    #renderMessage(listed: readonly Row[]): TemplateResult {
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

    // The row that adds the typed text: an option like the others, with a
    // plus where the box is.
    #renderCreateRow(row: Row, index: number, active: boolean): TemplateResult {
        const classes = ['option', 'create'];
        if (active) classes.push(this.byKeyboard ? 'active ring' : 'active');
        return html`<div
            id=${`option-${index}`}
            part="option"
            class=${classes.join(' ')}
            role="option"
            aria-selected="false"
            @pointermove=${(event: PointerEvent) => {
                if (event.pointerType !== 'touch' && !active) {
                    this.#onHover(index);
                }
            }}
            @click=${() => this.#onPick(index)}
            ><span part="check" class="check" aria-hidden="true"
                >${plusIcon}</span
            ><span class="text"
                ><span part="option-label" class="option-label"
                    >${row.label}</span
                ></span
            ></div
        >`;
    }

    #renderChips(picked: readonly string[]): TemplateResult {
        const shown = picked.slice(0, picked.length - this.#hiddenChips);
        return html`${repeat(
            shown,
            (value) => value,
            (value, index) => {
                const label = this.#chipLabel(value);
                return html`<span part="chip" class="chip"
                    ><span class="chip-label">${label}</span>${
                        this.isDisabled
                            ? nothing
                            : html`<button
                                  part="chip-remove"
                                  class="chip-remove"
                                  type="button"
                                  tabindex="-1"
                                  aria-label=${`${this.removeLabel} ${label}`}
                                  @keydown=${(event: KeyboardEvent) =>
                                      this.#onChipKeydown(event, index)}
                                  @click=${() => this.#remove(index, false)}
                              >
                                  ${clearIcon}
                              </button>`
                    }</span
                >`;
            },
        )}`;
    }

    // The button past `max-chips`: after the text, on a line of its own,
    // inside the field; after the chips outside it.
    #renderChipsToggle(picked: readonly string[], inside: boolean) {
        if (!this.#overLimit) return nothing;
        const text = this.chipsExpanded
            ? this.showFewerLabel
            : applyTemplate(this.showAllLabel, {
                  count: String(picked.length),
              });
        const button = html`<button
            part="chips-toggle"
            class="chips-toggle"
            type="button"
            aria-expanded=${this.chipsExpanded ? 'true' : 'false'}
            @click=${this.#toggleChips}
        >
            ${text}
        </button>`;
        return inside
            ? html`<span class="chips-more">${button}</span>`
            : button;
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const rows = this.#rows();
        const active = this.#active(rows);
        const showing = this.open && !this.isDisabled;
        const label = this.#pageLabel.text ?? this.#aria.aria('aria-label');
        const multiple = this.multiple;
        const picked = this.#picked;
        const chosen = multiple && picked.length > 0;
        const outside = multiple && this.chipPosition === 'outside';
        const classes = ['base'];
        if (this.invalid) classes.push('invalid');
        if (this.isDisabled) classes.push('disabled');
        if (showing) classes.push('expanded');
        const describedBy = isServer
            ? [chosen ? 'picked' : '', this.describedBy ?? '']
                  .filter(Boolean)
                  .join(' ') || undefined
            : undefined;
        const field = html`<input
            id="control"
            part="input"
            class="input"
            type="text"
            role="combobox"
            autocomplete="off"
            aria-label=${label}
            aria-description=${this.#aria.aria('aria-description')}
            aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
            aria-describedby=${ifDefined(describedBy)}
            aria-controls=${ifDefined(isServer ? 'listbox' : undefined)}
            aria-expanded=${showing ? 'true' : 'false'}
            aria-autocomplete="list"
            aria-activedescendant=${ifDefined(
                showing && active >= 0 ? `option-${active}` : undefined,
            )}
            aria-invalid=${ifDefined(this.invalid)}
            aria-required=${ifDefined(this.required ? 'true' : undefined)}
            .value=${live(this.query)}
            placeholder=${chosen && !outside ? '' : this.placeholder}
            ?disabled=${this.isDisabled}
            @input=${this.#onInput}
            @keydown=${this.#onKeydown}
        />`;
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classes.join(' ')}
                @mousedown=${this.#onFieldMouseDown}
                @click=${this.#onFieldClick}
                @focusout=${this.#onFocusOut}
            >
                ${
                    multiple && !outside
                        ? html`<div part="chips" class="chips">
                              ${this.#renderChips(picked)}${field}${this.#renderChipsToggle(
                                  picked,
                                  true,
                              )}
                          </div>`
                        : field
                }
                ${
                    (this.query || chosen) && !this.isDisabled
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
            ${
                outside && chosen
                    ? html`<div
                          part="chips"
                          class="chips outside"
                          @mousedown=${keepFocus}
                          @focusout=${this.#onFocusOut}
                      >
                          ${this.#renderChips(picked)}${this.#renderChipsToggle(
                              picked,
                              false,
                          )}
                      </div>`
                    : nothing
            }
            <div
                part="panel"
                class="panel"
                popover="manual"
                @mousedown=${keepFocus}
            >
                ${renderLiquidFilter()}
                <div
                    id="listbox"
                    class=${multiple ? 'listbox multiple' : 'listbox'}
                    role="listbox"
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-label=${label}
                    aria-multiselectable=${ifDefined(multiple ? 'true' : undefined)}
                    aria-busy=${ifDefined(this.loading ? 'true' : undefined)}
                    ?hidden=${rows.length === 0}
                >
                    ${rows.map((option, index) =>
                        option.create
                            ? this.#renderCreateRow(
                                  option,
                                  index,
                                  showing && index === active,
                              )
                            : renderListboxOption(option, {
                                  index,
                                  chosen: multiple
                                      ? picked.includes(option.value)
                                      : option.value === this.#single,
                                  active: showing && index === active,
                                  ring: this.byKeyboard,
                                  described: true,
                                  onHover: this.#onHover,
                                  onPick: this.#onPick,
                              }),
                    )}
                </div>
                ${this.#renderMessage(rows)}
            </div>
            ${
                chosen
                    ? html`<span id="picked" class="visually-hidden"
                          >${picked.map((value) => this.#chipLabel(value)).join(', ')}</span
                      >`
                    : nothing
            }
            <div class="visually-hidden" role="status">${this.announcement}</div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-combobox': HmiCombobox;
    }
}
