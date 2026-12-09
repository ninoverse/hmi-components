import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../navbar-item/navbar-item.js';
import type { HmiNavbarItem } from '../navbar-item/navbar-item.js';
import { NavbarItem } from '../navbar-item/navbar-item.react.js';
import './navbar.js';
import type { HmiNavbar, NavbarItemNavDetail } from './navbar.js';
import { Navbar } from './navbar.react.js';

const ITEMS = html`<hmi-navbar-item value="overview" href="#overview"
        >Overview</hmi-navbar-item
    ><hmi-navbar-item value="reports" href="#reports">Reports</hmi-navbar-item
    ><hmi-navbar-item value="people">People</hmi-navbar-item>`;

/* Seven items and an action: about 900px in a row. */
const MANY = html`${[
    'Overview',
    'Dashboard',
    'Control panel',
    'Settings',
    'Inbox',
    'All elements',
    'Storybook',
].map(
    (label) =>
        html`<hmi-navbar-item value=${label} href="#">${label}</hmi-navbar-item>`,
)}<button slot="actions">Appearance</button>`;

async function fixture(template: ReturnType<typeof html>, width?: number) {
    const host = document.createElement('div');
    if (width) host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-navbar') as HmiNavbar;
    await settle(el);
    return el;
}

/** Wait for slotchange handlers, the resize observer and the renders they trigger. */
async function settle(el: HmiNavbar) {
    for (let i = 0; i < 3; i++) {
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
        await el.updateComplete;
        for (const item of el.querySelectorAll<HmiNavbarItem>(
            'hmi-navbar-item',
        ))
            await item.updateComplete;
    }
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const items = (el: HmiNavbar) =>
    Array.from(el.querySelectorAll<HmiNavbarItem>('hmi-navbar-item'));

const linkOf = (item: HmiNavbarItem) => part(item, 'link');

const toggle = (el: HmiNavbar) => part(el, 'toggle') as HTMLButtonElement;

const folded = (el: HmiNavbar) =>
    toggle(el).checkVisibility() && !part(el, 'links').checkVisibility();

function onNav(el: EventTarget, cancel = false) {
    const seen: NavbarItemNavDetail[] = [];
    el.addEventListener('hmi-nav', (e) => {
        seen.push((e as CustomEvent<NavbarItemNavDetail>).detail);
        if (cancel) e.preventDefault();
    });
    return seen;
}

/** Click and report whether the browser would have followed the link. */
function click(target: HTMLElement, init: MouseEventInit = {}) {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
    });
    target.dispatchEvent(event);
    return !event.defaultPrevented;
}

/** The focused element, through every shadow root. */
function focused(): Element | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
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

/* The theme's tokens: without them the bar has no padding, so no width to measure. */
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
});

