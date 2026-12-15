import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import '../avatar/avatar.js';
import type { HmiMenu } from '../menu/menu.js';
import '../menu/menu.js';
import type { HmiMenuItem } from '../menu-item/menu-item.js';
import '../menu-item/menu-item.js';
import type { PopoverOpenChangeDetail } from '../popover/popover.js';
import '../popover/popover.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { activeElementDeep, readSlots } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './list.styles.js';

/** A row's avatar, when a name alone isn't enough. */
export interface ListAvatar {
    /** The person's name: it draws the initials and picks the colour. */
    name: string;
    /** A photo, drawn in place of the initials. */
    src?: string;
    /**
     * What screen readers hear for the avatar, such as "Assigned to Grace
     * Hopper"; `''` hides it from them. Without it, the avatar is read by its
     * name unless the row's `title` or `subtitle` already says that name.
     */
    label?: string;
}

/** One row of a list. */
export interface ListItem {
    /** Stable, unique identity: keys the row and names its slots (`title-<id>`, …). */
    id: string | number;
    /** Primary line: plain text, or the fallback of the `title-<id>` slot. */
    title?: string;
    /** Secondary line: plain text, or the fallback of the `subtitle-<id>` slot. */
    subtitle?: string;
    /** A leading `<hmi-avatar>`: a name, or a name with a photo and what screen readers hear. */
    avatar?: string | ListAvatar;
    /** Content at the row's end, such as a count or a time: plain text, or the fallback of the `end-<id>` slot. */
    end?: string;
}

/** Detail of `hmi-reorder`. */
export interface ListReorderDetail {
    /** The items in their new order, which `items` already holds. */
    items: ListItem[];
}

type Move = 'up' | 'down' | 'first' | 'last';

/** A press on a handle, which becomes a drag once the pointer moves. */
interface Press {
    index: number;
    pointerId: number;
    startY: number;
    /** Each row's vertical middle when the press began. */
    middles: number[];
    /** How far the row may move up and down and stay inside the list. */
    min: number;
    max: number;
    dragging: boolean;
}

const move = (items: ListItem[], from: number, to: number): ListItem[] => {
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    return next;
};

const fill = (template: string, values: Record<string, string | number>) =>
    template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in values ? String(values[key]) : match,
    );

const same = (a: string | undefined, b: string) =>
    !!a &&
    a.trim().replace(/\s+/g, ' ').toLowerCase() ===
        b.trim().replace(/\s+/g, ' ').toLowerCase();

/** A drag starts once the pointer has moved this far, in px. */
const DRAG_THRESHOLD = 4;

/**
 * Vertical list of rows in one card: an optional avatar, a title and subtitle,
 * and content at the row's end. With `reorderable`, each row has a handle that
 * moves it.
 *
 * A row's `title`, `subtitle` and `end` are text. For richer content, slot an
 * element named `title-<id>`, `subtitle-<id>` or `end-<id>` (the item's `id`),
 * which replaces that text; `start-<id>` puts an icon, an image or a control
 * before the text. A slot named `item-<id>` replaces the whole row. Ids must be
 * unique: a repeated one is reported in the console.
 *
 * The avatar is read by its name unless the row's `title` or `subtitle` already
 * says it; `{ name, src, label }` gives it a photo and the words screen readers
 * hear instead, `label: ''` hiding it from them.
 *
 * **Reordering.** The handle is a menu button: Move up, Move down, Move to top
 * and Move to bottom, each where it applies. Alt+ArrowUp, Alt+ArrowDown,
 * Alt+Home and Alt+End on the handle do the same directly. A pointer, mouse,
 * pen or touch, drags the row by its handle; a line shows where it will land,
 * and Escape cancels the drag. Each move is announced, and focus stays on the
 * moved row's handle. The words are properties: `reorder-label`, `moved-label`
 * and the four `move-*-label`s.
 *
 * The element owns the order: a move sets `items` to a new array in the new
 * order (the old array is not changed) and fires the cancelable `hmi-reorder`.
 * Cancel the event, or set `items` back from the listener, to keep the old
 * order.
 *
 * The host's `aria-label`, `aria-labelledby`, `aria-describedby` and
 * `aria-description` name and describe the list. For a bulleted or numbered
 * list in running text, use a native `<ul>` or `<ol>`: `base.css` gives it
 * the structure's indent and markers in the primary colour, and it takes the
 * font and colour of the text around it.
 *
 * @tag hmi-list
 * @slot item-<id> - The whole row for the item with that id, replacing the avatar, text and end content.
 * @slot start-<id> - Content before the text for the item with that id, such as an icon, an image or a checkbox.
 * @slot title-<id> - Rich title for the item with that id.
 * @slot subtitle-<id> - Rich subtitle for the item with that id.
 * @slot end-<id> - Rich content at the end of the row for the item with that id.
 * @csspart base - The list.
 * @csspart item - One row.
 * @csspart handle - A row's reorder handle, present only when `reorderable`.
 * @csspart start - A row's content before the text.
 * @csspart avatar - A row's `<hmi-avatar>`.
 * @csspart main - A row's title and subtitle.
 * @csspart title - A row's title.
 * @csspart subtitle - A row's subtitle.
 * @csspart end - A row's content at its end.
 * @fires {CustomEvent<ListReorderDetail>} hmi-reorder - A row was moved, with its handle's menu, its keys or a drag, and `items` already holds the new order. Cancelable: `preventDefault()` puts the old order back. `detail.items` is the new order.
 *
 * @example
 * const list = document.querySelector('hmi-list');
 * list.items = [{ id: 1, title: 'Ada', subtitle: 'Engineer' }];
 * list.addEventListener('hmi-reorder', (e) => saveOrder(e.detail.items));
 */
