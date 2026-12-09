import { html, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../breadcrumb-item/breadcrumb-item.js';
import type { HmiBreadcrumbItem } from '../breadcrumb-item/breadcrumb-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { applyTemplate } from '../shared/format.js';
import { styles } from './breadcrumbs.styles.js';

export type { BreadcrumbItemNavDetail } from '../breadcrumb-item/breadcrumb-item.js';

const isItem = (node: Element): node is HmiBreadcrumbItem =>
    node.localName === 'hmi-breadcrumb-item';

/**
 * Navigation breadcrumb trail: a named navigation landmark around a list of
 * `hmi-breadcrumb-item` crumbs, from the top of the site to the current page.
 * The last crumb is the current page, read as such.
 *
 * `separator` is the text drawn between crumbs, `/` by default, or `chevron`
 * for a built-in chevron, which mirrors in right-to-left text.
 *
 * With `max-items`, a longer trail shows its first crumb, a "…" button and its
 * last `max-items - 1` crumbs. The button, the `more` part of the first
 * `hmi-breadcrumb-item`, is named by `more-label`; it shows the whole trail and
 * moves focus to the first crumb it revealed.
 *
 * Each crumb fires the cancelable `hmi-nav`, which bubbles out of the trail:
 * cancel it to route a link yourself.
 *
 * @tag hmi-breadcrumbs
 * @slot - The trail's `hmi-breadcrumb-item` crumbs, in order.
 * @csspart base - The `<nav>`.
 * @csspart list - The list of crumbs.
 *
 * @example
 * <hmi-breadcrumbs>
 *   <hmi-breadcrumb-item href="/">Home</hmi-breadcrumb-item>
 *   <hmi-breadcrumb-item href="/library">Library</hmi-breadcrumb-item>
 *   <hmi-breadcrumb-item>Settings</hmi-breadcrumb-item>
 * </hmi-breadcrumbs>
 */
@customElement('hmi-breadcrumbs')
export class HmiBreadcrumbs extends LitElement {
    static override styles = [baseStyles, styles];

    /** Text drawn between crumbs, or `chevron` for the built-in chevron. @default '/' */
    @property() accessor separator = '/';

    /** The name of the navigation landmark. @default 'Breadcrumb' */
    @property() accessor label = 'Breadcrumb';

    /** Collapse a longer trail to its first crumb, a "…" button and its last `max-items - 1` crumbs; 0 never collapses. @default 0 */
    @property({ type: Number, attribute: 'max-items' }) accessor maxItems = 0;

    /** The "…" button's name; `{count}` is the number of crumbs it shows. @default 'Show {count} more' */
    @property({ attribute: 'more-label' }) accessor moreLabel =
        'Show {count} more';

    #expanded = false;

    #items(): HmiBreadcrumbItem[] {
        return Array.from(this.children).filter(isItem);
    }

    /* Tells each crumb whether it is the current page, what to draw after it,
       and, in a collapsed trail, whether it is hidden; the first crumb then
       draws the "…" button. */
    #sync = (): void => {
        const items = this.#items();
        const n = items.length;
        const keep = Math.max(2, Math.floor(this.maxItems));
        const hide =
            !this.#expanded && this.maxItems > 0 && n > keep ? n - keep : 0;
        items.forEach((item, i) => {
            item.current = i === n - 1;
            item.separator = this.separator;
            item.collapsed = i > 0 && i <= hide;
            item.more =
                i === 0 && hide
                    ? applyTemplate(this.moreLabel, { count: hide })
                    : undefined;
        });
    };

    /** Shows every crumb of a collapsed trail and moves focus to the first one it revealed, as the "…" button does. */
    async expand(): Promise<void> {
        const first = this.#items()[1];
        const wasCollapsed = !!first?.collapsed;
        this.#expanded = true;
        this.#sync();
        if (!wasCollapsed || !first) return;
        await first.updateComplete;
        first.shadowRoot?.querySelector<HTMLElement>('.crumb')?.focus();
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (changed.has('maxItems')) this.#expanded = false;
        if (
            changed.has('separator') ||
            changed.has('maxItems') ||
            changed.has('moreLabel')
        )
            this.#sync();
    }

    /* A hydrated root fires no slotchange for the crumbs the server sent. */
    protected override firstUpdated(): void {
        this.#sync();
    }

    override render() {
        return html`<nav part="base" class="base" aria-label=${this.label}>
            <div part="list" class="list" role="list">
                <slot @slotchange=${this.#sync}></slot>
            </div>
        </nav>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-breadcrumbs': HmiBreadcrumbs;
    }
}
