import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import type { HmiRadio } from '../radio/radio.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import '../radio/radio.js';
import { styles } from './radio-group.styles.js';

/** One choice of a radio group. */
export interface RadioOption {
    /** The value the group takes, and submits, when this option is chosen. */
    value: string;
    /** The visible label: plain text, or the fallback of the `label-<value>` slot. */
    label: string;
    /** This option cannot be chosen. @default false */
    disabled?: boolean;
    /** Helper text under this option's label, which describes it. */
    hint?: string;
}

/** Detail of `hmi-change`: the value the group now holds. */
export interface RadioGroupChangeDetail {
    value: string;
}

/**
 * A group of mutually exclusive radios built from an `options` array, a
 * property only, set from a script. A native form control: it submits
 * `name=value` for the chosen option, and nothing while none is chosen or while
 * `value` matches no option; `form.reset()` restores `default-value`; `required`
 * makes an empty choice invalid, and a non-empty `error` makes the group
 * invalid with that message.
 *
 * `hmi-change` fires with `{ value }` when the user chooses an option, never for
 * `value` set from code. The element owns its value: to veto a choice, set
 * `value` back from a listener. The options draw as `hmi-radio`s and keep one
 * tab stop, on the chosen option unless it is disabled, else on the first
 * enabled one; the arrow keys move between the options and choose them, Left
 * and Right swapped in right-to-left text. Focus given to the group, by
 * `focus()`, a label or a failed submit, goes to that same option.
 *
 * `orientation="horizontal"` lays the options out in a row that wraps. An
 * option's `label` is text and its `hint` a line under it, which describes it;
 * for richer content, slot an element named `label-<value>`, which replaces the
 * label's text.
 *
 * The group is named by `label`, which carries the required `*`, or as a native
 * field is: by a host `aria-label` or `aria-labelledby`, which win over
 * `label`, or by a `<label for>` or a wrapping `<label>`; a host
 * `aria-describedby` or `aria-description` describes it. After a failed submit
 * it draws and reads as invalid, matching `:state(user-invalid)`, until the user
 * chooses or the form resets; while invalid, by `error` too, its enabled
 * options' circles take the error colour. In forced colours the options keep
 * the radio's system colours.
 *
 * @tag hmi-radio-group
 * @slot label-<value> - Rich label for the option with that value.
 * @fires {CustomEvent<RadioGroupChangeDetail>} hmi-change - The user chose an option.
 * @csspart base - The group of radios.
 * @csspart radio - One radio.
 * @csspart box - A radio's circle.
 * @csspart option-label - A radio's label.
 * @csspart option-hint - A radio's hint.
 * @csspart label - The group label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-radio-group name="plan" label="Plan" value="free"></hmi-radio-group>
 * <script>
 *   document.querySelector('hmi-radio-group').options = [
 *     { value: 'free', label: 'Free', hint: 'Up to 3 projects.' },
 *     { value: 'pro', label: 'Pro' },
 *   ];
 * </script>
 */
@customElement('hmi-radio-group')
export class HmiRadioGroup extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected readonly formKind: FormKind = 'text';

    /** The choices. A property only: set it from a script. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: RadioOption[] = [];

    /** Lays the options out in a column, or in a row that wraps. @default 'vertical' */
    @property({ reflect: true }) accessor orientation:
        | 'vertical'
        | 'horizontal' = 'vertical';

    /** The chosen option's value, or `''` for none. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    #initialValue = '';

    /* Whether the last render drew the group invalid. */
    #drawnInvalid: 'true' | undefined;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('[part~="base"]'),
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#ownLabels,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.#radios.find((radio) => !radio.validity.valid) ?? null,
        () => Boolean(this.invalid),
    );

    /* The visible label names the group, unless the host's own ARIA does;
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

    /** The option the keyboard reaches first: the chosen one if enabled, else the first enabled. */
    get #tabStop(): RadioOption | undefined {
        if (this.isDisabled) return undefined;
        const enabled = this.options.filter((option) => !option.disabled);
        return (
            enabled.find((option) => option.value === this.value) ?? enabled[0]
        );
    }

    get #tabStopRadio(): HmiRadio | undefined {
        const stop = this.#tabStop;
        return stop && this.#radios.find((radio) => radio.value === stop.value);
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    get #radios(): HmiRadio[] {
        return Array.from(
            this.shadowRoot?.querySelectorAll<HmiRadio>('hmi-radio') ?? [],
        );
    }

    /** The chosen value, when an option has it: a value no option shows submits nothing. */
    protected get formValue(): string | null {
        return this.options.some((option) => option.value === this.value)
            ? this.value
            : null;
    }

    /** The radio the keyboard reaches first, so `reportValidity()` focuses it. */
    protected get control(): HmiRadio | null {
        return this.#tabStopRadio ?? this.#radios[0] ?? null;
    }

    /** Reports the chosen value, and a missing choice with the radio's own message, anchored on that radio. */
    protected override syncForm(): void {
        super.syncForm();
        if (this.hasError) {
            this.internals.setValidity(
                { customError: true },
                this.error,
                this.control ?? undefined,
            );
            return;
        }
        const missing = this.#radios.find((radio) => !radio.validity.valid);
        if (missing?.validationMessage) {
            this.internals.setValidity(
                { valueMissing: true },
                missing.validationMessage,
                this.control ?? missing,
            );
        } else {
            this.internals.setValidity({});
        }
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

    override updated(changed: Map<PropertyKey, unknown>): void {
        super.updated(changed);
        /* Focus delegated to the group, from focus(), a label or a failed
           submit, goes to the radio the keyboard reaches first, not the first
           radio: the browser's autofocus delegate. Set after the radios are
           in the page, never in the template, so it is no page autofocus. */
        const stop = this.#tabStopRadio;
        for (const radio of this.#radios)
            radio.toggleAttribute('autofocus', radio === stop);
        // The radios validate after this render: report again once they have.
        const radios = this.#radios;
        void Promise.all(radios.map((radio) => radio.updateComplete)).then(
            () => {
                this.syncForm();
                // A choice that makes the group valid draws it valid again.
                if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
            },
        );
    }

    #onChange(event: Event): void {
        // The inner radio's own event must not reach the page: it is composed.
        event.stopPropagation();
        const radio = event.target as HmiRadio;
        if (!radio.checked) return;
        this.value = radio.value;
        this.#userInvalid.commit();
        emit<RadioGroupChangeDetail>(this, 'hmi-change', {
            value: this.value,
        });
    }

    /** The label names the group. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<div id="label" part="label" class="label"
                  >${this.label}${
                      this.required
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</div
              >`
            : nothing;
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class="base"
                role="radiogroup"
                aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                aria-description=${this.#aria.aria('aria-description')}
                aria-orientation=${this.orientation}
                aria-invalid=${ifDefined(this.invalid)}
                aria-required=${ifDefined(this.required ? 'true' : undefined)}
                @hmi-change=${this.#onChange}
            >
                ${this.options.map(
                    (option) => html`<hmi-radio
                        part="radio"
                        exportparts="box, label: option-label, hint: option-hint"
                        name="option"
                        .value=${option.value}
                        .checked=${live(option.value === this.value)}
                        hint=${option.hint ?? ''}
                        ?required=${this.required}
                        ?disabled=${this.isDisabled || option.disabled}
                        ><slot name=${`label-${option.value}`}>${option.label}</slot></hmi-radio
                    >`,
                )}
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-radio-group': HmiRadioGroup;
    }
}
