import {
    html,
    nothing,
    type PropertyValues,
    type SVGTemplateResult,
    svg,
} from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { styles } from './number-input.styles.js';

/** Detail of `hmi-input` and `hmi-change`: the number, or `null` when empty. */
export interface NumberInputValueDetail {
    value: number | null;
}

/** How the stepper buttons are drawn: − and + side by side, or stacked chevrons. */
export type NumberInputSteppers = 'plus-minus' | 'chevrons';

/** The number in a text field, or `null` when it is empty or not a number. */
function toNumber(raw: string | null | undefined): number | null {
    if (raw === null || raw === undefined || raw.trim() === '') return null;
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
}

/* An empty or non-numeric attribute is `null` (or unset), not 0 as Lit's own
   Number converter would make it. */
const nullableNumber = { fromAttribute: toNumber };
const optionalNumber = {
    fromAttribute: (raw: string | null) => toNumber(raw) ?? undefined,
};

/* `any`, or a step above zero; anything else is the default, 1, as the
   native field reads it. */
const stepConverter = {
    fromAttribute: (raw: string | null): number | 'any' => {
        if (raw?.trim().toLowerCase() === 'any') return 'any';
        const n = toNumber(raw);
        return n !== null && n > 0 ? n : 1;
    },
};

/**
 * Numeric field with stepper buttons and min/max clamping. An empty field is
 * `null`. A native form control: `name` plus `value` reach `FormData` (nothing
 * when empty), `form.reset()` restores the initial value, and `required`,
 * `min`, `max` and `step` use the browser's own validation, with a non-empty
 * `error` marking it invalid with that message. Enter submits the form as in a
 * native field, once the value is committed.
 *
 * `hmi-input` fires on every edit and `hmi-change` when the value is committed
 * (blur, Enter, an arrow key or a stepper click), both with `{ value }` where
 * `value` is a number or `null`. Commit clamps the value to `min` and `max`, so
 * `hmi-change` fires once, with the clamped value. A stepper click or an arrow
 * key moves one `step` onto the grid `min` sets, as the native field's
 * `stepUp()`: from empty, the first step lands on `min`, or on 1 or -1. With
 * `step="any"` it moves by 1. The buttons never take focus: the field keeps
 * it. The element owns its value: to veto a change, set `value` back from a
 * listener. The `value` attribute is the initial value, and `defaultValue`
 * (when set) is what a reset restores.
 *
 * `steppers` draws the buttons as − and + side by side, 32px targets, or as
 * two stacked chevrons, a compact column for dense forms. A read-only field
 * has no buttons.
 *
 * The field is named by `label`, or as a native field is: by `aria-label` or
 * `aria-labelledby` on the host, which win over `label`, or by a `<label for>`
 * naming the host or a `<label>` around it. `aria-describedby` and
 * `aria-description` on the host describe it, after the hint or error.
 *
 * Once the browser's own rules fail after a submit, a validity check or a
 * committed value (empty but required, off the `step` grid, text that isn't a
 * number), the field reads and draws as invalid, as a native field's
 * `:user-invalid`, until its value is valid or the form resets. The host
 * matches `:state(user-invalid)` while the field draws as invalid.
 *
 * The value is a JavaScript number, exact to 15 significant digits: an ID or a
 * card number belongs in `hmi-input` with `inputmode="numeric"`.
 *
 * @tag hmi-number-input
 * @fires {CustomEvent<NumberInputValueDetail>} hmi-input - The value changed (every edit).
 * @fires {CustomEvent<NumberInputValueDetail>} hmi-change - The value was committed, clamped to `min` and `max`.
 * @csspart base - The bordered field box.
 * @csspart control - The native number input.
 * @csspart increase - The increase button.
 * @csspart decrease - The decrease button.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-number-input name="qty" label="Quantity" min="1" max="99" value="1"></hmi-number-input>
 */
