import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import type { ToolCorner } from '../shared/tools.js';
import { styles } from './button.styles.js';

export type ButtonVariant =
    | 'primary'
    | 'secondary'
    | 'ghost'
    | 'soft'
    | 'danger'
    | 'link';
export type ButtonSize = 'small' | 'medium' | 'large';
export type ButtonType = 'button' | 'submit' | 'reset';

/* The fields whose Enter submits their form, as native implicit submission
   has it. */
const submitsOnEnter = new Set([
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
 * Interactive button styled with MD3 tokens, a native `<button>` inside its
 * shadow root.
 *
 * ARIA set on the host reaches the inner button: `aria-label`,
 * `aria-description`, `aria-expanded`, `aria-haspopup`, `aria-pressed`,
 * `aria-current` and `aria-disabled` as they are, and `aria-labelledby`, `aria-describedby`,
 * `aria-controls` and `aria-details` as references to the elements they name
 * in the host's own document or shadow root, or to the elements set on the
 * host's `ariaDescribedByElements` and the like. So `aria-pressed` makes a
 * toggle button, which fills with the secondary container while it is
 * `"true"`, in every variant but `link`, and an `hmi-toggle-group` sets it
 * for its toggles. A popover, tooltip or hover card marks a button trigger
 * as it would a native one. `label`
 * names the button too, before `aria-label`.
 *
 * `type="submit"` and `type="reset"` act on the host form through
 * `ElementInternals` once the click has reached every listener, so a click
 * handler's `preventDefault()` cancels them as on a native button; `el.click()`
 * acts as a click does. A submit adds `name=value` to the form data when
 * `name` is set; the submit event's `submitter` is `null`, since only a native
 * button in the form can be one. Enter in a field submits the form through
 * its first submit button, as a native default button does, when that is an
 * `hmi-button`. A disabled `<fieldset>` around the button disables it.
 *
 * The button fills its host, so `style="width: 100%"`, a grid cell or a
 * stretching flex parent size it, and a label too long for its container
 * wraps. Its colours come from the theme's roles, which can be set on the
 * host (`--primary` and `--on-primary` for a primary button), or from
 * `::part(base)`. An `<svg>` slotted directly is sized to two base units;
 * anything else slotted as an icon sizes itself.
 *
 * @tag hmi-button
 * @slot - Label.
 * @slot left-icon - Rendered before the label.
 * @slot right-icon - Rendered after the label.
 * @csspart base - The inner `<button>`.
 *
 * @example
 * <hmi-button variant="primary" size="large">Launch</hmi-button>
 */
@customElement('hmi-button')
export class HmiButton extends LitElement {
    static override styles = [baseStyles, styles];
    static formAssociated = true;
    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** Visual style. An unknown value draws as `primary`. @default 'primary' */
    @property({ reflect: true }) accessor variant: ButtonVariant = 'primary';

    /** Control height; a `link` button takes only its font size. @default 'medium' */
    @property({ reflect: true }) accessor size: ButtonSize = 'medium';

    /** Square, icon-only button. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'as-icon' })
    accessor asIcon = false;

    /** Disables interaction. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** Native button type. @default 'button' */
    @property() accessor type: ButtonType = 'button';

    /** Accessible name, before the host's `aria-label`. @default undefined */
    @property() accessor label: string | undefined;

    /** Name under which a submit adds `value` to the form data. @default '' */
    @property({ reflect: true }) accessor name = '';

    /** Value a submit adds to the form data under `name`. @default '' */
    @property() accessor value = '';

    /** Whether the button is its toolbar's one Tab stop; unset outside a toolbar. The toolbar sets it, on the inner button, so the host takes no `tabindex`. @internal */
    @property({ type: Boolean, attribute: false }) accessor tabStop:
        | boolean
        | undefined;

    /** The corners that meet the edge of the button's toolbar, which nest in the toolbar's own, while the others take the toolbar's even corner; unset outside a toolbar. The toolbar sets it. @internal */
    @property({ attribute: false }) accessor toolCorners:
        | readonly ToolCorner[]
        | undefined;

    readonly #internals = this.attachInternals();
    readonly #aria = new HostAriaController(this, () =>
        this.renderRoot?.querySelector('button'),
    );
    #fieldsetDisabled = false;
    #abort: AbortController | undefined;

    constructor() {
        super();
        /* On the host, so `el.click()` acts as a click on the button does. */
        if (!isServer) this.addEventListener('click', this.#onClick);
    }

    /** The form the button submits or resets, as a native button's `form`. */
    get form(): HTMLFormElement | null {
        return this.#internals.form;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#abort = new AbortController();
        const { signal } = this.#abort;
        /* The form is known once the element is in it. */
        queueMicrotask(() => {
            if (signal.aborted) return;
            this.#internals.form?.addEventListener('keydown', this.#onKey, {
                signal,
            });
        });
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#abort?.abort();
    }

    /* Kept apart from `disabled`: re-enabling the fieldset must not clear a
       `disabled` the author set. */
    formDisabledCallback(disabled: boolean): void {
        this.#fieldsetDisabled = disabled;
        this.requestUpdate();
    }

    get #inactive(): boolean {
        return this.disabled || this.#fieldsetDisabled;
    }

    /* Implicit submission: the browser counts only native submit buttons, so
       Enter in a field of a form with two fields submits nothing when its
       submit is an hmi-button. The form's first submit button takes it, and
       stops the browser's own, which a form with one field would make too.
       Enter inside another element, such as hmi-input, comes from its shadow
       root, so the field is read from the composed path. */
    #onKey = (event: KeyboardEvent): void => {
        if (event.key !== 'Enter' || event.defaultPrevented) return;
        if (event.isComposing || this.type !== 'submit') return;
        const field = event.composedPath()[0];
        if (
            !(field instanceof HTMLInputElement) ||
            !submitsOnEnter.has(field.type)
        ) {
            return;
        }
        const first = [...(this.#internals.form?.elements ?? [])].find(
            (el) =>
                ((el instanceof HTMLButtonElement ||
                    el instanceof HTMLInputElement) &&
                    (el.type === 'submit' || el.type === 'image')) ||
                (el instanceof HmiButton && el.type === 'submit'),
        );
        if (first !== this) return;
        event.preventDefault();
        if (!this.#inactive) this.click();
    };

    /* Submit and reset act once every listener has seen the click, so a
       handler's preventDefault() cancels them: at window, the click's last
       stop, during the click as a native button acts. A timer catches a click
       whose propagation a handler stopped, which still acts, as native. */
    #onClick = (event: MouseEvent): void => {
        if (this.type !== 'submit' && this.type !== 'reset') return;
        let done = false;
        const act = () => {
            if (done) return;
            done = true;
            if (!event.defaultPrevented) this.#act();
        };
        window.addEventListener('click', (e) => e === event && act(), {
            once: true,
        });
        setTimeout(act);
    };

    #act(): void {
        if (!this.isConnected || this.#inactive) return;
        const form = this.#internals.form;
        if (this.type === 'reset') {
            form?.reset();
            return;
        }
        /* Its value is in the form data only for this submission. */
        if (this.name) this.#internals.setFormValue(this.value);
        try {
            form?.requestSubmit();
        } finally {
            this.#internals.setFormValue(null);
        }
    }

    override render() {
        const aria = (name: Parameters<HostAriaController['aria']>[0]) =>
            this.#aria.aria(name);
        return html`
            <button
                part="base"
                class=${this.toolCorners ? ['base tool', ...this.toolCorners.map((c) => `nest-${c}`)].join(' ') : 'base'}
                type=${this.type}
                tabindex=${this.tabStop === undefined ? nothing : this.tabStop ? '0' : '-1'}
                aria-label=${this.label ?? aria('aria-label')}
                aria-description=${aria('aria-description')}
                aria-expanded=${aria('aria-expanded')}
                aria-haspopup=${aria('aria-haspopup')}
                aria-pressed=${aria('aria-pressed')}
                aria-current=${aria('aria-current')}
                aria-disabled=${aria('aria-disabled')}
                ?disabled=${this.#inactive}
            >
                <slot name="left-icon"></slot>
                <slot></slot>
                <slot name="right-icon"></slot>
            </button>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-button': HmiButton;
    }
}
