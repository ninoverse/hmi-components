import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../tree/tree.js';
import type { HmiTree } from '../tree/tree.js';
import './tree-item.js';
import type { HmiTreeItem } from './tree-item.js';
import { TreeItem } from './tree-item.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    host.style.width = '400px';
    document.body.append(host);
    render(template, host);
    await host.querySelector('hmi-tree')?.updateComplete;
    const items = Array.from(host.querySelectorAll('hmi-tree-item'));
    for (const item of items) await item.updateComplete;
    return items;
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const shows = (el: HTMLElement) => el.getBoundingClientRect().width > 0;

const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;
beforeAll(() => {
    document.head.append(theme);
});
afterAll(() => {
    theme.remove();
});
afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-tree-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tree-item')).toBeDefined();
    });

    it('renders a treeitem row with its label, then the group of its children', async () => {
        const [src] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="src" label="src" expanded
                    ><hmi-tree-item value="a" label="a.ts"></hmi-tree-item
                ></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem];
        const row = part(src, 'row');
        expect(row.getAttribute('role')).toBe('treeitem');
        expect(part(src, 'label').textContent?.trim()).toBe('src');
        expect(row.getAttribute('aria-owns')).toBe('group');
        expect(part(src, 'group').getAttribute('role')).toBe('group');
        expect(shows(part(src, 'group'))).toBe(true);
        src.expanded = false;
        await src.updateComplete;
        expect(shows(part(src, 'group'))).toBe(false);
    });

    it('reports its value, or else its text, as its key', async () => {
        const [a, b, c] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="x" label="Ex"></hmi-tree-item
                ><hmi-tree-item label="Why"></hmi-tree-item
                ><hmi-tree-item
                    ><span slot="label"> Rich
                        <b>label</b></span
                    ></hmi-tree-item
                ></hmi-tree
            >`,
        )) as [HmiTreeItem, HmiTreeItem, HmiTreeItem];
        expect([a.key, b.key, c.key]).toEqual(['x', 'Why', 'Rich label']);
    });

    it('draws a badge with its variant only when it has text, and lets the end slot replace it', async () => {
        const [a, b, c] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item label="A" badge="3" badge-variant="danger"></hmi-tree-item
                ><hmi-tree-item label="B"></hmi-tree-item
                ><hmi-tree-item label="C" badge="1"
                    ><i slot="end">custom</i></hmi-tree-item
                ></hmi-tree
            >`,
        )) as [HmiTreeItem, HmiTreeItem, HmiTreeItem];
        const badge = part(a, 'badge');
        expect(shows(badge)).toBe(true);
        expect(badge.getAttribute('variant')).toBe('danger');
        expect(badge.textContent?.trim()).toBe('3');
        expect(shows(part(b, 'badge'))).toBe(false);
        const end = c.shadowRoot?.querySelector(
            'slot[name="end"]',
        ) as HTMLSlotElement;
        expect(end.assignedElements()).toHaveLength(1);
        expect(shows(part(c, 'badge'))).toBe(false);
    });

    it('shows the icon slot only when an icon fills it', async () => {
        const [a, b] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item label="A"
                    ><svg slot="icon" viewBox="0 0 1 1"></svg></hmi-tree-item
                ><hmi-tree-item label="B"></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem, HmiTreeItem];
        expect(shows(part(a, 'icon'))).toBe(true);
        expect(shows(part(b, 'icon'))).toBe(false);
    });

    it('marks the selected node as a custom state', async () => {
        const [a, b] = (await fixture(
            html`<hmi-tree selected="a"
                ><hmi-tree-item value="a" label="A"></hmi-tree-item
                ><hmi-tree-item value="b" label="B"></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem, HmiTreeItem];
        expect(a.matches(':state(selected)')).toBe(true);
        expect(b.matches(':state(selected)')).toBe(false);
        const tree = a.closest('hmi-tree') as HmiTree;
        tree.selected = 'b';
        await tree.updateComplete;
        expect(a.matches(':state(selected)')).toBe(false);
        expect(b.matches(':state(selected)')).toBe(true);
    });

    it('reflects its state attributes', async () => {
        const [a] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item label="A"></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem];
        a.expanded = true;
        a.disabled = true;
        a.hasChildren = true;
        a.loading = true;
        await a.updateComplete;
        for (const name of ['expanded', 'disabled', 'has-children', 'loading'])
            expect(a.hasAttribute(name)).toBe(true);
        expect(part(a, 'row').getAttribute('aria-disabled')).toBe('true');
        expect(part(a, 'row').getAttribute('aria-busy')).toBe('true');
    });

    it('moves the focus to its row', async () => {
        const [a] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item label="A"></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem];
        a.focus();
        expect(a.shadowRoot?.activeElement).toBe(part(a, 'row'));
    });

    it('renders a link row with href, without it when disabled', async () => {
        const [a, b] = (await fixture(
            html`<hmi-tree
                ><hmi-tree-item label="A" href="/a"></hmi-tree-item
                ><hmi-tree-item label="B" href="/b" disabled></hmi-tree-item
            ></hmi-tree>`,
        )) as [HmiTreeItem, HmiTreeItem];
        expect(part(a, 'row').localName).toBe('a');
        expect(part(a, 'row').getAttribute('href')).toBe('/a');
        expect(part(a, 'row').hasAttribute('aria-selected')).toBe(false);
        expect(part(b, 'row').hasAttribute('href')).toBe(false);
    });
});

describe('TreeItem (React wrapper)', () => {
    it('mounts through the React wrapper, with its children as child nodes', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    TreeItem,
                    { value: 'src', label: 'src', expanded: true, badge: '2' },
                    createElement(TreeItem, { value: 'a', label: 'a.ts' }),
                ),
            );
        });
        const el = host.querySelector('hmi-tree-item') as HmiTreeItem;
        await el.updateComplete;
        expect(el.value).toBe('src');
        expect(el.hasAttribute('expanded')).toBe(true);
        expect(part(el, 'row').getAttribute('aria-expanded')).toBe('true');
        expect(part(el, 'badge').textContent?.trim()).toBe('2');
        await act(async () => root.unmount());
    });
});
