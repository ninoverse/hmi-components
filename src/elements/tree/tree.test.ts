import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../card/card.js';
import type { HmiTreeItem, TreeNavDetail } from '../tree-item/tree-item.js';
import { TreeItem } from '../tree-item/tree-item.react.js';
import './tree.js';
import type {
    HmiTree,
    TreeExpandedChangeDetail,
    TreeSelectDetail,
} from './tree.js';
import { Tree } from './tree.react.js';

/* src (open) > main, old (disabled), lib > deep; docs > guide; readme. */
const files = html`<hmi-tree-item value="src" label="src" expanded
        ><hmi-tree-item
            value="main"
            label="main.ts"
            badge="M"
            badge-variant="warning"
        ></hmi-tree-item
        ><hmi-tree-item value="old" label="old.ts" disabled></hmi-tree-item
        ><hmi-tree-item value="lib" label="lib"
            ><hmi-tree-item value="deep" label="deep.ts"></hmi-tree-item
        ></hmi-tree-item
    ></hmi-tree-item
    ><hmi-tree-item value="docs" label="docs"
        ><hmi-tree-item value="guide" label="guide.md"></hmi-tree-item
    ></hmi-tree-item
    ><hmi-tree-item value="readme" label="README.md"></hmi-tree-item>`;

async function fixture(template: ReturnType<typeof html>, width = 400) {
    const host = document.createElement('div');
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-tree') as HmiTree;
    await el.updateComplete;
    return el;
}

const frames = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

const item = (el: HmiTree, value: string) =>
    Array.from(el.querySelectorAll('hmi-tree-item')).find(
        (i) => i.value === value,
    ) as HmiTreeItem;

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const row = (el: HmiTree, value: string) => part(item(el, value), 'row');

/** The values of the nodes that show, in order. */
const shown = (el: HmiTree) =>
    Array.from(el.querySelectorAll<HmiTreeItem>('hmi-tree-item'))
        .filter((i) => part(i, 'row').getBoundingClientRect().height > 0)
        .map((i) => i.value);

/** The element with focus, through shadow roots. */
function focused(): Element | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
}

/** The value of the node whose row has focus. */
const focusedValue = () =>
    ((focused()?.getRootNode() as ShadowRoot | undefined)?.host as HmiTreeItem)
        ?.value;

function events(el: HmiTree) {
    const selects: string[] = [];
    const expands: string[] = [];
    el.addEventListener('hmi-select', (e) =>
        selects.push((e as CustomEvent<TreeSelectDetail>).detail.value),
    );
    el.addEventListener('hmi-expanded-change', (e) => {
        const { value, expanded } = (e as CustomEvent<TreeExpandedChangeDetail>)
            .detail;
        expands.push(`${value} ${expanded ? 'open' : 'closed'}`);
    });
    return { selects, expands };
}

const key = (target: Element, k: string) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: k,
            bubbles: true,
            cancelable: true,
            composed: true,
        }),
    );

/** Presses a key on the focused row, then lets the tree settle. */
async function press(el: HmiTree, k: string) {
    const from = focused();
    if (from) key(from, k);
    await el.updateComplete;
}

/** A tree with the focus on one node, through its row. */
async function keyed(template: ReturnType<typeof html>, value: string) {
    const el = await fixture(template);
    row(el, value).focus();
    await el.updateComplete;
    return el;
}

type AxNode = {
    nodeId: string;
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    childIds?: string[];
    properties?: { name: string; value: { value?: unknown } }[];
};

/** The tree roles Chromium's accessibility tree exposes, indented by nesting. */
async function ax(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    const byId = new Map(nodes.map((n) => [n.nodeId, n]));
    const out: string[] = [];
    const walk = (node: AxNode | undefined, depth: number): void => {
        if (!node) return;
        const role = node.role?.value ?? '';
        const shows =
            !node.ignored && ['tree', 'treeitem', 'group'].includes(role);
        if (shows) {
            const props = (node.properties ?? [])
                .map((p) => {
                    const v = p.value.value;
                    if (p.name === 'level') return `level ${v}`;
                    if (p.name === 'expanded') return v ? 'open' : 'closed';
                    if (p.name === 'selected' && v) return 'selected';
                    if (p.name === 'disabled' && v) return 'disabled';
                    if (p.name === 'busy' && v) return 'busy';
                    return '';
                })
                .filter(Boolean);
            out.push(
                '  '.repeat(depth) +
                    [
                        role,
                        node.name?.value ? `"${node.name.value}"` : '',
                        ...props,
                    ]
                        .filter(Boolean)
                        .join(' '),
            );
        }
        for (const id of node.childIds ?? [])
            walk(byId.get(id), depth + (shows ? 1 : 0));
    };
    walk(nodes[0], 0);
    return out;
}

