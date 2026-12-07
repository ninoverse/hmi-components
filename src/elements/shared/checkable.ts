import { html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from './aria.js';
import { readSlots } from './dom.js';
import { emit } from './events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from './form.js';

/** Detail of `hmi-change` on a checkable control: its new state. */
export interface CheckedDetail {
    checked: boolean;
}

/**
 * Base class of the checkable controls (checkbox, switch, radio): a native
 * `<input type="checkbox">` clipped out of sight inside a `<label>`, so a click
 * anywhere toggles it and the control keeps the browser's keyboard, focus and
 * accessibility behaviour. A subclass renders the indicator.
 *
 * A checked control submits `name=value` (`value` defaults to `'on'`), an
 * unchecked one submits nothing. `form.reset()` restores `default-checked` (or
 * the state at first render). `required` makes the unchecked state invalid.
 * `hmi-change` fires on every toggle with `{ checked }`. The element owns its
 * state: to veto a toggle, set `checked` back from a listener.
 *
 * The inline text is `label`, or the default slot for richer content; `hint`
 * and `error` render below. The control is named and described as a native
 * one: by host `aria-label`, `aria-labelledby`, `aria-describedby` and
 * `aria-description`, a `<label for>` or a wrapping `<label>`; a click on the
 * host toggles it. It draws as invalid after a failed submit or a user's
 * toggle, matching `:state(user-invalid)`, and Enter submits its form.
 *
 * @slot - Rich label content, instead of the `label` text.
 * @fires {CustomEvent<CheckedDetail>} hmi-change - The state was toggled.
 */
export abstract class HmiCheckable extends HmiFormField {
    /* The submitted value is a string, or null while unchecked. */
    protected readonly formKind: FormKind = 'text';

    /** Whether the control is on. The attribute is the initial state. @default false */
    @property({ type: Boolean, reflect: true }) accessor checked = false;

    /** Initial state, and what `form.reset()` restores. Defaults to the state at first render. */
    @property({ type: Boolean, attribute: 'default-checked' })
    accessor defaultChecked: boolean | undefined;

    /** The string submitted with the form while checked. @default 'on' */
    @property() accessor value = 'on';

    @state() private accessor hasSlottedLabel = false;

    @query('input') protected accessor input!: HTMLInputElement | null;

    #initialChecked = false;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.input,
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.input,
        () => Boolean(this.invalid),
    );

    constructor() {
        super();
        /* A click on the host itself, from a <label> naming it or from
           click(), toggles the control, as a native checkbox's does. A click
           inside the shadow root already reaches the input. */
        this.addEventListener('click', (event) => {
            if (event.composedPath()[0] !== this || this.isDisabled) return;
            this.input?.click();
        });
    }

    protected get formValue(): string | null {
        return this.checked ? this.value : null;
    }

    protected get control(): HTMLInputElement | null {
        return this.input;
    }

    protected resetFormValue(): void {
        this.checked = this.defaultChecked ?? this.#initialChecked;
        this.#userInvalid.reset();
    }

    /* Invalid with an error, or once the browser's rules failed where the
       user saw it, after a submit or a toggle. */
    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.checked = true;
        else if (state === null) this.checked = false;
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultChecked !== undefined && !this.checked) {
                this.checked = this.defaultChecked;
            }
            this.#initialChecked = this.checked;
        }
        /* The input's validity is read while rendering, for aria-invalid: a
           radio's `required` follows its group, so it is set first. */
        if (this.input) this.input.required = this.inputRequired;
        super.willUpdate(changed);
    }

    /* The native input is named so that, as a radio, it validates `required`: the
       browser has no group for a nameless radio. It is in its own shadow root, so
       it never groups with another input. */

    /** The native input's type: a radio overrides it. */
    protected get inputType(): 'checkbox' | 'radio' {
        return 'checkbox';
    }

    /** The native input's `role`, `undefined` for its own. A switch is `switch`. */
    protected get inputRole(): 'switch' | undefined {
        return undefined;
    }

    /** Whether a required control draws the `*` after its label. A radio leaves it to its group. */
    protected override get marksRequired(): boolean {
        return true;
    }

    /** Whether the native input is `required`. A radio asks its group. */
    protected get inputRequired(): boolean {
        return this.required;
    }

    /** The native input's `tabindex`, `undefined` for the default. A radio keeps one tab stop per group. */
    protected get inputTabindex(): number | undefined {
        return undefined;
    }

    /** Position in a set of alternatives, for `aria-posinset` and `aria-setsize`. A radio supplies it. */
    protected get setInfo(): { position: number; size: number } | undefined {
        return undefined;
    }

    /** Called for each `keydown` on the native input. A radio moves between its group's members. */
    protected onInputKeydown(_event: KeyboardEvent): void {}

    /** Called on a user's toggle, before `hmi-change`. A checkbox clears its mixed state. */
    protected onToggle(): void {}

    #onKeydown(event: KeyboardEvent): void {
        this.onInputKeydown(event);
        /* Enter submits the form, as on a native checkbox or radio. */
        submitOnEnter(this, event);
    }

    /** The indicator drawn after the input: a box, a track. It must not take pointer events of its own. */
    protected abstract renderIndicator(): TemplateResult;

    #onChange(event: Event): void {
        this.checked = (event.target as HTMLInputElement).checked;
        this.onToggle();
        this.#userInvalid.commit();
        emit<CheckedDetail>(this, 'hmi-change', { checked: this.checked });
    }

    #onSlotChange(event: Event): void {
        this.hasSlottedLabel = (event.target as HTMLSlotElement)
            .assignedNodes({ flatten: true })
            .some(
                (node) =>
                    node.nodeType === Node.ELEMENT_NODE ||
                    (node.textContent ?? '').trim() !== '',
            );
    }

    /** The label sits inline beside the indicator, not above the control. */
    protected override renderLabel(): typeof nothing {
        return nothing;
    }

    /* The input's state is set here, on every update, as live() would: a
       property binding would reach the server, which writes it as the
       attribute checked="false", and draws an unchecked control as checked.
       The ?checked attribute covers the server and the first paint. */
    override updated(changed: PropertyValues<this>): void {
        if (this.input) this.input.checked = this.checked;
        super.updated(changed);
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        const set = this.setInfo;
        return html`
            <label part="base" class=${this.isDisabled ? 'base disabled' : 'base'}>
                <input
                    id="control"
                    name="control"
                    class="input visually-hidden"
                    type=${this.inputType}
                    role=${ifDefined(this.inputRole)}
                    ?checked=${this.checked}
                    tabindex=${ifDefined(this.inputTabindex)}
                    aria-posinset=${ifDefined(set?.position)}
                    aria-setsize=${ifDefined(set?.size)}
                    ?required=${this.inputRequired}
                    ?disabled=${this.isDisabled}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    @change=${this.#onChange}
                    @keydown=${this.#onKeydown}
                />
                ${this.renderIndicator()}
                <span part="label" class="label" ?hidden=${!this.label && !this.hasSlottedLabel}
                    ><slot @slotchange=${this.#onSlotChange}>${this.label}</slot>${
                        this.required && this.marksRequired
                            ? html`<span class="required" aria-hidden="true">*</span>`
                            : nothing
                    }</span
                >
            </label>
            ${this.renderMessage()}
        `;
    }
}
