import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import './list.js';
import type { HmiList, ListItem, ListReorderDetail } from './list.js';
import { List } from './list.react.js';

const ITEMS: ListItem[] = [
    { id: 'a', title: 'Inbox', subtitle: '12 unread', end: 'Live' },
    { id: 'b', title: 'Drafts', avatar: 'Ada Lovelace' },
    { id: 'c', title: 'Archive' },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-list') as HmiList;
    await el.updateComplete;
    return el;
}

/* Slotted content updates the list again on slotchange: let it settle. */
const settle = async (el: HmiList) => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await el.updateComplete;
};

const all = (el: HmiList, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );

const handle = (el: HmiList, index: number) =>
    all(el, 'handle')[index] as HTMLElement;

const ids = (items: ListItem[]) => items.map((i) => i.id);

const deepFocus = () => {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement;
    }
    return active;
};

const status = (el: HmiList) =>
    el.shadowRoot?.querySelector('[role="status"]')?.textContent?.trim();

function onReorder(el: HmiList) {
    const seen: ListReorderDetail[] = [];
    el.addEventListener('hmi-reorder', (e) =>
        seen.push((e as CustomEvent<ListReorderDetail>).detail),
    );
    return seen;
}

const key = (target: Element, k: string, altKey = true) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: k,
            altKey,
            bubbles: true,
            composed: true,
            cancelable: true,
        }),
    );

const pointer = (target: Element, type: string, clientY: number) =>
    target.dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            composed: true,
            cancelable: true,
            isPrimary: true,
            button: 0,
            pointerId: 1,
            clientY,
        }),
    );

const middle = (node: Element) => {
    const box = node.getBoundingClientRect();
    return box.top + box.height / 2;
};

/** Presses a row's handle and moves the pointer to `y`, without letting go. */
async function dragTo(el: HmiList, from: number, y: number) {
    const grip = handle(el, from);
    pointer(grip, 'pointerdown', middle(grip));
    pointer(grip, 'pointermove', middle(grip) + 6);
    pointer(grip, 'pointermove', y);
    await el.updateComplete;
    return grip;
}

async function openMenu(el: HmiList, index: number) {
    handle(el, index).focus();
    await userEvent.keyboard('{Enter}');
    await el.updateComplete;
    await settle(el);
}

const menuItems = (el: HmiList) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('hmi-menu-item') ?? [],
    );

afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

