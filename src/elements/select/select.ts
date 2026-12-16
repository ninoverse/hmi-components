import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../popover/popover.js';
import type {
    HmiPopover,
    PopoverAlign,
    PopoverOpenChangeDetail,
} from '../popover/popover.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { styles } from './select.styles.js';

/** Which edge of the trigger the list lines up with. */
export type SelectAlign = PopoverAlign;

/** One option of a select. */
export interface SelectOption {
    /** The value the select takes, and submits, when this option is chosen. */
    value: string;
    /** The visible label: plain text, or the fallback of the `label-<value>` slot. The trigger shows this text, and typing matches it. */
    label: string;
    /** This option cannot be chosen. @default false */
    disabled?: boolean;
}

/** Detail of `hmi-change`: the value the select now holds. */
export interface SelectChangeDetail {
    value: string;
}

/** Detail of `hmi-open-change`. */
export interface SelectOpenChangeDetail {
    /** Whether the list is open now. */
    open: boolean;
}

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

const checkMark = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M3 8.5l3 3 7-7" />
</svg>`;

// How long the typed letters of a typeahead search are kept, in ms.
const TYPEAHEAD_MS = 500;
// How many options PageUp and PageDown move by.
const PAGE = 10;

/**
 * Single-select dropdown: a trigger that shows the chosen option, and a list in
 * a popover that opens under it, in the top layer, so the page's overflow can't
 * clip it. For filtering over many options as the user types, use
 * `hmi-combobox`.
 *
 * It follows the WAI-ARIA select-only combobox, as browsers expose a native
 * `<select>`: the trigger is a `combobox` whose text is the chosen option, and
 * the list a `listbox` of `option`s. Focus stays on the trigger while the list
 * is open; the highlighted option is its active descendant.
 *
 * A native form control: it submits `name=value` for the chosen option (nothing
 * while none is chosen), `form.reset()` restores `default-value`, and `required`
 * makes an empty choice invalid, with `required-message` as the text. A non-empty
 * `error` makes it invalid with that message. After a failed submit or
 * `reportValidity()` it draws and reads invalid, and matches
 * `:state(user-invalid)`, until the user chooses. A `value` that is not one of
 * the options shows the placeholder.
 *
 * The element owns its value: choosing a different option sets `value` and fires
 * `hmi-change` with `{ value }`; to veto a choice, set `value` back from a
 * listener. It owns `open` too, which follows the browser: a press on the trigger,
 * an outside click, Escape and the trigger scrolled out of view change it and
 * fire `hmi-open-change`; setting `open` from code opens or closes the list and
 * fires nothing.
 *
 * On the closed select, ArrowDown, ArrowUp, Enter, Space and Alt+ArrowDown open
 * the list on the chosen option, else the first enabled one, Home and End on the
 * first or last, and a typed letter on the first option whose label starts with
 * what was typed. In the open list, the arrows, Home, End, PageUp and PageDown
 * move the highlight over the enabled options, without wrapping, and typing
 * moves it to a match; the pointer moves it too. Enter, Space, Alt+ArrowUp or a
 * click chooses the highlighted option and closes the list; Tab chooses it and
 * moves on; Escape and an outside click close the list without choosing. A long
 * list scrolls inside the panel, and opens with the chosen option in its middle.
 *
 * An option's `label` is text. For richer content, slot an element named
 * `label-<value>`, and for an icon one named `icon-<value>`: both show in the
 * list only, and the trigger shows the option's label text. The chosen option
 * carries a check mark.
 *
 * It is named by `label`, else by an `aria-label` or `aria-labelledby` on the
 * host, else by a `<label>` on the page, as a native select is; the hint, the
 * error and the host's `aria-describedby` or `aria-description` describe it. A
 * click on its own label focuses it without opening the list.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-select
 * @slot placeholder - Rich placeholder, shown while nothing is chosen. Defaults to `placeholder`.
 * @slot label-<value> - Rich label for the option with that value, in the list.
 * @slot icon-<value> - Icon for the option with that value, in the list.
 * @fires {CustomEvent<SelectChangeDetail>} hmi-change - The user chose a different option.
 * @fires {CustomEvent<SelectOpenChangeDetail>} hmi-open-change - The user opened or closed the list. Not cancelable, and not fired when `open` is set from code.
 * @csspart base - The trigger: a `<button>` with `role="combobox"`.
 * @csspart value - The trigger's text: the chosen option's label.
 * @csspart placeholder - The trigger's text while nothing is chosen.
 * @csspart chevron - The arrow in the trigger.
 * @csspart panel - The floating panel around the list.
 * @csspart option - One option's row.
 * @csspart check - The leading column of a row, which holds the chosen option's check mark.
 * @csspart icon - An option's icon.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * const select = document.querySelector('hmi-select');
 * select.options = [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }];
 * select.addEventListener('hmi-change', (e) => console.log(e.detail.value));
 */
@customElement('hmi-select')
export class HmiSelect extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected readonly formKind: FormKind = 'text';

    /** The options, in order. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: readonly SelectOption[] = [];

    /** The chosen option's value, or `''` for none. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** Trigger text while nothing is chosen. @default 'Select…' */
    @property() accessor placeholder = 'Select…';

    /** Which edge of the trigger the list lines up with, in its text direction: its start edge, or its end edge. @default 'start' */
    @property({ reflect: true }) accessor align: SelectAlign = 'start';

    /** Whether the list is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** Text of the error a `required` select reports while nothing is chosen. @default 'Please select an option.' */
    @property({ attribute: 'required-message' }) accessor requiredMessage =
        'Please select an option.';

    // The highlighted option's index in `options`, or -1.
    @state() private accessor active = -1;
    // Whether the keyboard moved the highlight last, which draws the ring.
    @state() private accessor byKeyboard = false;

    @query('.base') private accessor trigger!: HTMLButtonElement;
    @query('.listbox') private accessor listbox!: HTMLElement;
    @query('hmi-popover') private accessor list!: HmiPopover;

    #initialValue = '';
    // What has been typed for the typeahead, and when it is forgotten.
    #typed = '';
    #typedAt = 0;
    // The highlight to scroll into view after the next update: to the middle
    // of the list as it opens, else only as far as it takes.
    #reveal: 'center' | 'nearest' | undefined;
    // The option a key that opened the list named, such as End or a letter.
    #openAt: number | undefined;
    /* Whether the last render drew the trigger invalid. */
    #drawnInvalid: 'true' | undefined;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('.base'),
        () => ({
            'aria-controls': this.listbox ? [this.listbox] : [],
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

    /* The visible label names the select, unless the host's own ARIA does;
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

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected get formValue(): string | null {
        return this.value || null;
    }

    /* The trigger is not a native control that validates: `syncForm` reports validity itself. */
    protected get control(): null {
        return null;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.value = state;
    }

    /** Reports the chosen value, and a missing choice or an error anchored on the trigger. */
    protected override syncForm(): void {
        this.internals.setFormValue(this.formValue);
        const anchor = this.trigger ?? undefined;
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

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
        }
        // A select that becomes disabled closes. Only `disabled` itself is read here:
        // `isDisabled` still says disabled for one update after it is set to false.
        if (changed.has('disabled') && this.disabled) this.open = false;
        // The list opens on the chosen option, else the first enabled one.
        if (changed.has('open') && this.open) {
            const chosen = this.options.findIndex(
                (option) => option.value === this.value && !option.disabled,
            );
            this.active =
                this.#openAt ??
                (chosen >= 0 ? chosen : (this.#enabled()[0] ?? -1));
            this.#openAt = undefined;
            this.#reveal = 'center';
        } else if (
            changed.has('options') &&
            (this.options[this.active]?.disabled ?? true)
        ) {
            this.active = this.#enabled()[0] ?? -1;
        }
        super.willUpdate(changed);
    }

    override updated(changed: Map<PropertyKey, unknown>): void {
        super.updated(changed);
        // The list is named as the trigger is.
        const trigger = this.trigger as HTMLButtonElement & {
            ariaLabelledByElements?: readonly Element[] | null;
        };
        const listbox = this.listbox as HTMLElement & {
            ariaLabelledByElements?: readonly Element[] | null;
        };
        if (trigger && listbox && !isServer) {
            listbox.ariaLabelledByElements =
                trigger.ariaLabelledByElements ?? null;
        }
        // A choice that makes the select valid draws it valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
        if (this.#reveal && this.open) void this.#revealActive();
    }

    /** A fieldset that disables the select closes the list too. */
    override formDisabledCallback(disabled: boolean): void {
        super.formDisabledCallback(disabled);
        if (disabled) this.open = false;
    }

    // The indexes of the options that can be chosen.
    #enabled(): number[] {
        return this.options.flatMap((option, index) =>
            option.disabled ? [] : [index],
        );
    }

    // Scrolls the list, once it is placed, so the highlighted option shows.
    async #revealActive(): Promise<void> {
        const block = this.#reveal;
        this.#reveal = undefined;
        await this.list?.updateComplete;
        const row = this.renderRoot.querySelector<HTMLElement>(
            `#option-${this.active}`,
        );
        if (!row || !this.open) return;
        // `container` keeps the page where it is, where the browser has it.
        row.scrollIntoView({
            block,
            inline: 'nearest',
            container: 'nearest',
        } as ScrollIntoViewOptions);
    }

    // A change the user made: it is told to the consumer. Nothing is told for a
    // change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<SelectOpenChangeDetail>(this, 'hmi-open-change', { open });
    }

    #highlight(index: number | undefined, byKeyboard: boolean): void {
        if (index === undefined || index < 0) return;
        this.active = index;
        this.byKeyboard = byKeyboard;
        this.#reveal = 'nearest';
    }

    #pick(index: number): void {
        const option = this.options[index];
        if (!option || option.disabled) return;
        if (option.value !== this.value) {
            this.value = option.value;
            this.#userInvalid.commit();
            emit<SelectChangeDetail>(this, 'hmi-change', {
                value: this.value,
            });
        }
    }

    // The next option whose label starts with what was typed: a first letter
    // looks past the highlighted option, more letters may stay on it, and the
    // same letter typed again cycles through the options it starts.
    #typeahead(key: string): number | undefined {
        const now = Date.now();
        this.#typed =
            now - this.#typedAt > TYPEAHEAD_MS ? key : this.#typed + key;
        this.#typedAt = now;
        const typed = this.#typed;
        const enabled = this.#enabled();
        if (enabled.length === 0) return undefined;
        const current = enabled.indexOf(this.active);
        const find = (prefix: string, start: number) => {
            for (let i = 0; i < enabled.length; i++) {
                const index = enabled[(start + i) % enabled.length] as number;
                const label = this.options[index]?.label ?? '';
                if (label.trim().toLowerCase().startsWith(prefix)) return index;
            }
            return undefined;
        };
        const from = typed.length === 1 ? current + 1 : Math.max(current, 0);
        const repeated = [...typed].every((c) => c === typed[0]);
        return (
            find(typed, from) ??
            (repeated ? find(typed[0] as string, current + 1) : undefined)
        );
    }

    #onKeyDown(event: KeyboardEvent): void {
        if (event.ctrlKey || event.metaKey || event.isComposing) return;
        const { key } = event;
        const enabled = this.#enabled();
        const at = enabled.indexOf(this.active);
        const printable = key.length === 1 && key !== ' ' && !event.altKey;
        if (event.altKey) {
            if (key === 'ArrowDown' && !this.open) {
                event.preventDefault();
                this.byKeyboard = true;
                this.#setOpen(true);
            } else if (key === 'ArrowUp' && this.open) {
                event.preventDefault();
                this.#pick(this.active);
                this.#setOpen(false);
            }
            return;
        }
        if (!this.open) {
            if (event.shiftKey && !printable) return;
            let target: number | undefined;
            if (key === 'Home') target = enabled[0];
            else if (key === 'End') target = enabled.at(-1);
            else if (printable) {
                target = this.#typeahead(key.toLowerCase());
                if (target === undefined) return;
            } else if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
                return;
            }
            event.preventDefault();
            this.byKeyboard = true;
            // The open list starts on the chosen option, unless a key named another.
            this.#openAt = target;
            this.#setOpen(true);
            return;
        }
        if (key === 'Tab') {
            // Tab takes the highlighted option and moves on, as the pattern has it.
            this.#pick(this.active);
            this.#setOpen(false);
            return;
        }
        if (event.shiftKey && !printable) return;
        let next: number | undefined;
        if (key === 'ArrowDown')
            next = enabled[Math.min(at + 1, enabled.length - 1)];
        else if (key === 'ArrowUp') next = enabled[Math.max(at - 1, 0)];
        else if (key === 'Home') next = enabled[0];
        else if (key === 'End') next = enabled.at(-1);
        else if (key === 'PageDown')
            next = enabled[Math.min(at + PAGE, enabled.length - 1)];
        else if (key === 'PageUp') next = enabled[Math.max(at - PAGE, 0)];
        else if (key === 'Enter' || key === ' ') {
            event.preventDefault();
            this.#pick(this.active);
            this.#setOpen(false);
            return;
        } else if (printable) {
            next = this.#typeahead(key.toLowerCase());
            if (next === undefined) return;
        } else {
            return;
        }
        event.preventDefault();
        this.#highlight(next, true);
    }

    // Space would click the trigger on its release, which toggles the list.
    #onKeyUp(event: KeyboardEvent): void {
        if (event.key === ' ') event.preventDefault();
    }

    // The popover's own report of what the user did to it, a press on the
    // trigger or a light dismiss: the select tells the consumer in its own name.
    #onPopoverOpenChange(event: CustomEvent<PopoverOpenChangeDetail>): void {
        event.stopPropagation();
        if (event.detail.open) this.byKeyboard = false;
        this.#setOpen(event.detail.open);
    }

    // The pointer moves the highlight, but a row that scrolls under a still
    // pointer doesn't take it.
    #onPointerMove(event: PointerEvent, index: number): void {
        if (event.pointerType === 'touch') return;
        if (this.options[index]?.disabled || this.active === index) return;
        this.active = index;
        this.byKeyboard = false;
    }

    #onOptionClick(index: number): void {
        if (this.options[index]?.disabled) return;
        this.#pick(index);
        this.#setOpen(false);
    }

    // A click on the select's own label focuses the trigger, as a native
    // select's label does, without opening the list.
    #onLabelClick(event: MouseEvent): void {
        event.preventDefault();
        if (!this.isDisabled) this.trigger?.focus();
    }

    /** The label names the trigger by reference. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<label
                  id="label"
                  part="label"
                  class="label"
                  for="control"
                  @click=${this.#onLabelClick}
                  >${this.label}${
                      this.required
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</label
              >`
            : nothing;
    }

    #renderOption(option: SelectOption, index: number): TemplateResult {
        const chosen = option.value === this.value;
        const classes = ['option'];
        if (index === this.active && this.open) {
            classes.push(this.byKeyboard ? 'active ring' : 'active');
        }
        return html`<div
            id=${`option-${index}`}
            part="option"
            class=${classes.join(' ')}
            role="option"
            aria-selected=${chosen ? 'true' : 'false'}
            aria-disabled=${ifDefined(option.disabled ? 'true' : undefined)}
            @pointermove=${(e: PointerEvent) => this.#onPointerMove(e, index)}
            @click=${() => this.#onOptionClick(index)}
            ><span part="check" class="check" aria-hidden="true"
                >${chosen ? checkMark : nothing}</span
            ><span part="icon" class="icon" hidden
                ><slot
                    name=${`icon-${option.value}`}
                    @slotchange=${(e: Event) => toggleEmpty(e, false)}
                ></slot></span
            ><span class="text"
                ><slot name=${`label-${option.value}`}>${option.label}</slot></span
            ></div
        >`;
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const chosen = this.options.find(
            (option) => option.value === this.value,
        );
        const showing = this.open && !this.isDisabled;
        const label = this.#pageLabel.text ?? this.#aria.aria('aria-label');
        return html`
            ${this.renderLabel()}
            <hmi-popover
                exportparts="panel"
                align=${this.align}
                .open=${showing}
                @hmi-open-change=${this.#onPopoverOpenChange}
            >
                <button
                    slot="trigger"
                    id="control"
                    part="base"
                    class=${this.invalid ? 'base invalid' : 'base'}
                    type="button"
                    role="combobox"
                    aria-expanded=${showing ? 'true' : 'false'}
                    aria-controls=${ifDefined(isServer ? 'listbox' : undefined)}
                    aria-activedescendant=${ifDefined(
                        showing && this.active >= 0
                            ? `option-${this.active}`
                            : undefined,
                    )}
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-label=${label}
                    aria-description=${this.#aria.aria('aria-description')}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-required=${ifDefined(this.required ? 'true' : undefined)}
                    ?disabled=${this.isDisabled}
                    @keydown=${this.#onKeyDown}
                    @keyup=${this.#onKeyUp}
                >
                    ${
                        chosen
                            ? html`<span part="value" class="value"
                                  >${chosen.label}</span
                              >`
                            : html`<span part="placeholder" class="placeholder"
                                  ><slot name="placeholder"
                                      >${this.placeholder}</slot
                                  ></span
                              >`
                    }
                    <span part="chevron" class="chevron">${chevron}</span>
                </button>
                <div
                    id="listbox"
                    class="listbox"
                    role="listbox"
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-label=${label}
                    @mousedown=${(event: MouseEvent) => event.preventDefault()}
                >
                    ${this.options.map((option, index) =>
                        this.#renderOption(option, index),
                    )}
                </div>
            </hmi-popover>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-select': HmiSelect;
    }
}
