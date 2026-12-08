import { html, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../accordion-item/accordion-item.js';
import type {
    AccordionLevel,
    HmiAccordionItem,
} from '../accordion-item/accordion-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './accordion.styles.js';

export type {
    AccordionItemOpenChangeDetail,
    AccordionLevel,
} from '../accordion-item/accordion-item.js';

/**
 * Vertically stacked, collapsible sections: a group of `hmi-accordion-item`
 * children. Each item is a heading holding a button with `aria-expanded`, and a
 * panel with the item's own content, which find in page still reaches while it
 * is closed.
 *
 * Without `multiple`, one section is open at a time: opening one, by the user
 * or from code, closes the others. When the markup opens several, or
 * `multiple` is turned off, only the first of them stays open. A section the
 * user's opening closes fires `hmi-open-change` with `{ open: false }`.
 *
 * `level` is the heading level of every item that has no `level` attribute of
 * its own, 3 by default. The accordion sets it once it runs in the browser: on
 * a page rendered on the server, set `level` on each item too.
 *
 * Each item fires `hmi-open-change` with `{ open }` when the user toggles it,
 * and the event bubbles, so a listener on the accordion hears every section:
 * `event.target` is the item.
 *
 * @tag hmi-accordion
 * @slot - The sections: `hmi-accordion-item` elements.
 * @csspart base - The stack of sections.
 *
 * @example
 * <hmi-accordion>
 *   <hmi-accordion-item heading="Shipping" open>Ships in two days.</hmi-accordion-item>
 *   <hmi-accordion-item heading="Returns">Free for 30 days.</hmi-accordion-item>
 * </hmi-accordion>
 */
@customElement('hmi-accordion')
export class HmiAccordion extends LitElement {
    static override styles = [baseStyles, styles];

    /** Let several sections be open at once. @default false */
    @property({ type: Boolean, reflect: true }) accessor multiple = false;

    /** The heading level, 2 to 6, of every item without a `level` attribute; any other value is 3. @default 3 */
    @property({ type: Number }) accessor level: AccordionLevel = 3;

    get #items(): HmiAccordionItem[] {
        return Array.from(this.children).filter(
            (el): el is HmiAccordionItem =>
                el.localName === 'hmi-accordion-item',
        );
    }

    /** An item became open: without `multiple`, the others close. @internal */
    itemOpened(item: HmiAccordionItem, byUser: boolean): void {
        if (this.multiple) return;
        for (const other of this.#items) {
            if (other === item || !other.open) continue;
            if (byUser) other.closeForSibling();
            else other.open = false;
        }
    }

    #sync = (): void => {
        const items = this.#items;
        for (const item of items) {
            if (!item.hasAttribute('level')) item.level = this.level;
        }
        if (!this.multiple) {
            const [, ...rest] = items.filter((item) => item.open);
            for (const item of rest) item.open = false;
        }
    };

    /* A hydrated root fires no slotchange for the content the server sent. */
    protected override firstUpdated(): void {
        this.#sync();
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (
            this.hasUpdated &&
            (changed.has('level') || changed.has('multiple'))
        ) {
            this.#sync();
        }
    }

    override render() {
        return html`<div part="base" class="base">
            <slot @slotchange=${this.#sync}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-accordion': HmiAccordion;
    }
}
