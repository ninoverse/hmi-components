import { html, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { styleMap } from 'lit/directives/style-map.js';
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
import { styles } from './textarea.styles.js';

/** Detail of `hmi-input` and `hmi-change`: the field's current value. */
export interface TextareaValueDetail {
    value: string;
}

/** How the field's height changes: by the user's handle, not at all, or with its text. */
export type TextareaResize = 'vertical' | 'none' | 'auto';

/**
 * Multi-line text field with a label, a hint or error message, and a vertical
 * resize handle. A native form control, like `hmi-input`: `name` plus `value`
 * reach `FormData`, `form.reset()` restores the initial value, `required`,
 * `minlength` and `maxlength` use the browser's own validation, and a non-empty
 * `error` marks it invalid with that message. Enter adds a line.
 *
 * `hmi-input` fires on every keystroke and `hmi-change` when the value is
 * committed (blur), both with `{ value }`. The element owns its value: to veto a
 * change, set `value` back from a listener. The `value` attribute is the initial
 * value, and `defaultValue` (when set) is what a reset restores. The form
 * receives line breaks as `LF`; a native `<textarea>` submits `CRLF`.
 *
 * The field is `rows` lines tall. `resize` lets the user drag it taller (the
 * default), fixes it, or, as `auto`, grows it with its text from `rows`, where
 * the browser supports CSS `field-sizing`; elsewhere `auto` keeps the handle.
 * Cap the growth with `max-height` on `::part(base)`. A height on the host, or
 * `flex: 1` in a column, makes the field fill it.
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
 * `select()`, `setSelectionRange()`, `selectionStart` and `selectionEnd` act on
 * the text as on a native textarea.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-textarea
 * @fires {CustomEvent<TextareaValueDetail>} hmi-input - The value changed (every keystroke).
 * @fires {CustomEvent<TextareaValueDetail>} hmi-change - The value was committed.
 * @csspart base - The native textarea, which is the bordered field box.
 * @csspart control - The native textarea.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @csspart counter - The character count, with `counter` and `maxlength`.
 *
 * @example
 * <hmi-textarea name="bio" label="About you" rows="4" maxlength="240" counter></hmi-textarea>
 */
@customElement('hmi-textarea')
export class HmiTextarea extends HmiFormField {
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

    /** Hint shown while the field is empty. @default undefined */
    @property() accessor placeholder: string | undefined;

    /** The value can be selected and copied but not edited. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** Number of visible text lines, at least 1. @default 3 */
    @property({ type: Number }) accessor rows = 3;

    /** How the height changes: `vertical` by the user's handle, `none`, or `auto` with the text. @default 'vertical' */
    @property({ reflect: true }) accessor resize: TextareaResize = 'vertical';

    /** Browser autofill hint, such as `street-address`. @default undefined */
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

    @query('textarea') private accessor field!: HTMLTextAreaElement | null;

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

    /** Selects the whole text, as a native textarea's `select()`. */
    select(): void {
        this.field?.select();
    }

    /** Selects a range of the text, as a native textarea's `setSelectionRange()`. */
    setSelectionRange(
        start: number | null,
        end: number | null,
        direction?: 'forward' | 'backward' | 'none',
    ): void {
        this.field?.setSelectionRange(start, end, direction);
    }

    /** Where the selection starts in the text. */
    get selectionStart(): number {
        return this.field?.selectionStart ?? 0;
    }

    set selectionStart(value: number) {
        if (this.field) this.field.selectionStart = value;
    }

    /** Where the selection ends in the text. */
    get selectionEnd(): number {
        return this.field?.selectionEnd ?? 0;
    }

    set selectionEnd(value: number) {
        if (this.field) this.field.selectionEnd = value;
    }

    protected get formValue(): string {
        return this.value;
    }

    protected get control(): HTMLTextAreaElement | null {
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
        this.value = (event.target as HTMLTextAreaElement).value;
        this.#counter.input();
        emit<TextareaValueDetail>(this, 'hmi-input', { value: this.value });
    }

    #onChange(): void {
        this.#userInvalid.commit();
        emit<TextareaValueDetail>(this, 'hmi-change', { value: this.value });
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    override render() {
        /* A bad or missing count falls back to one line. */
        const rows = Math.max(1, Math.floor(this.rows) || 1);
        return html`
            ${this.renderLabel()}
            <textarea
                id="control"
                part="base control"
                class=${classMap({
                    control: true,
                    invalid: Boolean(this.invalid),
                    readonly: this.readonly,
                })}
                style=${styleMap({ '--_rows': String(rows) })}
                .value=${live(this.value)}
                placeholder=${ifDefined(this.placeholder)}
                autocomplete=${ifDefined(this.autocomplete)}
                rows=${rows}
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
            ></textarea>
            ${this.renderMessage(this.#counter.render())}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-textarea': HmiTextarea;
    }
}
