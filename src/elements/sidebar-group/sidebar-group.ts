import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots } from '../shared/dom.js';
import { styles } from './sidebar-group.styles.js';

/**
 * A titled group of links in an `hmi-sidebar`: a heading over its
 * `hmi-sidebar-item`s. The group is read as a list named by its heading, so a
 * screen reader says which group a link is in and how many it holds.
 *
 * The heading is `label` text, or rich content slotted as `label`. A router's
 * own `<a>` can stand in for an item as a direct child: it is styled as a
 * link, and `aria-current="page"` on it marks it current.
 *
 * @tag hmi-sidebar-group
 * @slot - The group's `hmi-sidebar-item`s, or a router's own `<a>` elements, in order.
 * @slot label - A rich heading, replacing the `label` text.
 * @csspart label - The heading.
 * @csspart list - The links.
 *
 * @example
 * <hmi-sidebar-group label="Mail">
 *   <hmi-sidebar-item href="/inbox" value="inbox">Inbox</hmi-sidebar-item>
 *   <hmi-sidebar-item href="/sent" value="sent">Sent</hmi-sidebar-item>
 * </hmi-sidebar-group>
 */
@customElement('hmi-sidebar-group')
export class HmiSidebarGroup extends LitElement {
    static override styles = [baseStyles, styles];

    /** The group's heading. For anything other than text, slot an element as `label`. @default '' */
    @property() accessor label = '';

    @state() private accessor hasLabelSlot = false;

    readonly #internals = isServer ? undefined : this.attachInternals();

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'listitem';
    }

    #onLabelChange = (event: Event): void => {
        this.hasLabelSlot =
            (event.target as HTMLSlotElement).assignedNodes().length > 0;
    };

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        const hasLabel = !!this.label || this.hasLabelSlot;
        /* The list is named by the heading, which is hidden from the tree so
           it isn't read twice. Text names it as written, not as the uppercase
           the heading draws. */
        return html`<div
                part="label"
                class="label"
                id="label"
                aria-hidden="true"
                ?hidden=${!hasLabel}
                ><slot name="label" @slotchange=${this.#onLabelChange}
                    >${this.label}</slot
                ></div
            ><div
                part="list"
                class="list"
                role="list"
                aria-label=${!this.hasLabelSlot && this.label ? this.label : nothing}
                aria-labelledby=${this.hasLabelSlot ? 'label' : nothing}
            >
                <slot></slot>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-sidebar-group': HmiSidebarGroup;
    }
}
