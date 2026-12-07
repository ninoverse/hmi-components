import {
    html,
    isServer,
    LitElement,
    nothing,
    type ReactiveController,
    type ReactiveControllerHost,
    type TemplateResult,
} from 'lit';
import { property } from 'lit/decorators.js';

/** How a control's value maps to the value it submits with a form. */
export type FormKind = 'text' | 'numeric' | 'checkable';

/**
 * The value a control reports to its form, as a string or `null` for "submit
 * nothing". Ported from the r2wc layer in `src/web-components.ts`: a checkable
 * control submits its `value` attribute (or `'on'`) while checked, an object
 * submits as JSON, and everything else as its string form.
 */
export function coerceFormValue(
    kind: FormKind,
    value: unknown,
    host: HTMLElement,
): string | null {
    if (kind === 'checkable') {
        return value ? (host.getAttribute('value') ?? 'on') : null;
    }
    if (value === null || value === undefined) return null;
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

/** A native control whose constraint validation the element mirrors. */
export interface ValidatableControl extends HTMLElement {
    readonly validity: ValidityState;
    readonly validationMessage: string;
}

/**
 * Keeps a form-associated element's validity in step with its inner control.
 * The browser's own rules and messages (`required`, `type="email"`, `pattern`,
 * `minlength`…) come from the native `control`, anchored there so
 * `reportValidity()` focuses it. A non-empty `error` overrides that with a
 * custom error carrying the consumer's text.
 */
export function syncValidity(
    internals: ElementInternals,
    control: ValidatableControl | null,
    error: string,
): void {
    if (error) {
        internals.setValidity(
            { customError: true },
            error,
            control ?? undefined,
        );
    } else if (
        control &&
        !control.validity.valid &&
        control.validationMessage
    ) {
        // A control that has left the document reports a flag but no message.
        internals.setValidity(
            control.validity,
            control.validationMessage,
            control,
        );
    } else {
        internals.setValidity({});
    }
}

/**
 * A text field's `:user-invalid`, which the host can't match itself: once the
 * browser's own rules fail after a submit or a validity check (`invalid`), or
 * on a committed value (`commit()`), the field draws as invalid while they
 * still fail, until `reset()`. After each update the host matches
 * `:state(user-invalid)` while `drawsInvalid()` holds, `error` included.
 */
export class UserInvalidController implements ReactiveController {
    readonly #host: ReactiveControllerHost & HTMLElement;
    readonly #internals: ElementInternals;
    readonly #control: () => Pick<ValidatableControl, 'validity'> | null;
    readonly #drawsInvalid: () => boolean;
    #failed = false;

    constructor(
        host: ReactiveControllerHost & HTMLElement,
        internals: ElementInternals,
        control: () => Pick<ValidatableControl, 'validity'> | null,
        drawsInvalid: () => boolean,
    ) {
        this.#host = host;
        this.#internals = internals;
        this.#control = control;
        this.#drawsInvalid = drawsInvalid;
        host.addController(this);
    }

    /** Whether the browser's rules failed where the user can see it, and still fail. */
    get failing(): boolean {
        return this.#failed && !(this.#control()?.validity.valid ?? true);
    }

    /** The user committed the value: it draws as invalid if the rules fail. */
    commit(): void {
        this.#failed = !(this.#control()?.validity.valid ?? true);
        this.#host.requestUpdate();
    }

    /** The form reset: the field no longer draws as invalid. */
    reset(): void {
        this.#failed = false;
        this.#host.requestUpdate();
    }

    #onInvalid = (): void => {
        this.#failed = true;
        this.#host.requestUpdate();
    };

    hostConnected(): void {
        if (isServer) return;
        this.#host.addEventListener('invalid', this.#onInvalid);
    }

    hostDisconnected(): void {
        this.#host.removeEventListener('invalid', this.#onInvalid);
    }

    hostUpdated(): void {
        /* A browser without custom states still draws and reads it. */
        const states = this.#internals.states as CustomStateSet | undefined;
        if (this.#drawsInvalid()) states?.add('user-invalid');
        else states?.delete('user-invalid');
    }
}

/**
 * The text a `<label>` around `host` gives its control, as a native field's
 * label does: the label's text without the host's. In a shown label, a hidden
 * part is left out; an element's `aria-label`, or an image's `alt`, stands
 * for its content.
 */
function labelText(label: Element, host: Element): string {
    const shown = label.checkVisibility({ visibilityProperty: true });
    const text = (node: Node): string => {
        if (node === host) return '';
        if (node instanceof Text) return node.data;
        if (!(node instanceof Element)) return '';
        if (
            shown &&
            (node.getAttribute('aria-hidden') === 'true' ||
                !node.checkVisibility({ visibilityProperty: true }))
        ) {
            return '';
        }
        const alt =
            node.getAttribute('aria-label') ??
            (node instanceof HTMLImageElement ? node.alt : '');
        if (alt.trim()) return ` ${alt} `;
        return [...node.childNodes].map(text).join('');
    };
    return [...label.childNodes].map(text).join('').replace(/\s+/g, ' ').trim();
}

/**
 * Names a text field from the page's `<label>`s, given by `labels`, as a
 * native field's labels name it. A label beside the host is referenced, and
 * the browser reads it. A label around the host can't be: the browser would
 * read the host's own text into the name, its placeholder, hint, error,
 * counter and slotted icons, "Find Search…" for "Find". Once one is around
 * the host, the labels name the control by their text instead, without the
 * host's, which is watched while the host is connected.
 */
export class PageLabelController implements ReactiveController {
    readonly #host: ReactiveControllerHost & HTMLElement;
    readonly #labels: () => Element[];
    #observer: MutationObserver | undefined;
    #observed: Element[] = [];

    constructor(
        host: ReactiveControllerHost & HTMLElement,
        labels: () => Element[],
    ) {
        this.#host = host;
        this.#labels = labels;
        host.addController(this);
    }

    #around(): boolean {
        return this.#labels().some((label) => label.contains(this.#host));
    }

    /** The labels for the control's `aria-labelledby`: none when one is around the host. */
    get references(): Element[] {
        if (isServer || this.#around()) return [];
        return this.#labels();
    }

    /** The control's `aria-label` when a label is around the host. */
    get text(): string | undefined {
        if (isServer || !this.#around()) return undefined;
        return (
            this.#labels()
                .map((label) => labelText(label, this.#host))
                .join(' ')
                .trim() || undefined
        );
    }

    hostConnected(): void {
        /* Moved into or out of a label: name the control again. */
        this.#host.requestUpdate();
    }

    hostDisconnected(): void {
        this.#observer?.disconnect();
        this.#observed = [];
    }

    hostUpdated(): void {
        const around = this.#around() ? this.#labels() : [];
        if (
            around.length === this.#observed.length &&
            around.every((label, i) => label === this.#observed[i])
        ) {
            return;
        }
        this.#observer?.disconnect();
        this.#observed = around;
        if (!around.length) return;
        this.#observer ??= new MutationObserver(() =>
            this.#host.requestUpdate(),
        );
        for (const label of around) {
            this.#observer.observe(label, {
                subtree: true,
                childList: true,
                characterData: true,
                attributeFilter: ['aria-label', 'aria-hidden', 'hidden', 'alt'],
            });
        }
    }
}

/**
 * Base class of the form elements: `name`, `disabled`, `required`, and the
 * `label`, `hint` and `error` text the element renders itself. It owns the
 * `ElementInternals`, the form callbacks (reset, disabled, restore), the
 * validity API of a native control, and the label and message markup.
 *
 * A subclass supplies the value (`formValue`, `formKind`), the native control
 * that validates it (`control`) and how a reset restores it (`resetFormValue`),
 * and renders `renderLabel()` and `renderMessage()` around its control. The
 * control needs `id="control"`; `describedBy` and `invalid` belong on it.
 */
export abstract class HmiFormField extends LitElement {
    static formAssociated = true;
    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** Whether the element is a text field, for a form's implicit submission. */
    protected static readonly textField: boolean = false;

    /**
     * Name under which the value is submitted with the form. Reflected: a
     * form-associated element submits under its `name` attribute.
     */
    @property({ reflect: true }) accessor name = '';

    /** Disables the control. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** The control must have a value for the form to be valid. @default false */
    @property({ type: Boolean, reflect: true }) accessor required = false;

    /** Text shown above the control. @default '' */
    @property() accessor label = '';

    /** Helper text shown below the control; hidden while `error` is set. @default '' */
    @property() accessor hint = '';

    /** Error message shown below the control. Text in it, not whitespace alone, makes the control invalid. @default '' */
    @property() accessor error = '';

    protected readonly internals = this.attachInternals();
    #fieldsetDisabled = false;

    /** How `formValue` is turned into the submitted string. */
    protected abstract readonly formKind: FormKind;

    /** The value to submit. */
    protected abstract get formValue(): unknown;

    /** The native control whose validity is mirrored, once rendered. */
    protected abstract get control(): ValidatableControl | null;

    /** Puts the value back to its initial state (`form.reset()`). */
    protected abstract resetFormValue(): void;

    /** Restores a value the browser saved (history, autofill). Optional. */
    protected restoreFormValue(_state: string | File | FormData | null): void {}

    /* Kept apart from `disabled`: re-enabling the fieldset must not clear a
       `disabled` the author set. */
    formDisabledCallback(disabled: boolean): void {
        this.#fieldsetDisabled = disabled;
        // The browser also calls this while the update that reflects `disabled` to
        // its attribute is under way, and a request made then is dropped, which would
        // leave a control rendered disabled after `disabled = false`: ask again once
        // that update has finished.
        if (this.isUpdatePending) {
            void this.updateComplete.then(() => this.requestUpdate());
        } else {
            this.requestUpdate();
        }
    }

    formResetCallback(): void {
        this.resetFormValue();
    }

    formStateRestoreCallback(state: string | File | FormData | null): void {
        this.restoreFormValue(state);
    }

    /** Whether the control is disabled, by `disabled` or an ancestor fieldset. */
    protected get isDisabled(): boolean {
        return this.disabled || this.#fieldsetDisabled;
    }

    /** The `id` of the hint or error element to point `aria-describedby` at. */
    protected get describedBy(): string | undefined {
        if (this.hasError) return 'error';
        return this.hint ? 'hint' : undefined;
    }

    /** The hint or error element, then a counter's, for an `aria-describedby` given as elements. */
    protected get describedByElements(): Element[] {
        const id = this.describedBy;
        return [id ? `#${id}` : '', '#counter'].flatMap((selector) => {
            const el = selector
                ? this.renderRoot.querySelector(selector)
                : null;
            return el ? [el] : [];
        });
    }

    /**
     * A `<label for>` naming the host, or a `<label>` around it, labels the
     * host; these name the control when nothing else does, as a native
     * control's labels: no `label`, `aria-label` or `aria-labelledby`.
     */
    protected get pageLabels(): Element[] {
        return this.label ||
            this.hasAttribute('aria-label') ||
            this.hasAttribute('aria-labelledby')
            ? []
            : [...this.internals.labels].filter(
                  (el): el is Element => el instanceof Element,
              );
    }

    /** Whether `error` holds a message: whitespace alone, or a removed attribute, is none. */
    protected get hasError(): boolean {
        return Boolean(this.error?.trim());
    }

    /** `aria-invalid` for the control. */
    protected get invalid(): 'true' | undefined {
        return this.hasError ? 'true' : undefined;
    }

    get form(): HTMLFormElement | null {
        return this.internals.form;
    }

    get validity(): ValidityState {
        return this.internals.validity;
    }

    get validationMessage(): string {
        return this.internals.validationMessage;
    }

    get willValidate(): boolean {
        return this.internals.willValidate;
    }

    get labels(): NodeList {
        return this.internals.labels;
    }

    checkValidity(): boolean {
        return this.internals.checkValidity();
    }

    reportValidity(): boolean {
        return this.internals.reportValidity();
    }

    /** Reports the current value and validity to the form. */
    protected syncForm(): void {
        this.internals.setFormValue(
            coerceFormValue(this.formKind, this.formValue, this),
        );
        syncValidity(
            this.internals,
            this.control,
            this.hasError ? this.error : '',
        );
    }

    override updated(changed: Map<PropertyKey, unknown>): void {
        super.updated(changed);
        this.syncForm();
    }

    /** Whether a required control draws the `*` after its label. A slider, which always has a value, doesn't. */
    protected get marksRequired(): boolean {
        return true;
    }

    /** The `<label>` tied to the control, with a required marker. */
    protected renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<label part="label" class="label" for="control"
                  >${this.label}${
                      this.required && this.marksRequired
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</label
              >`
            : nothing;
    }

    /**
     * The error (as an alert) or, without one, the hint; with `trailing`, such
     * as a character counter, both in one row.
     */
    protected renderMessage(
        trailing: TemplateResult | typeof nothing = nothing,
    ): TemplateResult | typeof nothing {
        const message = this.hasError
            ? html`<div id="error" part="error" class="message error" role="alert">
                  ${this.error}
              </div>`
            : this.hint
              ? html`<div id="hint" part="hint" class="message hint">${this.hint}</div>`
              : nothing;
        return trailing === nothing
            ? message
            : html`<div class="messages">${message}${trailing}</div>`;
    }
}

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

/**
 * Implicit submission for a text field in a shadow root, which the browser
 * doesn't see: Enter clicks the form's first submit button, unless it is
 * disabled or an hmi-button, which submits on Enter itself; with no submit
 * button, the form submits when `field` is its only text field.
 */
export function submitOnEnter(field: HmiFormField, event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    const form = field.form;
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
            (el instanceof HmiFormField &&
                (el.constructor as unknown as { textField: boolean })
                    .textField) ||
            (el instanceof HTMLInputElement && textFields.has(el.type)),
    );
    if (fields.length === 1) form.requestSubmit();
}