/** A colour as the browser resolves it, from inside an element's tree. */
function resolve(at: Element, value: string): string {
    const probe = document.createElement('span');
    probe.style.color = value;
    at.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;

beforeAll(async () => {
    document.head.append(theme);
    await page.viewport(1000, 800);
});

afterAll(async () => {
    theme.remove();
    await page.viewport(414, 896);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe('hmi-tree', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tree')).toBeDefined();
        expect(customElements.get('hmi-tree-item')).toBeDefined();
    });

    it('shows the root nodes and the children of open nodes only', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        expect(shown(el)).toEqual([
            'src',
            'main',
            'old',
            'lib',
            'docs',
            'readme',
        ]);
        item(el, 'lib').expanded = true;
        await el.updateComplete;
        expect(shown(el)).toEqual([
            'src',
            'main',
            'old',
            'lib',
            'deep',
            'docs',
            'readme',
        ]);
    });

    it('exposes a named tree of nested groups, with each node’s level and state', async () => {
        await fixture(
            html`<hmi-tree label="Files" selected="main">${files}</hmi-tree>`,
        );
        expect(await ax()).toEqual([
            'tree "Files"',
            '  treeitem "src" level 1 open',
            '    group',
            '      treeitem "main.ts M" level 2 selected',
            '      treeitem "old.ts" disabled level 2',
            '      treeitem "lib" level 2 closed',
            '  treeitem "docs" level 1 closed',
            '  treeitem "README.md" level 1',
        ]);
    });

    it('takes its name from the host’s aria-label or aria-labelledby, and has none of its own', async () => {
        const el = await fixture(
            html`<hmi-tree aria-label="Outline">${files}</hmi-tree>`,
        );
        const tree = part(el, 'base');
        expect(tree.getAttribute('aria-label')).toBe('Outline');
        el.removeAttribute('aria-label');
        await el.updateComplete;
        expect(tree.hasAttribute('aria-label')).toBe(false);
        const heading = document.createElement('h2');
        heading.id = 'files-heading';
        heading.textContent = 'Project files';
        document.body.prepend(heading);
        el.setAttribute('aria-labelledby', 'files-heading');
        await el.updateComplete;
        expect(tree.ariaLabelledByElements).toEqual([heading]);
    });

    it('indents each level by its depth', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        item(el, 'lib').expanded = true;
        await el.updateComplete;
        const start = (v: string) =>
            Number.parseFloat(getComputedStyle(row(el, v)).paddingInlineStart);
        expect(start('main')).toBeGreaterThan(start('src'));
        expect(start('deep') - start('main')).toBeCloseTo(
            start('main') - start('src'),
            1,
        );
    });

    it('draws the arrow only on a node with children, or one marked has-children', async () => {
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="a" label="A"></hmi-tree-item
                ><hmi-tree-item value="b" label="B" has-children></hmi-tree-item
            ></hmi-tree>`,
        );
        expect(part(item(el, 'a'), 'chevron').querySelector('svg')).toBeNull();
        expect(row(el, 'a').hasAttribute('aria-expanded')).toBe(false);
        expect(
            part(item(el, 'b'), 'chevron').querySelector('svg'),
        ).not.toBeNull();
        expect(row(el, 'b').getAttribute('aria-expanded')).toBe('false');
        const child = document.createElement('hmi-tree-item');
        child.label = 'A1';
        item(el, 'a').append(child);
        await el.updateComplete;
        expect(row(el, 'a').getAttribute('aria-expanded')).toBe('false');
    });

    it('selects the node whose label matches when it has no value', async () => {
        const el = await fixture(
            html`<hmi-tree selected="Two"
                ><hmi-tree-item label="One"></hmi-tree-item
                ><hmi-tree-item label="Two"></hmi-tree-item
            ></hmi-tree>`,
        );
        const [, two] = el.querySelectorAll('hmi-tree-item');
        expect(part(two as HmiTreeItem, 'row').ariaSelected).toBe('true');
    });

    it('warns once when two nodes share a value, which would both show as selected', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="x" label="X"></hmi-tree-item
                ><hmi-tree-item value="x" label="X again"></hmi-tree-item
            ></hmi-tree>`,
        );
        el.selected = 'x';
        await el.updateComplete;
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain('"x"');
    });

    it('wraps a long label, breaking a long word, with the arrow on its first line', async () => {
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item
                    value="a"
                    label="Certificate verification failed behind a corporate proxy"
                    expanded
                    ><hmi-tree-item
                        value="b"
                        label="averyveryverylongfilenamewithoutanybreaks.config.ts"
                    ></hmi-tree-item></hmi-tree-item
            ></hmi-tree>`,
            160,
        );
        for (const v of ['a', 'b']) {
            const label = part(item(el, v), 'label');
            expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
            expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
                el.getBoundingClientRect().right,
            );
        }
        const a = item(el, 'a');
        const label = part(a, 'label').getBoundingClientRect();
        const arrow = part(a, 'chevron').getBoundingClientRect();
        expect(label.height).toBeGreaterThan(arrow.height * 1.5);
        expect(arrow.top).toBeCloseTo(label.top, 0);
    });
});

describe('hmi-tree activation', () => {
    it('opens and selects a branch on a click, and only selects a leaf', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        const { selects, expands } = events(el);
        row(el, 'docs').click();
        await el.updateComplete;
        expect(item(el, 'docs').expanded).toBe(true);
        expect(el.selected).toBe('docs');
        row(el, 'readme').click();
        await el.updateComplete;
        expect(el.selected).toBe('readme');
        expect(selects).toEqual(['docs', 'readme']);
        expect(expands).toEqual(['docs open']);
    });

    it('only opens or closes a node on a click on its arrow', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        const { selects, expands } = events(el);
        part(item(el, 'src'), 'chevron').click();
        await el.updateComplete;
        expect(item(el, 'src').expanded).toBe(false);
        expect(el.selected).toBeUndefined();
        expect(selects).toEqual([]);
        expect(expands).toEqual(['src closed']);
    });

    it('selects a leaf from a click where its arrow would be', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        part(item(el, 'readme'), 'chevron').click();
        expect(el.selected).toBe('readme');
    });

    it('fires no hmi-select for the node that is already selected', async () => {
        const el = await fixture(
            html`<hmi-tree selected="readme">${files}</hmi-tree>`,
        );
        const { selects } = events(el);
        row(el, 'readme').click();
        expect(selects).toEqual([]);
    });

    it('ignores a disabled node, and gives it no hover fill', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        const { selects } = events(el);
        row(el, 'old').click();
        expect(selects).toEqual([]);
        await userEvent.hover(row(el, 'old'));
        expect(getComputedStyle(row(el, 'old')).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
        await userEvent.hover(row(el, 'readme'));
        expect(getComputedStyle(row(el, 'readme')).backgroundColor).not.toBe(
            'rgba(0, 0, 0, 0)',
        );
    });

    it('leaves a click on a button slotted into a row to the button', async () => {
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="a" label="A"
                    ><button slot="end">Delete</button></hmi-tree-item
                ></hmi-tree
            >`,
        );
        const { selects } = events(el);
        (el.querySelector('button') as HTMLButtonElement).click();
        expect(selects).toEqual([]);
        expect(el.selected).toBeUndefined();
    });

    it('selects a node from a click on its slotted label', async () => {
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="a"><b slot="label">Alpha</b></hmi-tree-item
            ></hmi-tree>`,
        );
        (el.querySelector('b') as HTMLElement).click();
        expect(el.selected).toBe('a');
    });

    it('selects only the innermost node a click comes from', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        const { selects, expands } = events(el);
        row(el, 'main').click();
        expect(selects).toEqual(['main']);
        expect(expands).toEqual([]);
    });

    it('puts the state back when a listener cancels', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        el.addEventListener('hmi-expanded-change', (e) => e.preventDefault());
        el.addEventListener('hmi-select', (e) => e.preventDefault());
        row(el, 'docs').click();
        await el.updateComplete;
        expect(item(el, 'docs').expanded).toBe(false);
        expect(el.selected).toBeUndefined();
    });
});

describe('hmi-tree keyboard', () => {
    it('is one tab stop: the selected node when it shows', async () => {
        const el = await fixture(
            html`<button>Before</button
                ><hmi-tree selected="readme">${files}</hmi-tree>`,
        );
        const stops = () =>
            Array.from(el.querySelectorAll<HmiTreeItem>('hmi-tree-item'))
                .filter((i) => part(i, 'row').tabIndex === 0)
                .map((i) => i.value);
        expect(stops()).toEqual(['readme']);
        (document.querySelector('button') as HTMLElement).focus();
        await userEvent.tab();
        expect(focusedValue()).toBe('readme');
        await userEvent.tab();
        expect(el.contains(focused())).toBe(false);
        expect(focusedValue()).toBeUndefined();
    });

    it('enters on the first node when the selected one is hidden in a closed node', async () => {
        const el = await fixture(
            html`<hmi-tree selected="guide">${files}</hmi-tree>`,
        );
        expect(row(el, 'src').tabIndex).toBe(0);
        expect(row(el, 'guide').tabIndex).toBe(-1);
    });

    it('enters again on the node that last had focus, then on the selected one once it leaves', async () => {
        const el = await keyed(
            html`<button>After</button
                ><hmi-tree selected="readme">${files}</hmi-tree>`,
            'readme',
        );
        await press(el, 'Home');
        expect(focusedValue()).toBe('src');
        expect(row(el, 'src').tabIndex).toBe(0);
        (document.querySelector('button') as HTMLElement).focus();
        await el.updateComplete;
        expect(row(el, 'readme').tabIndex).toBe(0);
        expect(row(el, 'src').tabIndex).toBe(-1);
    });

    it('moves with Arrow Down and Up through the nodes that show, skipping disabled ones', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'main');
        await press(el, 'ArrowDown');
        expect(focusedValue()).toBe('lib');
        await press(el, 'ArrowDown');
        expect(focusedValue()).toBe('docs');
        await press(el, 'ArrowUp');
        await press(el, 'ArrowUp');
        expect(focusedValue()).toBe('main');
    });

    it('jumps to the first and last node with Home and End', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'main');
        await press(el, 'End');
        expect(focusedValue()).toBe('readme');
        await press(el, 'Home');
        expect(focusedValue()).toBe('src');
    });

    it('opens with Arrow Right, then moves to the first child', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'docs');
        const { expands } = events(el);
        await press(el, 'ArrowRight');
        expect(item(el, 'docs').expanded).toBe(true);
        expect(focusedValue()).toBe('docs');
        await press(el, 'ArrowRight');
        expect(focusedValue()).toBe('guide');
        await press(el, 'ArrowRight');
        expect(focusedValue()).toBe('guide');
        expect(expands).toEqual(['docs open']);
    });

    it('closes with Arrow Left, then moves to the parent', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'main');
        await press(el, 'ArrowLeft');
        expect(focusedValue()).toBe('src');
        await press(el, 'ArrowLeft');
        expect(item(el, 'src').expanded).toBe(false);
        expect(focusedValue()).toBe('src');
        await press(el, 'ArrowLeft');
        expect(focusedValue()).toBe('src');
    });

    it('swaps Arrow Right and Left in right-to-left text, and points a closed node’s arrow at its children', async () => {
        const el = await keyed(
            html`<div dir="rtl"><hmi-tree>${files}</hmi-tree></div>`,
            'docs',
        );
        const arrow = part(item(el, 'docs'), 'chevron');
        expect(getComputedStyle(arrow).transform).toBe(
            'matrix(0, 1, -1, 0, 0, 0)',
        );
        await press(el, 'ArrowLeft');
        expect(item(el, 'docs').expanded).toBe(true);
        await press(el, 'ArrowLeft');
        expect(focusedValue()).toBe('guide');
        await press(el, 'ArrowRight');
        expect(focusedValue()).toBe('docs');
        await press(el, 'ArrowRight');
        expect(item(el, 'docs').expanded).toBe(false);
    });

    it('activates with Enter and Space', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'docs');
        await press(el, 'Enter');
        expect(el.selected).toBe('docs');
        expect(item(el, 'docs').expanded).toBe(true);
        await press(el, ' ');
        expect(item(el, 'docs').expanded).toBe(false);
        await press(el, 'End');
        await press(el, ' ');
        expect(el.selected).toBe('readme');
    });

    it('opens every sibling of the focused node with *', async () => {
        const el = await keyed(
            html`<hmi-tree
                ><hmi-tree-item value="a" label="A"
                    ><hmi-tree-item value="a1" label="A1"
                        ><hmi-tree-item value="a11" label="A11"></hmi-tree-item
                    ></hmi-tree-item></hmi-tree-item
                ><hmi-tree-item value="b" label="B"
                    ><hmi-tree-item value="b1" label="B1"></hmi-tree-item
                ></hmi-tree-item
                ><hmi-tree-item value="c" label="C"></hmi-tree-item
            ></hmi-tree>`,
            'b',
        );
        await press(el, '*');
        expect(item(el, 'a').expanded).toBe(true);
        expect(item(el, 'b').expanded).toBe(true);
        expect(item(el, 'a1').expanded).toBe(false);
        expect(focusedValue()).toBe('b');
    });

    it('moves to the next node whose label starts with the typed letters', async () => {
        const el = await keyed(
            html`<hmi-tree
                ><hmi-tree-item value="1" label="Apple"></hmi-tree-item
                ><hmi-tree-item value="2" label="Banana"></hmi-tree-item
                ><hmi-tree-item value="3" label="Blueberry"></hmi-tree-item
                ><hmi-tree-item value="4" label="blackberry"></hmi-tree-item
                ><hmi-tree-item value="5" label="Cherry" disabled></hmi-tree-item
            ></hmi-tree>`,
            '1',
        );
        await press(el, 'b');
        expect(focusedValue()).toBe('2');
        await press(el, 'b');
        expect(focusedValue()).toBe('3');
        await press(el, 'b');
        expect(focusedValue()).toBe('4');
        await press(el, 'b');
        expect(focusedValue()).toBe('2');
        await new Promise((r) => setTimeout(r, 600));
        await press(el, 'b');
        await press(el, 'l');
        await press(el, 'a');
        expect(focusedValue()).toBe('4');
        await new Promise((r) => setTimeout(r, 600));
        await press(el, 'c');
        expect(focusedValue()).toBe('4');
        expect(el.selected).toBeUndefined();
    });

    it('does not activate a disabled node from the keyboard', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'main');
        key(row(el, 'old'), 'Enter');
        expect(el.selected).toBeUndefined();
    });

    it('leaves a key typed in slotted content alone, and lets the event reach the host', async () => {
        const el = await fixture(
            html`<hmi-tree
                ><hmi-tree-item value="a"><input slot="label" /></hmi-tree-item
            ></hmi-tree>`,
        );
        const seen: string[] = [];
        el.addEventListener('keydown', (e) =>
            seen.push((e as KeyboardEvent).key),
        );
        const input = el.querySelector('input') as HTMLElement;
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
            composed: true,
        });
        input.dispatchEvent(event);
        expect(el.selected).toBeUndefined();
        expect(event.defaultPrevented).toBe(false);
        expect(seen).toEqual(['Enter']);
    });

    it('keeps the focus on the node’s parent when code closes it', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'main');
        item(el, 'src').expanded = false;
        await el.updateComplete;
        await frames();
        expect(focusedValue()).toBe('src');
    });

    it('moves the focus to the node before the focused one when that is removed', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'lib');
        item(el, 'lib').remove();
        await el.updateComplete;
        await frames();
        await el.updateComplete;
        expect(focusedValue()).toBe('main');
        item(el, 'src').remove();
        await el.updateComplete;
        await frames();
        await el.updateComplete;
        expect(focusedValue()).toBe('docs');
    });

    it('keeps the focus on its node when a node is added before it', async () => {
        const el = await keyed(html`<hmi-tree>${files}</hmi-tree>`, 'readme');
        const added = document.createElement('hmi-tree-item');
        added.value = 'new';
        added.label = 'new.ts';
        el.prepend(added);
        await el.updateComplete;
        await frames();
        expect(focusedValue()).toBe('readme');
        await press(el, 'Home');
        expect(focusedValue()).toBe('new');
    });
});

describe('hmi-tree links', () => {
    const docs = html`<hmi-tree-item value="guide" label="Guide" href="#guide" expanded
            ><hmi-tree-item value="intro" label="Introduction" href="#intro"></hmi-tree-item
            ><hmi-tree-item value="api" label="API" href="#api" disabled></hmi-tree-item
        ></hmi-tree-item>`;

    it('renders each node with href as a link, the selected one the current page', async () => {
        const el = await fixture(
            html`<hmi-tree label="Docs" selected="intro">${docs}</hmi-tree>`,
        );
        const intro = row(el, 'intro');
        expect(intro.localName).toBe('a');
        expect(intro.getAttribute('href')).toBe('#intro');
        expect(intro.getAttribute('role')).toBe('treeitem');
        expect(intro.getAttribute('aria-current')).toBe('page');
        expect(row(el, 'guide').hasAttribute('aria-current')).toBe(false);
        expect(row(el, 'api').hasAttribute('href')).toBe(false);
    });

    it('fires hmi-nav with the node’s value and href, and leaves selected to the page', async () => {
        const el = await fixture(html`<hmi-tree>${docs}</hmi-tree>`);
        const { selects } = events(el);
        const navs: TreeNavDetail[] = [];
        el.addEventListener('hmi-nav', (e) => {
            navs.push((e as CustomEvent<TreeNavDetail>).detail);
            e.preventDefault();
        });
        row(el, 'intro').click();
        expect(navs).toEqual([{ value: 'intro', href: '#intro' }]);
        expect(selects).toEqual([]);
        expect(el.selected).toBeUndefined();
        expect(location.hash).not.toBe('#intro');
    });

    it('opens a link node from its arrow or Space without following it', async () => {
        const el = await keyed(html`<hmi-tree>${docs}</hmi-tree>`, 'guide');
        let navs = 0;
        el.addEventListener('hmi-nav', (e) => {
            navs += 1;
            e.preventDefault();
        });
        const click = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            composed: true,
        });
        part(item(el, 'guide'), 'chevron').dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        expect(item(el, 'guide').expanded).toBe(false);
        await press(el, ' ');
        expect(item(el, 'guide').expanded).toBe(true);
        expect(navs).toBe(0);
    });

    it('leaves Enter on a link to the browser', async () => {
        const el = await keyed(html`<hmi-tree>${docs}</hmi-tree>`, 'intro');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
            composed: true,
        });
        row(el, 'intro').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('fires nothing for a disabled link', async () => {
        const el = await fixture(html`<hmi-tree>${docs}</hmi-tree>`);
        let navs = 0;
        el.addEventListener('hmi-nav', () => {
            navs += 1;
        });
        row(el, 'api').click();
        expect(navs).toBe(0);
    });
});

describe('hmi-tree children loaded on demand', () => {
    it('fires hmi-expanded-change for a node marked has-children, and shows what the page appends', async () => {
        const el = await keyed(
            html`<hmi-tree
                ><hmi-tree-item value="remote" label="remote" has-children></hmi-tree-item
            ></hmi-tree>`,
            'remote',
        );
        const remote = item(el, 'remote');
        el.addEventListener('hmi-expanded-change', () => {
            remote.loading = true;
        });
        await press(el, 'ArrowRight');
        expect(remote.expanded).toBe(true);
        expect(row(el, 'remote').getAttribute('aria-busy')).toBe('true');
        expect(part(remote, 'spinner')).not.toBeNull();
        const child = document.createElement('hmi-tree-item');
        child.value = 'file';
        child.label = 'file.ts';
        remote.append(child);
        remote.loading = false;
        await el.updateComplete;
        expect(row(el, 'remote').hasAttribute('aria-busy')).toBe(false);
        expect(part(remote, 'spinner')).toBeNull();
        expect(shown(el)).toEqual(['remote', 'file']);
        expect(row(el, 'file').getAttribute('aria-level')).toBe('2');
        await press(el, 'ArrowRight');
        expect(focusedValue()).toBe('file');
    });
});

describe('hmi-tree styles', () => {
    it('marks the selected row with a fill and a bar at its start', async () => {
        const el = await fixture(
            html`<hmi-tree selected="readme">${files}</hmi-tree>`,
        );
        const selected = row(el, 'readme');
        expect(getComputedStyle(selected).backgroundColor).not.toBe(
            'rgba(0, 0, 0, 0)',
        );
        const bar = getComputedStyle(selected, '::before');
        expect(bar.borderInlineStartColor).toBe(resolve(el, 'var(--primary)'));
        expect(Number.parseFloat(bar.borderInlineStartWidth)).toBeGreaterThan(
            2,
        );
    });

    it('draws the shared outline focus ring inside the row', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        await userEvent.click(document.body);
        await userEvent.tab();
        const style = getComputedStyle(row(el, 'src'));
        expect(style.outlineStyle).toBe('solid');
        expect(Number.parseFloat(style.outlineOffset)).toBeLessThan(0);
        expect(style.boxShadow).toBe('none');
    });

    it('reads the panel tokens in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-tree selected="main">${files}</hmi-tree></hmi-card
            >`,
        );
        const card = el.closest('hmi-card') as HTMLElement;
        const surface = part(card, 'panel');
        const token = (name: string) =>
            resolve(card, getComputedStyle(surface).getPropertyValue(name));
        expect(getComputedStyle(row(el, 'readme')).color).toBe(
            token('--on-panel'),
        );
        expect(getComputedStyle(part(item(el, 'docs'), 'chevron')).color).toBe(
            token('--on-panel-variant'),
        );
        expect(
            getComputedStyle(row(el, 'main'), '::before')
                .borderInlineStartColor,
        ).toBe(token('--on-panel-link'));
    });

    it('keeps the selected row and the focus ring in forced colours', async () => {
        const el = await fixture(
            html`<hmi-tree selected="readme">${files}</hmi-tree>`,
        );
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            await Promise.all(
                row(el, 'readme')
                    .getAnimations()
                    .map((animation) => animation.finished),
            );
            const selected = getComputedStyle(row(el, 'readme'));
            expect(selected.backgroundColor).toBe(resolve(el, 'Highlight'));
            expect(selected.color).toBe(resolve(el, 'HighlightText'));
            expect(getComputedStyle(row(el, 'old')).color).toBe(
                resolve(el, 'GrayText'),
            );
            await userEvent.click(document.body);
            await userEvent.tab();
            expect(getComputedStyle(row(el, 'readme')).outlineStyle).toBe(
                'solid',
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('stops the row and arrow transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-tree>${files}</hmi-tree>`);
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        });
        try {
            for (const n of [
                row(el, 'src'),
                part(item(el, 'src'), 'chevron'),
            ]) {
                const durations = getComputedStyle(n)
                    .transitionDuration.split(',')
                    .map((d) => d.trim());
                expect(new Set(durations)).toEqual(new Set(['0s']));
            }
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });
});