@customElement('hmi-number-input')
export class HmiNumberInput extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'numeric';

    /** The current value, or `null` when empty. The attribute is the initial value. @default null */
    @property({ converter: nullableNumber }) accessor value: number | null =
        null;

    /** Initial value, and what `form.reset()` restores; unset, the value at first render. @default undefined */
    @property({ attribute: 'default-value', converter: optionalNumber })
    accessor defaultValue: number | undefined;

    /** Smallest value: commit clamps to it, the decrease button stops there, and steps count from it. @default undefined */
    @property({ converter: optionalNumber }) accessor min: number | undefined;

    /** Largest value: commit clamps to it and the increase button stops there. @default undefined */
    @property({ converter: optionalNumber }) accessor max: number | undefined;

    /** How much a stepper click or an arrow key changes the value; `any` accepts any value and steps by 1. @default 1 */
    @property({ converter: stepConverter }) accessor step: number | 'any' = 1;

    /** Hint shown while the field is empty. @default undefined */
    @property() accessor placeholder: string | undefined;

    /** The value can be selected and copied but not edited or stepped. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** The stepper buttons: `plus-minus`, − and + side by side, or `chevrons`, stacked. @default 'plus-minus' */
    @property({ reflect: true }) accessor steppers: NumberInputSteppers =
        'plus-minus';

    /** What a virtual keyboard's Enter key says, such as `next` or `done`. @default undefined */
    @property() accessor enterkeyhint: string | undefined;

    /** Accessible name of the increase button. @default 'Increase' */
    @property({ attribute: 'increase-label' }) accessor increaseLabel =
        'Increase';

    /** Accessible name of the decrease button. @default 'Decrease' */
    @property({ attribute: 'decrease-label' }) accessor decreaseLabel =
        'Decrease';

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

    #initialValue: number | null = null;

    /** An edit since the last commit, which the commit reports. */
    #pending = false;

    protected get formValue(): number | null {
        return this.value;
    }

    protected get control(): HTMLInputElement | null {
        return this.field;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#pending = false;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.value = toNumber(state);
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === null) {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
        }
        super.willUpdate(changed);
    }

    /* The text field is written only when its number differs from ours, so
       typing "1.0" or "1e2" is not rewritten under the user's hands. */
    override updated(changed: PropertyValues<this>): void {
        this.#write();
        super.updated(changed);
    }

    #write(): void {
        const input = this.field;
        if (input && toNumber(input.value) !== this.value) {
            input.value = this.value === null ? '' : String(this.value);
        }
    }

    /* The native field's `value` attribute, its default, is the base of the
       `step` grid when there is no `min`, as on a native field. */
    get #stepBase(): number | undefined {
        return this.defaultValue ?? this.#initialValue ?? undefined;
    }

    #clamp(n: number): number {
        let result = n;
        if (this.min !== undefined) result = Math.max(this.min, result);
        if (this.max !== undefined) result = Math.min(this.max, result);
        return result;
    }

    #emit(type: 'hmi-input' | 'hmi-change'): void {
        emit<NumberInputValueDetail>(this, type, { value: this.value });
    }

    #onInput(event: Event): void {
        this.value = toNumber((event.target as HTMLInputElement).value);
        this.#pending = true;
        this.#emit('hmi-input');
    }

    /**
     * Clamps, and reports the commit when there was an edit or clamping
     * changed the value. The field and the form see the committed value at
     * once, so an Enter that follows submits it.
     */
    #commit(): void {
        const clamped = this.value === null ? null : this.#clamp(this.value);
        const changed = clamped !== this.value;
        const report = this.#pending || changed;
        this.#pending = false;
        if (changed) {
            this.value = clamped;
            this.#write();
        }
        this.#userInvalid.commit();
        this.syncForm();
        if (report) this.#emit('hmi-change');
    }

    #onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Enter' || event.isComposing) return;
        this.#commit();
        submitOnEnter(this, event);
    }

    /* One step, onto the grid `min` sets, through the native field's own
       `stepUp()` and `stepDown()`; `any` has no grid, so it moves by 1. */
    #bump(direction: 1 | -1): void {
        const input = this.field;
        if (!input) return;
        input.value = this.value === null ? '' : String(this.value);
        if (this.step === 'any') {
            const base = this.value ?? this.min ?? 0;
            const places = String(base).split('.')[1]?.length ?? 0;
            const next = this.value === null ? base : base + direction;
            this.value = this.#clamp(Number(next.toFixed(places)));
        } else {
            if (direction > 0) input.stepUp();
            else input.stepDown();
            this.value = toNumber(input.value);
        }
        this.#pending = true;
        this.#emit('hmi-input');
        this.#commit();
    }

    /* The buttons don't take focus: it stays in the field, or where it was. */
    #keepFocus(event: Event): void {
        event.preventDefault();
    }

    #renderSteppers(atMin: boolean, atMax: boolean) {
        if (this.readonly) return nothing;
        const chevrons = this.steppers === 'chevrons';
        const button = (
            direction: 1 | -1,
            label: string,
            disabled: boolean,
            icon: SVGTemplateResult,
        ) => html`<button
            part=${direction > 0 ? 'increase' : 'decrease'}
            class="step"
            type="button"
            tabindex="-1"
            aria-label=${label}
            ?disabled=${this.isDisabled || disabled}
            @pointerdown=${this.#keepFocus}
            @mousedown=${this.#keepFocus}
            @click=${() => this.#bump(direction)}
        >
            <svg viewBox=${chevrons ? '0 0 12 12' : '0 0 16 16'} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                ${icon}
            </svg>
        </button>`;
        if (chevrons) {
            return html`<span class="steppers">
                ${button(1, this.increaseLabel, atMax, svg`<path d="M2.5 7.5L6 4L9.5 7.5" />`)}
                ${button(-1, this.decreaseLabel, atMin, svg`<path d="M2.5 4.5L6 8L9.5 4.5" />`)}
            </span>`;
        }
        return html`
            ${button(-1, this.decreaseLabel, atMin, svg`<path d="M3.5 8h9" />`)}
            ${button(1, this.increaseLabel, atMax, svg`<path d="M3.5 8h9M8 3.5v9" />`)}
        `;
    }

    override render() {
        const { value, min, max } = this;
        const atMin = value !== null && min !== undefined && value <= min;
        const atMax = value !== null && max !== undefined && value >= max;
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
                <input
                    id="control"
                    part="control"
                    class="control"
                    type="number"
                    value=${ifDefined(this.#stepBase)}
                    min=${ifDefined(min)}
                    max=${ifDefined(max)}
                    step=${this.step}
                    placeholder=${ifDefined(this.placeholder)}
                    enterkeyhint=${ifDefined(this.enterkeyhint)}
                    ?readonly=${this.readonly}
                    ?required=${this.required}
                    ?disabled=${this.isDisabled}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    @input=${this.#onInput}
                    @change=${this.#commit}
                    @blur=${this.#commit}
                    @keydown=${this.#onKeydown}
                />
                ${this.#renderSteppers(atMin, atMax)}
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-number-input': HmiNumberInput;
    }
}
