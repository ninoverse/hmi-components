import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../tab/tab.js';
import '../tab-panel/tab-panel.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import type { HmiTab, TabsVariant } from '../tab/tab.js';
import type { HmiTabPanel } from '../tab-panel/tab-panel.js';
import { styles } from './tabs.styles.js';

export type { TabNavDetail, TabsVariant } from '../tab/tab.js';

export type TabsOrientation = 'horizontal' | 'vertical';

/** Detail of `hmi-change`. */
export interface TabsChangeDetail {
    /** The `value` of the tab that was chosen, which `value` already holds. */
    value: string;
}

const isTab = (node: unknown): node is HmiTab =>
    node instanceof Element && node.localName === 'hmi-tab';

const isPanel = (node: unknown): node is HmiTabPanel =>
    node instanceof Element && node.localName === 'hmi-tab-panel';

/**
 * Tabs: a strip of `hmi-tab` tabs with an indicator that slides to the chosen
 * one, and, in the `panel` slot, an `hmi-tab-panel` for each tab, matched by
 * `value`. The tabs show the chosen tab's panel and hide the others, and link
 * each tab to its panel, so a screen reader reads which content a tab
 * controls. Without panels, the tabs are a strip, and the page shows what
 * `value` names.
 *
 * The element owns `value`: choosing a tab sets it and fires the cancelable
 * `hmi-change`. Cancel the event, or set `value` back from the listener, to keep
 * the tab that was chosen. With no `value`, the first tab that isn't disabled
 * is chosen, without an event. The tabs are one tab stop: Arrow Left and Right
 * (Up and Down when vertical) move to the next tab and choose it, following
 * the text's direction, and Home and End go to the first and last; Tab then
 * moves into the panel.
 *
 * Tabs with `href` are links: the strip is a navigation list, named by
 * `label`, whose chosen tab is the current page. Choosing one fires `hmi-nav`
 * on the tab, and the page sets `value` from its route; no panel is shown.
 *
 * Tabs that don't fit stay on one line and scroll sideways in the strip, which
 * fades at an edge where more tabs are, and keeps the chosen tab in view.
 * `full-width` shares the width among the tabs instead. `orientation` sets
 * them in a column beside the panels.
 *
 * @tag hmi-tabs
 * @slot - The `hmi-tab` tabs, in order.
 * @slot panel - The `hmi-tab-panel` panels, one per tab, matched by `value`.
 * @csspart base - The strip and the panels.
 * @csspart list - The strip: the `role="tablist"` row, or a list of links.
 * @csspart indicator - The marker behind (pill) or under (underline) the chosen tab. Its outer corners follow the strip's when it sits on the first or last tab.
 * @csspart panels - The box around the panels.
 * @fires {CustomEvent<TabsChangeDetail>} hmi-change - A tab without `href` was chosen, and `value` already holds it. Cancelable: `preventDefault()` puts the old tab back. `detail` is `{ value }`.
 *
 * @example
 * <hmi-tabs label="Folders" value="inbox">
 *   <hmi-tab value="inbox" badge="12">Inbox</hmi-tab>
 *   <hmi-tab value="sent">Sent</hmi-tab>
 *   <hmi-tab-panel slot="panel" value="inbox">…</hmi-tab-panel>
 *   <hmi-tab-panel slot="panel" value="sent">…</hmi-tab-panel>
 * </hmi-tabs>
 */
@customElement('hmi-tabs')
export class HmiTabs extends LitElement {
    static override styles = [baseStyles, styles];

    /** The `value` of the chosen tab. Choosing a tab sets it. With none, the first tab that isn't disabled is chosen. @default undefined */
    @property() accessor value: string | undefined;

    /** Visual style: `pill` or `underline`. An unknown value is `pill`. @default 'pill' */
    @property({ reflect: true }) accessor variant: TabsVariant = 'pill';

    /** The tabs in a row over the panels, or in a column beside them. @default 'horizontal' */
    @property({ reflect: true }) accessor orientation: TabsOrientation =
        'horizontal';

    /** The tabs share the strip's width equally. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'full-width' })
    accessor fullWidth = false;

    /** The name of the tab list, or of the navigation list when the tabs are links. @default undefined */
    @property() accessor label: string | undefined;

    @state() private accessor linked = false;

    @state() private accessor hasPanels = false;

    @query('.list') private accessor list!: HTMLElement | null;

    @query('.indicator') private accessor marker!: HTMLElement | null;