describe('hmi-navbar', () => {
    it('registers', () => {
        expect(customElements.get('hmi-navbar')).toBeDefined();
    });

    it('renders a named nav, panel-like, around its items', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Ninoverse">${ITEMS}</hmi-navbar>`,
        );
        const nav = part(el, 'base');
        expect(nav.localName).toBe('nav');
        expect(nav.getAttribute('part')).toContain('panel');
        expect(nav.getAttribute('aria-label')).toBe('Main');
        expect(nav.getBoundingClientRect().height).toBeGreaterThan(0);
        const slot = part(el, 'links').querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(3);
    });

    it('names the landmark from label', async () => {
        const el = await fixture(
            html`<hmi-navbar label="Demo pages">${ITEMS}</hmi-navbar>`,
        );
        expect(part(el, 'base').getAttribute('aria-label')).toBe('Demo pages');
    });

    it('marks the item whose value is current, and follows current', async () => {
        const el = await fixture(
            html`<hmi-navbar current="reports">${ITEMS}</hmi-navbar>`,
        );
        const marks = () =>
            items(el).map((i) => linkOf(i).getAttribute('aria-current'));
        expect(marks()).toEqual([null, 'page', null]);
        el.current = 'people';
        await settle(el);
        expect(marks()).toEqual([null, null, 'page']);
        el.current = undefined;
        await settle(el);
        expect(marks()).toEqual([null, null, null]);
    });

    it('marks an item added later, and matches an item without value by its text', async () => {
        const el = await fixture(
            html`<hmi-navbar current="Later">${ITEMS}</hmi-navbar>`,
        );
        const later = document.createElement('hmi-navbar-item');
        later.textContent = 'Later';
        el.append(later);
        await settle(el);
        expect(linkOf(later).getAttribute('aria-current')).toBe('page');
    });

    it('draws the current mark under the link, a border, and not on hover', async () => {
        const el = await fixture(
            html`<hmi-navbar current="reports">${ITEMS}</hmi-navbar>`,
        );
        const [overview, reports] = items(el).map(linkOf) as HTMLElement[];
        const mark = getComputedStyle(reports as HTMLElement, '::after');
        expect(mark.content).not.toBe('none');
        expect(Number.parseFloat(mark.borderBottomWidth)).toBeGreaterThan(0);
        expect(
            getComputedStyle(overview as HTMLElement, '::after').content,
        ).toBe('none');
        // The current link shows no fill a hovered link has.
        expect(getComputedStyle(reports as HTMLElement).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
    });

    it('styles a router <a> child as a link, current by aria-current', async () => {
        const el = await fixture(
            html`<hmi-navbar
                ><a href="#a" aria-current="page">A</a><a href="#b">B</a></hmi-navbar
            >`,
        );
        const [a, b] = Array.from(el.querySelectorAll('a'));
        const link = linkOf(
            (
                await fixture(
                    html`<hmi-navbar
                    ><hmi-navbar-item href="#">X</hmi-navbar-item></hmi-navbar
                >`,
                )
            ).querySelector('hmi-navbar-item') as HmiNavbarItem,
        );
        expect(getComputedStyle(b as HTMLElement).paddingLeft).toBe(
            getComputedStyle(link).paddingLeft,
        );
        expect(getComputedStyle(a as HTMLElement).fontWeight).toBe('600');
        expect(
            getComputedStyle(a as HTMLElement, '::after').borderBottomWidth,
        ).not.toBe('0px');
        expect(a?.getAttribute('aria-current')).toBe('page');
    });

    it('draws brand text alone, without a monogram, by default', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Ninoverse"></hmi-navbar>`,
        );
        expect(part(el, 'brand').textContent?.trim()).toBe('Ninoverse');
        expect(part(el, 'monogram')).toBeNull();
        expect(part(el, 'brand-link')).toBeNull();
    });

    it('draws a monogram of the first character, an emoji whole and the case kept', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="😀 Smile" monogram></hmi-navbar>`,
        );
        expect(part(el, 'monogram').textContent).toBe('😀');
        expect(part(el, 'monogram').getAttribute('aria-hidden')).toBe('true');
        el.brand = 'Ninoverse';
        await settle(el);
        expect(part(el, 'monogram').textContent).toBe('N');
    });

    it('puts a slotted logo before the text, in place of the monogram', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Acme" monogram
                ><svg slot="logo" role="img" aria-label="Acme logo"></svg
            ></hmi-navbar>`,
        );
        expect(part(el, 'monogram')).toBeNull();
        const logo = el.querySelector('svg') as SVGElement;
        expect(logo.getBoundingClientRect().height).toBeGreaterThan(0);
        expect(logo.getBoundingClientRect().right).toBeLessThanOrEqual(
            (
                part(el, 'brand').querySelector('.brand-text') as HTMLElement
            ).getBoundingClientRect().left,
        );
    });

    it('makes the brand a link with brand-href, which fires hmi-nav', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Ninoverse" brand-href="/home"></hmi-navbar>`,
        );
        const link = part(el, 'brand-link') as HTMLAnchorElement;
        expect(link.localName).toBe('a');
        expect(link.getAttribute('href')).toBe('/home');
        const seen = onNav(el, true);
        expect(click(link)).toBe(false);
        expect(seen).toEqual([{ value: '', href: '/home' }]);
    });

    it('lets a brand slot replace the whole brand', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Ninoverse" monogram
                ><strong slot="brand">★ Custom</strong></hmi-navbar
            >`,
        );
        const slot = part(el, 'brand').querySelector(
            'slot[name="brand"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        expect(part(el, 'brand').checkVisibility()).toBe(true);
    });

    it('hides an empty brand', async () => {
        const el = await fixture(html`<hmi-navbar>${ITEMS}</hmi-navbar>`);
        expect(part(el, 'brand').checkVisibility()).toBe(false);
    });

    it('puts slotted actions at the end, and hides them when empty', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="N"
                >${ITEMS}<button slot="actions">Go</button></hmi-navbar
            >`,
        );
        const actions = part(el, 'actions');
        expect(actions.checkVisibility()).toBe(true);
        expect(actions.getBoundingClientRect().left).toBeGreaterThan(
            part(el, 'links').getBoundingClientRect().left,
        );
        el.querySelector('button')?.remove();
        await settle(el);
        expect(actions.checkVisibility()).toBe(false);
    });

    it('puts the actions at the start edge in right to left', async () => {
        const el = await fixture(
            html`<div dir="rtl"><hmi-navbar brand="N"
                >${ITEMS}<button slot="actions">Go</button></hmi-navbar
            ></div>`,
        );
        expect(part(el, 'actions').getBoundingClientRect().right).toBeLessThan(
            part(el, 'brand').getBoundingClientRect().left,
        );
    });

    it('focuses links with the shared outline ring, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-navbar
                >${ITEMS}<a href="#x">X</a></hmi-navbar
            >`,
        );
        await userEvent.keyboard('{Tab}');
        expect(getComputedStyle(focused() as Element).outlineStyle).toBe(
            'solid',
        );
        const anchor = el.querySelector('a') as HTMLAnchorElement;
        anchor.focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(anchor).outlineStyle).toBe('solid');
    });

    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-navbar>${ITEMS}<a href="#x">X</a></hmi-navbar>`,
        );
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                for (const node of [
                    linkOf(items(el)[0] as HmiNavbarItem),
                    el.querySelector('a') as HTMLElement,
                    toggle(el),
                ])
                    expect(getComputedStyle(node).transitionProperty).toBe(
                        'none',
                    );
            },
        );
    });
});

