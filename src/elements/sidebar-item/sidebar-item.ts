import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { handleNavClick } from '../shared/nav.js';
import { styles } from './sidebar-item.styles.js';

/** Detail of `hmi-nav`, fired by an item. */
export interface SidebarItemNavDetail {
    /** The item's `value`, or its text. */
    value: string;
    /** The item's `href`, or undefined for an item without one. For a router that navigates itself. */
    href: string | undefined;
}

/**
 * One link of an `hmi-sidebar`, in an `hmi-sidebar-group` or straight in the
 * sidebar. Its content is the link's text, with any inline markup.
 *
 * With `href` the item is a link. Without one it is a button that only fires
 * `hmi-nav`, for an app that changes view without a URL, so the browser never
 * offers to open a page that doesn't exist. The sidebar marks the item whose
 * `value` is its `current` as the current page, and it is read as a list item.
 *
 * A plain click on a link fires the cancelable `hmi-nav`; cancel it to keep the
 * browser from following `href`, as a router does. A modified click (ctrl,
 * cmd, shift, alt or a non-primary button) fires nothing, so the browser can
 * open it in a new tab.
 *
 * An element slotted as `icon` sits before the text; one slotted as `end`,
 * such as an `hmi-badge`, at the end of the row. A badge's number is read
 * with the link's name, so give it words for a screen reader, such as an
 * `hmi-visually-hidden` " unread" inside it.
 *
 * @tag hmi-sidebar-item
 * @slot - The item's text and inline markup.
 * @slot icon - An icon before the text, such as an `<svg>`.
 * @slot end - Content at the end of the row, such as an `hmi-badge` with a count.
 * @csspart link - The item's link or button. The current one has `aria-current="page"`.
 * @fires {CustomEvent<SidebarItemNavDetail>} hmi-nav - The item was activated. Cancelable. `detail` is `{ value, href }`. Bubbles out of the sidebar.
 *
 * @example
 * <hmi-sidebar-item href="/inbox" value="inbox">Inbox</hmi-sidebar-item>
 */
@customElement('hmi-sidebar-item')
export class HmiSidebarItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The page the item links to. Without it, the item is a button that only fires `hmi-nav`. @default undefined */
    @property() accessor href: string | undefined;

    /** The item's identity: what the sidebar's `current` matches and `hmi-nav` reports. Empty uses the item's text. @default '' */
    @property() accessor value = '';

    /** The item is the current page. The sidebar sets it from its `current`. @internal */
    @property({ type: Boolean, attribute: false }) accessor current = false;

    readonly #internals = isServer ? undefined : this.attachInternals();

    /** What the sidebar's `current` matches: `value`, or the item's text. */
    get key(): string {
        return this.value || (this.textContent ?? '').trim();
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'listitem';
        /* An item added to a sidebar that is already rendered marks itself. */
        const sidebar = this.closest('hmi-sidebar') as {
            current?: string;
        } | null;
        if (!sidebar) return;
        /* After the first render, so a hydrating item keeps the server's DOM. */
        void this.updateComplete.then(() => {
            this.current =
                sidebar.current !== undefined && sidebar.current === this.key;
        });
    }

    #onClick(event: MouseEvent) {
        const detail = { value: this.key, href: this.href };
        if (this.href) handleNavClick(this, event, detail);
        else
            emit<SidebarItemNavDetail>(this, 'hmi-nav', detail, {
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
                  @click=${this.#onClick}
                  >${content}</a
              >`
            : html`<button
                  part="link"
                  class="link"
                  type="button"
                  aria-current=${this.current ? 'page' : nothing}
                  @click=${this.#onClick}
              >
                  ${content}
              </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-sidebar-item': HmiSidebarItem;
    }
}