describe('Tree (React wrapper)', () => {
    it('mounts with TreeItem children and reports selection, opening and links', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const selects: string[] = [];
        const expands: string[] = [];
        const navs: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Tree,
                    {
                        label: 'Files',
                        selected: 'main',
                        onSelect: (e) => selects.push(e.detail.value),
                        onExpandedChange: (e) =>
                            expands.push(
                                `${e.detail.value} ${e.detail.expanded}`,
                            ),
                    },
                    createElement(
                        TreeItem,
                        { value: 'src', label: 'src', expanded: true },
                        createElement(TreeItem, {
                            value: 'main',
                            label: 'main.ts',
                            badge: 'M',
                        }),
                    ),
                    createElement(
                        TreeItem,
                        { value: 'docs', label: 'docs' },
                        createElement(TreeItem, {
                            value: 'guide',
                            label: 'Guide',
                            href: '#guide',
                            onNav: (e) => {
                                e.preventDefault();
                                navs.push(e.detail.value);
                            },
                        }),
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-tree') as HmiTree;
        await el.updateComplete;
        expect(el.selected).toBe('main');
        expect(row(el, 'main').ariaSelected).toBe('true');
        expect(shown(el)).toEqual(['src', 'main', 'docs']);
        row(el, 'docs').click();
        await el.updateComplete;
        row(el, 'guide').click();
        expect(selects).toEqual(['docs']);
        expect(expands).toEqual(['docs true']);
        expect(navs).toEqual(['guide']);
        await act(async () => root.unmount());
    });
});