describe('hmi-list', () => {
    it('registers', () => {
        expect(customElements.get('hmi-list')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        const box = all(el, 'base')[0]?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('reflects reorderable', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        el.reorderable = true;
        await el.updateComplete;
        expect(el.hasAttribute('reorderable')).toBe(true);
        el.removeAttribute('reorderable');
        expect(el.reorderable).toBe(false);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        expect(el.reorderable).toBe(true);
        el.removeAttribute('reorderable');
        expect(el.reorderable).toBe(false);
    });

    it('renders a list with a row per item', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        expect(all(el, 'base')[0]?.getAttribute('role')).toBe('list');
        expect(all(el, 'item')).toHaveLength(3);
        expect(all(el, 'title').map((t) => t.textContent?.trim())).toEqual([
            'Inbox',
            'Drafts',
            'Archive',
        ]);
    });

    it('shows subtitle and end only for items that have them', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        const rows = all(el, 'item');
        const visible = (row: Element, part: string) =>
            row.querySelector<HTMLElement>(`[part~="${part}"]`)?.hidden ===
            false;
        expect(visible(rows[0] as Element, 'subtitle')).toBe(true);
        expect(visible(rows[0] as Element, 'end')).toBe(true);
        expect(rows[0]?.querySelector('[part~="end"]')?.textContent).toContain(
            'Live',
        );
        expect(visible(rows[1] as Element, 'subtitle')).toBe(false);
        expect(visible(rows[2] as Element, 'end')).toBe(false);
        expect(visible(rows[0] as Element, 'start')).toBe(false);
    });

    it('takes items as a property only: an items attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-list items='[{"id":1,"title":"A"}]'></hmi-list>`,
        );
        expect(all(el, 'item')).toHaveLength(0);
    });

    it('projects title, subtitle, start and end slots by id, with the text as fallback', async () => {
        const el = await fixture(
            html`<hmi-list .items=${ITEMS}>
                <b slot="title-a">Rich</b>
                <i slot="subtitle-c">Added</i>
                <u slot="end-c">Tail</u>
                <svg slot="start-b"></svg>
            </hmi-list>`,
        );
        await settle(el);
        const slotOf = (name: string) =>
            el.shadowRoot?.querySelector<HTMLSlotElement>(
                `slot[name="${name}"]`,
            ) as HTMLSlotElement;
        expect(slotOf('title-a').assignedElements()[0]?.textContent).toBe(
            'Rich',
        );
        expect(slotOf('title-b').assignedElements()).toHaveLength(0);
        // Slotted content shows even when the item has no text for the field.
        expect(slotOf('subtitle-c').parentElement?.hidden).toBe(false);
        expect(slotOf('end-c').parentElement?.hidden).toBe(false);
        expect(slotOf('start-b').parentElement?.hidden).toBe(false);
        expect(slotOf('start-a').parentElement?.hidden).toBe(true);
    });

    it('projects an item-<id> slot over the whole row', async () => {
        const el = await fixture(
            html`<hmi-list .items=${ITEMS}>
                <div slot="item-b">Custom row</div>
            </hmi-list>`,
        );
        const slot = all(el, 'item')[1]?.querySelector<HTMLSlotElement>(
            'slot[name="item-b"]',
        );
        expect(slot?.assignedElements()[0]?.textContent).toBe('Custom row');
    });

    it('uses the divider token between rows', async () => {
        const el = await fixture(
            html`<hmi-list
                style="--list-divider-style: dashed; --outline-variant: gray"
                .items=${ITEMS}
            ></hmi-list>`,
        );
        const [first, , last] = all(el, 'item');
        expect(getComputedStyle(first as Element).borderBottomStyle).toBe(
            'dashed',
        );
        expect(getComputedStyle(last as Element).borderBottomStyle).toBe(
            'none',
        );
    });

    it('draws nothing without rows', async () => {
        const el = await fixture(
            html`<hmi-list
                style="--outline-variant: gray"
                .items=${[]}
            ></hmi-list>`,
        );
        expect(el.getBoundingClientRect().height).toBe(0);
    });

    it('sets the end text in the subtitle type, not the page', async () => {
        const el = await fixture(
            html`<div style="font: 20px serif">
                <hmi-list .items=${[{ id: 1, subtitle: 'Sub', end: 'End' }]}></hmi-list>
            </div>`,
        );
        const end = getComputedStyle(all(el, 'end')[0] as Element);
        const subtitle = getComputedStyle(all(el, 'subtitle')[0] as Element);
        expect(end.fontSize).toBe(subtitle.fontSize);
        expect(end.fontFamily).toBe(subtitle.fontFamily);
    });

    it('moves the end content under the text in a narrow column, and wraps long words', async () => {
        const el = await fixture(
            html`<hmi-list
                style="width: 220px; --space-6: 12px; --space-8: 16px"
                reorderable
                .items=${[
                    {
                        id: 1,
                        title: 'Weekly production summary for every line',
                        end: 'Press, 16:30',
                    },
                    { id: 2, title: 'Supercalifragilisticexpialidociously' },
                ]}
            ></hmi-list>`,
        );
        const [main] = all(el, 'main');
        expect(main?.getBoundingClientRect().width).toBeGreaterThan(120);
        const end = all(el, 'end')[0] as HTMLElement;
        expect(end.getBoundingClientRect().top).toBeGreaterThan(
            (main as HTMLElement).getBoundingClientRect().bottom - 1,
        );
        const long = all(el, 'title')[1] as HTMLElement;
        expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth);
    });

    it('does not light a row up on hover', async () => {
        const el = await fixture(
            html`<hmi-list
                style="--surface-container: rgb(1, 2, 3)"
                .items=${ITEMS}
            ></hmi-list>`,
        );
        const row = all(el, 'item')[0] as HTMLElement;
        const before = getComputedStyle(row).backgroundColor;
        await userEvent.hover(row);
        expect(getComputedStyle(row).backgroundColor).toBe(before);
    });

    it('warns of a repeated id', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await fixture(
            html`<hmi-list
                .items=${[{ id: 1, title: 'A' }, { id: 1, title: 'B' }]}
            ></hmi-list>`,
        );
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('"1"'));
    });
});

