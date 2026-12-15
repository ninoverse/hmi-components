import { html, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { styles } from './menu-item.styles.js';

/**
 * Menu item: an activatable row of a menu, with a label, an optional leading
 * icon and an optional trailing hint such as a keyboard shortcut. The row is a
 * native `<button>`, so Enter and Space activate it. Activation is the native
 * `click`, which crosses the shadow root; inside an `hmi-menu`, the menu also
 * fires `hmi-action` with the item's `value`, and closes the popover or context
 * menu around it.
 *
 * A disabled item reads as unavailable (`aria-disabled`) and does nothing when
 * activated: no `click` leaves it. It still takes focus, so the menu's arrow keys
 * reach it and a screen reader learns the command exists.
 *
 * `checked` marks the item as the chosen one of a group, as in a select's list:
 * the row becomes a `menuitemradio` with `aria-checked="true"`, which is how
 * assistive technology learns which one is chosen. It paints nothing, so show the
 * mark yourself, in the `shortcut` slot.
 *
 * `shortcut` is a plain-text default of the `shortcut` slot, and an
 * `<svg slot="icon">` is sized to the row's text. `aria-label` and other
 * attributes set on the host do not reach the inner `<button>`; its name is the
 * label.
 *
 * @tag hmi-menu-item
 * @slot - The label.
 * @slot icon - Rendered before the label. An `<svg>` is sized to the text.
 * @slot shortcut - Rendered after the label. Defaults to `shortcut`.
 * @csspart base - The inner `<button>`.
 * @csspart icon - The wrapper around the icon slot. It is hidden while the slot is empty.
 * @csspart label - The wrapper around the label.
 * @csspart shortcut - The wrapper around the shortcut slot. It is hidden while there is no shortcut.
 *
 * @example
 * <hmi-menu-item shortcut="⌘S">Save</hmi-menu-item>
 */
@customElement('hmi-menu-item')
export class HmiMenuItem extends LitElement {
    static override styles = [baseStyles, styles];
    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** Styles the item as a destructive action. @default false */
    @property({ type: Boolean, reflect: true }) accessor danger = false;

    /** Disables the item: it reads as unavailable and does nothing when activated, but still takes focus. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** What the menu's `hmi-action` carries when the item is chosen. @default '' */
    @property() accessor value = '';

    /** Marks the item as the chosen one: a `menuitemradio` with `aria-checked`. It paints no mark. @default false */
    @property({ type: Boolean, reflect: true }) accessor checked = false;

    /** A trailing hint, such as a keyboard shortcut: the default of the `shortcut` slot. @default '' */
    @property() accessor shortcut = '';

    /** Whether the item is its menu's one Tab stop; unset outside a menu. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor tabStop:
        | boolean
        | undefined;

    // A disabled item lets no click out: the button stays focusable, so the
    // browser would otherwise activate it.
    #onClick(event: MouseEvent): void {
        if (!this.disabled) return;
        event.preventDefault();
        event.stopPropagation();
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    /* Written here, not bound in the template: the menu sets it as the page
       loads, and hydration adopts the server's button without writing a
       binding's value. */
    protected override updated(changed: PropertyValues<this>): void {
        if (!changed.has('tabStop')) return;
        const button = this.renderRoot.querySelector('button');
        if (this.tabStop === undefined) button?.removeAttribute('tabindex');
        else button?.setAttribute('tabindex', this.tabStop ? '0' : '-1');
    }

    override render() {
        return html`<button
            part="base"
            class="base"
            type="button"
            role=${this.checked ? 'menuitemradio' : 'menuitem'}
            aria-checked=${ifDefined(this.checked ? 'true' : undefined)}
            aria-disabled=${ifDefined(this.disabled ? 'true' : undefined)}
            @click=${this.#onClick}
        >
            <span part="icon" class="icon" hidden
                ><slot
                    name="icon"
                    @slotchange=${(e: Event) => toggleEmpty(e, false)}
                ></slot
            ></span>
            <span part="label" class="label"><slot></slot></span>
            <span part="shortcut" class="shortcut" ?hidden=${!this.shortcut}
                ><slot
                    name="shortcut"
                    @slotchange=${(e: Event) => toggleEmpty(e, !!this.shortcut)}
                    >${this.shortcut}</slot
                ></span
            >
        </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-menu-item': HmiMenuItem;
    }
}