describe('hmi-navbar navigation', () => {
    it('fires hmi-nav from an item with its value and href, and lets the browser follow', async () => {
        const el = await fixture(html`<hmi-navbar>${ITEMS}</hmi-navbar>`);
        const seen = onNav(el);
        const followed = click(linkOf(items(el)[0] as HmiNavbarItem));
        expect(followed).toBe(true);
        expect(seen).toEqual([{ value: 'overview', href: '#overview' }]);
    });

    it('does not navigate when hmi-nav is cancelled', async () => {
        const el = await fixture(html`<hmi-navbar>${ITEMS}</hmi-navbar>`);
        onNav(el, true);
        expect(click(linkOf(items(el)[0] as HmiNavbarItem))).toBe(false);
    });

    it('leaves a modified click to the browser', async () => {
        const el = await fixture(html`<hmi-navbar>${ITEMS}</hmi-navbar>`);
        const seen = onNav(el, true);
        expect(
            click(linkOf(items(el)[0] as HmiNavbarItem), { ctrlKey: true }),
        ).toBe(true);
        expect(seen).toEqual([]);
    });

    it('is controlled: it keeps current until the consumer sets it', async () => {
        const el = await fixture(
            html`<hmi-navbar current="overview">${ITEMS}</hmi-navbar>`,
        );
        click(linkOf(items(el)[1] as HmiNavbarItem));
        await settle(el);
        expect(el.current).toBe('overview');
    });

    it('fires nothing for current set from code', async () => {
        const el = await fixture(html`<hmi-navbar>${ITEMS}</hmi-navbar>`);
        const seen = onNav(el);
        el.current = 'people';
        await settle(el);
        expect(seen).toEqual([]);
    });
});

