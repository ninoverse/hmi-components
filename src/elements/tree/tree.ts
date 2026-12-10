import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import '../tree-item/tree-item.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { activeElementDeep } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { handleNavClick } from '../shared/nav.js';
import type { HmiTreeItem, TreeNavDetail } from '../tree-item/tree-item.js';
import { styles } from './tree.styles.js';

export type { TreeNavDetail } from '../tree-item/tree-item.js';

/** Detail of `hmi-select`. */
export interface TreeSelectDetail {
    /** The `value` of the node that was selected, which `selected` already holds. */
    value: string;
}

/** Detail of `hmi-expanded-change`. */
export interface TreeExpandedChangeDetail {
    /** The `value` of the node that was opened or closed. */
    value: string;
    /** Whether it is open now, as its `expanded` already says. */
    expanded: boolean;
}

const isItem = (node: unknown): node is HmiTreeItem =>
    node instanceof Element && node.localName === 'hmi-tree-item';

/* Content slotted into a row that handles its own click. */
const INTERACTIVE =
    'a[href], button, input, select, textarea, summary, [contenteditable=""], [contenteditable="true"], [role="button"], [role="link"]';

/** The pause after which typed characters start a new search, in ms. */
const TYPEAHEAD_RESET = 500;

/**
 * Accessible tree view, the WAI-ARIA tree pattern: `hmi-tree-item` children,
 * nested to any depth, that open and close, with one selected node and the
 * keyboard of the pattern.
 *
 * The element owns `selected` and each item's `expanded`: a click or a key
 * updates them, then fires the cancelable `hmi-select` or
 * `hmi-expanded-change`. Cancel the event, or set the property back from the
 * listener, to keep the old state. Activating a node selects it, and opens or
 * closes it when it has children; a click on its arrow only opens or closes
 * it. Items with `href` are links: activating one fires its `hmi-nav`, and
 * the page sets `selected` from its route.
 *
 * It is one tab stop: Tab enters on the selected node when it shows, else on
 * the first. Arrow Down and Up move through the nodes that show, Home and End
 * jump to the first and last, Arrow Right opens a closed node or moves to its
 * first child, Arrow Left closes an open node or moves to its parent (the two
 * swap in right-to-left text), Enter or Space activates, `*` opens every
 * sibling of the focused node, and typing moves to the next node whose label
 * starts with what was typed. Disabled nodes are skipped.
 *
 * Name the tree with `label`, or with `aria-label` or `aria-labelledby` on the
 * host.
 *
 * @tag hmi-tree
 * @slot - The root nodes: `hmi-tree-item` elements.
 * @csspart base - The `role="tree"` root.
 * @fires {CustomEvent<TreeSelectDetail>} hmi-select - The user selected a different node without `href`, and `selected` already holds it. Cancelable: `preventDefault()` puts the old `selected` back. `detail` is `{ value }`.
 * @fires {CustomEvent<TreeExpandedChangeDetail>} hmi-expanded-change - The user opened or closed a node, and its `expanded` already says so. Cancelable: `preventDefault()` puts it back. `detail` is `{ value, expanded }`.
 *
 * @example
 * <hmi-tree label="Project files" selected="main">
 *   <hmi-tree-item value="src" label="src" expanded>
 *     <hmi-tree-item value="main" label="main.ts" badge="M"></hmi-tree-item>
 *   </hmi-tree-item>
 *   <hmi-tree-item value="readme" label="README.md"></hmi-tree-item>
 * </hmi-tree>
 */
@customElement('hmi-tree')
export class HmiTree extends LitElement {
    static override styles = [baseStyles, styles];

    /** The `value` of the selected node. Selecting a node sets it; for links, the page sets it from its route. @default undefined */
    @property() accessor selected: string | undefined;

    /** The name of the tree. The host's `aria-label` or `aria-labelledby` name it too. @default undefined */
    @property() accessor label: string | undefined;

    @query('.tree') private accessor base!: HTMLElement | null;

