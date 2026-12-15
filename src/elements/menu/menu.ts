import { html, isServer, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { HmiMenuGroup } from '../menu-group/menu-group.js';
import type { HmiMenuItem } from '../menu-item/menu-item.js';
import type { HmiMenuSeparator } from '../menu-separator/menu-separator.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { styles } from './menu.styles.js';

export interface MenuActionDetail {
    /** The chosen item's `value`. */
    value: string;
    /** The chosen item. */
    item: HmiMenuItem;
}

/** Which item `focusItem()` moves focus to. */
export type MenuFocusTarget = 'first' | 'last';

// How long the typed letters of a typeahead search are kept, in ms.
const TYPEAHEAD_MS = 500;

/**
 * Menu: a vertical list of `hmi-menu-item` rows, with `hmi-menu-group` sets
 * and `hmi-menu-separator` dividers between them. It paints nothing of its own:
 * the surface comes from the `hmi-popover` or `hmi-context-menu` around it, so it
 * can sit in either. On its own it is a transparent column.
 *
 * The list is a `role="menu"`, named by `label`, or by an `aria-label` or
 * `aria-labelledby` on the host. It is one Tab stop: the item last focused, else
 * the first enabled one. ArrowDown and ArrowUp move focus to the next and
 * previous item, wrapping at the ends, Home and End to the first and last, and a
 * typed letter to the next item whose label starts with what was typed. A
 * disabled item takes focus too, as the WAI-ARIA menu pattern advises, but does
 * nothing when chosen; an item that is not rendered, such as one with `hidden`,
 * is skipped. Once focus is in the menu, the pointer moving onto an item focuses
 * it, so the keys go on from there; a press anywhere else in it, such as on a
 * group's heading or a separator, leaves focus where it is.
 *
 * Choosing an item, by a click, Enter or Space, fires `hmi-action` with its
 * `value`. An `hmi-popover` or `hmi-context-menu` around the menu closes on it
 * and gives focus back to the trigger. In a popover, Enter, Space and ArrowDown
 * on the trigger open the menu on its first item, and ArrowUp on its last.
 * Space on a checkbox item toggles it without choosing it, so the menu stays
 * open.
 *
 * When any item has an icon, or is a checkbox or radio item, every row keeps
 * one leading column for it, so the labels line up. An `hmi-menu-group` sets a
 * group of items off with a heading, lined up with the item labels, and its own
 * dividers, names the group for a screen reader, and keeps its radio items one
 * choice: it is how a menu gets headings. An `hmi-menu-separator` draws only
 * between two shown rows or groups: none at the top or bottom, and one where
 * several meet, as when the items between them are `hidden`.
 *
 * @tag hmi-menu
 * @slot - The `hmi-menu-item`, `hmi-menu-group` and `hmi-menu-separator` elements.
 * @csspart base - The column that holds them, with `role="menu"`.
 * @fires {CustomEvent<MenuActionDetail>} hmi-action - An enabled item was chosen, by a click, Enter or Space. `detail.value` is its `value`, `detail.item` the item. Not cancelable.
 *
 * @example
 * <hmi-menu label="Actions">
 *   <hmi-menu-item value="new" shortcut="⌘N">New file</hmi-menu-item>
 *   <hmi-menu-separator></hmi-menu-separator>
 *   <hmi-menu-item value="delete" danger>Delete</hmi-menu-item>
 * </hmi-menu>
 */
@customElement('hmi-menu')
export class HmiMenu extends LitElement {
    static override styles = [baseStyles, styles];

    /** The accessible name of the menu. @default '' */
    @property() accessor label = '';

    @query('.base') private accessor base!: HTMLElement;

    readonly #aria = new HostAriaController(this, () => this.base);

    // The item that is the menu's Tab stop.
    #tabStop: HmiMenuItem | undefined;
    // What has been typed for the typeahead, and when it is forgotten.
    #typed = '';
    #typedAt = 0;
    #observer: MutationObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        // Items come and go, are hidden and disabled, inside wrappers too.
        this.#observer = new MutationObserver(() => this.#syncTabStop());
        this.#observer.observe(this, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['hidden', 'disabled', 'type', 'slot'],
        });
        this.#syncTabStop();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#observer = undefined;
    }

    /** Moves focus to the first or last item that can take it. */
    focusItem(target: MenuFocusTarget = 'first'): void {
        const items = this.#navigable();
        (target === 'last' ? items.at(-1) : items[0])?.focus();
    }

    // The menu's own items, wherever they sit in its light DOM, but not those of
    // a menu inside it.
    #items(): HmiMenuItem[] {
        return Array.from(
            this.querySelectorAll<HmiMenuItem>('hmi-menu-item'),
        ).filter((item) => item.closest('hmi-menu') === this);
    }

    // The items the keys move between: those rendered, disabled ones included.
    #navigable(): HmiMenuItem[] {
        return this.#items().filter((item) =>
            typeof item.checkVisibility === 'function'
                ? item.checkVisibility()
                : !item.closest('[hidden]'),
        );
    }

    // One item is in the Tab order: the one last focused while it is still
    // there and not hidden, else the first enabled one, else the first.
    #syncTabStop(): void {
        const items = this.#items();
        const shown = items.filter(
            (item) => !item.hidden && !item.parentElement?.closest('[hidden]'),
        );
        if (!this.#tabStop || !shown.includes(this.#tabStop)) {
            this.#tabStop =
                shown.find((item) => !item.disabled) ?? shown[0] ?? undefined;
        }
        // When any item has an icon or a mark, every row keeps one leading
        // column, so the labels line up.
        const leadColumn = items.some(
            (item) =>
                item.type === 'checkbox' ||
                item.type === 'radio' ||
                item.querySelector(':scope > [slot="icon"]'),
        );
        for (const item of items) {
            item.tabStop = item === this.#tabStop;
            item.leadColumn = leadColumn;
        }
        // A group draws a divider above when anything comes before it, and
        // below when an item or a label follows: never two between adjacent
        // groups, and none beside a separator.
        const shownSibling = (
            from: Element,
            step: 'previousElementSibling' | 'nextElementSibling',
        ): Element | null => {
            let node = from[step];
            while (node?.hasAttribute('hidden')) node = node[step];
            return node;
        };
        for (const group of this.querySelectorAll<HmiMenuGroup>(
            'hmi-menu-group',
        )) {
            if (group.closest('hmi-menu') !== this) continue;
            const before = shownSibling(group, 'previousElementSibling');
            const after = shownSibling(group, 'nextElementSibling');
            group.separatorBefore =
                !!before && before.localName !== 'hmi-menu-separator';
            group.separatorAfter =
                !!after &&
                after.localName !== 'hmi-menu-separator' &&
                after.localName !== 'hmi-menu-group';
            group.leadColumn = leadColumn;
        }
        // A separator draws only between two shown rows or groups: none at an
        // edge, and one of a run, as when the items between them are hidden.
        for (const separator of this.querySelectorAll<HmiMenuSeparator>(
            'hmi-menu-separator',
        )) {
            if (separator.closest('hmi-menu') !== this) continue;
            const before = shownSibling(separator, 'previousElementSibling');
            let after = shownSibling(separator, 'nextElementSibling');
            while (after?.localName === 'hmi-menu-separator') {
                after = shownSibling(after, 'nextElementSibling');
            }
            separator.collapsed =
                !before || before.localName === 'hmi-menu-separator' || !after;
        }
    }

    #itemIn(event: Event): HmiMenuItem | undefined {
        const items = this.#items();
        return event
            .composedPath()
            .find((node): node is HmiMenuItem =>
                items.includes(node as HmiMenuItem),
            );
    }

    #onFocusIn(event: FocusEvent): void {
        const item = this.#itemIn(event);
        if (!item || item === this.#tabStop) return;
        this.#tabStop = item;
        this.#syncTabStop();
    }

    // Once focus is in the menu, the item under the pointer takes it, so one row
    // is lit and the keys go on from there.
    #onPointerMove(event: PointerEvent): void {
        if (event.pointerType === 'touch') return;
        const item = this.#itemIn(event);
        if (!item || item.matches(':focus-within')) return;
        if (!this.matches(':focus-within')) return;
        item.focus({ preventScroll: true });
    }

    // A press on anything but an item, such as a group's heading, a separator
    // or the gap between rows, leaves focus where it is, as in a native menu,
    // instead of moving it out of the menu, where the keys no longer reach it.
    #onMouseDown(event: MouseEvent): void {
        if (!this.#itemIn(event)) event.preventDefault();
    }

    #onClick(event: MouseEvent): void {
        const item = this.#itemIn(event);
        if (!item || item.disabled) return;
        emit<MenuActionDetail>(this, 'hmi-action', {
            value: item.value,
            item,
        });
    }

    // The item's label: its text outside the icon and shortcut slots, else
    // its name, for an item that shows an icon alone.
    #labelOf(item: HmiMenuItem): string {
        const text = Array.from(item.childNodes)
            .filter((node) => !(node instanceof Element && node.slot))
            .map((node) => node.textContent ?? '')
            .join('')
            .trim();
        return (text || item.label || item.getAttribute('aria-label') || '')
            .trim()
            .toLowerCase();
    }

    #typeahead(
        key: string,
        items: HmiMenuItem[],
        current: number,
    ): HmiMenuItem | undefined {
        const now = Date.now();
        this.#typed =
            now - this.#typedAt > TYPEAHEAD_MS ? key : this.#typed + key;
        this.#typedAt = now;
        const typed = this.#typed;
        // A first letter looks past the current item; more letters may stay on it.
        const from = typed.length === 1 ? current + 1 : Math.max(current, 0);
        const find = (prefix: string, start: number) => {
            for (let i = 0; i < items.length; i++) {
                const item = items[(start + i) % items.length] as HmiMenuItem;
                if (this.#labelOf(item).startsWith(prefix)) return item;
            }
            return undefined;
        };
        // The same letter typed again cycles through the items it starts.
        const repeated = [...typed].every((c) => c === typed[0]);
        return (
            find(typed, from) ??
            (repeated ? find(typed[0] as string, current + 1) : undefined)
        );
    }

    #onKeyDown(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const printable = event.key.length === 1 && event.key !== ' ';
        if (event.shiftKey && !printable) return;
        const items = this.#navigable();
        if (items.length === 0) return;
        const current = items.findIndex((item) =>
            event.composedPath().includes(item),
        );
        let next: HmiMenuItem | undefined;
        if (event.key === 'ArrowDown') {
            next = items[current < 0 ? 0 : (current + 1) % items.length];
        } else if (event.key === 'ArrowUp') {
            next =
                items[
                    current < 0
                        ? items.length - 1
                        : (current - 1 + items.length) % items.length
                ];
        } else if (event.key === 'Home') {
            next = items[0];
        } else if (event.key === 'End') {
            next = items.at(-1);
        } else if (printable) {
            // A field in the menu keeps its own letters.
            const target = event.composedPath()[0];
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable ||
                    target.localName === 'input' ||
                    target.localName === 'textarea')
            ) {
                return;
            }
            next = this.#typeahead(event.key.toLowerCase(), items, current);
            if (!next) return;
        } else {
            return;
        }
        event.preventDefault();
        next?.focus();
    }

    override render() {
        return html`<div
            part="base"
            class="base"
            role="menu"
            aria-label=${this.label || this.#aria.aria('aria-label')}
            @keydown=${this.#onKeyDown}
            @focusin=${this.#onFocusIn}
            @pointermove=${this.#onPointerMove}
            @mousedown=${this.#onMouseDown}
            @click=${this.#onClick}
        >
            <slot @slotchange=${() => this.#syncTabStop()}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-menu': HmiMenu;
    }
}