describe('hmi-list names', () => {
    it('is named and described by the host ARIA', async () => {
        const el = await fixture(
            html`<span id="list-desc">Drag to reorder</span
                ><hmi-list
                    aria-label="Team"
                    aria-describedby="list-desc"
                    .items=${ITEMS}
                ></hmi-list>`,
        );
        await settle(el);
        const base = all(el, 'base')[0] as HTMLElement & {
            ariaDescribedByElements: Element[] | null;
        };
        expect(base.getAttribute('aria-label')).toBe('Team');
        expect(base.ariaDescribedByElements?.[0]?.id).toBe('list-desc');
        el.setAttribute('aria-label', 'Crew');
        await settle(el);
        expect(base.getAttribute('aria-label')).toBe('Crew');
    });

    it('hides an avatar whose name the row already says, and names it otherwise', async () => {
        const el = await fixture(
            html`<hmi-list
                .items=${[
                    { id: 1, avatar: 'Ada Lovelace', title: 'ada  lovelace' },
                    { id: 2, avatar: 'Alan Turing', subtitle: 'Alan Turing' },
                    { id: 3, avatar: 'Grace Hopper', title: 'Fire drill' },
                ]}
            ></hmi-list>`,
        );
        const avatars = all(el, 'avatar');
        expect(avatars.map((a) => a.getAttribute('aria-hidden'))).toEqual([
            'true',
            'true',
            null,
        ]);
    });

    it('takes an avatar with a photo and the words screen readers hear', async () => {
        const src =
            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
        const el = await fixture(
            html`<hmi-list
                .items=${[
                    {
                        id: 1,
                        avatar: {
                            name: 'Grace Hopper',
                            src,
                            label: 'Assigned to Grace Hopper',
                        },
                        title: 'Replace the pump seal',
                    },
                    {
                        id: 2,
                        avatar: { name: 'Alan Turing', label: '' },
                        title: 'Fire drill',
                    },
                ]}
            ></hmi-list>`,
        );
        const [first, second] = all(el, 'item');
        const avatar = first?.querySelector('[part~="avatar"]');
        expect(avatar?.getAttribute('src')).toBe(src);
        expect(avatar?.getAttribute('aria-hidden')).toBe('true');
        expect(
            first?.querySelector('.visually-hidden')?.textContent?.trim(),
        ).toBe('Assigned to Grace Hopper');
        expect(
            second
                ?.querySelector('[part~="avatar"]')
                ?.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(second?.querySelector('.visually-hidden')).toBeNull();
    });

    it("names each handle after its row's title, slotted or not, in the reorder-label's words", async () => {
        const el = await fixture(
            html`<hmi-list
                reorderable
                reorder-label="Sposta {title}"
                .items=${[{ id: 'a', title: 'Inbox' }, { id: 'b' }, { id: 'c', subtitle: 'Older' }]}
                ><b slot="title-b">Drafts</b></hmi-list
            >`,
        );
        await settle(el);
        const name = (index: number) =>
            (handle(el, index).getAttribute('aria-labelledby') ?? '')
                .split(' ')
                .map((id) => el.shadowRoot?.getElementById(id)?.textContent)
                .join('')
                .replace(/\s+/g, ' ')
                .trim();
        expect(name(0)).toBe('Sposta Inbox');
        // A slotted title names it through its slot: the browser reads the
        // slotted text, which textContent doesn't reach.
        const named = (index: number) =>
            (handle(el, index).getAttribute('aria-labelledby') ?? '')
                .split(' ')
                .map((id) => el.shadowRoot?.getElementById(id));
        expect(
            named(1)[1]
                ?.querySelector<HTMLSlotElement>('slot')
                ?.assignedElements()[0]?.textContent,
        ).toBe('Drafts');
        expect(named(2)[1]?.textContent?.trim()).toBe('Older');
    });

    it('has no live region unless reorderable', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        expect(el.shadowRoot?.querySelector('[role="status"]')).toBeNull();
        expect(all(el, 'status')).toHaveLength(0);
    });
});

