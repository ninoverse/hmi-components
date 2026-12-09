import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../breadcrumbs/breadcrumbs.js';
import '../card/card.js';
import './breadcrumb-item.js';
import type {
    BreadcrumbItemNavDetail,
    HmiBreadcrumbItem,
} from './breadcrumb-item.js';
import { BreadcrumbItem } from './breadcrumb-item.react.js';

async function fixture(
    template: ReturnType<typeof html>,
    width = 480,
): Promise<HmiBreadcrumbItem> {
    const host = document.createElement('div');
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const items = host.querySelectorAll('hmi-breadcrumb-item');
    for (const item of items) await item.updateComplete;
    await host.querySelector('hmi-breadcrumbs')?.updateComplete;
    for (const item of items) await item.updateComplete;
    return items[0] as HmiBreadcrumbItem;
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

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

/* The theme's tokens: without them the crumbs have no padding or colours. */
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

describe('hmi-breadcrumb-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-breadcrumb-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-breadcrumb-item href="#">Home</hmi-breadcrumb-item>`,
        );
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('is a link with href, and a button without', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="#a">A</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>B</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>C</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const [, b] = Array.from(
            document.querySelectorAll('hmi-breadcrumb-item'),
        );
        const link = part(el, 'link');
        expect(link.localName).toBe('a');
        expect(link.getAttribute('href')).toBe('#a');
        const button = part(b as HmiBreadcrumbItem, 'link');
        expect(button.localName).toBe('button');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.hasAttribute('href')).toBe(false);
    });

    it('dispatches hmi-nav with detail', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="#lib" value="lib"
                    >Library</hmi-breadcrumb-item
                ><hmi-breadcrumb-item> Views </hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const seen: CustomEvent<BreadcrumbItemNavDetail>[] = [];
        const listen = (e: Event) =>
            seen.push(e as CustomEvent<BreadcrumbItemNavDetail>);
        document.addEventListener('hmi-nav', listen);
        const [, views] = Array.from(
            document.querySelectorAll('hmi-breadcrumb-item'),
        );
        expect(click(part(el, 'link'))).toBe(true);
        click(part(views as HmiBreadcrumbItem, 'link'));
        document.removeEventListener('hmi-nav', listen);
        expect(seen.map((e) => e.detail)).toEqual([
            { value: 'lib', href: '#lib' },
            { value: 'Views', href: undefined },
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
            html`<hmi-breadcrumb-item href="#a">A</hmi-breadcrumb-item>`,
        );
        el.addEventListener('hmi-nav', (e) => e.preventDefault());
        expect(click(part(el, 'link'))).toBe(false);
    });

    it('leaves a modified click to the browser', async () => {
        const el = await fixture(
            html`<hmi-breadcrumb-item href="#a">A</hmi-breadcrumb-item>`,
        );
        let fired = 0;
        el.addEventListener('hmi-nav', (e) => {
            fired++;
            e.preventDefault();
        });
        expect(click(part(el, 'link'), { ctrlKey: true })).toBe(true);
        expect(click(part(el, 'link'), { button: 1 })).toBe(true);
        expect(fired).toBe(0);
    });

    it('activates a crumb without href from the keyboard', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item>Views</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const seen: string[] = [];
        el.addEventListener('hmi-nav', (e) =>
            seen.push((e as CustomEvent<BreadcrumbItemNavDetail>).detail.value),
        );
        const button = part(el, 'link') as HTMLButtonElement;
        button.focus();
        // A button's Enter and Space are a click.
        button.click();
        expect(seen).toEqual(['Views']);
    });

    it('projects the default and icon slots', async () => {
        const el = await fixture(
            html`<hmi-breadcrumb-item href="#"
                ><svg slot="icon" viewBox="0 0 16 16"></svg><b>Home</b></hmi-breadcrumb-item
            >`,
        );
        const slot = (name?: string) =>
            el.shadowRoot?.querySelector(
                name ? `slot[name="${name}"]` : 'slot:not([name])',
            ) as HTMLSlotElement;
        expect(slot().assignedElements()[0]?.localName).toBe('b');
        expect(slot('icon').assignedElements()[0]?.localName).toBe('svg');
    });

    it('exposes roles', async () => {
        await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="#">Home</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const [home, now] = Array.from(
            document.querySelectorAll('hmi-breadcrumb-item'),
        ) as HmiBreadcrumbItem[];
        expect(
            part(home as HmiBreadcrumbItem, 'link').hasAttribute(
                'aria-current',
            ),
        ).toBe(false);
        const current = part(now as HmiBreadcrumbItem, 'current');
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(part(now as HmiBreadcrumbItem, 'link')).toBeNull();
        expect(
            part(home as HmiBreadcrumbItem, 'separator').getAttribute(
                'aria-hidden',
            ),
        ).toBe('true');
        expect(part(now as HmiBreadcrumbItem, 'separator')).toBeNull();
    });

    it('draws the current page as text, ignoring its href', async () => {
        await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="#a">A</hmi-breadcrumb-item
                ><hmi-breadcrumb-item href="#b">B</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        );
        const b = document.querySelectorAll(
            'hmi-breadcrumb-item',
        )[1] as HmiBreadcrumbItem;
        expect(b.shadowRoot?.querySelector('a')).toBeNull();
        expect(part(b, 'current').localName).toBe('span');
    });

    it('draws text, or the chevron mirrored in right-to-left text', async () => {
        const el = await fixture(
            html`<div dir="rtl"
                ><hmi-breadcrumbs separator="chevron"
                    ><hmi-breadcrumb-item href="#">A</hmi-breadcrumb-item
                    ><hmi-breadcrumb-item>B</hmi-breadcrumb-item></hmi-breadcrumbs
                ><hmi-breadcrumbs separator="›"
                    ><hmi-breadcrumb-item href="#">A</hmi-breadcrumb-item
                    ><hmi-breadcrumb-item>B</hmi-breadcrumb-item></hmi-breadcrumbs
                ></div
            >`,
        );
        const svg = part(el, 'separator').querySelector('svg') as SVGElement;
        expect(svg).not.toBeNull();
        expect(getComputedStyle(svg).transform).toBe(
            'matrix(-1, 0, 0, 1, 0, 0)',
        );
        const text = document.querySelectorAll(
            'hmi-breadcrumb-item',
        )[2] as HmiBreadcrumbItem;
        expect(part(text, 'separator').textContent).toBe('›');
    });

    it('centres the chevron on the x-height and an icon on the capitals, whatever the font', async () => {
        // A local font made to sit high in its line, as some display faces
        // do: a line's middle is then well below its letters.
        const tall = document.createElement('style');
        tall.textContent = `@font-face {
            font-family: hmi-test-tall;
            src: local('DejaVu Sans'), local('Liberation Sans'), local('FreeSans'), local('Arial');
            ascent-override: 150%;
            descent-override: 0%;
        }`;
        document.head.append(tall);
        expect(await document.fonts.load('13px hmi-test-tall')).not.toEqual([]);
        for (const font of [
            'sans-serif',
            'serif',
            'monospace',
            'hmi-test-tall',
        ]) {
            for (const lineHeight of ['normal', '1', '1.5', '2']) {
                const el = await fixture(
                    html`<hmi-breadcrumbs
                        separator="chevron"
                        style=${`--font-default: ${font}; line-height: ${lineHeight}`}
                        ><hmi-breadcrumb-item href="#"
                            ><svg slot="icon" viewBox="0 0 16 16"></svg>Home</hmi-breadcrumb-item
                        ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
                    >`,
                );
                const label = el.shadowRoot?.querySelector(
                    'slot:not([name])',
                ) as HTMLSlotElement;
                const text = label.assignedNodes()[0] as Text;
                const range = document.createRange();
                range.setStart(text, 0);
                range.setEnd(text, 1);
                // The glyph's box is the font's content area: its ascent
                // above the baseline.
                const glyph = range.getBoundingClientRect();
                const style = getComputedStyle(part(el, 'link'));
                const context = document
                    .createElement('canvas')
                    .getContext('2d') as CanvasRenderingContext2D;
                context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                const baseline =
                    glyph.top + context.measureText('H').fontBoundingBoxAscent;
                const capMiddle =
                    baseline -
                    context.measureText('H').actualBoundingBoxAscent / 2;
                const xMiddle =
                    baseline -
                    context.measureText('x').actualBoundingBoxAscent / 2;
                const middle = (node: Element) => {
                    const box = node.getBoundingClientRect();
                    return box.top + box.height / 2;
                };
                const where = `${font}, line-height ${lineHeight}`;
                const chevron = part(el, 'separator').querySelector(
                    'svg',
                ) as SVGElement;
                // Chromium rounds the text's position to whole pixels.
                expect(
                    Math.abs(middle(chevron) - xMiddle),
                    where,
                ).toBeLessThanOrEqual(1);
                const icon = el.querySelector('svg') as SVGElement;
                expect(
                    Math.abs(middle(icon) - capMiddle),
                    where,
                ).toBeLessThanOrEqual(1);
                el.closest('div')?.remove();
            }
        }
        tall.remove();
    });

    it('reads in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-breadcrumbs
                    ><hmi-breadcrumb-item href="#">Home</hmi-breadcrumb-item
                    ><hmi-breadcrumb-item>Now</hmi-breadcrumb-item></hmi-breadcrumbs
                ></hmi-card
            >`,
        );
        const now = document.querySelectorAll(
            'hmi-breadcrumb-item',
        )[1] as HmiBreadcrumbItem;
        const card = el.closest('hmi-card') as HTMLElement;
        const surface = part(card, 'panel') ?? part(card, 'base');
        const panel = getComputedStyle(surface)
            .getPropertyValue('--on-panel')
            .trim();
        const variant = getComputedStyle(surface)
            .getPropertyValue('--on-panel-variant')
            .trim();
        expect(panel).not.toBe('');
        const probe = document.createElement('span');
        card.append(probe);
        probe.style.color = panel;
        const onPanel = getComputedStyle(probe).color;
        probe.style.color = variant;
        const onPanelVariant = getComputedStyle(probe).color;
        expect(getComputedStyle(part(now, 'current')).color).toBe(onPanel);
        expect(getComputedStyle(part(el, 'link')).color).toBe(onPanelVariant);
    });

    it('wraps a long word rather than overflowing a narrow column', async () => {
        const el = await fixture(
            html`<hmi-breadcrumbs
                ><hmi-breadcrumb-item href="#"
                    >Supercalifragilisticexpialidocious</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>https://example.com/a/very/long/path</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
            120,
        );
        const column = el.closest('div') as HTMLElement;
        for (const item of document.querySelectorAll('hmi-breadcrumb-item'))
            expect(item.getBoundingClientRect().right).toBeLessThanOrEqual(
                column.getBoundingClientRect().right + 0.5,
            );
    });

    it('focuses with the shared outline ring, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-breadcrumb-item href="#">Home</hmi-breadcrumb-item>`,
        );
        const link = part(el, 'link');
        const rules = (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
            Array.from(s.cssRules),
        );
        // No rule of the element's own replaces the ring with a shadow.
        expect(
            rules.some(
                (r) =>
                    r instanceof CSSStyleRule &&
                    r.selectorText.includes('focus') &&
                    /\.(link|crumb)/.test(r.selectorText) &&
                    r.style.outlineStyle === 'none',
            ),
        ).toBe(false);
        link.focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(link).outlineStyle).toBe('solid');
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: BreadcrumbItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    BreadcrumbItem,
                    {
                        value: 'home',
                        onNav: (e) => seen.push(e.detail),
                    },
                    'Home',
                ),
            );
        });
        const el = host.querySelector(
            'hmi-breadcrumb-item',
        ) as HmiBreadcrumbItem;
        await el.updateComplete;
        expect(el.value).toBe('home');
        click(part(el, 'link'));
        expect(seen).toEqual([{ value: 'home', href: undefined }]);
        await act(async () => root.unmount());
    });
});
