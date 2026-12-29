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
import type { HmiCheckbox } from '../checkbox/checkbox.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
    type ValidatableControl,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import '../checkbox/checkbox.js';
import { styles } from './checkbox-group.styles.js';

/** One choice of a checkbox group. */
export interface CheckboxOption {
    /** The value the group holds, and submits, while this option is ticked. */
    value: string;
    /** The visible label: plain text, or the fallback of the `label-<value>` slot. */
    label: string;
    /** This option cannot be ticked or unticked. @default false */
    disabled?: boolean;
    /** Helper text under this option's label, which describes it. */
    hint?: string;
}

/** Detail of `hmi-change`: the values the group now holds. */
export interface CheckboxGroupChangeDetail {
    value: string[];
}

/* A rule the ticked options break, as the validity flag and its message. */
type Broken = {
    flag: 'valueMissing' | 'rangeUnderflow' | 'rangeOverflow';
    message: string;
};

/* A count attribute: a whole number above 0, else no rule. */
const count = (n: number | null | undefined): number =>
    Number.isFinite(n) && (n as number) > 0 ? Math.floor(n as number) : 0;

/**
 * A set of checkboxes under one label, hint and error, built from an `options`
 * array, a property only, set from a script. A native form control: it
 * submits one `name=value` entry for each ticked option, in the options'
 * order, and nothing while none is ticked; a disabled option, as a native
 * disabled checkbox, submits nothing and counts toward no rule.
 * `form.reset()` restores `default-value`.
 *
 * `value` is the list of ticked values, a property only. A value no option has
 * stays in it, ticks nothing and submits nothing, until an option has it.
 * `hmi-change` fires with `{ value }` each time the user ticks or unticks a
 * box, never for `value` set from code. The element owns its value: to veto a
 * change, set `value` back from a listener. Each box is its own Tab stop, and
 * Space ticks it, as on native checkboxes.
 *
 * The rules: `min`, at least that many ticked, and `max`, at most that many;
 * `required` alone means at least one. A broken rule makes the group invalid
 * with `min-message` or `max-message`, where `{min}` and `{max}` stand for the
 * numbers. It shows, as the error, once the user leaves the group after a
 * change, as soon as a tick goes over `max`, or after a failed submit; it then
 * follows the boxes until the form resets. A non-empty `error` makes the group
 * invalid with that message, and wins over the rules. While invalid, the
 * group's enabled boxes take the error colour, and the host matches
 * `:state(user-invalid)`. In forced colours they keep the checkbox's system
 * colours.
 *
 * `select-all` adds a box above the options that ticks every enabled option,
 * or clears them once all are ticked, and shows a dash while only some are;
 * its value is its label, "Select all" when empty. It never shows with `max`.
 *
 * `orientation="horizontal"` lays the options out in a row that wraps. An
 * option's `label` is text and its `hint` a line under it, which describes it;
 * for richer content, slot an element named `label-<value>`, which replaces the
 * label's text.
 *
 * The group is named by `label`, which carries the required `*` when a rule
 * asks for at least one, or as a native field is: by a host `aria-label` or
 * `aria-labelledby`, which win over `label`, or by a `<label for>` or a
 * wrapping `<label>`; the hint or error, then a host `aria-describedby` or
 * `aria-description`, describe it.
 *
 * @tag hmi-checkbox-group
 * @slot label-<value> - Rich label for the option with that value.
 * @fires {CustomEvent<CheckboxGroupChangeDetail>} hmi-change - The user ticked or unticked a box.
 * @csspart base - The group of checkboxes.
 * @csspart select-all - The "Select all" checkbox.
 * @csspart checkbox - One option's checkbox.
 * @csspart box - A checkbox's box.
 * @csspart option-label - An option's label.
 * @csspart option-hint - An option's hint.
 * @csspart label - The group label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-checkbox-group name="notify" label="Notify me by" min="1"></hmi-checkbox-group>
 * <script>
 *   const group = document.querySelector('hmi-checkbox-group');
 *   group.options = [
 *     { value: 'email', label: 'Email' },
 *     { value: 'sms', label: 'Text message' },
 *   ];
 *   group.value = ['email'];
 * </script>
 */