describe('hmi-list reordering', () => {
    it('shows a handle that is a menu button with its shortcuts, and no draggable rows', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        expect(all(el, 'handle')).toHaveLength(3);
        expect(handle(el, 0).getAttribute('aria-haspopup')).toBe('menu');
        expect(handle(el, 0).getAttribute('aria-keyshortcuts')).toBe(
            'Alt+ArrowUp Alt+ArrowDown Alt+Home Alt+End',
        );
        // Only the handle drags, so a row's text can be selected.
        expect(all(el, 'item')[0]?.getAttribute('draggable')).toBeNull();
    });

    it('draws no handle unless reorderable', async () => {
        const el = await fixture(html`<hmi-list .items=${ITEMS}></hmi-list>`);
        expect(all(el, 'handle')).toHaveLength(0);
    });

    it('draws the handle in a colour role, at least 24px square', async () => {
        const el = await fixture(
            html`<hmi-list
                reorderable
                style="--on-surface-variant: rgb(1, 2, 3); --space-2: 1px"
                .items=${ITEMS}
            ></hmi-list>`,
        );
        const grip = handle(el, 0);
        expect(getComputedStyle(grip).color).toBe('rgb(1, 2, 3)');
        const box = grip.getBoundingClientRect();
        expect(box.width).toBeGreaterThanOrEqual(24);
        expect(box.height).toBeGreaterThanOrEqual(24);
    });

    it("opens the handle's menu with Enter, offering only the moves that apply", async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        await openMenu(el, 0);
        expect(menuItems(el).map((i) => i.textContent?.trim())).toEqual([
            'Move down',
            'Move to bottom',
        ]);
        const first = menuItems(el)[0] as HTMLElement;
        const focus = deepFocus();
        expect(
            focus === first || !!first.shadowRoot?.contains(focus as Node),
        ).toBe(true);
    });

    it('moves a row from its menu, keeps focus on its handle and announces the move', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        await openMenu(el, 0);
        menuItems(el)[1]?.click();
        await el.updateComplete;
        await el.updateComplete;
        expect(ids(seen[0]?.items ?? [])).toEqual(['b', 'c', 'a']);
        expect(el.shadowRoot?.activeElement).toBe(handle(el, 2));
        expect(status(el)).toBe('Inbox moved to position 3 of 3');
        expect(el.shadowRoot?.querySelector('hmi-popover[open]')).toBeNull();
    });

    it('closes the menu with Escape and gives focus back to the handle', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        await openMenu(el, 1);
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.shadowRoot?.activeElement).toBe(handle(el, 1));
        expect(el.shadowRoot?.querySelector('hmi-popover[open]')).toBeNull();
    });

    it('moves a row down and up with Alt+ArrowDown and Alt+ArrowUp on its handle', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        key(handle(el, 0), 'ArrowDown');
        await el.updateComplete;
        key(handle(el, 2), 'ArrowUp');
        expect(ids(seen[0]?.items ?? [])).toEqual(['b', 'a', 'c']);
        expect(ids(seen[1]?.items ?? [])).toEqual(['b', 'c', 'a']);
    });

    it('moves a row to the end and the start with Alt+End and Alt+Home', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        key(handle(el, 0), 'End');
        await el.updateComplete;
        key(handle(el, 2), 'Home');
        expect(ids(seen[0]?.items ?? [])).toEqual(['b', 'c', 'a']);
        expect(ids(seen[1]?.items ?? [])).toEqual(['a', 'b', 'c']);
    });

    it('ignores arrow keys without Alt and moves past either end', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        key(handle(el, 0), 'ArrowDown', false);
        key(handle(el, 0), 'ArrowUp');
        key(handle(el, 2), 'ArrowDown');
        key(handle(el, 0), 'Home');
        expect(seen).toHaveLength(0);
    });

    it('keeps focus on the moved row and announces the move in the moved-label words', async () => {
        const el = await fixture(
            html`<hmi-list
                reorderable
                moved-label="{title}: {position}/{count}"
                .items=${ITEMS}
            ></hmi-list>`,
        );
        handle(el, 0).focus();
        key(handle(el, 0), 'ArrowDown');
        await el.updateComplete;
        await el.updateComplete;
        expect(ids(el.items)).toEqual(['b', 'a', 'c']);
        expect(el.shadowRoot?.activeElement).toBe(handle(el, 1));
        expect(status(el)).toBe('Inbox: 2/3');
    });

    it('announces a slotted title by its text', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${[{ id: 'x' }, { id: 'y' }]}
                ><b slot="title-x">Rich one</b></hmi-list
            >`,
        );
        await settle(el);
        key(handle(el, 0), 'ArrowDown');
        await el.updateComplete;
        expect(status(el)).toBe('Rich one moved to position 2 of 2');
    });

    it('announces nothing and keeps the row when a listener cancels a keyboard move', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        el.addEventListener('hmi-reorder', (e) => e.preventDefault());
        handle(el, 0).focus();
        key(handle(el, 0), 'ArrowDown');
        await el.updateComplete;
        expect(ids(el.items)).toEqual(['a', 'b', 'c']);
        expect(el.shadowRoot?.activeElement).toBe(handle(el, 0));
        expect(status(el)).toBe('');
    });

    it('drags a row by its handle, with a line where it will land', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        const rows = all(el, 'item');
        const last = (rows[2] as HTMLElement).getBoundingClientRect();
        const grip = await dragTo(el, 0, last.bottom - 2);
        expect(rows[0]?.dataset.dragging).toBe('true');
        const base = all(el, 'base')[0] as HTMLElement;
        expect(base.dataset.dropEnd).toBe('true');
        pointer(grip, 'pointerup', last.bottom - 2);
        await el.updateComplete;
        expect(ids(seen[0]?.items ?? [])).toEqual(['b', 'c', 'a']);
        expect(status(el)).toBe('Inbox moved to position 3 of 3');
        expect(rows[0]?.dataset.dragging).toBe('false');
    });

    it('marks the row the dragged one will go before, in the primary colour', async () => {
        const el = await fixture(
            html`<hmi-list
                reorderable
                style="--primary: rgb(9, 8, 7)"
                .items=${ITEMS}
            ></hmi-list>`,
        );
        const rows = all(el, 'item');
        const first = (rows[0] as HTMLElement).getBoundingClientRect();
        await dragTo(el, 2, first.top + 4);
        expect(rows[0]?.dataset.drop).toBe('before');
        expect(
            getComputedStyle(rows[0] as Element, '::before').backgroundColor,
        ).toBe('rgb(9, 8, 7)');
    });

    it('shows no line where a drop would leave the row in place', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const rows = all(el, 'item');
        await dragTo(el, 1, middle(rows[1] as Element) + 10);
        expect(rows.map((row) => row.dataset.drop ?? '-')).toEqual([
            '-',
            '-',
            '-',
        ]);
    });

    it('cancels a drag with Escape', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        const rows = all(el, 'item');
        const last = (rows[2] as HTMLElement).getBoundingClientRect();
        const grip = await dragTo(el, 0, last.bottom - 2);
        key(grip, 'Escape', false);
        pointer(grip, 'pointerup', last.bottom - 2);
        await el.updateComplete;
        expect(seen).toHaveLength(0);
        expect(rows[0]?.dataset.dragging).toBe('false');
    });

    it('opens no menu on the click that ends a drag', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const rows = all(el, 'item');
        const last = (rows[2] as HTMLElement).getBoundingClientRect();
        const grip = await dragTo(el, 0, last.bottom - 2);
        pointer(grip, 'pointerup', last.bottom - 2);
        grip.click();
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector('hmi-popover[open]')).toBeNull();
        handle(el, 1).click();
        await el.updateComplete;
        expect(
            el.shadowRoot?.querySelector('hmi-popover[open]'),
        ).not.toBeNull();
    });

    it('takes no drag from a row outside its handle', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        const rows = all(el, 'item');
        const title = all(el, 'title')[0] as HTMLElement;
        pointer(title, 'pointerdown', middle(title));
        pointer(title, 'pointermove', middle(rows[2] as Element));
        pointer(title, 'pointerup', middle(rows[2] as Element));
        await el.updateComplete;
        expect(seen).toHaveLength(0);
        expect(rows[0]?.dataset.dragging).toBe('false');
    });

    it('owns the order: a move sets items to a new array, then fires a cancelable hmi-reorder that leaves the shadow root', async () => {
        const items = [...ITEMS];
        const el = await fixture(
            html`<hmi-list reorderable .items=${items}></hmi-list>`,
        );
        let event: CustomEvent<ListReorderDetail> | undefined;
        let itemsDuring: ListItem[] | undefined;
        document.addEventListener(
            'hmi-reorder',
            (e) => {
                event = e as CustomEvent<ListReorderDetail>;
                itemsDuring = el.items;
            },
            { once: true },
        );
        key(handle(el, 0), 'End');
        expect(ids(event?.detail.items ?? [])).toEqual(['b', 'c', 'a']);
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(itemsDuring).toBe(event?.detail.items);
        await el.updateComplete;
        expect(ids(el.items)).toEqual(['b', 'c', 'a']);
        expect(ids(items)).toEqual(['a', 'b', 'c']);
    });

    it('keeps the old order when a listener cancels, or the one a listener sets', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const cancel = (e: Event) => e.preventDefault();
        el.addEventListener('hmi-reorder', cancel);
        key(handle(el, 0), 'End');
        await el.updateComplete;
        expect(el.items).toBe(ITEMS);
        el.removeEventListener('hmi-reorder', cancel);
        el.addEventListener('hmi-reorder', () => {
            el.items = ITEMS;
        });
        key(handle(el, 1), 'ArrowUp');
        await el.updateComplete;
        expect(el.items).toBe(ITEMS);
    });

    it('fires nothing for items set from code', async () => {
        const el = await fixture(
            html`<hmi-list reorderable .items=${ITEMS}></hmi-list>`,
        );
        const seen = onReorder(el);
        el.items = [...ITEMS].reverse();
        await el.updateComplete;
        expect(seen).toHaveLength(0);
    });
});

describe('List (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: ListReorderDetail[] = [];
        await act(async () => {
            root.render(
                createElement(List, {
                    items: ITEMS,
                    reorderable: true,
                    onReorder: (e) => seen.push(e.detail),
                }),
            );
        });
        const el = host.querySelector('hmi-list') as HmiList;
        await el.updateComplete;
        expect(all(el, 'item')).toHaveLength(3);
        expect(el.hasAttribute('reorderable')).toBe(true);
        key(handle(el, 0), 'ArrowDown');
        expect(ids(seen[0]?.items ?? [])).toEqual(['b', 'a', 'c']);
        await act(async () => root.unmount());
    });
});
