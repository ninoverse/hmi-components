import { html, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../sidebar-group/sidebar-group.js';
import '../sidebar-item/sidebar-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import type { HmiSidebarItem } from '../sidebar-item/sidebar-item.js';
import { styles } from './sidebar.styles.js';

export type { SidebarItemNavDetail } from '../sidebar-item/sidebar-item.js';

/** The sidebar's surface: the panel, none, the inverse surface or the primary tonal fill. */
export type SidebarVariant = 'default' | 'plain' | 'ink' | 'accent';

/**
 * Vertical side navigation: a named navigation landmark holding
 * `hmi-sidebar-group`s, each a heading over its `hmi-sidebar-item` links, or
 * links straight in it. Each link has an optional icon before its text and
 * content, such as a badge, at the end of its row. It is read as a list, each
 * group a list of its own named by its heading.
 *
 * The item whose `value` is `current` is the current page, marked with the
 * primary tonal pair and a bar at its start, and read as the current page. A
 * router's own `<a>` can stand in for an item as a direct child of the
 * sidebar or of a group: it is styled as a link, and `aria-current="page"` on
 * it marks it current. See `docs/routers.md`.
 *
 * `variant` picks the surface, as a card's does: the panel by default,
 * `plain` for none, so the links sit on the page, `ink` for the inverse
 * surface, and `accent` for the primary tonal fill, where the current page is
 * the solid primary. The links, headings, hover, current page and focus ring
 * take colours that read on each.
 *
 * It is controlled: the element never changes `current`. A click on an item
 * fires the cancelable `hmi-nav`, which bubbles from the item and carries its
 * `href` for a router; cancel it to keep the browser from following the link.
 *
 * @tag hmi-sidebar
 * @slot - The `hmi-sidebar-group`s and `hmi-sidebar-item`s, or a router's own `<a>` elements, in order.
 * @csspart base - The `<nav>`.
 * @csspart panel - The `<nav>`, under its panel-group name.
 * @csspart list - The groups and links.
 * @fires {CustomEvent<SidebarItemNavDetail>} hmi-nav - An item was activated. Cancelable. `detail` is `{ value, href }`.
 *
 * @example
 * <hmi-sidebar label="Mailboxes" current="inbox">
 *   <hmi-sidebar-group label="Mail">
 *     <hmi-sidebar-item href="/inbox" value="inbox"
 *       >Inbox<hmi-badge slot="end" variant="primary">12</hmi-badge></hmi-sidebar-item
 *     >
 *     <hmi-sidebar-item href="/sent" value="sent">Sent</hmi-sidebar-item>
 *   </hmi-sidebar-group>
 * </hmi-sidebar>
 */
@customElement('hmi-sidebar')
export class HmiSidebar extends LitElement {
    static override styles = [baseStyles, styles];

    /** The `value` of the current item, marked as the current page. The element never changes it. @default undefined */
    @property() accessor current: string | undefined;

    /** The name of the navigation landmark. @default 'Sidebar' */
    @property() accessor label = 'Sidebar';

    /** The surface: `default`, the panel; `plain`, none; `ink`, the inverse surface; `accent`, the primary tonal fill. @default 'default' */
    @property({ reflect: true }) accessor variant: SidebarVariant = 'default';

    /* Marks the current item, in a group or straight in the sidebar. */
    #sync = (): void => {
        for (const item of this.querySelectorAll<HmiSidebarItem>(
            'hmi-sidebar-item',
        ))
            item.current =
                this.current !== undefined && item.key === this.current;
    };

    protected override updated(changed: PropertyValues): void {
        if (changed.has('current')) this.#sync();
    }

    /* A hydrated root fires no slotchange for the items the server sent. */
    protected override firstUpdated(): void {
        this.#sync();
    }

    override render() {
        return html`<nav part="base panel" class="panel" aria-label=${this.label}>
            ${renderLiquidFilter()}
            <div part="list" class="list" role="list">
                <slot @slotchange=${this.#sync}></slot>
            </div>
        </nav>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-sidebar': HmiSidebar;
    }
}