@customElement('hmi-list')
export class HmiList extends LitElement {
    static override styles = [baseStyles, visuallyHiddenStyles, styles];

    /** The rows. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false }) accessor items: ListItem[] =
        [];

    /** Let rows be reordered with a handle: its menu, its keys or a drag. @default false */
    @property({ type: Boolean, reflect: true }) accessor reorderable = false;

    /** Accessible name of each handle; `{title}` is the row's title. @default 'Reorder {title}' */
    @property({ attribute: 'reorder-label' }) accessor reorderLabel =
        'Reorder {title}';

    /** What a screen reader hears after a move; `{title}`, `{position}` and `{count}` are replaced. @default '{title} moved to position {position} of {count}' */
    @property({ attribute: 'moved-label' }) accessor movedLabel =
        '{title} moved to position {position} of {count}';

    /** The handle menu's item that moves the row up one place. @default 'Move up' */
    @property({ attribute: 'move-up-label' }) accessor moveUpLabel = 'Move up';

    /** The handle menu's item that moves the row down one place. @default 'Move down' */
    @property({ attribute: 'move-down-label' }) accessor moveDownLabel =
        'Move down';

    /** The handle menu's item that moves the row to the top. @default 'Move to top' */
    @property({ attribute: 'move-first-label' }) accessor moveFirstLabel =
        'Move to top';

    /** The handle menu's item that moves the row to the bottom. @default 'Move to bottom' */
    @property({ attribute: 'move-last-label' }) accessor moveLastLabel =
        'Move to bottom';

    @state() private accessor dragIndex: number | null = null;
    /** How far the dragged row has moved, in px. */
    @state() private accessor dragY = 0;
    /** The gap the dragged row would land in: before row n, or after the last. */
    @state() private accessor dropGap: number | null = null;
    @state() private accessor announcement = '';
    /** The id of the row whose handle menu is open. */
    @state() private accessor menuId: ListItem['id'] | null = null;
    /** The names of the row slots that hold content. */
    @state() private accessor filled: ReadonlySet<string> = new Set();

