import { html, isServer, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import {
    HmiInput,
    type InputType,
    type InputValueDetail,
} from '../input/input.js';
import { styles } from './password-input.styles.js';

/** Detail of `hmi-input` and `hmi-change`: the field's current value. */
export type PasswordInputValueDetail = InputValueDetail;

/**
 * `hmi-input` preconfigured for passwords, with a built-in show/hide toggle. It
 * extends `HmiInput`, so everything there applies: a native form control, the
 * `label`, `hint` and `error` text, naming by the page's labels and host ARIA,
 * the invalid state, the counter, the selection methods, `hmi-input` per
 * keystroke and `hmi-change` on commit, and the `left-icon` slot.
 *
 * The field is always `type="password"` or, while `revealed`, `type="text"`:
 * the inherited `type` property is ignored, and is `password` by default. The eye toggle replaces the
 * `right-icon` slot: a toggle button named `show-label`, pressed while the
 * password shows, and disabled while the field is. Revealing does not change
 * the value or what the form submits. The password hides again when its form
 * submits or resets. Spell checking, capitals and autocorrect are off, so a
 * revealed password is never sent to a spelling service or changed by a
 * phone's keyboard.
 *
 * @tag hmi-password-input
 * @slot left-icon - Icon before the text.
 * @fires {CustomEvent<PasswordInputValueDetail>} hmi-input - The value changed (every keystroke).
 * @fires {CustomEvent<PasswordInputValueDetail>} hmi-change - The value was committed.
 * @csspart base - The bordered field box.
 * @csspart control - The native input.
 * @csspart toggle - The show/hide button.
 * @csspart label - The label.
 * @csspart icon - The icon slot.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @csspart counter - The character count, with `counter` and `maxlength`.
 *
 * @example
 * <hmi-password-input name="password" label="Password" autocomplete="current-password"></hmi-password-input>
 */
@customElement('hmi-password-input')
export class HmiPasswordInput extends HmiInput {
    static override styles = [...HmiInput.styles, styles];

    /** Accessible name of the toggle, which is pressed while the password shows. @default 'Show password' */
    @property({ attribute: 'show-label' }) accessor showLabel = 'Show password';

    /** Whether the password shows as text. The toggle sets it; a submit or reset of the form clears it. @default false */
    @property({ type: Boolean, reflect: true }) accessor revealed = false;

    #listeners: AbortController | undefined;

    constructor() {
        super();
        /* Ignored, as the field is a password field or text while revealed,
           but reflected as what the field is. */
        this.type = 'password';
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#listeners = new AbortController();
        /* The form's submit, in the capture phase so a page's handler that
           stops it still hides the password. */
        document.addEventListener(
            'submit',
            (event) => {
                if (event.target === this.form) this.revealed = false;
            },
            { capture: true, signal: this.#listeners.signal },
        );
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
    }

    protected override get inputType(): InputType {
        return this.revealed ? 'text' : 'password';
    }

    protected override get textHints() {
        return {
            spellcheck: 'false' as const,
            autocapitalize: 'off',
            autocorrect: 'off',
        };
    }

    protected override resetFormValue(): void {
        super.resetFormValue();
        this.revealed = false;
    }

    #toggle(): void {
        this.revealed = !this.revealed;
    }

    /* The toggle is named through aria-labelledby, not aria-label: a page's
       <label> around the host names the field from its content, and a name
       taken by reference is skipped there, so the field reads "Password", not
       "Password Show password". */
    protected override renderTrailing(): TemplateResult {
        return html`<span id="toggle-label" hidden>${this.showLabel}</span
            ><button
                part="toggle"
                class="toggle"
                type="button"
                aria-labelledby="toggle-label"
                aria-controls="control"
                aria-pressed=${this.revealed ? 'true' : 'false'}
                ?disabled=${this.isDisabled}
                @click=${this.#toggle}
            >
                ${
                    this.revealed
                        ? html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
                              <path d="M1.5 8s2.5-4.5 6.5-4.5c1.4 0 2.6.5 3.6 1.1M14.5 8s-2.5 4.5-6.5 4.5c-1.4 0-2.6-.5-3.6-1.1" />
                              <path d="M2 2l12 12" />
                          </svg>`
                        : html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                              <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z" />
                              <circle cx="8" cy="8" r="2" />
                          </svg>`
                }
            </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-password-input': HmiPasswordInput;
    }
}