    #observer: ResizeObserver | undefined;
    #synced: Promise<void> | undefined;
    #reveal = true;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#observer = new ResizeObserver(() => {
            this.#measure();
            this.#fade();
        });
        this.#observer.observe(this);
        for (const tab of this.#tabs()) this.#observer.observe(tab);
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#observer = undefined;
    }

    #tabs(): HmiTab[] {
        return Array.from(this.children).filter(isTab);
    }

    #panels(): HmiTabPanel[] {
        return Array.from(this.children).filter(isPanel);
    }

    get #vertical(): boolean {
        return this.orientation === 'vertical';
    }

    get #underline(): boolean {
        return this.variant === 'underline';
    }

    /* Hands each tab whether it is chosen, whether it is the tab stop, the look
       and its panel, and each panel whether it shows and its tab. */
    #sync(): void {
        const tabs = this.#tabs();
        const panels = this.#panels();
        const linked = tabs.some((tab) => tab.href !== undefined);
        this.linked = linked;
        this.hasPanels = !linked && panels.length > 0;
        if (!linked && !this.value) {
            const first = tabs.find((tab) => !tab.disabled);
            if (first) this.value = first.key;
        }
        const keys = tabs.map((tab) => tab.key);
        const chosen = this.value === undefined ? -1 : keys.indexOf(this.value);
        const stop =
            chosen >= 0 && !tabs[chosen]?.disabled
                ? chosen
                : tabs.findIndex((tab) => !tab.disabled);
        const variant = this.#underline ? 'underline' : 'pill';
        tabs.forEach((tab, i) => {
            tab.selected = i === chosen;
            tab.tabbable = i === stop;
            tab.variant = variant;
            tab.vertical = this.#vertical;
            tab.edge =
                tabs.length === 1
                    ? 'both'
                    : i === 0
                      ? 'start'
                      : i === tabs.length - 1
                        ? 'end'
                        : '';
            tab.panel = linked
                ? null
                : (panels.find((panel) => panel.key === tab.key) ?? null);
            this.#observer?.observe(tab);
        });
        const key = chosen >= 0 ? keys[chosen] : undefined;
        for (const panel of panels) {
            panel.active = !linked && key !== undefined && panel.key === key;
            panel.tab = tabs.find((tab) => tab.key === panel.key) ?? null;
        }
    }

    /* Syncs, then places the indicator once the tabs have drawn their new
       state, and brings the chosen tab into view when it changed. */
    async #refresh(): Promise<void> {
        this.#sync();
        await Promise.all(this.#tabs().map((tab) => tab.updateComplete));
        if (this.list) this.#observer?.observe(this.list);
        this.#measure();
        if (this.#reveal) this.#scrollToChosen();
        this.#fade();
    }

    /* The chosen tab and the strip, and the scale from layout to screen
       pixels: a transformed ancestor, such as a dialog opening from a smaller
       scale, or a CSS zoom, makes them differ. */
    #geometry() {
        const list = this.list;
        const tab = this.#tabs().find((t) => t.selected);
        if (!list || !tab || !list.offsetWidth) return undefined;
        const lr = list.getBoundingClientRect();
        const tr = tab.getBoundingClientRect();
        const scale = lr.width / list.offsetWidth || 1;
        return { list, tab, lr, tr, scale };
    }

    /**
     * Moves the indicator to the chosen tab, in the strip's own layout pixels.
     * It sets the indicator's own style directly: a reactive property would
     * schedule a second render after every update, only to say where a box is.
     * The first placement has no transition, so nothing slides in on load.
     */
    #measure(): void {
        const marker = this.marker;
        if (!marker) return;
        const g = this.#geometry();
        if (!g) {
            marker.style.opacity = '0';
            delete marker.dataset.ready;
            return;
        }
        const { list, tab, lr, tr, scale } = g;
        const x =
            (tr.left - lr.left) / scale - list.clientLeft + list.scrollLeft;
        const y = (tr.top - lr.top) / scale - list.clientTop + list.scrollTop;
        const tabs = this.#tabs();
        const index = tabs.indexOf(tab);
        const first = index === 0;
        const last = index === tabs.length - 1;
        marker.dataset.edge =
            first && last ? 'both' : first ? 'start' : last ? 'end' : '';
        const style = marker.style;
        if (this.#underline && this.#vertical) {
            style.transform = `translateY(${y}px)`;
            style.width = '';
            style.height = `${tab.offsetHeight}px`;
        } else if (this.#underline) {
            style.transform = `translateX(${x}px)`;
            style.width = `${tab.offsetWidth}px`;
            style.height = '';
        } else {
            style.transform = `translate(${x}px, ${y}px)`;
            style.width = `${tab.offsetWidth}px`;
            style.height = `${tab.offsetHeight}px`;
        }
        style.opacity = '1';
        if (marker.dataset.ready === undefined)
            requestAnimationFrame(() => {
                if (marker.style.opacity === '1') marker.dataset.ready = '';
            });
    }

    /* Scrolls the strip, and only the strip, so the chosen tab is in view. */
    #scrollToChosen(): void {
        const g = this.#geometry();
        if (!g) return;
        this.#reveal = false;
        const { list, lr, tr, scale } = g;
        const pad = 24;
        if (this.#vertical) {
            if (tr.top < lr.top)
                list.scrollTop -= (lr.top - tr.top) / scale + pad;
            else if (tr.bottom > lr.bottom)
                list.scrollTop += (tr.bottom - lr.bottom) / scale + pad;
        } else if (tr.left < lr.left) {
            list.scrollLeft -= (lr.left - tr.left) / scale + pad;
        } else if (tr.right > lr.right) {
            list.scrollLeft += (tr.right - lr.right) / scale + pad;
        }
    }

    /* Marks the edges of the strip where tabs are scrolled out of sight. */
    #fade = (): void => {
        const list = this.list;
        if (!list) return;
        const vertical = this.#vertical;
        const max = vertical
            ? list.scrollHeight - list.clientHeight
            : list.scrollWidth - list.clientWidth;
        const rtl = !vertical && getComputedStyle(list).direction === 'rtl';
        const at = vertical
            ? list.scrollTop
            : rtl
              ? -list.scrollLeft
              : list.scrollLeft;
        const edges = [];
        if (max > 1 && at > 1) edges.push('start');
        if (max > 1 && at < max - 1) edges.push('end');
        if (edges.length) list.dataset.fade = edges.join(' ');
        else delete list.dataset.fade;
    };

    #onSlotChange = (): void => {
        this.#reveal = true;
        void this.#refresh();
    };

    /* A click on a tab's button chooses it; a link navigates by itself. */
    #onClick = (event: MouseEvent): void => {
        if (this.linked) return;
        const path = event.composedPath();
        const tab = path.find(isTab);
        const button = path.find(
            (node) =>
                node instanceof HTMLButtonElement &&
                node.classList.contains('control'),
        );
        if (tab && button && !tab.disabled) this.#choose(tab.key);
    };

    /* Arrow keys follow the text's direction, so in right to left Arrow Left
       is the next tab, as it is drawn. */
    #onKeydown = (event: KeyboardEvent): void => {
        if (this.linked) return;
        const tabs = this.#tabs().filter((tab) => !tab.disabled);
        const from = event.composedPath().find(isTab);
        const index = from ? tabs.indexOf(from) : -1;
        if (index < 0 || !tabs.length) return;
        const rtl = getComputedStyle(this).direction === 'rtl';
        const [next, previous] = this.#vertical
            ? ['ArrowDown', 'ArrowUp']
            : rtl
              ? ['ArrowLeft', 'ArrowRight']
              : ['ArrowRight', 'ArrowLeft'];
        const count = tabs.length;
        let target: number;
        if (event.key === next) target = (index + 1) % count;
        else if (event.key === previous) target = (index - 1 + count) % count;
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = count - 1;
        else return;
        event.preventDefault();
        const tab = tabs[target];
        if (!tab) return;
        tab.focus();
        this.#choose(tab.key);
    };

    /**
     * Find in page, or a link to text, reached a hidden panel: choose its
     * tab, as a click does. A listener that cancels keeps the panel hidden.
     * @internal
     */
    panelFound(panel: HmiTabPanel): void {
        const tab = this.#tabs().find((t) => t.key === panel.key);
        if (tab && !tab.disabled && !this.linked) this.#choose(tab.key);
        panel.requestUpdate();
    }

    // The tab changes first, so a listener reads the new one; a listener that
    // cancels puts the old one back, unless it has set `value` itself.
    #choose(value: string): void {
        if (value === this.value) return;
        const previous = this.value;
        this.value = value;
        const proceed = emit<TabsChangeDetail>(
            this,
            'hmi-change',
            { value },
            { cancelable: true },
        );
        if (!proceed && this.value === value) this.value = previous;
    }

    /* `linked` is private state, so the map is read untyped. */
    protected override updated(changed: PropertyValues): void {
        if (changed.has('value')) this.#reveal = true;
        if (
            changed.has('value') ||
            changed.has('variant') ||
            changed.has('orientation') ||
            changed.has('fullWidth') ||
            changed.has('linked')
        )
            void this.#refresh();
    }

    /* After the tabs' own first render, so hydrating tabs keep the server's
       DOM; a hydrated root fires no slotchange either. */
    protected override firstUpdated(): void {
        this.#synced = Promise.all(
            [...this.#tabs(), ...this.#panels()].map((el) => el.updateComplete),
        ).then(() => this.#refresh());
    }

    /* Resolves once the tabs and panels show the tabs' state too. */
    protected override async getUpdateComplete(): Promise<boolean> {
        const result = await super.getUpdateComplete();
        await this.#synced;
        await Promise.all(
            [...this.#tabs(), ...this.#panels()].map((el) => el.updateComplete),
        );
        return result;
    }

    override render() {
        const vertical = this.#vertical;
        const list = html`<div
            part="list"
            class="list"
            role=${this.linked ? nothing : 'tablist'}
            aria-label=${this.linked ? nothing : (this.label ?? nothing)}
            aria-orientation=${!this.linked && vertical ? 'vertical' : nothing}
            @click=${this.#onClick}
            @keydown=${this.#onKeydown}
            @scroll=${this.#fade}
        >
            <span part="indicator" class="indicator" aria-hidden="true"></span>
            <slot @slotchange=${this.#onSlotChange}></slot>
        </div>`;
        return html`<div part="base" class="base">
            ${
                this.linked
                    ? html`<nav class="nav" aria-label=${this.label ?? nothing}>
                          ${list}
                      </nav>`
                    : list
            }
            <div part="panels" class="panels" ?hidden=${!this.hasPanels}>
                <slot name="panel" @slotchange=${this.#onSlotChange}></slot>
            </div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tabs': HmiTabs;
    }
}
