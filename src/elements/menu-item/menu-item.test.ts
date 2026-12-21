// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../menu/menu.js';
import './menu-item.js';
import type { HmiMenuItem, MenuItemChangeDetail } from './menu-item.js';
import { MenuItem } from './menu-item.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiMenuItem;
    await el.updateComplete;
    return el;
}

const base = (el: HmiMenuItem) =>
    el.shadowRoot?.querySelector('[part="base"]') as HTMLButtonElement;
const part = (el: HmiMenuItem, name: string) =>
    el.shadowRoot?.querySelector(`[part="${name}"]`) as HTMLElement;

/** The menu items Chromium's accessibility tree holds: role, name and description. */
async function axItems(): Promise<string[]> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as {
        nodes: {
            role?: { value: string };
            name?: { value: string };
            description?: { value: string };
        }[];
    };
    return nodes
        .filter((node) => node.role?.value.startsWith('menuitem'))
        .map(
            (node) =>
                `${node.role?.value} "${node.name?.value ?? ''}" "${node.description?.value ?? ''}"`,
        );
}

async function withMedia(
    features: { name: string; value: string }[],
    check: () => void | Promise<void>,
) {
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', { features });
    try {
        await check();
    } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const TOKENS =
    '--space-4: 8px; --space-5: 10px; --on-background: rgb(1, 2, 3); --error: rgb(200, 0, 0); --error-container: rgb(250, 200, 200); --surface-container-highest: rgb(9, 9, 9); --state-disabled-opacity: 0.4';

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its item, or it would hover the new item by itself.
afterEach(async () => {
    document.body.replaceChildren();
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-menu-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-menu-item')).toBeDefined();
    });

    it('is a block with a native button that is a menu item', async () => {
        const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
        expect(getComputedStyle(el).display).toBe('block');
        expect(base(el).tagName).toBe('BUTTON');
        expect(base(el).type).toBe('button');
        expect(base(el).getAttribute('role')).toBe('menuitem');
        expect(el.textContent).toBe('Save');
        expect(base(el).getBoundingClientRect().width).toBeGreaterThan(0);
    });

    it('reflects danger and disabled, and defaults both to false', async () => {
        const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
        expect(el.danger).toBe(false);
        expect(el.disabled).toBe(false);
        el.danger = true;
        el.disabled = true;
        await el.updateComplete;
        expect(el.hasAttribute('danger')).toBe(true);
        expect(el.hasAttribute('disabled')).toBe(true);
        expect(base(el).getAttribute('aria-disabled')).toBe('true');
        expect(base(el).disabled).toBe(false);
        el.danger = false;
        el.disabled = false;
        await el.updateComplete;
        expect(el.hasAttribute('danger')).toBe(false);
        expect(base(el).hasAttribute('aria-disabled')).toBe(false);
    });

    it('reflects type and checked: a checkbox item is a menuitemcheckbox, a radio item a menuitemradio, each with aria-checked', async () => {
        const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
        expect(el.type).toBe('normal');
        expect(el.checked).toBe(false);
        expect(base(el).getAttribute('role')).toBe('menuitem');
        el.checked = true;
        await el.updateComplete;
        expect(el.hasAttribute('checked')).toBe(true);
        // A normal item is no checkable one, checked or not.
        expect(base(el).getAttribute('role')).toBe('menuitem');
        expect(base(el).hasAttribute('aria-checked')).toBe(false);
        el.type = 'checkbox';
        await el.updateComplete;
        expect(el.getAttribute('type')).toBe('checkbox');
        expect(base(el).getAttribute('role')).toBe('menuitemcheckbox');
        expect(base(el).getAttribute('aria-checked')).toBe('true');
        el.setAttribute('type', 'radio');
        el.removeAttribute('checked');
        await el.updateComplete;
        expect(el.type).toBe('radio');
        expect(el.checked).toBe(false);
        expect(base(el).getAttribute('role')).toBe('menuitemradio');
        expect(base(el).getAttribute('aria-checked')).toBe('false');
    });

    it('exposes base, icon, label and shortcut as parts, and check in place of icon on a checkable item', async () => {
        const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
        for (const name of ['base', 'icon', 'label', 'shortcut']) {
            expect(part(el, name)).not.toBeNull();
        }
        expect(part(el, 'check')).toBeNull();
        el.type = 'checkbox';
        await el.updateComplete;
        expect(part(el, 'check')).not.toBeNull();
        expect(part(el, 'icon')).toBeNull();
    });

    describe('shortcut', () => {
        it('renders the shortcut property in the slot, and the slot in its place', async () => {
            const el = await fixture(
                html`<hmi-menu-item shortcut="⌘S">Save</hmi-menu-item>`,
            );
            const slot = el.shadowRoot?.querySelector(
                'slot[name="shortcut"]',
            ) as HTMLSlotElement;
            expect(slot.textContent).toBe('⌘S');
            const rich = await fixture(
                html`<hmi-menu-item shortcut="⌘S">Save<kbd slot="shortcut" id="k">Ctrl S</kbd></hmi-menu-item>`,
            );
            const richSlot = rich.shadowRoot?.querySelector(
                'slot[name="shortcut"]',
            ) as HTMLSlotElement;
            expect(richSlot.assignedElements().map((e) => e.id)).toEqual(['k']);
        });

        it('sits at the end of the row', async () => {
            const el = await fixture(
                html`<hmi-menu-item shortcut="⌘S" style="width: 300px; ${TOKENS}">Save</hmi-menu-item>`,
            );
            const row = base(el).getBoundingClientRect();
            const slot = el.shadowRoot?.querySelector(
                'slot[name="shortcut"]',
            ) as HTMLSlotElement;
            const range = document.createRange();
            range.selectNodeContents(slot);
            const text = range.getBoundingClientRect();
            expect(text.right).toBeCloseTo(row.right - 10, 0);
        });
    });

    describe('empty icon and shortcut', () => {
        it('are hidden, so they add no box and no gap: the label starts at the row’s padding', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}">Save</hmi-menu-item>`,
            );
            const row = base(el).getBoundingClientRect();
            const label = part(el, 'label').getBoundingClientRect();
            expect(part(el, 'icon').hidden).toBe(true);
            expect(part(el, 'shortcut').hidden).toBe(true);
            expect(getComputedStyle(part(el, 'icon')).display).toBe('none');
            expect(getComputedStyle(part(el, 'shortcut')).display).toBe('none');
            expect(label.left).toBeCloseTo(row.left + 10, 1);
            expect(label.right).toBeCloseTo(row.right - 10, 1);
        });

        it('show once something is slotted, or a shortcut is set', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}">
                    <svg slot="icon" viewBox="0 0 10 10"></svg>
                    Save
                </hmi-menu-item>`,
            );
            // slotchange is delivered a tick after the render.
            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(part(el, 'icon').hidden).toBe(false);
            expect(getComputedStyle(part(el, 'icon')).display).toBe('flex');
            expect(part(el, 'shortcut').hidden).toBe(true);
            el.shortcut = '⌘S';
            await el.updateComplete;
            expect(part(el, 'shortcut').hidden).toBe(false);
            el.shortcut = '';
            await el.updateComplete;
            expect(part(el, 'shortcut').hidden).toBe(true);
        });
    });

    describe('row height', () => {
        it('is the same with a shortcut and without: the label’s 1.2 line height', async () => {
            const withShortcut = await fixture(
                html`<hmi-menu-item shortcut="⌘S" style="${TOKENS}; line-height: 1.5">Save</hmi-menu-item>`,
            );
            const plain = await fixture(
                html`<hmi-menu-item style="${TOKENS}; line-height: 1.5">Save</hmi-menu-item>`,
            );
            // 8px of padding above and below 1.2 × 13px.
            for (const el of [withShortcut, plain]) {
                expect(base(el).getBoundingClientRect().height).toBeCloseTo(
                    16 + 15.6,
                    1,
                );
            }
        });
    });

    describe('icon', () => {
        it('is rendered before the label, and an svg is sized to the text', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}; --space-5: 10px">
                    <svg slot="icon" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" /></svg>
                    Open
                </hmi-menu-item>`,
            );
            const icon = el.querySelector('svg') as SVGElement;
            const iconBox = icon.getBoundingClientRect();
            expect(iconBox.width).toBe(14);
            expect(iconBox.height).toBe(14);
            const label = part(el, 'label').getBoundingClientRect();
            expect(iconBox.right).toBeLessThanOrEqual(label.left);
            expect(label.left - iconBox.right).toBeCloseTo(10, 1);
        });

        it('is coloured from on-surface-variant, and from error when danger', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}; --on-surface-variant: rgb(5, 6, 7)">
                    <svg slot="icon" viewBox="0 0 10 10"></svg>Open
                </hmi-menu-item>`,
            );
            const icon = el.querySelector('svg') as SVGElement;
            expect(getComputedStyle(icon).color).toBe('rgb(5, 6, 7)');
            el.danger = true;
            await el.updateComplete;
            expect(getComputedStyle(icon).color).toBe('rgb(200, 0, 0)');
        });
    });

    describe('colours', () => {
        it('paints the label from on-background, and from error when danger', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}">Save</hmi-menu-item>`,
            );
            expect(getComputedStyle(base(el)).color).toBe('rgb(1, 2, 3)');
            el.danger = true;
            await el.updateComplete;
            expect(getComputedStyle(base(el)).color).toBe('rgb(200, 0, 0)');
        });

        it('highlights on hover, with the error container when danger', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}">Save</hmi-menu-item>`,
            );
            await userEvent.hover(base(el));
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(getComputedStyle(base(el)).backgroundColor).toBe(
                'rgb(9, 9, 9)',
            );
            await userEvent.unhover(base(el));
            el.danger = true;
            await el.updateComplete;
            await userEvent.hover(base(el));
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(getComputedStyle(base(el)).backgroundColor).toBe(
                'rgb(250, 200, 200)',
            );
        });

        it('dims a disabled item’s contents, and does not highlight it on hover', async () => {
            const el = await fixture(
                html`<hmi-menu-item disabled shortcut="⌘S" style="${TOKENS}">Save</hmi-menu-item>`,
            );
            for (const name of ['icon', 'label', 'shortcut']) {
                expect(getComputedStyle(part(el, name)).opacity).toBe('0.4');
            }
            el.type = 'checkbox';
            await el.updateComplete;
            expect(getComputedStyle(part(el, 'check')).opacity).toBe('0.4');
            expect(getComputedStyle(base(el)).cursor).toBe('not-allowed');
            await userEvent.hover(base(el), { force: true });
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(getComputedStyle(base(el)).backgroundColor).not.toBe(
                'rgb(9, 9, 9)',
            );
        });
    });

    it('inherits its line height, as the React button did, rather than using the button’s own', async () => {
        const el = await fixture(
            html`<hmi-menu-item shortcut="⌘S" style="line-height: 1.5; font-size: 16px">Save</hmi-menu-item>`,
        );
        const style = getComputedStyle(base(el));
        expect(style.fontSize).not.toBe('16px');
        expect(Number.parseFloat(style.lineHeight)).toBeCloseTo(
            Number.parseFloat(style.fontSize) * 1.5,
            1,
        );
    });

    it('takes the menu’s corner radii from the --_radius-* properties', async () => {
        const el = await fixture(
            html`<hmi-menu-item style="--_radius-tl: 7px; --_radius-br: 9px">Save</hmi-menu-item>`,
        );
        const style = getComputedStyle(base(el));
        expect(style.borderTopLeftRadius).toBe('7px');
        expect(style.borderBottomRightRadius).toBe('9px');
    });

    describe('activation', () => {
        it('fires a native click on the host, from a press and from Enter and Space', async () => {
            const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
            const targets: EventTarget[] = [];
            el.addEventListener('click', (e) => targets.push(e.target as Node));
            await userEvent.click(base(el));
            el.focus();
            await userEvent.keyboard('{Enter}');
            await userEvent.keyboard(' ');
            expect(targets).toEqual([el, el, el]);
        });

        it('takes focus but lets no click out when disabled, by pointer, Enter or Space', async () => {
            const el = await fixture(
                html`<hmi-menu-item disabled>Save</hmi-menu-item>`,
            );
            let clicks = 0;
            el.addEventListener('click', () => clicks++);
            await userEvent.click(base(el), { force: true });
            el.focus();
            expect(el.shadowRoot?.activeElement).toBe(base(el));
            await userEvent.keyboard('{Enter}');
            await userEvent.keyboard(' ');
            expect(clicks).toBe(0);
        });

        it('delegates focus to the inner button', async () => {
            const el = await fixture(html`<hmi-menu-item>Save</hmi-menu-item>`);
            el.focus();
            expect(el.shadowRoot?.activeElement).toBe(base(el));
            expect(document.activeElement).toBe(el);
        });

        it('shows the library’s ring inside the row on keyboard focus, highlighted', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}; --focus-ring: rgb(0, 0, 255)">Save</hmi-menu-item>`,
            );
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(base(el));
            const style = getComputedStyle(base(el));
            expect(style.outlineStyle).toBe('solid');
            expect(style.outlineColor).toBe('rgb(0, 0, 255)');
            expect(style.outlineWidth).toBe('2px');
            expect(style.outlineOffset).toBe('-2px');
            expect(style.boxShadow).toBe('none');
            expect(style.backgroundColor).toBe('rgb(9, 9, 9)');
        });

        it('keeps a disabled row’s ring and highlight at full strength on keyboard focus', async () => {
            const el = await fixture(
                html`<hmi-menu-item disabled style="${TOKENS}; --focus-ring: rgb(0, 0, 255)">Save</hmi-menu-item>`,
            );
            await userEvent.tab();
            const style = getComputedStyle(base(el));
            expect(style.opacity).toBe('1');
            expect(style.outlineColor).toBe('rgb(0, 0, 255)');
            expect(style.backgroundColor).toBe('rgb(9, 9, 9)');
        });

        it('takes the error container on keyboard focus when danger, as on hover', async () => {
            const el = await fixture(
                html`<hmi-menu-item danger style="${TOKENS}">Delete</hmi-menu-item>`,
            );
            await userEvent.tab();
            expect(getComputedStyle(base(el)).backgroundColor).toBe(
                'rgb(250, 200, 200)',
            );
        });

        it('lets no click out of click() while disabled, and activates the row otherwise', async () => {
            const el = await fixture(
                html`<hmi-menu-item disabled type="checkbox">Grid</hmi-menu-item>`,
            );
            let clicks = 0;
            el.addEventListener('click', () => clicks++);
            el.click();
            expect(clicks).toBe(0);
            expect(el.checked).toBe(false);
            el.disabled = false;
            await el.updateComplete;
            el.click();
            expect(clicks).toBe(1);
            expect(el.checked).toBe(true);
        });
    });

    describe('checkbox and radio items', () => {
        it('paint a check mark, or a radio item a dot, while checked, in a leading column in place of the icon', async () => {
            const el = await fixture(
                html`<hmi-menu-item type="checkbox" style="${TOKENS}"
                    ><svg slot="icon" viewBox="0 0 10 10"></svg>Grid</hmi-menu-item
                >`,
            );
            const check = part(el, 'check');
            expect(getComputedStyle(check).display).toBe('flex');
            expect(check.querySelector('svg')).toBeNull();
            const row = base(el).getBoundingClientRect();
            const label = part(el, 'label').getBoundingClientRect();
            // The empty column keeps its place: 14px and the 10px gap.
            expect(label.left).toBeCloseTo(row.left + 10 + 14 + 10, 1);
            el.checked = true;
            await el.updateComplete;
            const mark = check.querySelector('svg') as SVGElement;
            expect(mark.getBoundingClientRect().width).toBe(14);
            expect(mark.getAttribute('aria-hidden')).toBe('true');
            expect(mark.querySelector('path')).not.toBeNull();
            // The icon slot isn't drawn: the mark takes its place.
            expect(
                (el.querySelector('svg') as SVGElement).getBoundingClientRect()
                    .width,
            ).toBe(0);
            el.type = 'radio';
            await el.updateComplete;
            const dot = part(el, 'check').querySelector('svg') as SVGElement;
            expect(dot.querySelector('circle')).not.toBeNull();
            expect(dot.querySelector('path')).toBeNull();
            el.type = 'normal';
            await el.updateComplete;
            expect(part(el, 'check')).toBeNull();
            expect(getComputedStyle(part(el, 'icon')).display).toBe('flex');
        });

        it('dispatches hmi-change with detail when a checkbox item is chosen, after flipping checked', async () => {
            const el = await fixture(
                html`<hmi-menu-item type="checkbox">Grid</hmi-menu-item>`,
            );
            const events: CustomEvent<MenuItemChangeDetail>[] = [];
            const seen: boolean[] = [];
            const listen = (e: Event) => {
                events.push(e as CustomEvent<MenuItemChangeDetail>);
                seen.push(el.checked);
            };
            document.addEventListener('hmi-change', listen);
            await userEvent.click(base(el));
            await userEvent.click(base(el));
            document.removeEventListener('hmi-change', listen);
            expect(events.map((e) => e.detail)).toEqual([
                { checked: true },
                { checked: false },
            ]);
            expect(seen).toEqual([true, false]);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            expect(events[0]?.cancelable).toBe(true);
        });

        it('puts the old state back when hmi-change is cancelled, and fires nothing for checked set from code', async () => {
            const el = await fixture(
                html`<hmi-menu-item type="checkbox">Grid</hmi-menu-item>`,
            );
            let fired = 0;
            el.addEventListener('hmi-change', (e) => {
                fired++;
                e.preventDefault();
            });
            await userEvent.click(base(el));
            expect(el.checked).toBe(false);
            el.checked = true;
            await el.updateComplete;
            expect(fired).toBe(1);
        });

        it('checks a radio item and unchecks the radio items with the same parent; choosing the checked one fires nothing', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-menu-item type="radio" checked>Name</hmi-menu-item
                    ><hmi-menu-item>Refresh</hmi-menu-item
                    ><hmi-menu-item type="radio">Date</hmi-menu-item
                    ><div><hmi-menu-item type="radio" checked>Other group</hmi-menu-item></div>`,
                host,
            );
            const [name, , date, other] = Array.from(
                host.querySelectorAll('hmi-menu-item'),
            ) as HmiMenuItem[];
            await (date as HmiMenuItem).updateComplete;
            const details: unknown[] = [];
            host.addEventListener('hmi-change', (e) =>
                details.push((e as CustomEvent).detail),
            );
            await userEvent.click(base(date as HmiMenuItem));
            expect([name?.checked, date?.checked, other?.checked]).toEqual([
                false,
                true,
                true,
            ]);
            await userEvent.click(base(date as HmiMenuItem));
            expect(details).toEqual([{ checked: true }]);
        });

        it('toggles a checkbox item on Space without a click, so its menu stays open; Enter toggles and clicks', async () => {
            const el = await fixture(
                html`<hmi-menu-item type="checkbox">Grid</hmi-menu-item>`,
            );
            let clicks = 0;
            el.addEventListener('click', () => clicks++);
            el.focus();
            await userEvent.keyboard(' ');
            expect(el.checked).toBe(true);
            expect(clicks).toBe(0);
            await userEvent.keyboard('{Enter}');
            expect(el.checked).toBe(false);
            expect(clicks).toBe(1);
        });

        it('changes nothing when disabled', async () => {
            const el = await fixture(
                html`<hmi-menu-item type="checkbox" disabled>Grid</hmi-menu-item>`,
            );
            el.focus();
            await userEvent.keyboard(' ');
            await userEvent.keyboard('{Enter}');
            await userEvent.click(base(el), { force: true });
            expect(el.checked).toBe(false);
        });
    });

    describe('in a menu', () => {
        it('keeps one leading column in every row when any item has an icon or a mark, so the labels line up', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-menu style="${TOKENS}; width: 240px"
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-item
                        ><svg slot="icon" viewBox="0 0 10 10"></svg>New</hmi-menu-item
                    ><hmi-menu-item type="checkbox" checked>Grid</hmi-menu-item></hmi-menu
                >`,
                host,
            );
            const items = Array.from(
                host.querySelectorAll('hmi-menu-item'),
            ) as HmiMenuItem[];
            await Promise.all(items.map((item) => item.updateComplete));
            await tick();
            const lefts = items.map((item) =>
                Math.round(part(item, 'label').getBoundingClientRect().left),
            );
            expect(new Set(lefts).size).toBe(1);
            // The plain row starts its label past the one column.
            const row = base(items[0] as HmiMenuItem).getBoundingClientRect();
            expect((lefts[0] as number) - row.left).toBeCloseTo(
                10 + 14 + 10,
                0,
            );
        });

        it('keeps no column where no item has an icon or a check mark', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-menu style="${TOKENS}"
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-item>Save</hmi-menu-item></hmi-menu
                >`,
                host,
            );
            const item = host.querySelector('hmi-menu-item') as HmiMenuItem;
            await item.updateComplete;
            await tick();
            const row = base(item).getBoundingClientRect();
            expect(
                part(item, 'label').getBoundingClientRect().left,
            ).toBeCloseTo(row.left + 10, 1);
        });
    });

    describe('name', () => {
        it('is the label; the shortcut describes the row instead of naming it', async () => {
            await fixture(
                html`<hmi-menu-item shortcut="⌘S">Save</hmi-menu-item>`,
            );
            expect(await axItems()).toEqual(['menuitem "Save" "⌘S"']);
        });

        it('takes label, else the host’s aria-label, for a row with an icon alone', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-menu-item label="Pin tab"
                        ><svg slot="icon" viewBox="0 0 10 10"></svg></hmi-menu-item
                    ><hmi-menu-item aria-label="Unpin tab"
                        ><svg slot="icon" viewBox="0 0 10 10"></svg></hmi-menu-item
                    ><hmi-menu-item label="Close" aria-label="Ignored"
                        >X</hmi-menu-item
                    >`,
                host,
            );
            await Promise.all(
                Array.from(host.querySelectorAll('hmi-menu-item')).map(
                    (el) => (el as HmiMenuItem).updateComplete,
                ),
            );
            expect(await axItems()).toEqual([
                'menuitem "Pin tab" ""',
                'menuitem "Unpin tab" ""',
                'menuitem "Close" ""',
            ]);
        });

        it('takes the host’s aria-labelledby and aria-describedby as references', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<span id="n">Rename</span><span id="d">Opens a dialog</span
                    ><hmi-menu-item aria-labelledby="n" aria-describedby="d"
                        ><svg slot="icon" viewBox="0 0 10 10"></svg></hmi-menu-item
                    >`,
                host,
            );
            await (host.querySelector('hmi-menu-item') as HmiMenuItem)
                .updateComplete;
            expect(await axItems()).toEqual([
                'menuitem "Rename" "Opens a dialog"',
            ]);
        });
    });

    describe('shortcut text', () => {
        it('is drawn in the label’s font and size, never wraps, and reads left to right in right-to-left text', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<div dir="rtl" style="width: 120px"
                    ><hmi-menu-item shortcut="⌘N" style="${TOKENS}"
                        >חדש קובץ ארוך מאוד</hmi-menu-item
                    ></div
                >`,
                host,
            );
            const el = host.querySelector('hmi-menu-item') as HmiMenuItem;
            await el.updateComplete;
            const shortcut = part(el, 'shortcut');
            const style = getComputedStyle(shortcut);
            expect(style.fontFamily).toBe(
                getComputedStyle(part(el, 'label')).fontFamily,
            );
            expect(style.fontSize).toBe('13px');
            expect(style.whiteSpace).toBe('nowrap');
            const slot = shortcut.querySelector('slot') as HTMLSlotElement;
            const text = Array.from(slot.childNodes).find(
                (node) => node.nodeType === Node.TEXT_NODE,
            ) as Text;
            const at = (i: number) => {
                const range = document.createRange();
                range.setStart(text, i);
                range.setEnd(text, i + 1);
                return range.getBoundingClientRect().left;
            };
            // ⌘ stays left of N.
            expect(at(0)).toBeLessThan(at(1));
            // At the row's end, which is its left in right-to-left text.
            expect(shortcut.getBoundingClientRect().left).toBeCloseTo(
                base(el).getBoundingClientRect().left + 10,
                0,
            );
        });
    });

    describe('long words', () => {
        it('wrap inside the row instead of running past it', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}; width: 120px"
                    >Supercalifragilisticexpialidocious</hmi-menu-item
                >`,
            );
            const row = base(el).getBoundingClientRect();
            const label = part(el, 'label');
            expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
                row.right - 10 + 0.5,
            );
            expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
        });
    });

    describe('forced colours', () => {
        it('draws the focused row in Highlight with its ring in HighlightText, and a disabled row in GrayText', async () => {
            const el = await fixture(
                html`<hmi-menu-item style="${TOKENS}">Save</hmi-menu-item>`,
            );
            await userEvent.tab();
            await withMedia(
                [{ name: 'forced-colors', value: 'active' }],
                () => {
                    const probe = document.createElement('span');
                    probe.style.cssText =
                        'forced-color-adjust: none; color: Highlight; background: Highlight';
                    document.body.append(probe);
                    const highlight = getComputedStyle(probe).color;
                    probe.style.color = 'HighlightText';
                    const highlightText = getComputedStyle(probe).color;
                    probe.style.color = 'GrayText';
                    const grayText = getComputedStyle(probe).color;
                    probe.remove();
                    const style = getComputedStyle(base(el));
                    expect(style.backgroundColor).toBe(highlight);
                    expect(style.color).toBe(highlightText);
                    expect(style.outlineColor).toBe(highlightText);
                    el.disabled = true;
                    return el.updateComplete.then(() => {
                        expect(getComputedStyle(base(el)).color).toBe(grayText);
                        expect(
                            getComputedStyle(part(el, 'label')).opacity,
                        ).toBe('1');
                    });
                },
            );
        });

        it('draws a danger row in Highlight too, hovered or focused', async () => {
            const el = await fixture(
                html`<hmi-menu-item danger style="${TOKENS}">Delete</hmi-menu-item>`,
            );
            const probe = document.createElement('span');
            const highlight = () =>
                withMedia([{ name: 'forced-colors', value: 'active' }], () => {
                    probe.style.cssText =
                        'forced-color-adjust: none; background: Highlight; color: HighlightText';
                    document.body.append(probe);
                    const expected = getComputedStyle(probe);
                    const style = getComputedStyle(base(el));
                    expect(style.backgroundColor).toBe(
                        expected.backgroundColor,
                    );
                    expect(style.color).toBe(expected.color);
                    probe.remove();
                });
            await userEvent.hover(base(el));
            await highlight();
            await userEvent.unhover(base(el));
            await userEvent.tab();
            await highlight();
        });
    });

    describe('link rows', () => {
        it('render an anchor menuitem with href and target, fire a click, and activate on Space', async () => {
            const el = await fixture(
                html`<hmi-menu-item href="#docs" target="_self">Docs</hmi-menu-item>`,
            );
            const anchor = base(el) as unknown as HTMLAnchorElement;
            expect(anchor.tagName).toBe('A');
            expect(anchor.getAttribute('role')).toBe('menuitem');
            expect(anchor.getAttribute('href')).toBe('#docs');
            expect(anchor.target).toBe('_self');
            let clicks = 0;
            el.addEventListener('click', (e) => {
                clicks++;
                e.preventDefault();
            });
            el.focus();
            expect(el.shadowRoot?.activeElement).toBe(anchor);
            await userEvent.keyboard('{Enter}');
            await userEvent.keyboard(' ');
            expect(clicks).toBe(2);
        });

        it('have no href while disabled, and stay focusable', async () => {
            const el = await fixture(
                html`<hmi-menu-item href="#docs" disabled>Docs</hmi-menu-item>`,
            );
            const anchor = base(el);
            expect(anchor.hasAttribute('href')).toBe(false);
            expect(anchor.getAttribute('aria-disabled')).toBe('true');
            el.focus();
            expect(el.shadowRoot?.activeElement).toBe(anchor);
            el.disabled = false;
            await el.updateComplete;
            expect(anchor.getAttribute('href')).toBe('#docs');
        });
    });
});

describe('MenuItem (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties, click and onChange', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        let clicks = 0;
        const changes: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    MenuItem,
                    {
                        type: 'checkbox',
                        checked: true,
                        danger: true,
                        onChange: (e: CustomEvent<MenuItemChangeDetail>) =>
                            changes.push(e.detail.checked),
                        shortcut: '⌫',
                        onClick: () => clicks++,
                    },
                    'Delete',
                ),
            );
        });
        const el = host.querySelector('hmi-menu-item') as HmiMenuItem;
        await el.updateComplete;
        expect(el.checked).toBe(true);
        expect(el.type).toBe('checkbox');
        expect(base(el).getAttribute('role')).toBe('menuitemcheckbox');
        expect(el.danger).toBe(true);
        expect(el.shortcut).toBe('⌫');
        await userEvent.click(base(el));
        expect(clicks).toBe(1);
        expect(changes).toEqual([false]);
        await act(async () => root.unmount());
    });
});