@customElement('hmi-checkbox-group')
export class HmiCheckboxGroup extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected readonly formKind: FormKind = 'text';

    /** The choices. A property only: set it from a script. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: readonly CheckboxOption[] = [];

    /** Lays the options out in a column, or in a row that wraps. @default 'vertical' */
    @property({ reflect: true }) accessor orientation:
        | 'vertical'
        | 'horizontal' = 'vertical';

    /** The ticked options' values, in the options' order. A property only. @default [] */
    @property({ type: Array, attribute: false })
    accessor value: readonly string[] = [];

    /** Initial value, and what `form.reset()` restores. A property only; defaults to the value at first render. */
    @property({ type: Array, attribute: false })
    accessor defaultValue: readonly string[] | undefined;

    /** At least this many options must be ticked; 0 sets no minimum. @default 0 */
    @property({ type: Number }) accessor min = 0;

    /** At most this many options may be ticked; 0 sets no maximum. @default 0 */
    @property({ type: Number }) accessor max = 0;

    /** The error shown while fewer than the minimum are ticked; `{min}` is the number. @default 'Choose at least {min}.' */
    @property({ attribute: 'min-message' }) accessor minMessage =
        'Choose at least {min}.';

    /** The error shown while more than `max` are ticked; `{max}` is the number. @default 'Choose at most {max}.' */
    @property({ attribute: 'max-message' }) accessor maxMessage =
        'Choose at most {max}.';

    /** The label of a "Select all" box above the options, shown while set; empty is "Select all". Never shown with `max`. */
    @property({ attribute: 'select-all' }) accessor selectAll:
        | string
        | null
        | undefined;

    #initialValue: readonly string[] = [];

    /* The user changed the value since the last reset. */
    #dirty = false;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('[part~="base"]'),
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#ownLabels,
        }),
    );

    /* The rules, not `error`, decide whether the user has seen them fail. */
    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => ({ validity: { valid: !this.#broken } as ValidityState }),
        () => Boolean(this.invalid),
    );

    constructor() {
        super();
        /* Leaving the group after a change shows a broken rule. */
        this.addEventListener('focusout', (event) => {
            const next = event.relatedTarget as Node | null;
            if (next && (next === this || this.contains(next))) return;
            if (this.#dirty) this.#userInvalid.commit();
        });
    }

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

    get #values(): readonly string[] {
        return Array.isArray(this.value) ? this.value : [];
    }

    get #enabled(): readonly CheckboxOption[] {
        return this.options.filter((option) => !option.disabled);
    }

    /** The ticked enabled options' values, in the options' order: what submits and counts. */
    get #picked(): string[] {
        const values = new Set(this.#values);
        return this.#enabled
            .filter((option) => values.has(option.value))
            .map((option) => option.value);
    }

    /* At least one when required, else `min`. */
    get #minimum(): number {
        return Math.max(count(this.min), this.required ? 1 : 0);
    }

    get #broken(): Broken | undefined {
        if (this.isDisabled) return undefined;
        const n = this.#picked.length;
        const minimum = this.#minimum;
        const maximum = count(this.max);
        if (n < minimum) {
            return {
                flag:
                    n === 0 && this.required
                        ? 'valueMissing'
                        : 'rangeUnderflow',
                message: (this.minMessage ?? '').replaceAll(
                    '{min}',
                    String(minimum),
                ),
            };
        }
        if (maximum && n > maximum) {
            return {
                flag: 'rangeOverflow',
                message: (this.maxMessage ?? '').replaceAll(
                    '{max}',
                    String(maximum),
                ),
            };
        }
        return undefined;
    }

    /* The error shown: `error`, else a broken rule the user has seen fail. */
    get #shownError(): string {
        if (this.hasError) return this.error;
        return this.#userInvalid.failing ? (this.#broken?.message ?? '') : '';
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected override get describedBy(): string | undefined {
        if (this.#shownError.trim()) return 'error';
        return this.hint ? 'hint' : undefined;
    }

    get #boxes(): HmiCheckbox[] {
        return Array.from(
            this.shadowRoot?.querySelectorAll<HmiCheckbox>(
                'hmi-checkbox[part~="checkbox"]',
            ) ?? [],
        );
    }

    /** One entry per ticked enabled option, under the group's name. */
    protected get formValue(): FormData | null {
        const picked = this.#picked;
        if (!this.name || picked.length === 0) return null;
        const data = new FormData();
        for (const value of picked) data.append(this.name, value);
        return data;
    }

    /** The first enabled box, so `reportValidity()` focuses it. */
    protected get control(): ValidatableControl | null {
        const enabled = new Set(this.#enabled.map((option) => option.value));
        return this.#boxes.find((box) => enabled.has(box.value)) ?? null;
    }

    /** Reports the ticked values, and `error` or a broken rule, anchored on the first enabled box. */
    protected override syncForm(): void {
        this.internals.setFormValue(this.formValue);
        const anchor = this.control ?? undefined;
        const broken = this.#broken;
        if (this.hasError) {
            this.internals.setValidity(
                { customError: true },
                this.error,
                anchor,
            );
        } else if (broken) {
            this.internals.setValidity(
                { [broken.flag]: true },
                broken.message || ' ',
                anchor,
            );
        } else {
            this.internals.setValidity({});
        }
    }

    protected resetFormValue(): void {
        this.value = [...(this.defaultValue ?? this.#initialValue)];
        this.#dirty = false;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (state instanceof FormData) {
            this.value = state
                .getAll(this.name)
                .filter((value): value is string => typeof value === 'string');
        } else if (typeof state === 'string') {
            this.value = [state];
        } else if (state === null) {
            this.value = [];
        }
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.#values.length === 0) {
                this.value = [...this.defaultValue];
            }
            this.#initialValue = [...this.#values];
        }
        super.willUpdate(changed);
    }

    /* The options' values in the options' order, then the values no option has, as they were. */
    #ordered(values: Set<string>): string[] {
        const known = this.options
            .map((option) => option.value)
            .filter((value) => values.has(value));
        const shown = new Set(this.options.map((option) => option.value));
        return [
            ...known,
            ...this.#values.filter(
                (value) => !shown.has(value) && values.has(value),
            ),
        ];
    }

    #commit(values: Set<string>): void {
        this.value = this.#ordered(values);
        this.#dirty = true;
        // Going over the maximum shows at once; a minimum waits for the user to leave.
        const maximum = count(this.max);
        if (maximum && this.#picked.length > maximum)
            this.#userInvalid.commit();
        emit<CheckboxGroupChangeDetail>(this, 'hmi-change', {
            value: [...this.value],
        });
    }

    #onOptionChange(event: Event): void {
        // The inner checkbox's own event must not reach the page: it is composed.
        event.stopPropagation();
        const box = event.target as HmiCheckbox;
        const values = new Set(this.#values);
        if (box.checked) values.add(box.value);
        else values.delete(box.value);
        this.#commit(values);
    }

    #onSelectAllChange(event: Event): void {
        event.stopPropagation();
        const values = new Set(this.#values);
        const all = this.#allTicked;
        for (const option of this.#enabled) {
            if (all) values.delete(option.value);
            else values.add(option.value);
        }
        this.#commit(values);
    }

    get #allTicked(): boolean {
        const enabled = this.#enabled;
        return enabled.length > 0 && this.#picked.length === enabled.length;
    }

    /** The label names the group. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<div id="label" part="label" class="label"
                  >${this.label}${
                      this.#minimum > 0
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</div
              >`
            : nothing;
    }

    /** The error shown, as an alert, or, without one, the hint. */
    protected override renderMessage(): TemplateResult | typeof nothing {
        const error = this.#shownError;
        if (error.trim()) {
            return html`<div id="error" part="error" class="message error" role="alert">
                ${error}
            </div>`;
        }
        return this.hint
            ? html`<div id="hint" part="hint" class="message hint">${this.hint}</div>`
            : nothing;
    }

    #renderSelectAll(): TemplateResult | typeof nothing {
        if (
            this.selectAll === null ||
            this.selectAll === undefined ||
            count(this.max)
        )
            return nothing;
        const all = this.#allTicked;
        const values = new Set(this.#values);
        const some = this.options.some((option) => values.has(option.value));
        return html`<hmi-checkbox
            part="select-all"
            class="select-all"
            exportparts="box"
            .checked=${live(all)}
            .indeterminate=${live(!all && some)}
            ?disabled=${this.isDisabled || this.#enabled.length === 0}
            @hmi-change=${this.#onSelectAllChange}
            >${this.selectAll.trim() || 'Select all'}</hmi-checkbox
        >`;
    }

    override render() {
        const values = new Set(this.#values);
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class="base"
                role="group"
                aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                aria-description=${this.#aria.aria('aria-description')}
                aria-invalid=${ifDefined(this.invalid)}
            >
                ${this.#renderSelectAll()}
                <div class="options">
                    ${this.options.map(
                        (option) => html`<hmi-checkbox
                            part="checkbox"
                            exportparts="box, label: option-label, hint: option-hint"
                            .value=${option.value}
                            .checked=${live(values.has(option.value))}
                            hint=${option.hint ?? ''}
                            ?disabled=${this.isDisabled || option.disabled}
                            @hmi-change=${this.#onOptionChange}
                            ><slot name=${`label-${option.value}`}>${option.label}</slot></hmi-checkbox
                        >`,
                    )}
                </div>
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-checkbox-group': HmiCheckboxGroup;
    }
}
