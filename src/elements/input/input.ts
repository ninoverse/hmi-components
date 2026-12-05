import { html, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { CharacterCounter } from '../shared/counter.js';
import { counterStyles } from '../shared/counter.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './input.styles.js';

export type InputType =
    | 'text'
    | 'email'
    | 'url'
    | 'tel'
    | 'search'
    | 'password';

const inputTypes: ReadonlySet<string> = new Set<InputType>([
    'text',
    'email',
    'url',
    'tel',
    'search',
    'password',
]);

/* The native fields that count toward implicit submission: a form with no
   submit button submits on Enter only when it has one of these. */
const textFields = new Set([
    'text',
    'search',
    'url',
    'tel',
    'email',
    'password',
    'date',
    'month',
    'week',
    'time',
    'datetime-local',
    'number',
]);

/** Detail of `hmi-input` and `hmi-change`: the field's current value. */
export interface InputValueDetail {
    value: string;
}

/**
 * Single-line text field with a label, a hint or error message, and optional
 * leading and trailing icons. A native form control: `name` plus `value` reach
 * `FormData`, `form.reset()` restores the initial value, `required`, `pattern`,
 * `minlength` and `type` use the browser's own validation, and a non-empty
 * `error` marks it invalid with that message. Enter submits the form as in a
 * native field: through its first submit button, or, with none, when the form
 * has no other text field.
 *
 * `hmi-input` fires on every keystroke and `hmi-change` when the value is
 * committed (blur, or Enter), both with `{ value }`. The element owns its value:
 * to veto a change, set `value` back from a listener. The `value` attribute is
 * the initial value, and `defaultValue` (when set) is what a reset restores.
 *
 * The field is named by `label`, or as a native field is: by `aria-label` or
 * `aria-labelledby` on the host, which win over `label`, or by a `<label for>`
 * naming the host or a `<label>` around it. `aria-describedby` and
 * `aria-description` on the host describe it, after the hint or error.
 * ID references resolve in the host's own document or shadow root.
 *
 * With `counter` and `maxlength`, the message row ends with a count of the
 * characters used, "12 / 280", which `maxlength` counts as the browser does: a
 * line break as one. The field is described by `counter-label`'s words, "268
 * of 280 characters left", read when focus reaches it, and a polite live
 * region says them once typing pauses within the last tenth of the limit,
 * never on each keystroke. A value set from code past the limit draws the
 * count in the error colour and reads `counter-over-label`. Typing and pasting
 * stop at the limit, as in a native field.
 *
 * Once the browser's own rules fail after a submit, a validity check or a
 * committed value, the field reads and draws as invalid, as a native field's
 * `:user-invalid`, until its value is valid or the form resets. The browser
 * shows its message on submit; `error` shows the page's own. The host matches
 * `:state(user-invalid)` while the field draws as invalid.
 *
 * `inputmode` and `enterkeyhint` reach the field as on a native one: the
 * keyboard a phone shows, and what its Enter key says.
 *
 * `type` is one of the six text types; any other value renders `text`, since
 * `hmi-number-input` and `hmi-date-picker` own numbers and dates. `select()`,
 * `setSelectionRange()`, `selectionStart` and `selectionEnd` act on the text as
 * on a native field.
 *
 * @tag hmi-input
 * @slot left-icon - Icon before the text.
 * @slot right-icon - Icon after the text.
 * @fires {CustomEvent<InputValueDetail>} hmi-input - The value changed (every keystroke).
 * @fires {CustomEvent<InputValueDetail>} hmi-change - The value was committed.
 * @csspart base - The bordered field box.
 * @csspart control - The native input.
 * @csspart label - The label.
 * @csspart icon - An icon slot.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @csspart counter - The character count, with `counter` and `maxlength`.
 *
 * @example
 * <hmi-input name="email" type="email" label="Email" required></hmi-input>
 */
@customElement('hmi-input')
export class HmiInput extends HmiFormField {
    static override styles = [
        baseStyles,
        formStyles,
        counterStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected readonly formKind: FormKind = 'text';

    /** The current value. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores; unset, the value at first render. @default undefined */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** Native input type; any other value renders `text`. @default 'text' */
    @property({ reflect: true }) accessor type: InputType = 'text';

    /** Hint shown while the field is empty. @default undefined */
    @property() accessor placeholder: string | undefined;

    /** The value can be selected and copied but not edited. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** Browser autofill hint, such as `email` or `one-time-code`. @default undefined */
    @property() accessor autocomplete: string | undefined;

    /** Shortest valid value, in characters. @default undefined */
    @property({ type: Number }) accessor minlength: number | undefined;

    /** Longest value, in characters. @default undefined */
    @property({ type: Number }) accessor maxlength: number | undefined;

    /** Shows the characters used against `maxlength`, "12 / 280", below the field. @default false */
    @property({ type: Boolean }) accessor counter = false;

    /** What the counter reads to assistive technology; `{remaining}` and `{max}` are replaced. @default '{remaining} of {max} characters left' */
    @property({ attribute: 'counter-label' }) accessor counterLabel =
        '{remaining} of {max} characters left';

    /** What the counter reads past the limit; `{over}` and `{max}` are replaced. @default '{over} over the limit of {max} characters' */
    @property({ attribute: 'counter-over-label' }) accessor counterOverLabel =
        '{over} over the limit of {max} characters';

    /** Regular expression the value must match. @default undefined */
    @property() accessor pattern: string | undefined;

    /** Virtual keyboard hint, such as `numeric` or `email`. @default undefined */
    @property() accessor inputmode: string | undefined;

    /** What a virtual keyboard's Enter key says, such as `search`, `send` or `next`. @default undefined */
    @property() accessor enterkeyhint: string | undefined;

    @query('input') private accessor field!: HTMLInputElement | null;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.field,
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.field,
        () => Boolean(this.invalid),
    );

    readonly #counter = new CharacterCounter(this, {
        shown: () => this.counter,
        value: () => this.value,
        max: () => this.maxlength,
        label: () => this.counterLabel,
        overLabel: () => this.counterOverLabel,
    });

    #initialValue = '';

    /** Selects the whole text, as a native field's `select()`. */
    select(): void {
        this.field?.select();
    }

    /** Selects a range of the text, as a native field's `setSelectionRange()`. */
    setSelectionRange(
        start: number | null,
        end: number | null,
        direction?: 'forward' | 'backward' | 'none',
    ): void {
        this.field?.setSelectionRange(start, end, direction);
    }

    /** Where the selection starts in the text; `null` for types without one. */
    get selectionStart(): number | null {
        return this.field?.selectionStart ?? null;
    }

    set selectionStart(value: number | null) {
        if (this.field) this.field.selectionStart = value;
    }

    /** Where the selection ends in the text; `null` for types without one. */
    get selectionEnd(): number | null {
        return this.field?.selectionEnd ?? null;
    }

    set selectionEnd(value: number | null) {
        if (this.field) this.field.selectionEnd = value;
    }

    protected get formValue(): string {
        return this.value;
    }

    protected get control(): HTMLInputElement | null {
        return this.field;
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

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
        }
        super.willUpdate(changed);
    }

    #onInput(event: Event): void {
        this.value = (event.target as HTMLInputElement).value;
        this.#counter.input();
        emit<InputValueDetail>(this, 'hmi-input', { value: this.value });
    }

    #onChange(): void {
        this.#userInvalid.commit();
        emit<InputValueDetail>(this, 'hmi-change', { value: this.value });
    }

    /* Implicit submission: the field is in a shadow root, so the browser
       doesn't see it. Enter clicks the form's first submit button, unless it
       is disabled or an hmi-button, which submits on Enter itself; with no
       submit button, the form submits when this is its only text field. */
    #onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Enter' || event.isComposing) return;
        const form = this.form;
        if (event.defaultPrevented || !form) return;
        const elements = [...form.elements];
        const button = elements.find(
            (el) =>
                ((el instanceof HTMLButtonElement ||
                    el instanceof HTMLInputElement) &&
                    (el.type === 'submit' || el.type === 'image')) ||
                (el.localName === 'hmi-button' &&
                    (el as HTMLElement & { type?: string }).type === 'submit'),
        );
        if (button) {
            if (
                (button instanceof HTMLButtonElement ||
                    button instanceof HTMLInputElement) &&
                !button.disabled
            ) {
                button.click();
            }
            return;
        }
        const fields = elements.filter(
            (el) =>
                el instanceof HmiInput ||
                (el instanceof HTMLInputElement && textFields.has(el.type)),
        );
        if (fields.length === 1) form.requestSubmit();
    }

    /** The type of the native input; a subclass overrides it to fix or toggle it. */
    protected get inputType(): InputType {
        return inputTypes.has(this.type) ? this.type : 'text';
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    /** `spellcheck`, `autocapitalize` and `autocorrect` for the native input; a subclass turns them off. */
    protected get textHints(): {
        spellcheck?: 'false';
        autocapitalize?: string;
        autocorrect?: string;
    } {
        return {};
    }

    /** What sits before the text; a subclass overrides it. */
    protected renderLeading(): TemplateResult {
        return html`<slot name="left-icon" part="icon"></slot>`;
    }

    /** What sits after the text; a subclass overrides it. */
    protected renderTrailing(): TemplateResult {
        return html`<slot name="right-icon" part="icon"></slot>`;
    }

    override render() {
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classMap({
                    base: true,
                    invalid: Boolean(this.invalid),
                    disabled: this.isDisabled,
                    readonly: this.readonly,
                })}
            >
                ${this.renderLeading()}
                <input
                    id="control"
                    part="control"
                    class="control"
                    type=${this.inputType}
                    .value=${live(this.value)}
                    placeholder=${ifDefined(this.placeholder)}
                    autocomplete=${ifDefined(this.autocomplete)}
                    inputmode=${ifDefined(this.inputmode)}
                    enterkeyhint=${ifDefined(this.enterkeyhint)}
                    spellcheck=${ifDefined(this.textHints.spellcheck)}
                    autocapitalize=${ifDefined(this.textHints.autocapitalize)}
                    autocorrect=${ifDefined(this.textHints.autocorrect)}
                    pattern=${ifDefined(this.pattern)}
                    minlength=${ifDefined(this.minlength)}
                    maxlength=${ifDefined(this.maxlength)}
                    ?readonly=${this.readonly}
                    ?required=${this.required}
                    ?disabled=${this.isDisabled}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    @input=${this.#onInput}
                    @change=${this.#onChange}
                    @keydown=${this.#onKeydown}
                />
                ${this.renderTrailing()}
            </div>
            ${this.renderMessage(this.#counter.render())}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-input': HmiInput;
    }
}
