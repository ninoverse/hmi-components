import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import '../menu-group/menu-group.js';
import '../menu-separator/menu-separator.js';
import './context-menu.js';
import type {
    ContextMenuOpenChangeDetail,
    HmiContextMenu,
} from './context-menu.js';
import { ContextMenu } from './context-menu.react.js';
import { styles } from './context-menu.styles.js';

const MENU = html`<hmi-menu slot="menu" label="Edit">
    <hmi-menu-group id="group" label="Clipboard">
        <hmi-menu-item id="copy" shortcut="⌘C">Copy</hmi-menu-item>
        <hmi-menu-item id="paste" disabled>Paste</hmi-menu-item>
    </hmi-menu-group>
    <hmi-menu-separator></hmi-menu-separator>
    <hmi-menu-item id="delete" danger>Delete</hmi-menu-item>
</hmi-menu>`;

async function fixture(menu = MENU) {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 100px 200px">
                <hmi-context-menu>
                    <div slot="trigger" id="area" style="width: 300px; height: 150px; background: #ddd">Right-click</div>
                    ${menu}
                </hmi-context-menu>
            </div>
            <div id="outside" style="position: absolute; left: 0; top: 500px; width: 60px; height: 40px"></div>
            <div style="height: 3000px"></div>`,
        host,
    );
    const el = host.querySelector('hmi-context-menu') as HmiContextMenu;
    await el.updateComplete;
    for (const item of el.querySelectorAll('hmi-menu-item, hmi-menu-group')) {
        await (item as unknown as { updateComplete: Promise<unknown> })
            .updateComplete;
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const panel = (el: HmiContextMenu) =>
    el.shadowRoot?.querySelector('.panel') as HTMLElement;
const area = (el: HmiContextMenu) => el.querySelector('#area') as HTMLElement;
const item = (el: HmiContextMenu, id: string) =>
    el.querySelector(`#${id}`) as HTMLElement;
const isShown = (el: HmiContextMenu) => panel(el).matches(':popover-open');
// Once the menu has opened and its first item has taken focus.
const settled = async (el: HmiContextMenu) => {
    await el.updateComplete;
    await (
        el.querySelector('hmi-menu') as unknown as {
            updateComplete: Promise<unknown>;
        } | null
    )?.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const listen = (el: HmiContextMenu) => {
    const events: CustomEvent<ContextMenuOpenChangeDetail>[] = [];
    el.addEventListener('hmi-open-change', (e) =>
        events.push(e as CustomEvent<ContextMenuOpenChangeDetail>),
    );
    return events;
};

// A `contextmenu` event at a point of the page, as a right-click or, with a
// button other than 2, as the Menu key sends it.
function contextMenu(el: HTMLElement, x: number, y: number, button = 2) {
    const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: x,
        clientY: y,
        button,
    });
    el.dispatchEvent(event);
    return event;
}

beforeEach(async () => {
    await page.viewport(1000, 700);
    // A viewport change reaches the page as a resize a frame later, which would
    // close a menu opened in the meantime.
    await frame();
    await frame();
});

