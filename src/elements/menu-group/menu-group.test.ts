import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../menu/menu.js';
import type { HmiMenu } from '../menu/menu.js';
import '../menu-item/menu-item.js';
import type { HmiMenuItem } from '../menu-item/menu-item.js';
import '../menu-separator/menu-separator.js';
import './menu-group.js';
import type { HmiMenuGroup } from './menu-group.js';
import { MenuGroup } from './menu-group.react.js';

const TOKENS =
    '--space-2: 4px; --space-3: 6px; --space-4: 8px; --space-5: 10px; --space-6: 12px; --corner-tl: 11px; --corner-tr: 12px; --corner-br: 13px; --corner-bl: 14px; --corner-extra-small: 3px';

async function menuFixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const menu = host.querySelector('hmi-menu') as HmiMenu;
    await menu.updateComplete;
    const all = Array.from(
        host.querySelectorAll<HmiMenuItem | HmiMenuGroup>(
            'hmi-menu-item, hmi-menu-group',
        ),
    );
    await Promise.all(all.map((el) => el.updateComplete));
    await new Promise((resolve) => setTimeout(resolve, 0));
    return menu;
}

const groups = (menu: HmiMenu) =>
    Array.from(menu.querySelectorAll('hmi-menu-group')) as HmiMenuGroup[];
const items = (root: Element) =>
    Array.from(root.querySelectorAll('hmi-menu-item')) as HmiMenuItem[];