    readonly #aria = new HostAriaController(this, () =>
        this.renderRoot.querySelector('[part~="base"]'),
    );

    #focusId: ListItem['id'] | null = null;
    #press: Press | null = null;
    #swallowClick = false;

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (changed.has('items') && !isServer) {
            const seen = new Set<ListItem['id']>();
            for (const { id } of this.items) {
                if (seen.has(id)) {
                    console.warn(
                        `hmi-list: two items share the id "${id}"; ids name the rows' slots and must be unique.`,
                    );
                    break;
                }
                seen.add(id);
            }
        }
    }

    // The order changes first, so a listener reads the new one; a listener that
    // cancels puts the old one back, unless it has set `items` itself.
    #reorder(from: number, to: number): boolean {
        const previous = this.items;
        const items = move(previous, from, to);
        this.items = items;
        const proceed = emit<ListReorderDetail>(
            this,
            'hmi-reorder',
            { items },
            { cancelable: true },
        );
        if (!proceed && this.items === items) this.items = previous;
        return proceed;
    }

    /** Moves a row, keeps focus on its handle, and says where it went. */
    #move(from: number, to: number): void {
        const count = this.items.length;
        if (to < 0 || to >= count || to === from) return;
        const item = this.items[from] as ListItem;
        const title = this.#rowName(item);
        this.#focusId = item.id;
        if (this.#reorder(from, to)) {
            this.announcement = fill(this.movedLabel, {
                title,
                position: to + 1,
                count,
            });
        }
    }

    #target(index: number, where: Move): number {
        const last = this.items.length - 1;
        return where === 'up'
            ? index - 1
            : where === 'down'
              ? index + 1
              : where === 'first'
                ? 0
                : last;
    }

    /** The row's words for the announcement and its menu: its title as it reads. */
    #rowName(item: ListItem): string {
        if (item.title) return item.title;
        const slot = this.renderRoot.querySelector<HTMLSlotElement>(
            `slot[name="${CSS.escape(`title-${item.id}`)}"]`,
        );
        const slotted = slot
            ?.assignedNodes({ flatten: true })
            .map((node) => node.textContent ?? '')
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
        return slotted || item.subtitle || String(item.id);
    }

    #onSlotChange(event: Event): void {
        const slot = event.target as HTMLSlotElement;
        const has = slot.assignedNodes().length > 0;
        if (has === this.filled.has(slot.name)) return;
        const next = new Set(this.filled);
        if (has) next.add(slot.name);
        else next.delete(slot.name);
        this.filled = next;
    }

    #has(item: ListItem, field: 'title' | 'subtitle' | 'end'): boolean {
        return !!item[field] || this.filled.has(`${field}-${item.id}`);
    }

    #onHandleKeydown(event: KeyboardEvent, index: number): void {
        if (event.key === 'Escape' && this.#press?.dragging) {
            event.preventDefault();
            this.#endDrag();
            return;
        }
        if (!event.altKey || event.ctrlKey || event.metaKey) return;
        const where: Move | undefined = (
            {
                ArrowUp: 'up',
                ArrowDown: 'down',
                Home: 'first',
                End: 'last',
            } as const
        )[event.key as 'ArrowUp'];
        if (!where) return;
        event.preventDefault();
        this.#move(index, this.#target(index, where));
    }

    #onMenuPick(index: number, where: Move): void {
        this.menuId = null;
        this.#move(index, this.#target(index, where));
    }

    async #onMenuOpenChange(
        event: CustomEvent<PopoverOpenChangeDetail>,
        item: ListItem,
    ): Promise<void> {
        event.stopPropagation();
        const row = (event.currentTarget as HTMLElement).closest('li');
        if (!event.detail.open) {
            if (this.menuId === item.id) this.menuId = null;
            // Focus left on an item, or nowhere, goes back to the handle.
            const active = this.shadowRoot?.activeElement;
            if (
                active?.localName === 'hmi-menu-item' ||
                activeElementDeep(document) === document.body
            ) {
                row?.querySelector<HTMLElement>('.handle')?.focus();
            }
            return;
        }
        this.menuId = item.id;
        const menu = row?.querySelector<HmiMenu>('hmi-menu');
        if (menu)
            menu.label = fill(this.reorderLabel, {
                title: this.#rowName(item),
            });
        await this.updateComplete;
        row?.querySelector<HmiMenuItem>('hmi-menu-item')?.focus();
    }

    #onMenuKeydown(event: KeyboardEvent, row: Element | null): void {
        if (event.key !== 'Tab') return;
        const popover = row?.querySelector<HTMLElement & { open: boolean }>(
            'hmi-popover',
        );
        if (popover) popover.open = false;
        this.menuId = null;
        row?.querySelector<HTMLElement>('.handle')?.focus();
    }

    #onPointerDown(event: PointerEvent, index: number): void {
        this.#swallowClick = false;
        if (!event.isPrimary || event.button !== 0) return;
        const handle = event.currentTarget as HTMLElement;
        const rows = Array.from(
            this.renderRoot.querySelectorAll<HTMLElement>('[part~="item"]'),
        );
        const base = this.renderRoot
            .querySelector('[part~="base"]')
            ?.getBoundingClientRect();
        const own = rows[index]?.getBoundingClientRect();
        if (!base || !own) return;
        try {
            handle.setPointerCapture(event.pointerId);
        } catch {
            // A pointer the browser doesn't know, such as a synthetic one.
        }
        this.#press = {
            index,
            pointerId: event.pointerId,
            startY: event.clientY,
            middles: rows.map((row) => {
                const box = row.getBoundingClientRect();
                return box.top + box.height / 2;
            }),
            min: base.top - own.top,
            max: base.bottom - own.bottom,
            dragging: false,
        };
    }

    #onPointerMove(event: PointerEvent): void {
        const press = this.#press;
        if (!press || event.pointerId !== press.pointerId) return;
        const dy = event.clientY - press.startY;
        if (!press.dragging) {
            if (Math.abs(dy) < DRAG_THRESHOLD) return;
            press.dragging = true;
            this.dragIndex = press.index;
        }
        event.preventDefault();
        this.dragY = Math.min(press.max, Math.max(press.min, dy));
        const y = event.clientY;
        const gap = press.middles.filter((middle) => middle < y).length;
        const to = gap > press.index ? gap - 1 : gap;
        this.dropGap = to === press.index ? null : gap;
    }

    #onPointerUp(event: PointerEvent): void {
        const press = this.#press;
        if (!press || event.pointerId !== press.pointerId) return;
        const gap = this.dropGap;
        const dragged = press.dragging;
        this.#endDrag();
        if (!dragged) return;
        // The click that ends a drag doesn't open the menu.
        this.#swallowClick = true;
        if (gap === null) return;
        this.#move(press.index, gap > press.index ? gap - 1 : gap);
    }

    #endDrag(): void {
        const press = this.#press;
        this.#press = null;
        if (!press) return;
        this.dragIndex = null;
        this.dragY = 0;
        this.dropGap = null;
    }

    #onClickCapture(event: Event): void {
        if (!this.#swallowClick) return;
        this.#swallowClick = false;
        event.stopPropagation();
        event.preventDefault();
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (!changed.has('items') || this.#focusId === null) return;
        const index = this.items.findIndex((i) => i.id === this.#focusId);
        this.#focusId = null;
        this.renderRoot
            .querySelectorAll<HTMLElement>('.handle')
            [index]?.focus();
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        const aria = (name: Parameters<HostAriaController['aria']>[0]) =>
            this.#aria.aria(name);
        const count = this.items.length;
        const gap = this.dropGap;
        return html`<ul
                part="base"
                class="base"
                role="list"
                aria-label=${aria('aria-label')}
                aria-description=${aria('aria-description')}
                ?hidden=${count === 0}
                data-drop-end=${gap === count}
            >
                ${repeat(
                    this.items,
                    (item) => item.id,
                    (item, index) =>
                        this.#renderItem(
                            item,
                            index,
                            gap === index ? 'before' : undefined,
                        ),
                )}
            </ul>
            ${
                this.reorderable
                    ? html`<div class="visually-hidden" role="status" aria-live="polite">
                          ${this.announcement}
                      </div>`
                    : nothing
            }`;
    }

    #renderAvatar(item: ListItem) {
        const avatar =
            typeof item.avatar === 'string'
                ? { name: item.avatar }
                : item.avatar;
        if (!avatar?.name) return nothing;
        const { label } = avatar;
        // The row's own text already names the person: the avatar says nothing new.
        const repeats =
            label === undefined &&
            (same(item.title, avatar.name) || same(item.subtitle, avatar.name));
        const hidden = repeats || label !== undefined;
        return html`${
            label
                ? html`<span class="visually-hidden">${label}</span>`
                : nothing
        }<hmi-avatar
                part="avatar"
                name=${avatar.name}
                src=${ifDefined(avatar.src)}
                size="medium"
                aria-hidden=${ifDefined(hidden ? 'true' : undefined)}
            ></hmi-avatar>`;
    }

    #renderHandle(item: ListItem, index: number) {
        const count = this.items.length;
        const [before = '', after = ''] = this.reorderLabel.split('{title}');
        const named = this.#has(item, 'title')
            ? `title-${index}`
            : this.#has(item, 'subtitle')
              ? `subtitle-${index}`
              : `id-${index}`;
        const option = (where: Move, label: string, keys: string) => {
            const to = this.#target(index, where);
            // A move that goes nowhere from this row isn't offered.
            if (to === index || to < 0 || to >= count) return nothing;
            return html`<hmi-menu-item
                tabindex="-1"
                shortcut=${keys}
                @click=${() => this.#onMenuPick(index, where)}
                >${label}</hmi-menu-item
            >`;
        };
        const open = this.menuId === item.id;
        return html`<hmi-popover
            class="menu"
            .open=${open}
            @hmi-action=${(e: Event) => e.stopPropagation()}
            @hmi-open-change=${(e: CustomEvent<PopoverOpenChangeDetail>) =>
                this.#onMenuOpenChange(e, item)}
        >
            <button
                slot="trigger"
                type="button"
                part="handle"
                class="handle"
                aria-haspopup="menu"
                aria-labelledby=${`before-${index} ${named} after-${index}`}
                aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+Home Alt+End"
                @keydown=${(e: KeyboardEvent) => this.#onHandleKeydown(e, index)}
                @pointerdown=${(e: PointerEvent) => this.#onPointerDown(e, index)}
                @pointermove=${(e: PointerEvent) => this.#onPointerMove(e)}
                @pointerup=${(e: PointerEvent) => this.#onPointerUp(e)}
                @pointercancel=${() => this.#endDrag()}
                @lostpointercapture=${() => this.#endDrag()}
            >
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <circle cx="6" cy="4" r="1.2" />
                    <circle cx="10" cy="4" r="1.2" />
                    <circle cx="6" cy="8" r="1.2" />
                    <circle cx="10" cy="8" r="1.2" />
                    <circle cx="6" cy="12" r="1.2" />
                    <circle cx="10" cy="12" r="1.2" />
                </svg>
                <span id=${`before-${index}`} hidden>${before}</span>
                <span id=${`after-${index}`} hidden>${after}</span>
                <span id=${`id-${index}`} hidden>${String(item.id)}</span>
            </button>
            <hmi-menu
                @keydown=${(e: KeyboardEvent) =>
                    this.#onMenuKeydown(
                        e,
                        (e.currentTarget as Element).closest('li'),
                    )}
            >
                ${
                    open
                        ? html`${option('up', this.moveUpLabel, 'Alt+↑')}${option(
                              'down',
                              this.moveDownLabel,
                              'Alt+↓',
                          )}${option('first', this.moveFirstLabel, 'Alt+Home')}${option(
                              'last',
                              this.moveLastLabel,
                              'Alt+End',
                          )}`
                        : nothing
                }
            </hmi-menu>
        </hmi-popover>`;
    }

    #renderItem(item: ListItem, index: number, drop: 'before' | undefined) {
        const onSlot = (e: Event) => this.#onSlotChange(e);
        return html`<li
            part="item"
            class="item"
            data-dragging=${this.dragIndex === index}
            style=${styleMap(
                this.dragIndex === index
                    ? { '--_drag-y': `${this.dragY}px` }
                    : {},
            )}
            data-drop=${ifDefined(drop)}
            @click=${{ handleEvent: (e: Event) => this.#onClickCapture(e), capture: true }}
        >
            ${this.reorderable ? this.#renderHandle(item, index) : nothing}
            <slot name=${`item-${item.id}`}>
                <span part="start" class="start" ?hidden=${!this.filled.has(`start-${item.id}`)}
                    ><slot name=${`start-${item.id}`} @slotchange=${onSlot}></slot
                ></span>
                ${this.#renderAvatar(item)}
                <div part="main" class="main">
                    <p
                        part="title"
                        class="title"
                        id=${`title-${index}`}
                        ?hidden=${!this.#has(item, 'title')}
                        ><slot name=${`title-${item.id}`} @slotchange=${onSlot}
                            >${item.title}</slot
                        ></p
                    >
                    <p
                        part="subtitle"
                        class="subtitle"
                        id=${`subtitle-${index}`}
                        ?hidden=${!this.#has(item, 'subtitle')}
                        ><slot name=${`subtitle-${item.id}`} @slotchange=${onSlot}
                            >${item.subtitle}</slot
                        ></p
                    >
                </div>
                <div part="end" class="end" ?hidden=${!this.#has(item, 'end')}
                    ><slot name=${`end-${item.id}`} @slotchange=${onSlot}
                        >${item.end}</slot
                    ></div
                >
            </slot>
        </li>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-list': HmiList;
    }
}
