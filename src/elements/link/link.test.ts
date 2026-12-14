import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import './link.js';
import type { HmiLink } from './link.js';
import { Link } from './link.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiLink> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-link') as HmiLink;
    await el.updateComplete;
    return el;
}

const anchor = (el: HmiLink) =>
    el.shadowRoot?.querySelector<HTMLAnchorElement>(
        'a[part~="base"]',
    ) as HTMLAnchorElement;
const style = (el: HmiLink) => getComputedStyle(anchor(el));

/* A colour-mix() computes to oklab(), so a colour is painted on a canvas and
   read back as rgb(). */
const canvas = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true,
}) as CanvasRenderingContext2D;
function rgb(colour: string): string {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-link', () => {
    it('registers', () => {
        expect(customElements.get('hmi-link')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-link href="#x">Docs</hmi-link>`);
        expect(getComputedStyle(el).display).toBe('inline');
        expect(anchor(el).tagName).toBe('A');
        const { width, height } = anchor(el).getBoundingClientRect();
        expect(width).toBeGreaterThan(0);
        expect(height).toBeGreaterThan(0);
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-link>Docs</hmi-link>`);
        expect(el.underline).toBe('always');
        expect(el.tone).toBe('primary');
        for (const name of [
            'href',
            'target',
            'rel',
            'download',
            'hreflang',
            'referrerPolicy',
            'ping',
            'type',
            'current',
            'label',
        ] as const) {
            expect(el[name], name).toBeUndefined();
        }
    });

    it('reflects underline', async () => {
        const el = await fixture(html`<hmi-link>Docs</hmi-link>`);
        el.underline = 'hover';
        await el.updateComplete;
        expect(el.getAttribute('underline')).toBe('hover');
        el.setAttribute('underline', 'none');
        await el.updateComplete;
        expect(el.underline).toBe('none');
    });

    it('reflects tone', async () => {
        const el = await fixture(html`<hmi-link>Docs</hmi-link>`);
        el.tone = 'muted';
        await el.updateComplete;
        expect(el.getAttribute('tone')).toBe('muted');
        el.setAttribute('tone', 'primary');
        await el.updateComplete;
        expect(el.tone).toBe('primary');
    });

    it('projects default slot', async () => {
        const el = await fixture(
            html`<hmi-link href="#x"><span>Docs</span></hmi-link>`,
        );
        const slot = anchor(el).querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toEqual([el.querySelector('span')]);
    });

    it('exposes roles', async () => {
        const el = await fixture(
            html`<hmi-link href="/" label="Home" current="page"
                ><svg width="8" height="8" aria-hidden="true"></svg
            ></hmi-link>`,
        );
        expect(anchor(el).getAttribute('aria-label')).toBe('Home');
        expect(anchor(el).getAttribute('aria-current')).toBe('page');
        el.label = undefined;
        el.current = undefined;
        await el.updateComplete;
        expect(anchor(el).hasAttribute('aria-label')).toBe(false);
        expect(anchor(el).hasAttribute('aria-current')).toBe(false);
    });

    it('passes the host’s ARIA on to the anchor, label and current winning', async () => {
        const el = await fixture(
            html`<hmi-link
                href="/"
                aria-label="Host name"
                aria-description="Opens the guide"
                aria-expanded="false"
                aria-haspopup="dialog"
                aria-current="step"
                >Guide</hmi-link
            >`,
        );
        expect(anchor(el).getAttribute('aria-label')).toBe('Host name');
        expect(anchor(el).getAttribute('aria-description')).toBe(
            'Opens the guide',
        );
        expect(anchor(el).getAttribute('aria-expanded')).toBe('false');
        expect(anchor(el).getAttribute('aria-haspopup')).toBe('dialog');
        expect(anchor(el).getAttribute('aria-current')).toBe('step');
        el.label = 'Label';
        el.current = 'page';
        el.setAttribute('aria-description', 'Changed');
        await el.updateComplete;
        await el.updateComplete;
        expect(anchor(el).getAttribute('aria-label')).toBe('Label');
        expect(anchor(el).getAttribute('aria-current')).toBe('page');
        expect(anchor(el).getAttribute('aria-description')).toBe('Changed');
    });

    it('gives the anchor the elements the host’s references name, by ID or as elements', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<p id="hint">Hint</p>
                <div id="card">Card</div>
                <hmi-link href="/" aria-describedby="hint">Guide</hmi-link>`,
            host,
        );
        const el = host.querySelector('hmi-link') as HmiLink;
        await el.updateComplete;
        type Refs = HTMLElement & {
            ariaDescribedByElements: Element[] | null;
            ariaDetailsElements: Element[] | null;
        };
        const a = anchor(el) as Refs;
        expect(a.ariaDescribedByElements).toEqual([
            host.querySelector('#hint'),
        ]);
        const card = host.querySelector('#card') as HTMLElement;
        (el as unknown as Refs).ariaDetailsElements = [card];
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(a.ariaDetailsElements).toEqual([card]);
        (el as unknown as Refs).ariaDetailsElements = null;
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(a.ariaDetailsElements).toBeNull();
    });

    it('forwards the anchor attributes as given', async () => {
        const el = await fixture(
            html`<hmi-link
                href="/file.pdf"
                target="_self"
                rel="nofollow"
                download="doc.pdf"
                hreflang="de"
                referrerpolicy="no-referrer"
                ping="/ping"
                type="application/pdf"
                >Get</hmi-link
            >`,
        );
        const a = anchor(el);
        expect(a.getAttribute('href')).toBe('/file.pdf');
        expect(a.getAttribute('target')).toBe('_self');
        expect(a.getAttribute('rel')).toBe('nofollow');
        expect(a.getAttribute('download')).toBe('doc.pdf');
        expect(a.getAttribute('hreflang')).toBe('de');
        expect(a.getAttribute('referrerpolicy')).toBe('no-referrer');
        expect(a.getAttribute('ping')).toBe('/ping');
        expect(a.getAttribute('type')).toBe('application/pdf');
        expect(el.referrerPolicy).toBe('no-referrer');
    });

    it('keeps a bare download attribute', async () => {
        const el = await fixture(
            html`<hmi-link href="/a.txt" download>Get</hmi-link>`,
        );
        expect(anchor(el).getAttribute('download')).toBe('');
    });

    /* Browsers open a _blank link without an opener already; noreferrer would
       also hide the referrer, which is the consumer's choice to make. */
    it('writes no rel of its own for a _blank link', async () => {
        const el = await fixture(
            html`<hmi-link href="https://example.com" target="_blank"
                >Out</hmi-link
            >`,
        );
        expect(anchor(el).hasAttribute('rel')).toBe(false);
        el.rel = 'noreferrer';
        await el.updateComplete;
        expect(anchor(el).getAttribute('rel')).toBe('noreferrer');
    });

    it('is a placeholder anchor without an href, drawn as text', async () => {
        const el = await fixture(html`<hmi-link>Docs</hmi-link>`);
        expect(anchor(el).hasAttribute('href')).toBe(false);
        expect(anchor(el).hasAttribute('target')).toBe(false);
        expect(anchor(el).hasAttribute('rel')).toBe(false);
        expect(style(el).textDecorationLine).toBe('none');
        expect(style(el).cursor).toBe('auto');
        el.href = '#x';
        await el.updateComplete;
        expect(style(el).textDecorationLine).toBe('underline');
        expect(style(el).cursor).toBe('pointer');
    });

    it('lets a plain listener on the host see the click', async () => {
        const el = await fixture(
            html`<hmi-link href="#clicked">Docs</hmi-link>`,
        );
        let seen = 0;
        el.addEventListener('click', (event) => {
            seen += 1;
            event.preventDefault();
        });
        anchor(el).click();
        expect(seen).toBe(1);
    });

    it('delegates focus to the anchor', async () => {
        const el = await fixture(html`<hmi-link href="#x">Docs</hmi-link>`);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(anchor(el));
    });

    it('draws the underline as asked', async () => {
        const el = await fixture(html`<hmi-link href="#x">Docs</hmi-link>`);
        const line = () => style(el).textDecorationLine;
        expect(line()).toBe('underline');
        el.underline = 'none';
        await el.updateComplete;
        expect(line()).toBe('none');
        el.underline = 'hover';
        await el.updateComplete;
        expect(line()).toBe('none');
    });

    it('draws the default underline for an unknown or removed value', async () => {
        const el = await fixture(
            html`<hmi-link href="#x" underline="none">Docs</hmi-link>`,
        );
        el.setAttribute('underline', 'dotted');
        await el.updateComplete;
        expect(style(el).textDecorationLine).toBe('underline');
        expect(style(el).textDecorationThickness).toBe('1px');
        expect(rgb(style(el).textDecorationColor)).toBe(rgb(style(el).color));
        el.removeAttribute('underline');
        await el.updateComplete;
        expect(style(el).textDecorationLine).toBe('underline');
        expect(style(el).textDecorationThickness).toBe('1px');
    });

    /* The underline is the cue that isn't colour, so it is solid at rest,
       and hover thickens it. */
    it('draws a solid underline that thickens on hover', async () => {
        const el = await fixture(
            html`<p style="font-size: 16px">
                <hmi-link href="#x">Docs</hmi-link>
            </p>`,
        );
        el.style.setProperty('--primary', 'rgb(1, 2, 3)');
        expect(rgb(style(el).textDecorationColor)).toBe('rgb(1, 2, 3)');
        expect(style(el).textDecorationThickness).toBe('1px');
        await userEvent.hover(anchor(el));
        expect(style(el).textDecorationThickness).toBe('2px');
        expect(rgb(style(el).textDecorationColor)).toBe('rgb(1, 2, 3)');
        await userEvent.unhover(anchor(el));
    });

    it('underlines a hover link only while hovered', async () => {
        const el = await fixture(
            html`<hmi-link href="#x" underline="hover">Docs</hmi-link>`,
        );
        expect(style(el).textDecorationLine).toBe('none');
        await userEvent.hover(anchor(el));
        expect(style(el).textDecorationLine).toBe('underline');
        await userEvent.unhover(anchor(el));
    });

    it('takes the accent, and the muted role for the muted tone', async () => {
        const el = await fixture(html`<hmi-link href="#x">Docs</hmi-link>`);
        el.style.cssText =
            '--primary: rgb(1, 2, 3); --on-surface-variant: rgb(4, 5, 6)';
        expect(style(el).color).toBe('rgb(1, 2, 3)');
        el.tone = 'muted';
        await el.updateComplete;
        expect(style(el).color).toBe('rgb(4, 5, 6)');
        expect(rgb(style(el).textDecorationColor)).toBe('rgb(4, 5, 6)');
        el.setAttribute('tone', 'danger');
        await el.updateComplete;
        expect(style(el).color).toBe('rgb(1, 2, 3)');
    });

    it('takes a panel link colour before the accent', async () => {
        const el = await fixture(html`<hmi-link href="#x">Docs</hmi-link>`);
        el.style.cssText =
            '--primary: rgb(1, 2, 3); --on-panel-link: rgb(7, 8, 9)';
        expect(style(el).color).toBe('rgb(7, 8, 9)');
    });

    it('sizes the underline from the font', async () => {
        const el = await fixture(
            html`<p style="font-size: 16px"><hmi-link href="#x">Docs</hmi-link></p>`,
        );
        expect(style(el).textDecorationThickness).toBe('1px');
        expect(style(el).textUnderlineOffset).toBe('3px');
        el.style.fontSize = '32px';
        expect(style(el).textDecorationThickness).toBe('2px');
        expect(style(el).textUnderlineOffset).toBe('6px');
        el.style.fontSize = '8px';
        expect(style(el).textDecorationThickness).toBe('1px');
    });

    it("takes the host's style and class", async () => {
        const el = await fixture(html`
            <style>
                .brand {
                    color: rgb(10, 20, 30);
                    font-weight: 700;
                }
            </style>
            <p style="font-size: 16px">
                <hmi-link href="#x" class="brand">Docs</hmi-link>
            </p>
        `);
        expect(style(el).color).toBe('rgb(10, 20, 30)');
        expect(style(el).fontWeight).toBe('700');
        expect(rgb(style(el).textDecorationColor)).toBe('rgb(10, 20, 30)');
        el.style.cssText =
            'color: rgb(1, 1, 1); text-decoration-color: rgb(2, 2, 2); text-decoration-thickness: 3px; text-underline-offset: 7px';
        expect(style(el).color).toBe('rgb(1, 1, 1)');
        expect(rgb(style(el).textDecorationColor)).toBe('rgb(2, 2, 2)');
        expect(style(el).textDecorationThickness).toBe('3px');
        expect(style(el).textUnderlineOffset).toBe('7px');
    });

    it('breaks a word too long for its line', async () => {
        const el = await fixture(
            html`<p style="width: 100px; font-size: 16px">
                <hmi-link href="#x"
                    >https://example.com/a/very/long/path/without/breaks</hmi-link
                >
            </p>`,
        );
        const box = (el.parentElement as HTMLElement).getBoundingClientRect();
        for (const r of anchor(el).getClientRects()) {
            expect(r.right).toBeLessThanOrEqual(box.right + 0.5);
        }
        expect(anchor(el).getClientRects().length).toBeGreaterThan(1);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(
                    Link,
                    {
                        href: '/docs',
                        target: '_blank',
                        rel: 'noreferrer',
                        underline: 'hover',
                        tone: 'muted',
                        current: 'page',
                        referrerPolicy: 'no-referrer',
                        label: 'Docs',
                        style: { color: 'rgb(9, 9, 9)' },
                    },
                    'Read the docs',
                ),
            );
        });
        const el = mount.querySelector('hmi-link') as HmiLink;
        await el.updateComplete;
        expect(el.href).toBe('/docs');
        expect(el.underline).toBe('hover');
        expect(el.tone).toBe('muted');
        expect(anchor(el).getAttribute('rel')).toBe('noreferrer');
        expect(anchor(el).getAttribute('aria-current')).toBe('page');
        expect(anchor(el).getAttribute('referrerpolicy')).toBe('no-referrer');
        expect(anchor(el).getAttribute('aria-label')).toBe('Docs');
        expect(style(el).color).toBe('rgb(9, 9, 9)');
    });
});
