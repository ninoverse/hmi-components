import { html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { handleNavClick } from '../shared/nav.js';
import { styles } from './navbar-item.styles.js';

/** Detail of `hmi-nav`, fired by an item. */
export interface NavbarItemNavDetail {
    /** The item's `value`, or its text. */
    value: string;
    /** The item's `href`, or undefined for an item without one. For a router that navigates itself. */
    href: string | undefined;
}

/**
 * One link of an `hmi-navbar`. Its content is the link's text, with any inline
 * markup.
 *
 * With `href` the item is a link. Without one it is a button that only fires
 * `hmi-nav`, for an app that changes view without a URL, so the browser never
 * offers to open a page that doesn't exist. The navbar marks the item whose
 * `value` is its `current` as the current page.
 *
 * A plain click on a link fires the cancelable `hmi-nav`; cancel it to keep the
 * browser from following `href`, as a router does. A modified click (ctrl,
 * cmd, shift, alt or a non-primary button) fires nothing, so the browser can
 * open it in a new tab.
 *
 * An element slotted as `icon` sits before the text; one slotted as `end`,
 * such as an `hmi-badge`, after it.
 *
 * @tag hmi-navbar-item
 * @slot - The item's text and inline markup.
 * @slot icon - An icon before the text, such as an `<svg>`.
 * @slot end - Content after the text, such as an `hmi-badge` with a count.
 * @csspart link - The item's link or button. The current one has `aria-current="page"`.
 * @fires {CustomEvent<NavbarItemNavDetail>} hmi-nav - The item was activated. Cancelable. `detail` is `{ value, href }`. Bubbles out of the navbar.
 *
 * @example
 * <hmi-navbar-item href="/reports" value="reports">Reports</hmi-navbar-item>
 */
@customElement('hmi-navbar-item')
export class HmiNavbarItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The page the item links to. Without it, the item is a button that only fires `hmi-nav`. @default undefined */
    @property() accessor href: string | undefined;

    /** The item's identity: what the navbar's `current` matches and `hmi-nav` reports. Empty uses the item's text. @default '' */
    @property() accessor value = '';

    /** The item is the current page. The navbar sets it from its `current`. @internal */
    @property({ type: Boolean, attribute: false }) accessor current = false;

    /** The item sits in the navbar's collapsed menu, which draws the current page's mark at its start. The navbar sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor inMenu = false;

    /** What the navbar's `current` matches: `value`, or the item's text. */
    get key(): string {
        return this.value || (this.textContent ?? '').trim();
    }

    #onClick(event: MouseEvent) {
        const detail = { value: this.key, href: this.href };
        if (this.href) handleNavClick(this, event, detail);
        else
            emit<NavbarItemNavDetail>(this, 'hmi-nav', detail, {
                cancelable: true,
            });
    }

    override render() {
        const content = html`<slot name="icon"></slot
            ><span class="text"><slot></slot></span
            ><slot name="end"></slot>`;
        return this.href
            ? html`<a
                  part="link"
                  class="link"
                  href=${this.href}
                  aria-current=${this.current ? 'page' : nothing}
                  data-menu=${this.inMenu}
                  @click=${this.#onClick}
                  >${content}</a
              >`
            : html`<button
                  part="link"
                  class="link"
                  type="button"
                  aria-current=${this.current ? 'page' : nothing}
                  data-menu=${this.inMenu}
                  @click=${this.#onClick}
              >
                  ${content}
              </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-navbar-item': HmiNavbarItem;
    }
}
