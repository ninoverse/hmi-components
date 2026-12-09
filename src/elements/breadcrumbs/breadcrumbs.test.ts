import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import type { HmiBreadcrumbItem } from '../breadcrumb-item/breadcrumb-item.js';
import { BreadcrumbItem } from '../breadcrumb-item/breadcrumb-item.react.js';
import './breadcrumbs.js';
import type { BreadcrumbItemNavDetail, HmiBreadcrumbs } from './breadcrumbs.js';
import { Breadcrumbs } from './breadcrumbs.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiBreadcrumbs> {
    const host = document.createElement('div');
    host.style.width = '480px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-breadcrumbs') as HmiBreadcrumbs;
    await el.updateComplete;
    for (const item of items(el)) await item.updateComplete;
    return el;
}

const items = (el: HmiBreadcrumbs) =>
    Array.from(el.querySelectorAll('hmi-breadcrumb-item'));

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const shown = (el: HmiBreadcrumbs) =>
    items(el)
        .filter((item) => item.getBoundingClientRect().width > 0)
        .map((item) => item.textContent?.trim());

const trail = (n: number, attrs = '') => {
    const host = document.createElement('div');
    host.innerHTML = `<hmi-breadcrumbs ${attrs}>${Array.from(
        { length: n },
        (_, i) =>
            `<hmi-breadcrumb-item${i < n - 1 ? ` href="#c${i}"` : ''}>C${i}</hmi-breadcrumb-item>`,
    ).join('')}</hmi-breadcrumbs>`;
    return host;
};

async function mount(host: HTMLElement): Promise<HmiBreadcrumbs> {
    host.style.width = '480px';
    document.body.append(host);
    const el = host.querySelector('hmi-breadcrumbs') as HmiBreadcrumbs;
    await el.updateComplete;
    for (const item of items(el)) await item.updateComplete;
    return el;
}

type AxNode = {
    nodeId: string;
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    childIds?: string[];
};

/** The roles and names Chromium's accessibility tree exposes, in order. */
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
    // The tree in reading order.
    const walk = (node: AxNode | undefined): void => {
        if (!node) return;
        const role = node.role?.value ?? '';
        if (
            !node.ignored &&
            ['navigation', 'list', 'listitem', 'link', 'button'].includes(role)
        )
            out.push(`${role}${node.name?.value ? ` ${node.name.value}` : ''}`);
        for (const id of node.childIds ?? []) walk(byId.get(id));
    };
    walk(nodes[0]);
    return out;
}

/* The theme's tokens: without them the crumbs have no padding. */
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

