import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../badge/badge.js';
import type { BadgeVariant } from '../badge/badge.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import '../spinner/spinner.js';
import { styles } from './tree-item.styles.js';

/** Detail of `hmi-nav`, fired by an item that links. */
export interface TreeNavDetail {
    /** The item's `value`, or its label. */
    value: string;
    /** The item's `href`. For a router that navigates itself. */
    href: string | undefined;
}

/** What an item tells the tree it belongs to. @internal */
interface TreeHost {
    itemChanged(): void;
}

const isTree = (node: Element | null): node is Element & TreeHost =>
    node?.localName === 'hmi-tree';

const chevron = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M4 6l4 4 4-4" />
</svg>`;

/**
 * One node of an `hmi-tree`. Its label is `label`, or content slotted as
 * `label`; its child nodes are `hmi-tree-item` children, to any depth, shown
 * while it is `expanded`. An element slotted as `icon` goes before the label,
 * `badge` is the text of a trailing `hmi-badge`, and content slotted as `end`
 * goes after the label in its place. A click on a button or link slotted into
 * the row is that control's, not the node's; nothing in the row is reachable
 * with the keyboard, so give a node's actions another way in too.
 *
 * `has-children` draws the expand arrow before any child exists: opening the
 * node fires the tree's `hmi-expanded-change`, and the page appends the
 * children, with `loading` set while it fetches them.
 *
 * An item with `href` is a link: activating it fires the cancelable `hmi-nav`
 * and leaves the tree's `selected` to the page, as a route does, and the
 * selected link is the current page. A modified click (ctrl, cmd, shift, alt
 * or a non-primary button) fires nothing, so the browser can open it in a new
 * tab.
 *
 * The tree runs the keyboard, the tab stop and the selection. Style an item by
 * its state with `:state(selected)`, such as
 * `hmi-tree-item:state(selected)::part(label)`.
 *
 * @tag hmi-tree-item
 * @slot - The child nodes: `hmi-tree-item` elements.
 * @slot label - Rich content for the label, in place of `label`.
 * @slot icon - An icon before the label.
 * @slot end - Content after the label, in place of the badge.
 * @csspart row - The node's own row: the `role="treeitem"` element, a link with `href`.
 * @csspart chevron - The expand arrow of a node with children.
 * @csspart icon - The icon.
 * @csspart label - The label.
 * @csspart badge - The `hmi-badge`.
 * @csspart spinner - The `hmi-spinner` shown while `loading`.
 * @csspart group - The `role="group"` holding the child nodes.
 * @fires {CustomEvent<TreeNavDetail>} hmi-nav - An item with `href` was activated. Cancelable: cancel it to keep the browser from following `href`. `detail` is `{ value, href }`. Bubbles out of the tree.
 *
 * @example
 * <hmi-tree-item value="src" label="src" expanded>
 *   <hmi-tree-item value="main" label="main.ts" badge="M"></hmi-tree-item>
 * </hmi-tree-item>
 */
@customElement('hmi-tree-item')
export class HmiTreeItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The node's identity: what the tree's `selected` matches and what its events report. Empty uses the label. @default '' */
    @property() accessor value = '';

    /** The node's text. Content slotted as `label` replaces it. @default undefined */
    @property() accessor label: string | undefined;

    /** The node's page. With it, the node is a link firing `hmi-nav`, and the page sets the tree's `selected`. @default undefined */
    @property() accessor href: string | undefined;

    /** The child nodes show. The tree sets it when the user opens or closes the node. @default false */
    @property({ type: Boolean, reflect: true }) accessor expanded = false;

    /** The node can't be selected or opened, and the arrow keys skip it. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** The node has children not added yet: it draws the expand arrow, and the page appends them when it opens. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'has-children' })
    accessor hasChildren = false;

    /** The children are being fetched: a spinner shows in the row, and the node reads as busy. @default false */
    @property({ type: Boolean, reflect: true }) accessor loading = false;

    /** Text of a trailing badge, such as a count. None draws no badge. @default undefined */
    @property() accessor badge: string | undefined;

    /** The badge's variant. @default 'default' */
    @property({ attribute: 'badge-variant' }) accessor badgeVariant:
        | BadgeVariant
        | undefined;

    /** The node is the tree's selected one. The tree sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor selected = false;

    /** The node is the tree's one tab stop. The tree sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor tabbable = false;

    /** The node's depth, from 1. The tree sets it; 0 leaves it to the browser. @internal */
    @property({ type: Number, attribute: false }) accessor level = 0;

    @state() private accessor hasItems = false;

    @query('.row') private accessor rowEl!: HTMLElement | null;

    @query('.chevron') private accessor chevronEl!: HTMLElement | null;

    readonly #internals = isServer ? undefined : this.attachInternals();

    /** The node's text: `label`, or the text slotted as `label`. */
    get text(): string {
        if (this.label) return this.label;
        const slotted = Array.from(this.children).find(
            (child) => child.getAttribute('slot') === 'label',
        );
        return (slotted?.textContent ?? '').replace(/\s+/g, ' ').trim();
    }

    /** What the tree's `selected` matches: `value`, or the node's text. */
    get key(): string {
        return this.value || this.text;
    }

    /** The node opens: it has child nodes, or `has-children`. */
    get branch(): boolean {
        return this.hasItems || this.hasChildren;
    }

    /** The `role="treeitem"` row. @internal */
    get row(): HTMLElement | null {
        return this.rowEl;
    }

    /** The expand arrow. @internal */
    get arrow(): HTMLElement | null {
        return this.chevronEl;
    }

    /** Moves the focus to the node's row. */
    override focus(options?: FocusOptions): void {
        this.rowEl?.focus(options);
    }

    #tree(): (Element & TreeHost) | null {
        const tree = this.parentElement?.closest('hmi-tree') ?? null;
        return isTree(tree) ? tree : null;
    }

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (!changed.has('selected')) return;
        const states = this.#internals?.states as CustomStateSet | undefined;
        if (this.selected) states?.add('selected');
        else states?.delete('selected');
    }

    /* The tree reads every node's state, so it hears of each change. The
       ones it sets itself, it already knows. */
    protected override updated(changed: PropertyValues<this>): void {
        const own = [...changed.keys()].some(
            (key) =>
                key !== 'selected' && key !== 'tabbable' && key !== 'level',
        );
        if (own) this.#tree()?.itemChanged();
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    #onItems = (event: Event): void => {
        const slot = event.target as HTMLSlotElement;
        this.hasItems = slot
            .assignedElements()
            .some((el) => el.localName === 'hmi-tree-item');
        this.#tree()?.itemChanged();
    };

    #renderRow(branch: boolean) {
        return html`<span
                part="chevron"
                class="chevron"
                aria-hidden="true"
                ?data-open=${this.expanded}
                >${branch ? chevron : nothing}</span
            ><span part="icon" class="icon" aria-hidden="true" hidden
                ><slot
                    name="icon"
                    @slotchange=${(e: Event) => toggleEmpty(e, false)}
                ></slot></span
            ><span part="label" class="label"
                ><slot name="label">${this.label ?? nothing}</slot></span
            >${
                this.loading
                    ? html`<hmi-spinner
                          part="spinner"
                          size="small"
                          label=""
                      ></hmi-spinner>`
                    : nothing
            }<span class="end"
                ><slot name="end"
                    ><hmi-badge
                        part="badge"
                        variant=${this.badgeVariant ?? 'default'}
                        ?hidden=${!this.badge}
                        >${this.badge ?? nothing}</hmi-badge
                    ></slot
                ></span
            >`;
    }

    override render() {
        // The server sees no slotchange: an open node draws as a branch there.
        const branch = this.branch || (isServer && this.expanded);
        const level = this.level > 0 ? String(this.level) : nothing;
        const expanded = branch ? String(this.expanded) : nothing;
        const disabled = this.disabled ? 'true' : nothing;
        const busy = this.loading ? 'true' : nothing;
        const owns = branch ? 'group' : nothing;
        const tabindex = this.tabbable ? '0' : '-1';
        const row =
            this.href !== undefined
                ? html`<a
                      part="row"
                      class="row"
                      role="treeitem"
                      href=${this.disabled ? nothing : this.href}
                      aria-current=${this.selected ? 'page' : nothing}
                      aria-level=${level}
                      aria-expanded=${expanded}
                      aria-disabled=${disabled}
                      aria-busy=${busy}
                      aria-owns=${owns}
                      tabindex=${tabindex}
                      >${this.#renderRow(branch)}</a
                  >`
                : html`<div
                      part="row"
                      class="row"
                      role="treeitem"
                      aria-selected=${this.selected ? 'true' : 'false'}
                      aria-level=${level}
                      aria-expanded=${expanded}
                      aria-disabled=${disabled}
                      aria-busy=${busy}
                      aria-owns=${owns}
                      tabindex=${tabindex}
                  >
                      ${this.#renderRow(branch)}
                  </div>`;
        return html`${row}<div
                part="group"
                class="group"
                id="group"
                role="group"
                ?hidden=${!branch || !this.expanded}
            >
                <slot @slotchange=${this.#onItems}></slot>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tree-item': HmiTreeItem;
    }
}