    readonly #aria = new HostAriaController(this, () => this.base);

    /** The node that last had focus, while the focus is in the tree. */
    #active: HmiTreeItem | undefined;
    /** The focus is in the tree, or was on a node that went. */
    #focusWithin = false;
    #syncQueued = false;
    #synced: Promise<void> | undefined;
    #warned = false;
    /** The nodes that showed at the last sync, to find a removed node's neighbour. */
    #order: HmiTreeItem[] = [];
    #typed = '';
    #typedAt = 0;

    #items(): HmiTreeItem[] {
        return Array.from(this.querySelectorAll('hmi-tree-item')).filter(
            (item) => item.parentElement?.closest('hmi-tree') === this,
        );
    }

    /* The node's parent node, or null at the root. */
    #parentOf(item: HmiTreeItem): HmiTreeItem | null {
        const up = item.parentElement?.closest('hmi-tree-item, hmi-tree');
        return isItem(up) ? up : null;
    }

    #depth(item: HmiTreeItem): number {
        let depth = 1;
        for (let p = this.#parentOf(item); p; p = this.#parentOf(p)) depth++;
        return depth;
    }

    /* A node shows while every node above it is open. */
    #shown(item: HmiTreeItem): boolean {
        for (let p = this.#parentOf(item); p; p = this.#parentOf(p))
            if (!p.expanded) return false;
        return true;
    }

    /** The nodes that show and can take the focus, in order. */
    #reachable(): HmiTreeItem[] {
        return this.#items().filter((i) => !i.disabled && this.#shown(i));
    }

    /** The node itself, or the nearest node above it that shows and is enabled. */
    #nearestShown(item: HmiTreeItem): HmiTreeItem | undefined {
        for (let p: HmiTreeItem | null = item; p; p = this.#parentOf(p))
            if (!p.disabled && this.#shown(p)) return p;
        return undefined;
    }

    /** Hears that a node changed. @internal */
    itemChanged(): void {
        if (this.#syncQueued) return;
        this.#syncQueued = true;
        queueMicrotask(() => {
            this.#syncQueued = false;
            this.#sync();
        });
    }

    /* Hands each node its depth, whether it is selected and whether it is the
       tab stop, and keeps the focus in the tree when its node went. */
    #sync(): void {
        if (!this.isConnected) return;
        const items = this.#items();
        const reachable = items.filter((i) => !i.disabled && this.#shown(i));
        const keys = items.map((i) => i.key);
        if (!this.#warned && new Set(keys).size < keys.length) {
            this.#warned = true;
            const twice = keys.find((k, i) => keys.indexOf(k) !== i);
            console.warn(
                `hmi-tree: two nodes share the value "${twice}"; give each its own value, or both show as selected.`,
            );
        }
        const lost =
            this.#focusWithin &&
            this.#active !== undefined &&
            !reachable.includes(this.#active);
        if (lost && this.#active) {
            this.#active = this.#active.isConnected
                ? this.#nearestShown(this.#active)
                : this.#neighbour(this.#active, reachable);
        }
        this.#order = reachable;
        const chosen = reachable.find((i) => i.key === this.selected);
        const stop =
            (this.#active && reachable.includes(this.#active)
                ? this.#active
                : undefined) ??
            chosen ??
            reachable[0];
        for (const item of items) {
            item.level = this.#depth(item);
            item.selected =
                this.selected !== undefined && item.key === this.selected;
            item.tabbable = item === stop;
        }
        if (lost && stop) {
            const focused = activeElementDeep(document);
            const inside = focused && reachable.some((i) => i.row === focused);
            if (!inside) {
                this.#active = stop;
                void stop.updateComplete.then(() => stop.focus());
            }
        }
    }

    /* A removed node's place goes to the node before it that still shows,
       or else the first. */
    #neighbour(
        removed: HmiTreeItem,
        reachable: HmiTreeItem[],
    ): HmiTreeItem | undefined {
        const at = this.#order.indexOf(removed);
        for (let i = at - 1; i >= 0; i--) {
            const before = this.#order[i];
            if (before && reachable.includes(before)) return before;
        }
        return reachable[0];
    }

    #onSlotChange = (): void => this.itemChanged();

    #onFocusIn = (event: FocusEvent): void => {
        const item = event.composedPath().find(isItem);
        if (item && event.composedPath()[0] === item.row) {
            this.#focusWithin = true;
            if (this.#active !== item) {
                this.#active = item;
                this.itemChanged();
            }
        }
    };

    /* Leaving the tree hands the tab stop back to the selected node. A
       focus that goes nowhere is a node that went, or a click on the page:
       the node still showing a frame later tells them apart. */
    #onFocusOut = (event: FocusEvent): void => {
        const to = event.relatedTarget as Node | null;
        if (to && this.#contains(to)) return;
        const from = this.#active;
        const leave = () => {
            this.#focusWithin = false;
            this.#active = undefined;
            this.itemChanged();
        };
        if (to) {
            leave();
            return;
        }
        requestAnimationFrame(() => {
            const focused = activeElementDeep(document);
            if (focused && this.#contains(focused)) return;
            if (from?.isConnected && this.#shown(from)) leave();
            else this.itemChanged();
        });
    };

    #contains(node: Node): boolean {
        for (let n: Node | null = node; n; ) {
            if (n === this) return true;
            n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null);
        }
        return false;
    }

    /* The innermost node an event came from, if it came from its row. */
    #rowEvent(event: Event): HmiTreeItem | undefined {
        const path = event.composedPath();
        const item = path.find(isItem);
        if (!item?.row || !path.includes(item.row)) return undefined;
        return item;
    }

    // Each change happens first, so a listener reads the new state; a
    // listener that cancels puts the old one back, unless it has set the
    // property itself.
    #toggle(item: HmiTreeItem): void {
        if (!item.branch || item.disabled) return;
        const expanded = !item.expanded;
        item.expanded = expanded;
        const proceed = emit<TreeExpandedChangeDetail>(
            this,
            'hmi-expanded-change',
            { value: item.key, expanded },
            { cancelable: true },
        );
        if (!proceed && item.expanded === expanded) item.expanded = !expanded;
        this.itemChanged();
    }

    #select(item: HmiTreeItem): void {
        const value = item.key;
        if (item.disabled || value === this.selected) return;
        const previous = this.selected;
        this.selected = value;
        const proceed = emit<TreeSelectDetail>(
            this,
            'hmi-select',
            { value },
            { cancelable: true },
        );
        if (!proceed && this.selected === value) this.selected = previous;
    }

    #focus(item: HmiTreeItem | undefined): void {
        if (!item) return;
        this.#active = item;
        this.itemChanged();
        item.focus();
    }

    #onClick = (event: MouseEvent): void => {
        const item = this.#rowEvent(event);
        if (!item?.row) return;
        // A control slotted into the row handles its own click.
        for (const node of event.composedPath()) {
            if (node === item.row) break;
            if (node instanceof Element && node.matches(INTERACTIVE)) return;
        }
        const link = item.href !== undefined;
        if (item.disabled) {
            if (link) event.preventDefault();
            return;
        }
        if (
            item.branch &&
            item.arrow &&
            event.composedPath().includes(item.arrow)
        ) {
            if (link) event.preventDefault();
            this.#toggle(item);
            return;
        }
        if (link) {
            handleNavClick<TreeNavDetail>(item, event, {
                value: item.key,
                href: item.href,
            });
            return;
        }
        this.#toggle(item);
        this.#select(item);
    };

    #onKeydown = (event: KeyboardEvent): void => {
        const item = this.#rowEvent(event);
        // Keys typed in content slotted into a row are not the tree's.
        if (!item || event.composedPath()[0] !== item.row) return;
        const reachable = this.#reachable();
        const index = reachable.indexOf(item);
        const rtl = getComputedStyle(this).direction === 'rtl';
        const [open, close] = rtl
            ? ['ArrowLeft', 'ArrowRight']
            : ['ArrowRight', 'ArrowLeft'];
        const link = item.href !== undefined;
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                this.#focus(reachable[index + 1]);
                break;
            case 'ArrowUp':
                event.preventDefault();
                if (index > 0) this.#focus(reachable[index - 1]);
                break;
            case 'Home':
                event.preventDefault();
                this.#focus(reachable[0]);
                break;
            case 'End':
                event.preventDefault();
                this.#focus(reachable.at(-1));
                break;
            case open:
                event.preventDefault();
                if (!item.branch) break;
                if (!item.expanded) this.#toggle(item);
                else {
                    const next = reachable[index + 1];
                    if (next && this.#parentOf(next) === item)
                        this.#focus(next);
                }
                break;
            case close: {
                event.preventDefault();
                if (item.branch && item.expanded) this.#toggle(item);
                else {
                    const parent = this.#parentOf(item);
                    if (parent && !parent.disabled) this.#focus(parent);
                }
                break;
            }
            case 'Enter':
                // A link follows itself, through its click.
                if (link) break;
                event.preventDefault();
                this.#toggle(item);
                this.#select(item);
                break;
            case ' ':
                event.preventDefault();
                if (link) this.#toggle(item);
                else {
                    this.#toggle(item);
                    this.#select(item);
                }
                break;
            case '*': {
                event.preventDefault();
                const parent = this.#parentOf(item);
                for (const sibling of reachable)
                    if (
                        this.#parentOf(sibling) === parent &&
                        sibling.branch &&
                        !sibling.expanded
                    )
                        this.#toggle(sibling);
                break;
            }
            default:
                if (
                    event.key.length === 1 &&
                    event.key !== ' ' &&
                    !event.ctrlKey &&
                    !event.metaKey &&
                    !event.altKey
                ) {
                    this.#typeahead(event.key, reachable, index);
                }
                break;
        }
    };

    /* Moves to the next node, after the focused one and wrapping, whose text
       starts with what was typed since the last pause. A repeated letter
       cycles through the nodes that start with it. */
    #typeahead(char: string, reachable: HmiTreeItem[], index: number): void {
        const now = performance.now();
        if (now - this.#typedAt > TYPEAHEAD_RESET) this.#typed = '';
        this.#typedAt = now;
        this.#typed += char.toLocaleLowerCase();
        const same = [...this.#typed].every((c) => c === this.#typed[0]);
        const search = same ? (this.#typed[0] ?? '') : this.#typed;
        const start = search.length === 1 ? index + 1 : index;
        const count = reachable.length;
        for (let i = 0; i < count; i++) {
            const candidate = reachable[(start + i) % count];
            if (candidate?.text.toLocaleLowerCase().startsWith(search)) {
                this.#focus(candidate);
                return;
            }
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (changed.has('selected')) this.itemChanged();
    }

    /* After the nodes' own first render, so hydrating nodes keep the
       server's DOM; a hydrated root fires no slotchange either. */
    protected override firstUpdated(): void {
        if (isServer) return;
        this.#synced = Promise.all(
            this.#items().map((item) => item.updateComplete),
        ).then(() => this.#sync());
    }

    /* Resolves once the nodes show the tree's state too. */
    protected override async getUpdateComplete(): Promise<boolean> {
        const result = await super.getUpdateComplete();
        await this.#synced;
        await Promise.resolve();
        await Promise.all(this.#items().map((item) => item.updateComplete));
        return result;
    }

    override render() {
        return html`<div
            part="base"
            class="tree"
            role="tree"
            aria-label=${this.label ?? this.#aria.aria('aria-label')}
            @click=${this.#onClick}
            @keydown=${this.#onKeydown}
            @focusin=${this.#onFocusIn}
            @focusout=${this.#onFocusOut}
        >
            <slot @slotchange=${this.#onSlotChange}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tree': HmiTree;
    }
}