describe('hmi-breadcrumbs', () => {
    it('registers', () => {
        expect(customElements.get('hmi-breadcrumbs')).toBeDefined();
    });

    it('renders', async () => {
        const el = await mount(trail(3));
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('projects the default slot', async () => {
        const el = await mount(trail(2));
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toEqual(items(el));
    });

    it('exposes roles: a named navigation landmark around a list of crumbs', async () => {
        const el = await mount(trail(3));
        expect(part(el, 'base').localName).toBe('nav');
        expect(part(el, 'base').getAttribute('aria-label')).toBe('Breadcrumb');
        expect(part(el, 'list').getAttribute('role')).toBe('list');
        expect(await ax()).toEqual([
            'navigation Breadcrumb',
            'list',
            'listitem',
            'link C0',
            'listitem',
            'link C1',
            'listitem',
        ]);
        el.label = 'Chemin';
        await el.updateComplete;
        expect(part(el, 'base').getAttribute('aria-label')).toBe('Chemin');
    });

    it('marks the last crumb, and only it, as the current page', async () => {
        const el = await mount(trail(3));
        const [a, b, c] = items(el) as HmiBreadcrumbItem[];
        expect([a?.current, b?.current, c?.current]).toEqual([
            false,
            false,
            true,
        ]);
        const d = document.createElement('hmi-breadcrumb-item');
        d.textContent = 'C3';
        el.append(d);
        await new Promise((r) => setTimeout(r));
        expect((c as HmiBreadcrumbItem).current).toBe(false);
        expect(d.current).toBe(true);
    });

    it('keeps a crumb’s content when one is added before it', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="/"
                    ><svg slot="icon" viewBox="0 0 16 16"></svg>Home</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const root = document.createElement('hmi-breadcrumb-item');
        root.href = '/root';
        root.textContent = 'Root';
        el.prepend(root);
        await new Promise((r) => setTimeout(r));
        const [first, second] = items(el);
        expect(first?.textContent).toBe('Root');
        expect(first?.querySelector('svg')).toBeNull();
        expect(second?.querySelector('svg')).not.toBeNull();
    });

    it('hands its separator to every crumb', async () => {
        const el = await mount(trail(3));
        expect(part(items(el)[0] as Element, 'separator').textContent).toBe(
            '/',
        );
        el.separator = '›';
        await el.updateComplete;
        await (items(el)[0] as HmiBreadcrumbItem).updateComplete;
        expect(part(items(el)[0] as Element, 'separator').textContent).toBe(
            '›',
        );
        el.separator = 'chevron';
        await el.updateComplete;
        await (items(el)[0] as HmiBreadcrumbItem).updateComplete;
        expect(
            part(items(el)[0] as Element, 'separator').querySelector('svg'),
        ).not.toBeNull();
    });

    it('lines the first crumb’s text up with the text around the trail', async () => {
        const host = trail(3);
        host.prepend(document.createTextNode('Above'));
        const el = await mount(host);
        const text = (items(el)[0] as Element).firstChild as Text;
        const range = document.createRange();
        range.selectNodeContents(text);
        const above = document.createRange();
        above.selectNodeContents(host.firstChild as Text);
        expect(
            Math.abs(
                range.getBoundingClientRect().left -
                    above.getBoundingClientRect().left,
            ),
        ).toBeLessThanOrEqual(0.5);
        // In right to left, the start is the right edge.
        host.dir = 'rtl';
        await new Promise((r) => requestAnimationFrame(r));
        expect(
            Math.abs(
                range.getBoundingClientRect().right -
                    above.getBoundingClientRect().right,
            ),
        ).toBeLessThanOrEqual(0.5);
    });

    it('puts every crumb on one baseline', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="/">Home</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>View</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const bottoms = items(el).map((item) => {
            const range = document.createRange();
            range.selectNodeContents(item.firstChild as Text);
            return range.getBoundingClientRect().bottom;
        });
        expect(new Set(bottoms).size).toBe(1);
    });

    it('collapses a long trail to max-items, and expands it from the "…" button', async () => {
        const el = await mount(trail(6, 'max-items="3"'));
        expect(shown(el)).toEqual(['C0', 'C4', 'C5']);
        const more = part(items(el)[0] as Element, 'more');
        expect(more.getAttribute('aria-label')).toBe('Show 3 more');
        expect(more.textContent?.trim()).toBe('…');
        // In reading and Tab order, the button comes after the first crumb.
        expect(await ax()).toEqual([
            'navigation Breadcrumb',
            'list',
            'listitem',
            'link C0',
            'button Show 3 more',
            'listitem',
            'link C4',
            'listitem',
        ]);
        more.click();
        await el.updateComplete;
        for (const item of items(el)) await item.updateComplete;
        await new Promise((r) => setTimeout(r));
        expect(shown(el)).toEqual(['C0', 'C1', 'C2', 'C3', 'C4', 'C5']);
        expect(part(items(el)[0] as Element, 'more')).toBeNull();
        // Focus moves to the first crumb the button revealed.
        expect(items(el)[1]?.shadowRoot?.activeElement).toBe(
            part(items(el)[1] as Element, 'link'),
        );
    });

    it('names the "…" button from more-label, and never collapses a short trail', async () => {
        const el = await mount(
            trail(5, 'max-items="2" more-label="{count} niveaux de plus"'),
        );
        expect(shown(el)).toEqual(['C0', 'C4']);
        expect(
            part(items(el)[0] as Element, 'more').getAttribute('aria-label'),
        ).toBe('3 niveaux de plus');
        el.maxItems = 5;
        await el.updateComplete;
        for (const item of items(el)) await item.updateComplete;
        expect(shown(el)).toEqual(['C0', 'C1', 'C2', 'C3', 'C4']);
        expect(part(items(el)[0] as Element, 'more')).toBeNull();
    });

    it('lets hmi-nav out of the trail', async () => {
        const el = await mount(trail(3));
        const seen: BreadcrumbItemNavDetail[] = [];
        document.addEventListener(
            'hmi-nav',
            (e) => {
                seen.push((e as CustomEvent<BreadcrumbItemNavDetail>).detail);
                e.preventDefault();
            },
            { once: true },
        );
        part(items(el)[1] as Element, 'link').click();
        expect(seen).toEqual([{ value: 'C1', href: '#c1' }]);
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: BreadcrumbItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Breadcrumbs,
                    {
                        separator: '›',
                        maxItems: 0,
                        onNav: (e) => {
                            e.preventDefault();
                            seen.push(e.detail);
                        },
                    },
                    createElement(BreadcrumbItem, { href: '/' }, 'Home'),
                    createElement(BreadcrumbItem, { value: 'lib' }, 'Library'),
                    createElement(BreadcrumbItem, null, 'Settings'),
                ),
            );
        });
        const el = host.querySelector('hmi-breadcrumbs') as HmiBreadcrumbs;
        await el.updateComplete;
        for (const item of items(el)) await item.updateComplete;
        expect(el.separator).toBe('›');
        expect(part(items(el)[0] as Element, 'separator').textContent).toBe(
            '›',
        );
        part(items(el)[1] as Element, 'link').click();
        expect(seen).toEqual([{ value: 'lib', href: undefined }]);
        await act(async () => root.unmount());
    });
});