const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part="${name}"]`) as HTMLElement;
const separators = (group: HmiMenuGroup) =>
    Array.from(
        group.shadowRoot?.querySelectorAll('[part="separator"]') ?? [],
    ).map((node) => getComputedStyle(node).display !== 'none');
const row = (item: HmiMenuItem) =>
    item.shadowRoot?.querySelector('[part="base"]') as HTMLElement;

/** The groups and items Chromium's accessibility tree holds, with their names. */
async function axTree(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as {
        nodes: { role?: { value: string }; name?: { value: string } }[];
    };
    return nodes
        .filter((node) =>
            ['menu', 'group', 'menuitemradio', 'menuitem'].includes(
                node.role?.value ?? '',
            ),
        )
        .map((node) => `${node.role?.value} "${node.name?.value ?? ''}"`);
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-menu-group', () => {
    it('registers', () => {
        expect(customElements.get('hmi-menu-group')).toBeDefined();
    });

    it('reflects hide-separators', async () => {
        const menu = await menuFixture(
            html`<hmi-menu><hmi-menu-group></hmi-menu-group></hmi-menu>`,
        );
        const [group] = groups(menu) as [HmiMenuGroup];
        group.hideSeparators = true;
        await group.updateComplete;
        expect(group.hasAttribute('hide-separators')).toBe(true);
    });

    it('projects its items into the group, a block', async () => {
        const menu = await menuFixture(
            html`<hmi-menu
                ><hmi-menu-group
                    ><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const [group] = groups(menu) as [HmiMenuGroup];
        expect(getComputedStyle(group).display).toBe('block');
        const slot = part(group, 'base').querySelector(
            'slot',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toEqual(items(group));
    });

    it('is a group named by label, which it draws as its heading, or by the host’s aria-label', async () => {
        const menu = await menuFixture(
            html`<hmi-menu label="View"
                ><hmi-menu-group label="Sort by"
                    ><hmi-menu-item type="radio" checked>Name</hmi-menu-item
                    ><hmi-menu-item type="radio">Date</hmi-menu-item></hmi-menu-group
                ><hmi-menu-group aria-label="Zoom"
                    ><hmi-menu-item>Zoom in</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const [sort, zoom] = groups(menu) as [HmiMenuGroup, HmiMenuGroup];
        expect(part(sort, 'label').textContent?.trim()).toBe('Sort by');
        expect(getComputedStyle(part(zoom, 'label')).display).toBe('none');
        expect(await axTree()).toEqual([
            'menu "View"',
            'group "Sort by"',
            'menuitemradio "Name"',
            'menuitemradio "Date"',
            'group "Zoom"',
            'menuitem "Zoom in"',
        ]);
    });

    it('lines its heading up with the item labels', async () => {
        const menu = await menuFixture(
            html`<hmi-menu style="${TOKENS}; width: 240px"
                ><hmi-menu-group label="Sort by"
                    ><hmi-menu-item type="radio" checked>Name</hmi-menu-item></hmi-menu-group
                ><hmi-menu-item>Refresh</hmi-menu-item></hmi-menu
            >`,
        );
        const [group] = groups(menu) as [HmiMenuGroup];
        const heading = part(group, 'label');
        const range = document.createRange();
        range.selectNodeContents(heading);
        const [name, refresh] = items(menu) as [HmiMenuItem, HmiMenuItem];
        const labelLeft = (item: HmiMenuItem) =>
            part(item, 'label').getBoundingClientRect().left;
        expect(labelLeft(name)).toBeCloseTo(labelLeft(refresh), 0);
        expect(range.getBoundingClientRect().left).toBeCloseTo(
            labelLeft(name),
            0,
        );
    });

    it('sets its heading in 11px bold capitals in the primary colour', async () => {
        const menu = await menuFixture(
            html`<hmi-menu style="${TOKENS}; --primary: rgb(1, 2, 3)"
                ><hmi-menu-group label="Sort by"
                    ><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const style = getComputedStyle(
            part(groups(menu)[0] as HmiMenuGroup, 'label'),
        );
        expect(style.fontSize).toBe('11px');
        expect(style.fontWeight).toBe('700');
        expect(style.textTransform).toBe('uppercase');
        expect(style.color).toBe('rgb(1, 2, 3)');
    });

    it('wraps a heading too long for the menu instead of running past it', async () => {
        const menu = await menuFixture(
            html`<hmi-menu style="${TOKENS}; width: 160px"
                ><hmi-menu-group label="Supercalifragilisticexpialidocious"
                    ><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const heading = part(groups(menu)[0] as HmiMenuGroup, 'label');
        expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth);
        expect(heading.getBoundingClientRect().right).toBeLessThanOrEqual(
            menu.getBoundingClientRect().right,
        );
    });

    describe('dividers', () => {
        it('draws one above when anything comes before it and one below when an item follows', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-group label="Sort by"
                        ><hmi-menu-item type="radio">Name</hmi-menu-item></hmi-menu-group
                    ><hmi-menu-item>Refresh</hmi-menu-item></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            expect(separators(group)).toEqual([true, true]);
        });

        it('draws none at the ends of the menu, one between adjacent groups and none beside a separator', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    ><hmi-menu-group label="One"
                        ><hmi-menu-item>A</hmi-menu-item></hmi-menu-group
                    ><hmi-menu-group label="Two"
                        ><hmi-menu-item>B</hmi-menu-item></hmi-menu-group
                    ><hmi-menu-separator></hmi-menu-separator
                    ><hmi-menu-group label="Three"
                        ><hmi-menu-item>C</hmi-menu-item></hmi-menu-group
                    ></hmi-menu
                >`,
            );
            const [one, two, three] = groups(menu) as [
                HmiMenuGroup,
                HmiMenuGroup,
                HmiMenuGroup,
            ];
            expect(separators(one)).toEqual([false, false]);
            expect(separators(two)).toEqual([true, false]);
            expect(separators(three)).toEqual([false, false]);
        });

        it("draws hmi-menu-separator's line, past the surface's padding to its edges", async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    style="width: 200px; --_panel-padding: 8px; --outline-variant: rgb(4, 5, 6); ${TOKENS}"
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-group label="Sort by"
                        ><hmi-menu-item type="radio">Name</hmi-menu-item></hmi-menu-group
                    ></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            const line = part(group, 'separator');
            const box = line.getBoundingClientRect();
            const edge = menu.getBoundingClientRect();
            expect(box.left).toBeCloseTo(edge.left - 8, 1);
            expect(box.right).toBeCloseTo(edge.right + 8, 1);
            expect(box.height).toBe(1);
            expect(getComputedStyle(line).backgroundColor).toBe('rgb(4, 5, 6)');
        });

        it('follows the menu as rows come and go, and hide-separators turns them off', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    ><hmi-menu-group label="Sort by"
                        ><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group
                    ></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            expect(separators(group)).toEqual([false, false]);
            const open = document.createElement('hmi-menu-item');
            open.textContent = 'Open';
            menu.prepend(open);
            await new Promise((resolve) => setTimeout(resolve, 0));
            await group.updateComplete;
            expect(separators(group)).toEqual([true, false]);
            group.hideSeparators = true;
            await group.updateComplete;
            expect(separators(group)).toEqual([false, false]);
        });
    });

    describe('heading-line', () => {
        const line = (group: HmiMenuGroup) =>
            getComputedStyle(part(group, 'label'), '::after');

        it('reflects heading-line', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    ><hmi-menu-group label="Sort by"
                        ><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group
                    ></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            expect(line(group).content).toBe('none');
            group.headingLine = true;
            await group.updateComplete;
            expect(group.hasAttribute('heading-line')).toBe(true);
        });

        it('draws a line after the heading, to the end of its row, in place of the divider above', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    style="width: 240px; --outline-variant: rgb(4, 5, 6); ${TOKENS}"
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-group label="Sort by" heading-line
                        ><hmi-menu-item type="radio">Name</hmi-menu-item></hmi-menu-group
                    ><hmi-menu-item>Refresh</hmi-menu-item></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            // The line above goes; the one below stays, to set the group off
            // from the item that follows it.
            expect(separators(group)).toEqual([false, true]);
            const heading = part(group, 'label');
            const after = line(group);
            expect(after.content).toBe('""');
            expect(after.height).toBe('1px');
            expect(after.backgroundColor).toBe('rgb(4, 5, 6)');
            // It fills the heading's row past the text, which stays one line.
            expect(Number.parseFloat(after.width)).toBeGreaterThan(100);
            expect(heading.getBoundingClientRect().height).toBeLessThan(30);
        });

        it('keeps the divider for a group without a heading', async () => {
            const menu = await menuFixture(
                html`<hmi-menu
                    ><hmi-menu-item>Open</hmi-menu-item
                    ><hmi-menu-group aria-label="Sort by" heading-line
                        ><hmi-menu-item type="radio">Name</hmi-menu-item></hmi-menu-group
                    ></hmi-menu
                >`,
            );
            const [group] = groups(menu) as [HmiMenuGroup];
            expect(separators(group)).toEqual([true, false]);
            expect(getComputedStyle(part(group, 'label')).display).toBe('none');
        });
    });

    it('keeps a radio choice inside the group, so a menu holds several sets', async () => {
        const menu = await menuFixture(
            html`<hmi-menu
                ><hmi-menu-group label="Sort by"
                    ><hmi-menu-item type="radio" checked>Name</hmi-menu-item
                    ><hmi-menu-item type="radio">Date</hmi-menu-item></hmi-menu-group
                ><hmi-menu-group label="Order"
                    ><hmi-menu-item type="radio" checked>Ascending</hmi-menu-item
                    ><hmi-menu-item type="radio">Descending</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const [name, date, ascending, descending] = items(menu) as [
            HmiMenuItem,
            HmiMenuItem,
            HmiMenuItem,
            HmiMenuItem,
        ];
        await userEvent.click(row(date));
        expect(
            [name, date, ascending, descending].map((item) => item.checked),
        ).toEqual([false, true, true, false]);
    });

    it('lets the menu’s arrow keys go through it', async () => {
        const menu = await menuFixture(
            html`<hmi-menu
                ><hmi-menu-item>Open</hmi-menu-item
                ><hmi-menu-group label="Sort by"
                    ><hmi-menu-item type="radio">Name</hmi-menu-item></hmi-menu-group
                ><hmi-menu-item>Refresh</hmi-menu-item></hmi-menu
            >`,
        );
        const [open, name, refresh] = items(menu) as [
            HmiMenuItem,
            HmiMenuItem,
            HmiMenuItem,
        ];
        open.focus();
        await userEvent.keyboard('{ArrowDown}');
        expect(document.activeElement).toBe(name);
        await userEvent.keyboard('{ArrowDown}');
        expect(document.activeElement).toBe(refresh);
    });

    it('gives its first and last item the surface’s corners where they touch it', async () => {
        const radii = (item: HmiMenuItem) => {
            const style = getComputedStyle(row(item));
            return [
                style.borderTopLeftRadius,
                style.borderTopRightRadius,
                style.borderBottomRightRadius,
                style.borderBottomLeftRadius,
            ];
        };
        const menu = await menuFixture(
            html`<hmi-menu style="${TOKENS}"
                ><hmi-menu-group
                    ><hmi-menu-item>One</hmi-menu-item
                    ><hmi-menu-item>Two</hmi-menu-item></hmi-menu-group
                ><hmi-menu-group label="Last"
                    ><hmi-menu-item>Three</hmi-menu-item
                    ><hmi-menu-item>Four</hmi-menu-item></hmi-menu-group
                ></hmi-menu
            >`,
        );
        const [one, two, three, four] = items(menu) as [
            HmiMenuItem,
            HmiMenuItem,
            HmiMenuItem,
            HmiMenuItem,
        ];
        expect(radii(one)).toEqual(['11px', '12px', '3px', '3px']);
        expect(radii(two)).toEqual(['3px', '3px', '3px', '3px']);
        // Under a heading, the first item doesn't touch the surface.
        expect(radii(three)).toEqual(['3px', '3px', '3px', '3px']);
        expect(radii(four)).toEqual(['3px', '3px', '13px', '14px']);
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    MenuGroup,
                    { label: 'Sort by', hideSeparators: true },
                    createElement('hmi-menu-item', null, 'Name'),
                ),
            );
        });
        const el = host.querySelector('hmi-menu-group') as HmiMenuGroup;
        await el.updateComplete;
        expect(el.label).toBe('Sort by');
        expect(el.hideSeparators).toBe(true);
        act(() => root.unmount());
    });
});
