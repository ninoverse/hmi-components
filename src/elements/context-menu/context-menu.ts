import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { HmiMenu } from '../menu/menu.js';
import { baseStyles } from '../shared/base.styles.js';
import { activeElementDeep, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { styles } from './context-menu.styles.js';

export interface ContextMenuOpenChangeDetail {
    /** Whether the context menu is open now. */
    open: boolean;
}

// The gap the menu keeps from the edges of the screen, in base units.
const MARGIN = 1;
// How long a touch is held before it opens the menu, and how far, in CSS
// pixels, it may move meanwhile.
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;

// The context menus open now, the last opened last: Escape closes only the last.
const openMenus: HmiContextMenu[] = [];
// The `contextmenu` events a context menu has taken, so one around it, whose
// trigger holds it, lets them be.
const taken = new WeakSet<Event>();

/**
 * Context menu: a card of menu items that opens at the pointer when the trigger
 * is right-clicked, or pressed and held on a touch screen. The card is a
 * `popover="manual"` element in the top layer, so no overflowing ancestor clips
 * it. It is not `popover="auto"`: macOS and Linux fire `contextmenu` when the
 * button goes down, and the light dismiss of an auto popover would close the
 * card as that same press is released, so the element closes it itself.
 *
 * The trigger is the `trigger` slot, and the card's content is the `menu` slot:
 * an `hmi-menu` of `hmi-menu-item`, `hmi-menu-group` and `hmi-menu-separator`.
 * The browser's own context menu is prevented on the trigger and on the card. A
 * context menu inside another one's trigger, such as a row's menu in a list
 * that has one too, takes the right-click on its own trigger, and the outer one
 * stays shut.
 *
 * The keyboard opens it with the Menu key or Shift+F10, from an element inside
 * the trigger that has focus, so the trigger must be focusable, such as with
 * `tabindex="0"`. A context menu is a shortcut: offer its actions another way
 * too, since some keyboards have neither key. Safari on iPhone and iPad fires
 * no `contextmenu`, so a touch held for half a second opens it at the finger;
 * `user-select: none` on the trigger keeps the press from selecting text.
 *
 * The card opens below and after the point, to its right in left-to-right text
 * and its left in right-to-left text, and grows from the corner at the point.
 * Where it does not fit on one side of the point it opens on the other, and
 * only then is pushed back inside the screen, 8px from its edges. It is as wide
 * as its menu, up to 40 base units, 320px, where a long item wraps. A menu
 * taller than the screen scrolls inside the card. Opened from code it sits at the
 * trigger's top-left corner, or top-right in right-to-left text.
 *
 * The element owns `open`. A right-click, a long press, an outside press, focus
 * moving out, Escape, the trigger moving as the page scrolls, a resize and a
 * chosen item, the menu's `hmi-action`, change it and fire `hmi-open-change`
 * with the new state; setting `open` yourself opens or closes it and fires
 * nothing. A right-click on the trigger while it is open moves it to the new
 * point; a press anywhere else outside the card closes it, and a click on its
 * padding or a group's heading leaves it open. Escape closes the last context
 * menu opened and goes no further, so a dialog it sits in stays open.
 *
 * As the user opens it, focus moves to the menu's first item, so the arrow keys
 * and the pointer work at once; after a press no ring shows until a key is
 * used. As the menu closes, focus goes back to where it was if it was in the
 * menu or lost; the browser does not do that for slotted content.
 *
 * Where the browser has no Popover API, the same card is a fixed-position element
 * that the element shows and hides.
 *
 * @tag hmi-context-menu
 * @slot trigger - The element that opens the menu when right-clicked: anything inside it counts. Make it focusable so the keyboard reaches it.
 * @slot menu - The card's content: an `hmi-menu`.
 * @fires {CustomEvent<ContextMenuOpenChangeDetail>} hmi-open-change - The user opened or closed the menu: a right-click, a long press, an outside press, focus moving out, Escape, the trigger scrolling away, a resize or a chosen item. Not cancelable, and not fired when `open` is set from code.
 * @csspart trigger - The wrapper around the trigger slot.
 * @csspart base - The floating card.
 * @csspart panel - The floating card, under its panel-group name.
 *
 * @example
 * <hmi-context-menu>
 *   <div slot="trigger" tabindex="0">Right-click anywhere in this area</div>
 *   <hmi-menu slot="menu" label="Edit">
 *     <hmi-menu-item value="copy" shortcut="⌘C">Copy</hmi-menu-item>
 *     <hmi-menu-item value="delete" danger>Delete</hmi-menu-item>
 *   </hmi-menu>
 * </hmi-context-menu>
 */
@customElement('hmi-context-menu')
export class HmiContextMenu extends LitElement {
    static override styles = [baseStyles, styles];

    /** Whether the context menu is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    @query('.panel') private accessor panel!: HTMLElement;
    @query('.trigger') private accessor trigger!: HTMLElement;
    @query('slot[name="trigger"]')
    private accessor triggerSlot!: HTMLSlotElement;

    // Where the right-click or long press was, until the menu closes.
    #point: { x: number; y: number } | undefined;
    // Where the trigger was as the menu opened: a scroll that moves it closes
    // the menu, which does not follow it.
    #anchorAt: { x: number; y: number } | undefined;
    // The listeners that close the menu; they live while it is open.
    #listeners: AbortController | undefined;
    // What had focus as the menu opened, to give it back as the menu closes.
    #restoreFocusTo: HTMLElement | null = null;
    // A touch held on the trigger, until it opens the menu or lets go.
    #longPress:
        | {
              id: number;
              x: number;
              y: number;
              timer: ReturnType<typeof setTimeout>;
          }
        | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        // A card taken out of the document leaves the top layer: show it again
        // when it comes back still open.
        if (!isServer && this.hasUpdated && this.open) this.#sync();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#stopListening();
        this.#cancelLongPress();
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (isServer) return;
        if (changed.has('open')) this.#sync();
    }

    // Brings the card in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        const native = supportsPopover();
        if (this.open) {
            this.#restoreFocusTo = activeElementDeep(
                document,
            ) as HTMLElement | null;
            if (native && !panel.matches(':popover-open')) panel.showPopover();
            this.#anchorAt = this.#anchorCorner();
            this.#listen();
            this.#place();
        } else {
            if (native && panel.matches(':popover-open')) panel.hidePopover();
            this.#stopListening();
            this.#point = undefined;
            this.#anchorAt = undefined;
            this.#restoreFocus();
        }
    }

    // The browser gives focus back to what had it only when it was inside the
    // card in the node tree, and the menu is slotted: do it here, unless the user
    // has moved focus somewhere else on purpose.
    #restoreFocus(): void {
        const target = this.#restoreFocusTo;
        this.#restoreFocusTo = null;
        const root = this.getRootNode() as Document | ShadowRoot;
        const active = root.activeElement;
        if (
            target?.isConnected &&
            (!active || active === document.body || this.contains(active))
        ) {
            target.focus({ preventScroll: true });
        }
    }

    #listen(): void {
        this.#stopListening();
        this.#listeners = new AbortController();
        openMenus.push(this);
        const { signal } = this.#listeners;
        const close = () => this.#setOpen(false);
        window.addEventListener(
            'scroll',
            () => {
                if (this.#anchorMoved()) close();
            },
            { capture: true, passive: true, signal },
        );
        window.addEventListener('resize', close, { signal });
        document.addEventListener(
            'pointerdown',
            (event) => {
                const path = event.composedPath();
                if (path.includes(this.panel)) return;
                // A right-click on the trigger moves the menu: its `contextmenu`
                // follows this press.
                if (event.button === 2 && path.includes(this.trigger)) return;
                close();
            },
            { capture: true, signal },
        );
        // Focus moving anywhere but the card or the trigger, such as by Tab,
        // closes it.
        document.addEventListener(
            'focusin',
            (event) => {
                const path = event.composedPath();
                // A right-press on the trigger focuses it as it moves the menu.
                if (
                    !path.includes(this.panel) &&
                    !path.includes(this.trigger)
                ) {
                    close();
                }
            },
            { signal },
        );
        // On the window, before anything else hears it: a dialog the menu sits
        // in would close on the same key, and a handled Escape's default is
        // what the browser closes it with.
        window.addEventListener(
            'keydown',
            (event) => {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                if (openMenus.at(-1) !== this) return;
                event.preventDefault();
                event.stopPropagation();
                close();
            },
            { capture: true, signal },
        );
    }

    #stopListening(): void {
        this.#listeners?.abort();
        this.#listeners = undefined;
        const at = openMenus.indexOf(this);
        if (at >= 0) openMenus.splice(at, 1);
    }

    // The trigger's corner, where a menu opened from code sits, and what a
    // scroll is measured against.
    #anchorCorner(): { x: number; y: number } | undefined {
        const box = this.triggerSlot
            ?.assignedElements()[0]
            ?.getBoundingClientRect();
        if (!box) return undefined;
        return { x: this.#rtl() ? box.right : box.left, y: box.top };
    }

    #anchorMoved(): boolean {
        const was = this.#anchorAt;
        const now = this.#anchorCorner();
        if (!was || !now) return true;
        return Math.abs(now.x - was.x) > 0.5 || Math.abs(now.y - was.y) > 0.5;
    }

    #rtl(): boolean {
        return getComputedStyle(this).direction === 'rtl';
    }

    // The card opens below and after the point, and on the other side of it
    // along an axis where it does not fit and that side has more room; then it
    // is pushed inside the screen with a margin. It is measured by its layout
    // size: its entry animation scales it.
    #place(): void {
        const panel = this.panel;
        const point = this.#point ?? this.#anchorCorner() ?? { x: 0, y: 0 };
        const base =
            Number.parseFloat(
                getComputedStyle(panel).getPropertyValue('--_base'),
            ) || 8;
        const margin = base * MARGIN;
        const { clientWidth, clientHeight } = document.documentElement;
        const width = panel.offsetWidth;
        const height = panel.offsetHeight;
        const rtl = this.#rtl();
        // Along each axis: the start of the card, opening forward from the
        // point or back from it.
        const side = (
            at: number,
            size: number,
            room: number,
            back: boolean,
        ) => {
            const forward = room - margin - at;
            const backward = at - margin;
            const fitsForward = back ? backward >= size : forward >= size;
            const otherRoom = back ? forward : backward;
            const ownRoom = back ? backward : forward;
            const flip = !fitsForward && otherRoom > ownRoom;
            const goesBack = back !== flip;
            const start = goesBack ? at - size : at;
            return Math.max(margin, Math.min(start, room - size - margin));
        };
        const x = side(point.x, width, clientWidth, rtl);
        const y = side(point.y, height, clientHeight, false);
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
        // Grow from the corner at the point.
        const originX = x + width / 2 <= point.x ? 'right' : 'left';
        const originY = y + height / 2 <= point.y ? 'bottom' : 'top';
        panel.style.transformOrigin = `${originX} ${originY}`;
    }

    // The menu's first item takes focus, once the menu has rendered.
    #focusMenu(): void {
        const menu = this.querySelector<HmiMenu>(
            ':scope > hmi-menu[slot="menu"]',
        );
        if (!menu) return;
        void this.updateComplete
            .then(() => menu.updateComplete)
            .then(() => {
                if (this.open) menu.focusItem('first');
            });
    }

    // A change the user made: it is told to the consumer. Nothing is told for a
    // change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<ContextMenuOpenChangeDetail>(this, 'hmi-open-change', { open });
    }

    // The user asks for the menu at a point: it opens there, or moves there.
    #openAt(x: number, y: number): void {
        this.#point = { x, y };
        if (this.open) {
            this.#place();
        } else {
            this.#setOpen(true);
        }
        this.#focusMenu();
    }

    #onContextMenu(event: MouseEvent): void {
        // A context menu inside this one's trigger took it.
        if (taken.has(event)) {
            this.#setOpen(false);
            return;
        }
        taken.add(event);
        event.preventDefault();
        this.#cancelLongPress();
        this.#openAt(event.clientX, event.clientY);
    }

    // No browser menu over the card; one around this element lets it be too.
    #onPanelContextMenu(event: MouseEvent): void {
        taken.add(event);
        event.preventDefault();
    }

    // A touch held still on the trigger opens the menu: Safari on iPhone and
    // iPad fires no `contextmenu` for it.
    #onPointerDown(event: PointerEvent): void {
        if (event.pointerType === 'mouse' || !event.isPrimary) return;
        this.#cancelLongPress();
        const { pointerId: id, clientX: x, clientY: y } = event;
        const timer = setTimeout(() => {
            this.#longPress = undefined;
            this.#openAt(x, y);
        }, LONG_PRESS_MS);
        this.#longPress = { id, x, y, timer };
    }

    #onPointerMove(event: PointerEvent): void {
        const press = this.#longPress;
        if (!press || event.pointerId !== press.id) return;
        if (
            Math.hypot(event.clientX - press.x, event.clientY - press.y) >
            LONG_PRESS_SLOP
        ) {
            this.#cancelLongPress();
        }
    }

    #cancelLongPress(): void {
        if (this.#longPress) clearTimeout(this.#longPress.timer);
        this.#longPress = undefined;
    }

    // An item chosen in the menu closes the card, after the handlers on the
    // item have run; a click on the padding or a heading does not.
    #onAction(event: Event): void {
        const source = event.composedPath()[0];
        if (source instanceof Element && source.localName === 'hmi-menu') {
            this.#setOpen(false);
        }
    }

    override render() {
        return html`<span
                part="trigger"
                class="trigger"
                @contextmenu=${this.#onContextMenu}
                @pointerdown=${this.#onPointerDown}
                @pointermove=${this.#onPointerMove}
                @pointerup=${this.#cancelLongPress}
                @pointercancel=${this.#cancelLongPress}
                ><slot name="trigger"></slot
            ></span>
            <div
                part="base panel"
                class="panel"
                popover="manual"
                @contextmenu=${this.#onPanelContextMenu}
                @hmi-action=${this.#onAction}
            >
                ${renderLiquidFilter()}
                <slot name="menu"></slot>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-context-menu': HmiContextMenu;
    }
}
