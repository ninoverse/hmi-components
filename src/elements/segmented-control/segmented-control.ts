import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './segmented-control.styles.js';

export type SegmentedControlSize = 'small' | 'medium' | 'large';

/** One segment of a segmented control. */
export interface SegmentedControlOption {
    /** The value the control takes, and submits, when this segment is chosen. */
    value: string;
    /** The visible label: plain text, or the fallback of the `label-<value>` slot. */
    label: string;
    /** This segment cannot be chosen. @default false */
    disabled?: boolean;
}

/** Detail of `hmi-change`: the value the control now holds. */
export interface SegmentedControlChangeDetail {
    value: string;
}

/**
 * Single-select control that shows its options as adjacent segments, built
 * from an `options` array, a property only, set from a script. Each segment is
 * a native radio, so the browser runs the group as it runs native radios: one
 * tab stop, on the chosen segment unless it is disabled, else on the first
 * enabled one; the arrow keys move between the enabled segments, wrapping, and
 * choose the one they reach, with Left and Right swapped in right-to-left text
 * and Alt, Ctrl and Meta combinations left to the browser. Focus given to the
 * control, by `focus()`, a label or a failed submit, goes to that same segment.
 *
 * A native form control: it submits `name=value` for the chosen segment, and
 * nothing while none is chosen or while `value` matches no option;
 * `form.reset()` restores `default-value`; `required` makes an empty choice
 * invalid, with the browser's own message, and a non-empty `error` makes it
 * invalid with that message. After a failed submit it draws and reads as
 * invalid, matching `:state(user-invalid)`, until the user chooses or the form
 * resets.
 *
 * `hmi-change` fires with `{ value }` when the user chooses a different
 * segment, never for `value` set from code. The element owns its value: to
 * veto a choice, set `value` back from a listener.
 *
 * A segment's `label` is text. For richer content, slot an element named
 * `label-<value>`; slot one named `icon-<value>` for a leading icon, which
 * follows the text size. In a tight row the segments give up their side
 * padding first, then wrap their labels, so the control stays inside its
 * container.
 *
 * The control is named by `label`, which carries the required `*`, or as a
 * native field is: by a host `aria-label` or `aria-labelledby`, which win over
 * `label`, or by a `<label for>` or a wrapping `<label>`; a host
 * `aria-describedby` or `aria-description` describes it. In forced colours the
 * chosen segment draws in `Highlight`, a disabled one in `GrayText`.
 *
 * @tag hmi-segmented-control
 * @slot label-<value> - Rich label for the segment with that value.
 * @slot icon-<value> - Leading icon for the segment with that value.
 * @fires {CustomEvent<SegmentedControlChangeDetail>} hmi-change - The user chose a different segment.
 * @csspart base - The track: the row of segments.
 * @csspart segment - One segment.
 * @csspart icon - A segment's icon.
 * @csspart segment-label - A segment's label.
 * @csspart label - The group label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-segmented-control name="view" label="View" value="list"></hmi-segmented-control>
 * <script>
 *   document.querySelector('hmi-segmented-control').options = [
 *     { value: 'list', label: 'List' },
 *     { value: 'board', label: 'Board' },
 *   ];
 * </script>
 */
@customElement('hmi-segmented-control')
export class HmiSegmentedControl extends HmiFormField {
    static override styles = [
        baseStyles,
        formStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected readonly formKind: FormKind = 'text';

    /** The segments. A property only: set it from a script. @default [] */
    @property({ type: Array, attribute: false })
    accessor options: SegmentedControlOption[] = [];

    /** The chosen segment's value, or `''` for none. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** Segment size. @default 'medium' */
    @property({ reflect: true }) accessor size: SegmentedControlSize = 'medium';

    /** Stretch the segments to fill the width. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'full-width' })
    accessor fullWidth = false;

    #initialValue = '';

    /* Whether the last render drew the control invalid. */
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
        () => this.#inputs.find((input) => !input.validity.valid) ?? null,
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

    get #inputs(): HTMLInputElement[] {
        return Array.from(
            this.shadowRoot?.querySelectorAll<HTMLInputElement>('.input') ?? [],
        );
    }

    /** The radio the keyboard reaches first: the chosen one if enabled, else the first enabled. */
    get #tabStop(): HTMLInputElement | undefined {
        const enabled = this.#inputs.filter((input) => !input.disabled);
        return enabled.find((input) => input.checked) ?? enabled[0];
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    /** The chosen value, when an option has it: a value no option shows submits nothing. */
    protected get formValue(): string | null {
        return this.options.some((option) => option.value === this.value)
            ? this.value
            : null;
    }

    /** The radio the keyboard reaches first, which validates the choice and takes focus from `reportValidity()`. */
    protected get control(): HTMLInputElement | null {
        return this.#tabStop ?? this.#inputs[0] ?? null;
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
        // The radios show the value, whatever the user last clicked.
        for (const input of this.#inputs)
            input.checked = input.value === this.value;
        super.updated(changed);
        /* Focus delegated to the control, from focus(), a label or a failed
           submit, goes to the radio the keyboard reaches first, not the first
           radio: the browser's autofocus delegate. Set after the radios are
           in the page, never in the template, so it is no page autofocus. */
        const stop = this.#tabStop;
        for (const input of this.#inputs)
            input.toggleAttribute('autofocus', input === stop);
        // A choice that makes the control valid draws it valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
    }

    #onChange(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (!input.checked) return;
        this.value = input.value;
        this.#userInvalid.commit();
        emit<SegmentedControlChangeDetail>(this, 'hmi-change', {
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

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const classes = ['base', `size-${this.size}`];
        if (this.fullWidth) classes.push('full-width');
        if (this.isDisabled) classes.push('disabled');
        if (this.invalid) classes.push('invalid');
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classes.join(' ')}
                role="radiogroup"
                aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                aria-description=${this.#aria.aria('aria-description')}
                aria-invalid=${ifDefined(this.invalid)}
                aria-required=${ifDefined(this.required ? 'true' : undefined)}
                @change=${this.#onChange}
            >
                ${this.options.map((option) => {
                    const checked = option.value === this.value;
                    return html`<label part="segment" class="segment"
                        ><input
                            class="input visually-hidden"
                            type="radio"
                            name="segment"
                            value=${option.value}
                            ?checked=${checked}
                            ?required=${this.required}
                            ?disabled=${this.isDisabled || option.disabled}
                        /><span part="icon" class="icon" aria-hidden="true" hidden
                            ><slot
                                name=${`icon-${option.value}`}
                                @slotchange=${(e: Event) => {
                                    const slot = e.target as HTMLSlotElement;
                                    (slot.parentElement as HTMLElement).hidden =
                                        slot.assignedNodes().length === 0;
                                }}
                            ></slot
                        ></span>
                        <span part="segment-label" class="segment-label"
                            ><slot name=${`label-${option.value}`}>${option.label}</slot></span
                        ></label
                    >`;
                })}
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-segmented-control': HmiSegmentedControl;
    }
}