afterEach(async () => {
    document.body.replaceChildren();
    window.scrollTo(0, 0);
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-context-menu', () => {
    it('registers', () => {
        expect(customElements.get('hmi-context-menu')).toBeDefined();
    });

    it('is closed by default, reflects open, and shows its card in the top layer from open', async () => {
        const el = await fixture();
        expect(el.open).toBe(false);
        expect(isShown(el)).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(true);
        expect(isShown(el)).toBe(true);
        // Not auto: its light dismiss would close the menu as the right-click that opened it is released.
        expect(panel(el).getAttribute('popover')).toBe('manual');
        el.open = false;
        await el.updateComplete;
        expect(isShown(el)).toBe(false);
        expect(el.hasAttribute('open')).toBe(false);
    });

    it('exposes the trigger wrapper and the card as base and panel, with the menu slot', async () => {
        const el = await fixture();
        expect(el.shadowRoot?.querySelector('[part="trigger"]')).not.toBeNull();
        expect(panel(el).getAttribute('part')).toBe('base panel');
        const slot = panel(el).querySelector(
            'slot[name="menu"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements().map((e) => e.localName)).toEqual([
            'hmi-menu',
        ]);
    });

    it('paints the card from the panel tokens, embeds the liquid filter and is at least 144px wide', async () => {
        const el = await fixture();
        el.style.cssText =
            '--panel-bg: rgb(1, 2, 3); --panel-border: rgb(4, 5, 6); --on-background: rgb(7, 8, 9)';
        el.open = true;
        await el.updateComplete;
        const style = getComputedStyle(panel(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.borderTopColor).toBe('rgb(4, 5, 6)');
        expect(style.color).toBe('rgb(7, 8, 9)');
        expect(style.minWidth).toBe('144px');
        expect(panel(el).querySelector('filter#liquid-glass')).not.toBeNull();
    });

    describe('opening at the pointer', () => {
        it('opens at the point of a right-click on the trigger, and prevents the native menu', async () => {
            const el = await fixture();
            const event = contextMenu(area(el), 320, 260);
            await el.updateComplete;
            expect(event.defaultPrevented).toBe(true);
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
            const box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(320, 0);
            expect(box.top).toBeCloseTo(260, 0);
        });

        it('opens from a right-click on anything inside the trigger', async () => {
            const el = await fixture(
                html`<hmi-menu slot="menu"><hmi-menu-item>One</hmi-menu-item></hmi-menu>`,
            );
            const inner = document.createElement('span');
            inner.textContent = 'inner';
            area(el).append(inner);
            contextMenu(inner, 300, 250);
            await el.updateComplete;
            expect(el.open).toBe(true);
        });

        it('opens from a real right-click, at the pointer', async () => {
            const el = await fixture();
            await userEvent.click(area(el), {
                button: 'right',
                position: { x: 40, y: 30 },
            });
            await el.updateComplete;
            // The press that opened it ends after it opened: that must not close it.
            await wait(150);
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
            const trigger = area(el).getBoundingClientRect();
            const box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(trigger.left + 40, 0);
            expect(box.top).toBeCloseTo(trigger.top + 30, 0);
        });

        it('is as wide as its content, whatever the room beside the pointer', async () => {
            const el = await fixture();
            contextMenu(area(el), 150, 150);
            await el.updateComplete;
            const near = panel(el).getBoundingClientRect().width;
            el.open = false;
            await el.updateComplete;
            contextMenu(area(el), 985, 150);
            await el.updateComplete;
            expect(panel(el).getBoundingClientRect().width).toBeCloseTo(
                near,
                0,
            );
        });

        it('grows no wider than 40 base units, a long item wrapping', async () => {
            const el = await fixture(
                html`<hmi-menu slot="menu" label="File">
                    <hmi-menu-item id="rename">Rename</hmi-menu-item>
                    <hmi-menu-item id="move">Move to “Quarterly planning notes for the design system, final, really final (2).md”</hmi-menu-item>
                </hmi-menu>`,
            );
            contextMenu(area(el), 150, 150);
            await el.updateComplete;
            expect(panel(el).getBoundingClientRect().width).toBeCloseTo(320, 0);
            expect(
                item(el, 'move').getBoundingClientRect().height,
            ).toBeGreaterThan(
                item(el, 'rename').getBoundingClientRect().height * 1.5,
            );
        });

        it('opens before and above the point where it does not fit after and below it, growing from the corner at the point', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            expect(panel(el).style.transformOrigin).toBe('left top');
            el.open = false;
            await el.updateComplete;
            contextMenu(area(el), 990, 680);
            await el.updateComplete;
            const box = panel(el).getBoundingClientRect();
            expect(box.right).toBeCloseTo(990, 0);
            expect(box.bottom).toBeCloseTo(680, 0);
            expect(panel(el).style.transformOrigin).toBe('right bottom');
        });

        it('opens to the left of the point in right-to-left text, and to the right where that does not fit', async () => {
            const el = await fixture();
            el.closest('div')?.setAttribute('dir', 'rtl');
            contextMenu(area(el), 600, 260);
            await el.updateComplete;
            let box = panel(el).getBoundingClientRect();
            expect(box.right).toBeCloseTo(600, 0);
            expect(box.top).toBeCloseTo(260, 0);
            expect(panel(el).style.transformOrigin).toBe('right top');
            el.open = false;
            await el.updateComplete;
            contextMenu(area(el), 20, 260);
            await el.updateComplete;
            box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(20, 0);
        });

        it('is pushed inside the screen with a margin of 8px where it fits on neither side', async () => {
            const el = await fixture();
            contextMenu(area(el), 2, 3);
            await el.updateComplete;
            const corner = panel(el).getBoundingClientRect();
            expect(corner.left).toBeCloseTo(8, 0);
            expect(corner.top).toBeCloseTo(8, 0);
            el.open = false;
            await el.updateComplete;
        });

        it('caps a menu taller than the screen at the screen less the margins, and scrolls it inside the card, which a scroll there keeps open', async () => {
            const items = Array.from(
                { length: 60 },
                (_, i) => html`<hmi-menu-item>Item ${i + 1}</hmi-menu-item>`,
            );
            const el = await fixture(
                html`<hmi-menu slot="menu" label="Tall">${items}</hmi-menu>`,
            );
            contextMenu(area(el), 320, 350);
            await settled(el);
            const card = panel(el);
            const box = card.getBoundingClientRect();
            expect(box.top).toBeCloseTo(8, 0);
            expect(box.bottom).toBeCloseTo(700 - 8, 0);
            expect(card.scrollHeight).toBeGreaterThan(card.clientHeight);
            card.scrollTop = 60;
            await frame();
            await frame();
            expect(card.scrollTop).toBe(60);
            expect(el.open).toBe(true);
        });

        it('moves to the new point on a second right-click on the trigger, without closing', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            const events = listen(el);
            // A right-click is a press, then the contextmenu.
            area(el).dispatchEvent(
                new PointerEvent('pointerdown', {
                    bubbles: true,
                    composed: true,
                    button: 2,
                }),
            );
            contextMenu(area(el), 400, 300);
            await el.updateComplete;
            expect(el.open).toBe(true);
            expect(events).toHaveLength(0);
            const box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(400, 0);
            expect(box.top).toBeCloseTo(300, 0);
        });

        it('closes on a left-button press on the trigger', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            area(el).dispatchEvent(
                new PointerEvent('pointerdown', {
                    bubbles: true,
                    composed: true,
                    button: 0,
                }),
            );
            await el.updateComplete;
            expect(el.open).toBe(false);
        });

        it('opens at the trigger’s top-left corner when open is set from code', async () => {
            const el = await fixture();
            el.open = true;
            await el.updateComplete;
            const trigger = area(el).getBoundingClientRect();
            const box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(trigger.left, 0);
            expect(box.top).toBeCloseTo(trigger.top, 0);
        });

        it('forgets the point once closed, so a later open from code is at the corner again', async () => {
            const el = await fixture();
            contextMenu(area(el), 420, 320);
            await el.updateComplete;
            el.open = false;
            await el.updateComplete;
            el.open = true;
            await el.updateComplete;
            const trigger = area(el).getBoundingClientRect();
            expect(panel(el).getBoundingClientRect().left).toBeCloseTo(
                trigger.left,
                0,
            );
        });
    });

    describe('open-change', () => {
        it('tells the consumer of a right-click, not cancelable', async () => {
            const el = await fixture();
            const events = listen(el);
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            expect(events[0]?.cancelable).toBe(false);
        });

        it('tells nothing when open is set from code', async () => {
            const el = await fixture();
            const events = listen(el);
            el.open = true;
            await el.updateComplete;
            el.open = false;
            await el.updateComplete;
            await wait(20);
            expect(events).toHaveLength(0);
        });
    });

    describe('dismissal', () => {
        it('closes on Escape, and tells the consumer', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            const events = listen(el);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('closes on a click outside, and stays open on a click on its padding or a group’s heading', async () => {
            const el = await fixture();
            el.style.setProperty('--space-2', '6px');
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            const events = listen(el);
            await userEvent.click(item(el, 'group'), {
                position: { x: 20, y: 4 },
            });
            expect(el.open).toBe(true);
            await userEvent.click(panel(el), { position: { x: 3, y: 3 } });
            expect(el.open).toBe(true);
            expect(events).toHaveLength(0);
            await userEvent.click(
                document.getElementById('outside') as HTMLElement,
            );
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('closes when an item is activated, after the item’s own handler ran', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            const order: string[] = [];
            item(el, 'copy').addEventListener('click', () =>
                order.push(`copy while ${el.open ? 'open' : 'closed'}`),
            );
            el.addEventListener('hmi-open-change', (e) =>
                order.push(
                    `open-change ${(e as CustomEvent<ContextMenuOpenChangeDetail>).detail.open}`,
                ),
            );
            await userEvent.click(item(el, 'copy'));
            await el.updateComplete;
            expect(order).toEqual(['copy while open', 'open-change false']);
            expect(el.open).toBe(false);
        });

        it('closes when an item is activated from the keyboard', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260, 0);
            await settled(el);
            expect(document.activeElement).toBe(item(el, 'copy'));
            await userEvent.keyboard('{Enter}');
            await el.updateComplete;
            expect(el.open).toBe(false);
        });

        it('stays open for a disabled item', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            await userEvent.click(item(el, 'paste'), { force: true });
            expect(el.open).toBe(true);
        });

        it('closes when a link item is chosen', async () => {
            const el = await fixture(
                html`<hmi-menu slot="menu" label="Links">
                    <hmi-menu-item id="docs" value="docs" href="#docs">Docs</hmi-menu-item>
                </hmi-menu>`,
            );
            contextMenu(area(el), 320, 260);
            await settled(el);
            await userEvent.click(item(el, 'docs'));
            await el.updateComplete;
            expect(el.open).toBe(false);
            history.replaceState(null, '', location.pathname + location.search);
        });

        it('stays open for a plain button in the card that is not a menu item', async () => {
            const el = await fixture(
                html`<div slot="menu"><button id="plain">Plain</button></div>`,
            );
            el.open = true;
            await el.updateComplete;
            await userEvent.click(item(el, 'plain'));
            expect(el.open).toBe(true);
        });

        it('keeps the browser’s own menu off the open card', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await settled(el);
            const event = contextMenu(item(el, 'copy'), 340, 280);
            expect(event.defaultPrevented).toBe(true);
            expect(el.open).toBe(true);
        });

        it('closes on Escape without closing a dialog it sits in', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<dialog id="dialog">
                    <hmi-context-menu>
                        <div slot="trigger" id="in-dialog" style="width: 200px; height: 100px">Right-click</div>
                        <hmi-menu slot="menu"><hmi-menu-item>One</hmi-menu-item></hmi-menu>
                    </hmi-context-menu>
                </dialog>`,
                host,
            );
            const dialog = host.querySelector('dialog') as HTMLDialogElement;
            dialog.showModal();
            const el = host.querySelector('hmi-context-menu') as HmiContextMenu;
            await el.updateComplete;
            contextMenu(
                host.querySelector('#in-dialog') as HTMLElement,
                320,
                260,
            );
            await settled(el);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(dialog.open).toBe(true);
            dialog.close();
        });

        it('closes only the last menu opened on Escape', async () => {
            const first = await fixture();
            const second = await fixture();
            first.open = true;
            await first.updateComplete;
            second.open = true;
            await second.updateComplete;
            await userEvent.keyboard('{Escape}');
            await second.updateComplete;
            expect(second.open).toBe(false);
            expect(first.open).toBe(true);
            await userEvent.keyboard('{Escape}');
            await first.updateComplete;
            expect(first.open).toBe(false);
        });

        it('stays open for a scroll that leaves the trigger where it was', async () => {
            const el = await fixture();
            const box = document.createElement('div');
            box.style.cssText =
                'position: fixed; right: 0; bottom: 0; width: 100px; height: 60px; overflow: auto';
            box.innerHTML = '<div style="height: 400px"></div>';
            document.body.append(box);
            contextMenu(area(el), 320, 260);
            await settled(el);
            box.scrollTop = 50;
            await frame();
            await frame();
            expect(el.open).toBe(true);
        });

        it('stays open for a page scroll made just before the right-click, whose event comes after it', async () => {
            const el = await fixture();
            // The scroll happens now; its event is sent with the next frame,
            // after the menu has opened where the trigger now is.
            window.scrollTo(0, 30);
            contextMenu(area(el), 320, 230);
            await el.updateComplete;
            await frame();
            await frame();
            expect(el.open).toBe(true);
        });

        it('closes when the page scrolls, and when the window resizes', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            window.scrollTo(0, 40);
            await frame();
            await frame();
            expect(el.open).toBe(false);
            contextMenu(area(el), 320, 200);
            await el.updateComplete;
            expect(el.open).toBe(true);
            window.dispatchEvent(new Event('resize'));
            expect(el.open).toBe(false);
        });

        it('stops listening for scroll and resize once closed', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            el.open = false;
            await el.updateComplete;
            const events = listen(el);
            window.scrollTo(0, 40);
            window.dispatchEvent(new Event('resize'));
            await frame();
            expect(events).toHaveLength(0);
        });

        it('opens only the innermost context menu for a right-click on a trigger inside another’s', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-context-menu id="outer">
                    <div slot="trigger" id="folder" style="padding: 40px; width: 400px">
                        Folder
                        <hmi-context-menu id="inner">
                            <div slot="trigger" id="file" style="width: 200px; height: 40px">file.pdf</div>
                            <hmi-menu slot="menu"><hmi-menu-item>Open</hmi-menu-item></hmi-menu>
                        </hmi-context-menu>
                    </div>
                    <hmi-menu slot="menu"><hmi-menu-item>New</hmi-menu-item></hmi-menu>
                </hmi-context-menu>`,
                host,
            );
            const outer = host.querySelector('#outer') as HmiContextMenu;
            const inner = host.querySelector('#inner') as HmiContextMenu;
            await outer.updateComplete;
            await inner.updateComplete;
            contextMenu(host.querySelector('#folder') as HTMLElement, 20, 20);
            await outer.updateComplete;
            expect(outer.open).toBe(true);
            const event = contextMenu(
                host.querySelector('#file') as HTMLElement,
                60,
                60,
            );
            await outer.updateComplete;
            await inner.updateComplete;
            expect(event.defaultPrevented).toBe(true);
            expect(inner.open).toBe(true);
            expect(outer.open).toBe(false);
            // A right-click on the inner card opens nothing around it either.
            const onCard = contextMenu(
                inner.querySelector('hmi-menu-item') as HTMLElement,
                70,
                70,
            );
            await outer.updateComplete;
            expect(onCard.defaultPrevented).toBe(true);
            expect(outer.open).toBe(false);
        });

        it('shows its card again when taken out of the document and put back while open', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await el.updateComplete;
            const other = document.createElement('div');
            document.body.append(other);
            el.remove();
            other.append(el);
            await el.updateComplete;
            expect(isShown(el)).toBe(true);
        });
    });

    describe('focus', () => {
        const focusedItem = (el: HmiContextMenu) =>
            (el.querySelector('hmi-menu-item:focus') as HTMLElement | null)?.id;

        it('moves focus to the first item as the user opens it, from a right-click or the keyboard', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260, 2);
            await settled(el);
            expect(focusedItem(el)).toBe('copy');
            el.open = false;
            await el.updateComplete;
            contextMenu(area(el), 320, 260, -1);
            await settled(el);
            expect(focusedItem(el)).toBe('copy');
        });

        it('focuses the first item after a real right-click, and the arrows go on from it', async () => {
            const el = await fixture();
            await userEvent.click(area(el), {
                button: 'right',
                position: { x: 40, y: 30 },
            });
            await settled(el);
            expect(focusedItem(el)).toBe('copy');
            await userEvent.keyboard('{ArrowDown}');
            expect(focusedItem(el)).toBe('paste');
            expect(el.open).toBe(true);
        });

        it('focuses the first item the menu can reach: a hidden one is skipped, a disabled one takes it', async () => {
            const el = await fixture(
                html`<hmi-menu slot="menu">
                    <hmi-menu-item id="gone" hidden>Gone</hmi-menu-item>
                    <hmi-menu-item id="off" disabled>Off</hmi-menu-item>
                    <hmi-menu-item id="on">On</hmi-menu-item>
                </hmi-menu>`,
            );
            contextMenu(area(el), 320, 260);
            await settled(el);
            expect(focusedItem(el)).toBe('off');
        });

        it('moves focus to the first item again when a right-click moves the open menu', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260);
            await settled(el);
            item(el, 'delete').focus();
            contextMenu(area(el), 400, 300);
            await settled(el);
            expect(focusedItem(el)).toBe('copy');
        });

        it('does not move focus when open is set from code', async () => {
            const el = await fixture();
            el.open = true;
            await settled(el);
            expect(focusedItem(el)).toBeUndefined();
        });

        it('gives focus back on Escape', async () => {
            const el = await fixture();
            const before = document.createElement('button');
            before.textContent = 'before';
            document.body.prepend(before);
            before.focus();
            contextMenu(area(el), 320, 260, 0);
            await settled(el);
            expect(focusedItem(el)).toBe('copy');
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(before);
        });

        it('gives focus back to where it was when a chosen item closes the menu', async () => {
            const el = await fixture();
            const before = document.createElement('button');
            before.textContent = 'before';
            document.body.prepend(before);
            before.focus();
            contextMenu(area(el), 320, 260, 2);
            await settled(el);
            await userEvent.click(item(el, 'copy'));
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(before);
        });

        it('closes, and leaves focus where the user moved it, when focus leaves the card', async () => {
            const el = await fixture();
            const other = document.createElement('button');
            document.body.append(other);
            contextMenu(area(el), 320, 260);
            await settled(el);
            const events = listen(el);
            other.focus();
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
            expect(document.activeElement).toBe(other);
        });

        it('closes when Tab moves focus out of the menu', async () => {
            const el = await fixture();
            const after = document.createElement('button');
            after.textContent = 'after';
            document.body.append(after);
            contextMenu(area(el), 320, 260);
            await settled(el);
            await userEvent.tab();
            await el.updateComplete;
            expect(el.open).toBe(false);
        });

        it('stays open when a right-press on the trigger focuses it to move the menu', async () => {
            const el = await fixture();
            area(el).tabIndex = 0;
            contextMenu(area(el), 320, 260);
            await settled(el);
            const events = listen(el);
            await userEvent.click(area(el), {
                button: 'right',
                position: { x: 60, y: 50 },
            });
            await settled(el);
            expect(el.open).toBe(true);
            expect(events).toHaveLength(0);
        });

        it('does not scroll the page when it takes focus', async () => {
            const el = await fixture();
            contextMenu(area(el), 320, 260, 0);
            await settled(el);
            await frame();
            expect(window.scrollY).toBe(0);
            expect(el.open).toBe(true);
        });
    });

    describe('long press', () => {
        const touch = (
            target: HTMLElement,
            type: string,
            x: number,
            y: number,
            pointerType = 'touch',
        ) =>
            target.dispatchEvent(
                new PointerEvent(type, {
                    bubbles: true,
                    composed: true,
                    pointerId: 7,
                    isPrimary: true,
                    pointerType,
                    clientX: x,
                    clientY: y,
                }),
            );

        afterEach(() => {
            vi.useRealTimers();
        });

        it('opens at the finger after a touch held for half a second', async () => {
            const el = await fixture();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const events = listen(el);
            touch(area(el), 'pointerdown', 300, 250);
            vi.advanceTimersByTime(450);
            await el.updateComplete;
            expect(el.open).toBe(false);
            vi.advanceTimersByTime(100);
            await el.updateComplete;
            expect(el.open).toBe(true);
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
            const box = panel(el).getBoundingClientRect();
            expect(box.left).toBeCloseTo(300, 0);
            expect(box.top).toBeCloseTo(250, 0);
        });

        it('opens nothing for a touch that moves, lifts early, or a mouse held down', async () => {
            const el = await fixture();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            touch(area(el), 'pointerdown', 300, 250);
            touch(area(el), 'pointermove', 300, 270);
            vi.advanceTimersByTime(600);
            touch(area(el), 'pointerdown', 300, 250);
            vi.advanceTimersByTime(200);
            touch(area(el), 'pointerup', 300, 250);
            vi.advanceTimersByTime(600);
            touch(area(el), 'pointerdown', 300, 250, 'mouse');
            vi.advanceTimersByTime(600);
            await el.updateComplete;
            expect(el.open).toBe(false);
        });

        it('turns the system callout off on the trigger', () => {
            expect(styles.cssText).toMatch(
                /::slotted\(\[slot='trigger'\]\)\s*\{\s*-webkit-touch-callout: none;/,
            );
        });
    });

    describe('where the browser has no Popover API', () => {
        const withoutPopoverApi = async (run: () => Promise<void>) => {
            const proto = HTMLElement.prototype;
            const descriptor = Object.getOwnPropertyDescriptor(
                proto,
                'popover',
            );
            Reflect.deleteProperty(proto, 'popover');
            try {
                await run();
            } finally {
                if (descriptor)
                    Object.defineProperty(proto, 'popover', descriptor);
            }
        };

        it('opens at the point without showing a popover', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture();
                const events = listen(el);
                contextMenu(area(el), 320, 260);
                await el.updateComplete;
                expect(el.open).toBe(true);
                expect(isShown(el)).toBe(false);
                expect(panel(el).style.left).toBe('320px');
                expect(events.map((e) => e.detail.open)).toEqual([true]);
            });
        });

        it('closes itself on an outside press and on Escape, and not on a press inside', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture();
                contextMenu(area(el), 320, 260);
                await el.updateComplete;
                const events = listen(el);
                item(el, 'copy').dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                expect(el.open).toBe(true);
                (
                    document.getElementById('outside') as HTMLElement
                ).dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                await el.updateComplete;
                expect(el.open).toBe(false);
                contextMenu(area(el), 320, 260);
                await el.updateComplete;
                document.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape' }),
                );
                await el.updateComplete;
                expect(el.open).toBe(false);
                expect(events.map((e) => e.detail.open)).toEqual([
                    false,
                    true,
                    false,
                ]);
            });
        });

        it('stops listening for dismissal once closed', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture();
                contextMenu(area(el), 320, 260);
                await el.updateComplete;
                el.open = false;
                await el.updateComplete;
                const events = listen(el);
                (
                    document.getElementById('outside') as HTMLElement
                ).dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                expect(events).toHaveLength(0);
            });
        });
    });

    it('scales in only while shown', async () => {
        const el = await fixture();
        el.style.cssText = '--duration-short-4: 200ms; --easing-spring: ease';
        expect(getComputedStyle(panel(el)).animationName).toBe('none');
        el.open = true;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).animationName).toContain(
            'context-menu-in',
        );
    });
});

describe('ContextMenu (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        await page.viewport(1000, 700);
        const host = document.createElement('div');
        host.style.padding = '100px 200px';
        document.body.append(host);
        const root = createRoot(host);
        const changes: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    ContextMenu,
                    {
                        onOpenChange: (e) => changes.push(e.detail.open),
                    },
                    createElement(
                        'div',
                        {
                            slot: 'trigger',
                            id: 'rt',
                            style: { width: 200, height: 100 },
                        },
                        'Right-click',
                    ),
                    createElement(
                        'hmi-menu',
                        { slot: 'menu' },
                        createElement('hmi-menu-item', { id: 'ri' }, 'Copy'),
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-context-menu') as HmiContextMenu;
        await el.updateComplete;
        contextMenu(host.querySelector('#rt') as HTMLElement, 320, 260);
        await settled(el);
        expect(changes).toEqual([true]);
        expect(isShown(el)).toBe(true);
        expect(document.activeElement).toBe(host.querySelector('#ri'));
        await act(async () => root.unmount());
    });
});
