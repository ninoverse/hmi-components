import { html, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import {
    HmiInput,
    type InputType,
    type InputValueDetail,
} from '../input/input.js';
import { emit } from '../shared/events.js';
import { styles } from './search-input.styles.js';

/** Detail of `hmi-input`, `hmi-change` and `hmi-search`: the field's current value. */
export type SearchInputValueDetail = InputValueDetail;

/**
 * `hmi-input` preconfigured for search: a leading search icon, `type="search"`,
 * a `Search…` placeholder and a clear button. It extends `HmiInput`, so
 * everything there applies: a native form control, the `label`, `hint` and
 * `error` text, naming by the page's labels and host ARIA, the invalid state,
 * the counter, the selection methods, `hmi-input` per keystroke and
 * `hmi-change` on commit, and the `right-icon` slot.
 *
 * The field is always `type="search"`: the inherited `type` property is
 * ignored, and is `search` by default. `enterkeyhint` defaults to `search`, so
 * a phone's Enter key reads Search. The built-in icon is the fallback of the
 * `left-icon` slot, so a slotted icon replaces it, and `::part(icon)` colours
 * either.
 *
 * A search field often has no visible label: name it with `aria-label`, since
 * the placeholder disappears as the user types, and put it, with its button if
 * it has one, in a `<search>` element or a `role="search"` form, which makes it
 * a landmark.
 *
 * While the field holds text and can be edited, a clear button, named
 * `clear-label`, ends the box; Escape does the same from the keyboard, and an
 * empty field lets Escape through to a dialog or popover around it. The button
 * is not in the Tab order, as the browser's own is not. Clearing fires
 * `hmi-input`, `hmi-change` and `hmi-search` with an empty value, and moves
 * focus to the field. Enter fires `hmi-search` with the value, changed or not,
 * as well as submitting the form as a native field does.
 *
 * @tag hmi-search-input
 * @slot left-icon - Replaces the built-in search icon.
 * @slot right-icon - Icon after the text.
 * @fires {CustomEvent<SearchInputValueDetail>} hmi-input - The value changed (every keystroke, and clearing).
 * @fires {CustomEvent<SearchInputValueDetail>} hmi-change - The value was committed (blur, Enter, or clearing).
 * @fires {CustomEvent<SearchInputValueDetail>} hmi-search - The user asked to search: Enter, or clearing.
 * @csspart base - The bordered field box.
 * @csspart control - The native input.
 * @csspart clear - The clear button.
 * @csspart label - The label.
 * @csspart icon - An icon slot.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @csspart counter - The character count, with `counter` and `maxlength`.
 *
 * @example
 * <search><hmi-search-input name="q" aria-label="Search the site"></hmi-search-input></search>
 */
@customElement('hmi-search-input')
export class HmiSearchInput extends HmiInput {
    static override styles = [...HmiInput.styles, styles];

    /** Accessible name of the clear button. @default 'Clear search' */
    @property({ attribute: 'clear-label' }) accessor clearLabel =
        'Clear search';

    constructor() {
        super();
        this.placeholder = 'Search…';
        /* Ignored, as the field is always a search field, but reflected as
           what the field is. */
        this.type = 'search';
        this.enterkeyhint = 'search';
        this.addEventListener('keydown', (event) => this.#onKeydown(event));
    }

    protected override get inputType(): InputType {
        return 'search';
    }

    #clearable(): boolean {
        return this.value !== '' && !this.isDisabled && !this.readonly;
    }

    #clear(): void {
        this.value = '';
        for (const name of ['hmi-input', 'hmi-change', 'hmi-search'] as const) {
            emit<SearchInputValueDetail>(this, name, { value: '' });
        }
        this.renderRoot.querySelector<HTMLInputElement>('.control')?.focus();
    }

    #onKeydown(event: KeyboardEvent): void {
        if (event.isComposing || event.defaultPrevented) return;
        if (event.key === 'Escape' && this.#clearable()) {
            event.preventDefault();
            this.#clear();
        } else if (event.key === 'Enter') {
            emit<SearchInputValueDetail>(this, 'hmi-search', {
                value: this.value,
            });
        }
    }

    protected override renderLeading(): TemplateResult {
        return html`<slot name="left-icon" part="icon"
            ><span class="search-icon" aria-hidden="true"
                ><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                    <circle cx="7" cy="7" r="4.5" />
                    <path d="M10.5 10.5L13.5 13.5" /></svg></span
        ></slot>`;
    }

    /* Named through aria-labelledby, as password-input's toggle is, so a
       <label> around the host doesn't read the button's name into the
       field's. */
    protected override renderTrailing(): TemplateResult {
        return html`${super.renderTrailing()}${
            this.#clearable()
                ? html`<span id="clear-label" hidden>${this.clearLabel}</span
                      ><button
                          part="clear"
                          class="clear"
                          type="button"
                          tabindex="-1"
                          aria-labelledby="clear-label"
                          aria-controls="control"
                          @mousedown=${(event: Event) => event.preventDefault()}
                          @click=${this.#clear}
                      >
                          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                              <path d="M4 4l8 8M12 4l-8 8" />
                          </svg>
                      </button>`
                : nothing
        }`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-search-input': HmiSearchInput;
    }
}
