import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../sidebar/sidebar.js';
import './sidebar-item.js';
import type { HmiSidebarItem, SidebarItemNavDetail } from './sidebar-item.js';
import { SidebarItem } from './sidebar-item.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiSidebarItem> {
    const host = document.createElement('div');
    host.style.width = '240px';
    document.body.append(host);
    render(template, host);
    const items = host.querySelectorAll('hmi-sidebar-item');
    for (const item of items) await item.updateComplete;
    await host.querySelector('hmi-sidebar')?.updateComplete;
    for (const item of items) await item.updateComplete;
    return items[0] as HmiSidebarItem;
}

const link = (el: HmiSidebarItem) =>
    el.shadowRoot?.querySelector('[part~="link"]') as HTMLElement;

/** Click and report whether the browser would have followed the link. */
function click(node: HTMLElement, init: MouseEventInit = {}) {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
    });
    node.dispatchEvent(event);
    return !event.defaultPrevented;
}

/* The theme's tokens: without them the items have no padding or colours. */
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

describe('hmi-sidebar-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-sidebar-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#">Home</hmi-sidebar-item>`,
        );
        const box = link(el).getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('is a link with href, and a button without', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#a">A</hmi-sidebar-item
                ><hmi-sidebar-item>B</hmi-sidebar-item>`,
        );
        const b = document.querySelectorAll(
            'hmi-sidebar-item',
        )[1] as HmiSidebarItem;
        expect(link(el).localName).toBe('a');
        expect(link(el).getAttribute('href')).toBe('#a');
        expect(link(b).localName).toBe('button');
        expect(link(b).getAttribute('type')).toBe('button');
        expect(link(b).hasAttribute('href')).toBe(false);
    });

    it('dispatches hmi-nav with its value, or its text', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#r" value="reports">Reports</hmi-sidebar-item
                ><hmi-sidebar-item> People </hmi-sidebar-item>`,
        );
        const seen: CustomEvent<SidebarItemNavDetail>[] = [];
        const listen = (e: Event) =>
            seen.push(e as CustomEvent<SidebarItemNavDetail>);
        document.addEventListener('hmi-nav', listen);
        const people = document.querySelectorAll(
            'hmi-sidebar-item',
        )[1] as HmiSidebarItem;
        expect(click(link(el))).toBe(true);
        click(link(people));
        document.removeEventListener('hmi-nav', listen);
        expect(seen.map((e) => e.detail)).toEqual([
            { value: 'reports', href: '#r' },
            { value: 'People', href: undefined },
        ]);
        for (const e of seen) {
            expect(e.bubbles).toBe(true);
            expect(e.composed).toBe(true);
            expect(e.cancelable).toBe(true);
        }
        expect(seen[0]?.target).toBe(el);
    });

    it('keeps the browser from following a cancelled link', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#a">A</hmi-sidebar-item>`,
        );
        el.addEventListener('hmi-nav', (e) => e.preventDefault());
        expect(click(link(el))).toBe(false);
    });

    it('leaves a modified click to the browser', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#a">A</hmi-sidebar-item>`,
        );
        let fired = 0;
        el.addEventListener('hmi-nav', (e) => {
            fired++;
            e.preventDefault();
        });
        expect(click(link(el), { ctrlKey: true })).toBe(true);
        expect(click(link(el), { button: 1 })).toBe(true);
        expect(fired).toBe(0);
    });

    it('projects the default, icon and end slots in order', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#"
                ><span slot="end">12</span><b>Inbox</b
                ><svg slot="icon" viewBox="0 0 16 16"></svg
            ></hmi-sidebar-item>`,
        );
        const slot = (name?: string) =>
            el.shadowRoot?.querySelector(
                name ? `slot[name="${name}"]` : 'slot:not([name])',
            ) as HTMLSlotElement;
        expect(slot().assignedElements()[0]?.localName).toBe('b');
        expect(slot('icon').assignedElements()[0]?.localName).toBe('svg');
        expect(slot('end').assignedElements()[0]?.localName).toBe('span');
        const x = (node: Element) => node.getBoundingClientRect().left;
        const icon = el.querySelector('svg') as SVGElement;
        const text = el.querySelector('b') as HTMLElement;
        const end = el.querySelector('span') as HTMLElement;
        expect(x(icon)).toBeLessThan(x(text));
        expect(x(text)).toBeLessThan(x(end));
    });

    it('is marked current by its sidebar, not by an attribute', async () => {
        await fixture(
            html`<hmi-sidebar current="b"
                ><hmi-sidebar-item href="#a" value="a">A</hmi-sidebar-item
                ><hmi-sidebar-item href="#b" value="b">B</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        const [a, b] = Array.from(
            document.querySelectorAll('hmi-sidebar-item'),
        ) as HmiSidebarItem[];
        expect(link(a as HmiSidebarItem).hasAttribute('aria-current')).toBe(
            false,
        );
        expect(link(b as HmiSidebarItem).getAttribute('aria-current')).toBe(
            'page',
        );
        (a as HmiSidebarItem).setAttribute('current', '');
        await (a as HmiSidebarItem).updateComplete;
        expect(link(a as HmiSidebarItem).hasAttribute('aria-current')).toBe(
            false,
        );
    });

    it('focuses with the shared outline ring, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#">Home</hmi-sidebar-item>`,
        );
        const rules = (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
            Array.from(s.cssRules),
        );
        expect(
            rules.some(
                (r) =>
                    r instanceof CSSStyleRule &&
                    r.selectorText.includes('focus') &&
                    r.selectorText.includes('.link') &&
                    r.style.outlineStyle === 'none',
            ),
        ).toBe(false);
        link(el).focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(link(el)).outlineStyle).toBe('solid');
    });

    it('marks the current page with the primary pair and a bar at its start', async () => {
        await fixture(
            html`<hmi-sidebar current="b"
                ><hmi-sidebar-item href="#a" value="a">A</hmi-sidebar-item
                ><hmi-sidebar-item href="#b" value="b">B</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        const [a, b] = Array.from(
            document.querySelectorAll('hmi-sidebar-item'),
        ) as HmiSidebarItem[];
        const mark = (el: HmiSidebarItem) =>
            getComputedStyle(link(el), '::before');
        expect(mark(b as HmiSidebarItem).borderInlineStartStyle).toBe('solid');
        expect(mark(a as HmiSidebarItem).content).toBe('none');
        expect(getComputedStyle(link(b as HmiSidebarItem)).fontWeight).toBe(
            '600',
        );
        expect(
            getComputedStyle(link(b as HmiSidebarItem)).backgroundColor,
        ).not.toBe(getComputedStyle(link(a as HmiSidebarItem)).backgroundColor);
    });

    it('rounds every link the same, first and last alike', async () => {
        await fixture(
            html`<hmi-sidebar
                ><hmi-sidebar-item href="#a">A</hmi-sidebar-item
                ><hmi-sidebar-item href="#b">B</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        const radii = Array.from(
            document.querySelectorAll('hmi-sidebar-item'),
        ).flatMap((el) => {
            const s = getComputedStyle(link(el as HmiSidebarItem));
            return [
                s.borderStartStartRadius,
                s.borderStartEndRadius,
                s.borderEndEndRadius,
                s.borderEndStartRadius,
            ];
        });
        expect(new Set(radii).size).toBe(1);
    });

    it('wraps a long word inside its row', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#"
                >Supercalifragilisticexpialidocious-reports-and-forecasts</hmi-sidebar-item
            >`,
        );
        expect(link(el).scrollWidth).toBeLessThanOrEqual(link(el).clientWidth);
    });

    it('keeps the current mark in forced colours', async () => {
        await fixture(
            html`<hmi-sidebar current="a"
                ><hmi-sidebar-item href="#a" value="a">A</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        const rules = (
            (document.querySelector('hmi-sidebar-item') as HmiSidebarItem)
                .shadowRoot?.adoptedStyleSheets ?? []
        ).flatMap((s) => Array.from(s.cssRules));
        const forced = rules.filter(
            (r) =>
                r instanceof CSSMediaRule &&
                r.conditionText.includes('forced-colors'),
        ) as CSSMediaRule[];
        expect(forced).toHaveLength(1);
        const inside = Array.from(forced[0]?.cssRules ?? []) as CSSStyleRule[];
        expect(
            inside.some(
                (r) =>
                    r.selectorText.includes('::before') &&
                    r.style.display === 'none',
            ),
        ).toBe(false);
    });

    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-sidebar-item href="#">Home</hmi-sidebar-item>`,
        );
        const rules = (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
            Array.from(s.cssRules),
        );
        const reduced = rules.find(
            (r) =>
                r instanceof CSSMediaRule &&
                r.conditionText.includes('prefers-reduced-motion'),
        ) as CSSMediaRule | undefined;
        expect(
            Array.from(reduced?.cssRules ?? []).some(
                (r) =>
                    (r as CSSStyleRule).selectorText === '.link' &&
                    (r as CSSStyleRule).style.transitionProperty === 'none',
            ),
        ).toBe(true);
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: SidebarItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    SidebarItem,
                    { value: 'home', onNav: (e) => seen.push(e.detail) },
                    'Home',
                ),
            );
        });
        const el = host.querySelector('hmi-sidebar-item') as HmiSidebarItem;
        await el.updateComplete;
        expect(el.value).toBe('home');
        click(link(el));
        expect(seen).toEqual([{ value: 'home', href: undefined }]);
        await act(async () => root.unmount());
    });
});