describe('hmi-navbar folding', () => {
    it('keeps the row, and no menu button, while the row fits', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="N">${ITEMS}</hmi-navbar>`,
            900,
        );
        expect(toggle(el).checkVisibility()).toBe(false);
        expect(part(el, 'links').checkVisibility()).toBe(true);
    });

    it('folds a row too wide for its column, on a wide screen', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="HMI components">${MANY}</hmi-navbar>`,
            700,
        );
        expect(folded(el)).toBe(true);
        const nav = part(el, 'base');
        expect(nav.scrollWidth).toBeLessThanOrEqual(nav.clientWidth + 1);
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
            window.innerWidth,
        );
    });

    it('folds rather than run its links under its actions, at any width', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="HMI components">${MANY}</hmi-navbar>`,
            700,
        );
        const column = el.parentElement as HTMLElement;
        const overlaps: number[] = [];
        for (let width = 700; width <= 1400; width += 10) {
            column.style.width = `${width}px`;
            await settle(el);
            if (folded(el)) continue;
            const last = items(el).at(-1) as HTMLElement;
            const action = el.querySelector('[slot="actions"]') as HTMLElement;
            if (
                last.getBoundingClientRect().right >
                action.getBoundingClientRect().left + 1
            )
                overlaps.push(width);
        }
        expect(overlaps).toEqual([]);
        expect(folded(el)).toBe(false);
    });

    it('folds four items in a narrow column', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="Ninoverse">${ITEMS}<hmi-navbar-item
                    >Settings</hmi-navbar-item
                ></hmi-navbar>`,
            320,
        );
        expect(folded(el)).toBe(true);
    });

    it('unfolds and closes its menu when the column widens, and folds again', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="HMI components">${MANY}</hmi-navbar>`,
            700,
        );
        const column = el.parentElement as HTMLElement;
        toggle(el).click();
        await settle(el);
        column.style.width = '1000px';
        await settle(el);
        expect(folded(el)).toBe(false);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
        column.style.width = '700px';
        await settle(el);
        expect(folded(el)).toBe(true);
        expect(part(el, 'links').checkVisibility()).toBe(false);
    });

    it('folds when an item grows past the room left', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="N">${ITEMS}</hmi-navbar>`,
            420,
        );
        expect(folded(el)).toBe(false);
        (items(el)[2] as HmiNavbarItem).textContent =
            'People and their many teams';
        await settle(el);
        expect(folded(el)).toBe(true);
    });

    it('keeps each label and the brand on one line in the row', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="HMI components"
                ><hmi-navbar-item>Control panel</hmi-navbar-item></hmi-navbar
            >`,
            900,
        );
        const link = linkOf(items(el)[0] as HmiNavbarItem);
        const line = Number.parseFloat(getComputedStyle(link).lineHeight);
        expect(link.getBoundingClientRect().height).toBeLessThan(line * 2);
        expect(getComputedStyle(part(el, 'brand')).whiteSpace).toBe('nowrap');
    });

    it('opens the folded menu from the button, which controls it', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="N">${MANY}</hmi-navbar>`,
            400,
        );
        expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
        expect(toggle(el).getAttribute('aria-label')).toBe('Menu');
        toggle(el).click();
        await settle(el);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('true');
        expect(part(el, 'links').checkVisibility()).toBe(true);
        expect(
            el.shadowRoot?.getElementById(
                toggle(el).getAttribute('aria-controls') as string,
            ),
        ).not.toBeNull();
    });

    it('marks the current item at its start in the menu', async () => {
        const el = await fixture(
            html`<hmi-navbar current="reports">${ITEMS}${MANY}</hmi-navbar>`,
            400,
        );
        toggle(el).click();
        await settle(el);
        const mark = getComputedStyle(
            linkOf(items(el)[1] as HmiNavbarItem),
            '::after',
        );
        expect(Number.parseFloat(mark.borderLeftWidth)).toBeGreaterThan(0);
        expect(mark.borderBottomWidth).toBe('0px');
    });

    it('closes on Escape and gives focus back to the button', async () => {
        const el = await fixture(html`<hmi-navbar>${MANY}</hmi-navbar>`, 400);
        toggle(el).click();
        await settle(el);
        linkOf(items(el)[2] as HmiNavbarItem).focus();
        await userEvent.keyboard('{Escape}');
        await settle(el);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
        expect(focused()).toBe(toggle(el));
    });

    it('closes on a press outside, and not on one inside', async () => {
        const el = await fixture(
            html`<hmi-navbar>${MANY}</hmi-navbar><p>Outside</p>`,
            400,
        );
        toggle(el).click();
        await settle(el);
        part(el, 'links').dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, composed: true }),
        );
        await settle(el);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('true');
        document
            .querySelector('p')
            ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await settle(el);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
    });

    it('closes when a link is chosen, with focus on the button rather than lost', async () => {
        const el = await fixture(html`<hmi-navbar>${MANY}</hmi-navbar>`, 400);
        onNav(el, true);
        toggle(el).click();
        await settle(el);
        const link = linkOf(items(el)[1] as HmiNavbarItem);
        link.focus();
        link.click();
        await settle(el);
        expect(toggle(el).getAttribute('aria-expanded')).toBe('false');
        expect(focused()).toBe(toggle(el));
    });

    it('has no menu button without links or actions', async () => {
        const el = await fixture(
            html`<hmi-navbar brand="N"></hmi-navbar>`,
            200,
        );
        expect(toggle(el).checkVisibility()).toBe(false);
    });

    it('names the menu button from toggle-label', async () => {
        const el = await fixture(
            html`<hmi-navbar toggle-label="Pages">${ITEMS}</hmi-navbar>`,
        );
        expect(toggle(el).getAttribute('aria-label')).toBe('Pages');
    });
});

describe('Navbar (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: NavbarItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Navbar,
                    {
                        brand: 'Ninoverse',
                        current: 'reports',
                        onNav: (e) => seen.push(e.detail),
                    },
                    createElement(
                        NavbarItem,
                        { value: 'overview', href: '#overview' },
                        'Overview',
                    ),
                    createElement(
                        NavbarItem,
                        { value: 'reports', href: '#reports' },
                        'Reports',
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-navbar') as HmiNavbar;
        await settle(el);
        expect(el.brand).toBe('Ninoverse');
        expect(
            linkOf(items(el)[1] as HmiNavbarItem).getAttribute('aria-current'),
        ).toBe('page');
        click(linkOf(items(el)[0] as HmiNavbarItem));
        expect(seen).toEqual([{ value: 'overview', href: '#overview' }]);
        await act(async () => root.unmount());
    });
});
