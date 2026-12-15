import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import './scroll-area.js';
import type { HmiScrollArea } from './scroll-area.js';
import { ScrollArea } from './scroll-area.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiScrollArea> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-scroll-area') as HmiScrollArea;
    await el.updateComplete;
    return el;
}

const base = (el: HmiScrollArea) =>
    el.shadowRoot?.querySelector<HTMLElement>('[part~="base"]') as HTMLElement;

const tall = html`<div style="height: 400px; width: 100px"></div>`;
const wide = html`<div style="height: 20px; width: 800px"></div>`;

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-scroll-area', () => {
    it('registers', () => {
        expect(customElements.get('hmi-scroll-area')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-scroll-area .maxHeight=${100}>${tall}</hmi-scroll-area>`,
        );
        expect(getComputedStyle(el).display).toBe('block');
        const { width, height } = base(el).getBoundingClientRect();
        expect(width).toBeGreaterThan(0);
        expect(height).toBe(400);
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-scroll-area></hmi-scroll-area>`);
        expect(el.orientation).toBe('vertical');
        expect(el.maxHeight).toBeUndefined();
    });

    it('reflects orientation', async () => {
        const el = await fixture(html`<hmi-scroll-area></hmi-scroll-area>`);
        expect(el.getAttribute('orientation')).toBe('vertical');
        el.orientation = 'both';
        await el.updateComplete;
        expect(el.getAttribute('orientation')).toBe('both');
        el.setAttribute('orientation', 'horizontal');
        await el.updateComplete;
        expect(el.orientation).toBe('horizontal');
    });

    it('projects the default slot', async () => {
        const el = await fixture(
            html`<hmi-scroll-area><p>Content</p></hmi-scroll-area>`,
        );
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()[0]?.textContent).toBe('Content');
    });

    /* The host is the scroll container: it, not an inner node, scrolls. */
    it('scrolls vertically once maxHeight is reached, and hides the other axis', async () => {
        const el = await fixture(
            html`<hmi-scroll-area .maxHeight=${100}>${tall}</hmi-scroll-area>`,
        );
        expect(el.clientHeight).toBe(100);
        expect(el.scrollHeight).toBe(400);
        const style = getComputedStyle(el);
        expect(style.overflowY).toBe('auto');
        expect(style.overflowX).toBe('hidden');
    });

    it('reads a digit-only attribute as pixels', async () => {
        const el = await fixture(
            html`<hmi-scroll-area max-height="120">${tall}</hmi-scroll-area>`,
        );
        expect(el.maxHeight).toBe(120);
        expect(el.clientHeight).toBe(120);
    });

    it('uses any other string as a CSS length', async () => {
        const el = await fixture(
            html`<hmi-scroll-area max-height="10em" style="font-size: 10px"
                >${tall}</hmi-scroll-area
            >`,
        );
        expect(el.maxHeight).toBe('10em');
        expect(el.clientHeight).toBe(100);
    });

    it('lifts the limit when maxHeight is removed', async () => {
        const el = await fixture(
            html`<hmi-scroll-area .maxHeight=${100}>${tall}</hmi-scroll-area>`,
        );
        el.maxHeight = undefined;
        await el.updateComplete;
        expect(el.clientHeight).toBe(400);
    });

    it('is limited by a CSS max-height on the host too', async () => {
        const el = await fixture(
            html`<hmi-scroll-area style="max-height: 80px">${tall}</hmi-scroll-area>`,
        );
        expect(el.clientHeight).toBe(80);
        expect(el.scrollHeight).toBe(400);
    });

    it('lets a CSS max-height on the host win over maxHeight', async () => {
        const el = await fixture(
            html`<hmi-scroll-area style="max-height: 80px" .maxHeight=${60}>${tall}</hmi-scroll-area>`,
        );
        expect(el.clientHeight).toBe(80);
    });

    it('does not constrain content without a max height', async () => {
        const el = await fixture(
            html`<hmi-scroll-area>${tall}</hmi-scroll-area>`,
        );
        expect(el.clientHeight).toBe(400);
    });

    it('scrolls when given a height, without spilling past it', async () => {
        const el = await fixture(
            html`<hmi-scroll-area style="height: 120px">${tall}</hmi-scroll-area>`,
        );
        expect(el.getBoundingClientRect().height).toBe(120);
        expect(getComputedStyle(el).overflowY).toBe('auto');
        el.scrollTop = 200;
        expect(el.scrollTop).toBe(200);
    });

    it('scrolls when it fills a flex column', async () => {
        await fixture(
            html`<div style="display: flex; flex-direction: column; height: 150px">
                <div style="height: 30px"></div>
                <hmi-scroll-area style="flex: 1; min-height: 0">${tall}</hmi-scroll-area>
            </div>`,
        );
        const el = document.querySelector('hmi-scroll-area') as HmiScrollArea;
        expect(el.getBoundingClientRect().height).toBe(120);
        el.scrollTop = 200;
        expect(el.scrollTop).toBe(200);
    });

    it('scrolls horizontally when horizontal', async () => {
        const el = await fixture(
            html`<hmi-scroll-area orientation="horizontal" style="width: 200px">${wide}</hmi-scroll-area>`,
        );
        expect(el.clientWidth).toBe(200);
        expect(el.scrollWidth).toBe(800);
        const style = getComputedStyle(el);
        expect(style.overflowX).toBe('auto');
        expect(style.overflowY).toBe('hidden');
    });

    it('shrinks to scroll in a flex row and a grid track, rather than widening it', async () => {
        await fixture(
            html`<div style="display: flex; width: 260px">
                    <hmi-scroll-area orientation="horizontal">${wide}</hmi-scroll-area>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; width: 260px">
                    <hmi-scroll-area orientation="horizontal">${wide}</hmi-scroll-area>
                    <p>Next</p>
                </div>`,
        );
        const [inRow, inGrid] = [
            ...document.querySelectorAll('hmi-scroll-area'),
        ] as [HmiScrollArea, HmiScrollArea];
        expect(inRow.getBoundingClientRect().width).toBe(260);
        expect(inRow.scrollWidth).toBe(800);
        expect(inGrid.getBoundingClientRect().width).toBe(130);
        expect(inGrid.scrollWidth).toBe(800);
    });

    it('scrolls both ways when both', async () => {
        const el = await fixture(
            html`<hmi-scroll-area orientation="both" style="width: 150px" .maxHeight=${90}>
                <div style="height: 400px; width: 800px"></div>
            </hmi-scroll-area>`,
        );
        const style = getComputedStyle(el);
        expect(style.overflowX).toBe('auto');
        expect(style.overflowY).toBe('auto');
    });

    it('scrolls vertically with an unknown or removed orientation', async () => {
        const unknown = await fixture(
            html`<hmi-scroll-area orientation="diagonal" .maxHeight=${80}>${tall}</hmi-scroll-area>`,
        );
        expect(getComputedStyle(unknown).overflowY).toBe('auto');
        expect(unknown.clientHeight).toBe(80);
        expect(unknown.scrollHeight).toBe(400);

        const removed = await fixture(
            html`<hmi-scroll-area orientation="horizontal" .maxHeight=${80}>${tall}</hmi-scroll-area>`,
        );
        removed.removeAttribute('orientation');
        await removed.updateComplete;
        expect(getComputedStyle(removed).overflowY).toBe('auto');
        expect(getComputedStyle(removed).overflowX).toBe('hidden');
    });

    it('takes the scroll API, scroll events and scroll styles on the host', async () => {
        const el = await fixture(
            html`<hmi-scroll-area
                .maxHeight=${100}
                style="scroll-snap-type: y mandatory; overscroll-behavior: contain"
                >${tall}</hmi-scroll-area
            >`,
        );
        let scrolled = 0;
        el.addEventListener('scroll', () => scrolled++);
        el.scrollTop = 50;
        expect(el.scrollTop).toBe(50);
        el.scrollTo({ top: 300 });
        expect(el.scrollTop).toBe(300);
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await new Promise((resolve) => requestAnimationFrame(resolve));
        expect(scrolled).toBeGreaterThan(0);
    });

    it('scrolls its padding with the content, inside the max height', async () => {
        const el = await fixture(
            html`<hmi-scroll-area .maxHeight=${100} style="padding: 16px"
                >${tall}</hmi-scroll-area
            >`,
        );
        expect(el.getBoundingClientRect().height).toBe(100);
        expect(el.scrollHeight).toBe(432);
    });

    it('does not pass its max height to an area inside it', async () => {
        await fixture(
            html`<hmi-scroll-area .maxHeight=${100}>
                <hmi-scroll-area orientation="horizontal">${tall}</hmi-scroll-area>
            </hmi-scroll-area>`,
        );
        const inner = document.querySelectorAll(
            'hmi-scroll-area',
        )[1] as HmiScrollArea;
        expect(inner.clientHeight).toBe(400);
    });

    it('takes focus on the host, with its ring, when its content has nothing focusable', async () => {
        const el = await fixture(
            html`<button>Before</button
                ><hmi-scroll-area .maxHeight=${100} role="region" aria-label="Notes"
                    >${tall}</hmi-scroll-area
                >`,
        );
        el.style.setProperty('--focus-ring', 'rgb(1, 2, 3)');
        (document.querySelector('button') as HTMLButtonElement).focus();
        await userEvent.tab();
        expect(document.activeElement).toBe(el);
        expect(el.shadowRoot?.activeElement).toBeNull();
        expect(getComputedStyle(el).outlineStyle).toBe('solid');
        expect(getComputedStyle(el).outlineColor).toBe('rgb(1, 2, 3)');
    });

    it('draws a thin thumb in the outline colour in both scrollbar paths', async () => {
        const el = await fixture(html`<hmi-scroll-area></hmi-scroll-area>`);
        el.style.setProperty('--outline', 'rgb(1, 2, 3)');
        const style = getComputedStyle(el);
        expect(style.scrollbarWidth).toBe('thin');
        expect(style.scrollbarColor).toContain('rgb(1, 2, 3)');
        /* Browsers without scrollbar-color read the ::-webkit-scrollbar rules. */
        const rules = (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap(
            (sheet) => [...sheet.cssRules],
        ) as CSSStyleRule[];
        const thumbs = rules.filter((rule) =>
            rule.selectorText?.includes('::-webkit-scrollbar-thumb'),
        );
        expect(thumbs.length).toBeGreaterThan(0);
        for (const rule of thumbs) {
            expect(rule.style.getPropertyValue('background-color')).toBe(
                'var(--outline)',
            );
        }
    });

    it('leaves the scrollbars of its content their own', async () => {
        await fixture(
            html`<hmi-scroll-area .maxHeight=${100}
                ><pre style="overflow: auto">code</pre></hmi-scroll-area
            >`,
        );
        const pre = document.querySelector('pre') as HTMLElement;
        expect(getComputedStyle(pre).scrollbarColor).toBe('auto');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(
                    ScrollArea,
                    { maxHeight: 100, orientation: 'vertical' },
                    createElement('div', { style: { height: 400 } }),
                ),
            );
        });
        const el = mount.querySelector('hmi-scroll-area') as HmiScrollArea;
        await el.updateComplete;
        expect(el.maxHeight).toBe(100);
        expect(el.clientHeight).toBe(100);
        expect(el.scrollHeight).toBe(400);
    });
});
