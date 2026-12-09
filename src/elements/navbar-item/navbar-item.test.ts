import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../navbar/navbar.js';
import './navbar-item.js';
import type { HmiNavbarItem, NavbarItemNavDetail } from './navbar-item.js';
import { NavbarItem } from './navbar-item.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiNavbarItem> {
    const host = document.createElement('div');
    host.style.width = '900px';
    document.body.append(host);
    render(template, host);
    const items = host.querySelectorAll('hmi-navbar-item');
    for (const item of items) await item.updateComplete;
    await host.querySelector('hmi-navbar')?.updateComplete;
    for (const item of items) await item.updateComplete;
    return items[0] as HmiNavbarItem;
}

const link = (el: HmiNavbarItem) =>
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

describe('hmi-navbar-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-navbar-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-navbar-item href="#">Home</hmi-navbar-item>`,
        );
        const box = link(el).getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('is a link with href, and a button without', async () => {
        const el = await fixture(
            html`<hmi-navbar-item href="#a">A</hmi-navbar-item
                ><hmi-navbar-item>B</hmi-navbar-item>`,
        );
        const b = document.querySelectorAll(
            'hmi-navbar-item',
        )[1] as HmiNavbarItem;
        expect(link(el).localName).toBe('a');
        expect(link(el).getAttribute('href')).toBe('#a');
        expect(link(b).localName).toBe('button');
        expect(link(b).getAttribute('type')).toBe('button');
        expect(link(b).hasAttribute('href')).toBe(false);
    });

    it('dispatches hmi-nav with its value, or its text', async () => {
        const el = await fixture(
            html`<hmi-navbar-item href="#r" value="reports">Reports</hmi-navbar-item
                ><hmi-navbar-item> People </hmi-navbar-item>`,
        );
        const seen: CustomEvent<NavbarItemNavDetail>[] = [];
        const listen = (e: Event) =>
            seen.push(e as CustomEvent<NavbarItemNavDetail>);
        document.addEventListener('hmi-nav', listen);
        const people = document.querySelectorAll(
            'hmi-navbar-item',
        )[1] as HmiNavbarItem;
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
            html`<hmi-navbar-item href="#a">A</hmi-navbar-item>`,
        );
        el.addEventListener('hmi-nav', (e) => e.preventDefault());
        expect(click(link(el))).toBe(false);
    });

    it('leaves a modified click to the browser', async () => {
        const el = await fixture(
            html`<hmi-navbar-item href="#a">A</hmi-navbar-item>`,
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
            html`<hmi-navbar-item href="#"
                ><span slot="end">12</span><b>Inbox</b
                ><svg slot="icon" viewBox="0 0 16 16"></svg
            ></hmi-navbar-item>`,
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

    it('is marked current by its navbar, not by an attribute', async () => {
        await fixture(
            html`<hmi-navbar current="b"
                ><hmi-navbar-item href="#a" value="a">A</hmi-navbar-item
                ><hmi-navbar-item href="#b" value="b">B</hmi-navbar-item></hmi-navbar
            >`,
        );
        const [a, b] = Array.from(
            document.querySelectorAll('hmi-navbar-item'),
        ) as HmiNavbarItem[];
        expect(link(a as HmiNavbarItem).hasAttribute('aria-current')).toBe(
            false,
        );
        expect(link(b as HmiNavbarItem).getAttribute('aria-current')).toBe(
            'page',
        );
        (a as HmiNavbarItem).setAttribute('current', '');
        await (a as HmiNavbarItem).updateComplete;
        expect(link(a as HmiNavbarItem).hasAttribute('aria-current')).toBe(
            false,
        );
    });

    it('focuses with the shared outline ring, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-navbar-item href="#">Home</hmi-navbar-item>`,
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

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: NavbarItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    NavbarItem,
                    { value: 'home', onNav: (e) => seen.push(e.detail) },
                    'Home',
                ),
            );
        });
        const el = host.querySelector('hmi-navbar-item') as HmiNavbarItem;
        await el.updateComplete;
        expect(el.value).toBe('home');
        click(link(el));
        expect(seen).toEqual([{ value: 'home', href: undefined }]);
        await act(async () => root.unmount());
    });
});
