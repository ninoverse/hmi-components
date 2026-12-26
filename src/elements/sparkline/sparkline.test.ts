import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './sparkline.js';
import type { HmiSparkline } from './sparkline.js';
import { Sparkline } from './sparkline.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-sparkline') as HmiSparkline;
    await el.updateComplete;
    return el;
}

const part = (el: HmiSparkline, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as SVGElement | null;

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-sparkline', () => {
    it('registers', () => {
        expect(customElements.get('hmi-sparkline')).toBeDefined();
    });

    it('renders nothing without data', async () => {
        const el = await fixture(html`<hmi-sparkline></hmi-sparkline>`);
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes data as a property only: a data attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-sparkline data="[1,2,3]"></hmi-sparkline>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws an image of the default size', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[1, 2, 3]}></hmi-sparkline>`,
        );
        const svg = part(el, 'base') as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(svg.getAttribute('width')).toBe('120');
        expect(svg.getAttribute('height')).toBe('20');
        expect(svg.getAttribute('viewBox')).toBe('0 0 120 20');
        const box = el.getBoundingClientRect();
        expect([box.width, box.height]).toEqual([120, 20]);
    });

    it('takes its default size and stroke from the base: 15 by 2.5 base, a quarter base wide', async () => {
        const host = document.createElement('div');
        host.style.setProperty('--hmi-base', '10px');
        document.body.append(host);
        render(html`<hmi-sparkline .data=${[0, 10, 5]}></hmi-sparkline>`, host);
        const el = host.querySelector('hmi-sparkline') as HmiSparkline;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 50));
        await el.updateComplete;
        const svg = part(el, 'base') as SVGElement;
        expect(svg.getAttribute('width')).toBe('150');
        expect(svg.getAttribute('height')).toBe('25');
        expect(part(el, 'line')?.getAttribute('stroke-width')).toBe('2.5');
        const box = el.getBoundingClientRect();
        expect([box.width, box.height]).toEqual([150, 25]);
    });

    it('keeps the lines of text around it apart as they would be without it', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'font: 14px/1.5 sans-serif; width: 600px';
        document.body.append(host);
        render(
            html`<p>Sign-ups <hmi-sparkline .data=${[1, 3, 2]}></hmi-sparkline> rose.</p><p>Sign-ups rose.</p>`,
            host,
        );
        const el = host.querySelector('hmi-sparkline') as HmiSparkline;
        await el.updateComplete;
        const [withIt, without] = [...host.querySelectorAll('p')];
        // Within half a pixel: no taller than a line of text.
        expect(withIt?.getBoundingClientRect().height).toBeCloseTo(
            without?.getBoundingClientRect().height ?? 0,
            0,
        );
    });

    it('names the image from label, and by how many values it has without it', async () => {
        const named = await fixture(
            html`<hmi-sparkline label="Upward trend" .data=${[1, 2]}></hmi-sparkline>`,
        );
        expect(figure(named).getAttribute('aria-label')).toBe('Upward trend');
        const bare = await fixture(
            html`<hmi-sparkline .data=${[1, 2]}></hmi-sparkline>`,
        );
        expect(figure(bare).getAttribute('aria-label')).toBe(
            'Sparkline, 2 values',
        );
    });

    it('counts only the values it can draw, and says so when there are none', async () => {
        const gaps = await fixture(
            html`<hmi-sparkline .data=${[3, null, 8]}></hmi-sparkline>`,
        );
        expect(figure(gaps).getAttribute('aria-label')).toBe(
            'Sparkline, 2 values',
        );
        const none = await fixture(
            html`<hmi-sparkline .data=${[null, null, Number.NaN]}></hmi-sparkline>`,
        );
        expect(figure(none).getAttribute('aria-label')).toBe(
            'Sparkline, no data',
        );
        const empty = await fixture(html`<hmi-sparkline></hmi-sparkline>`);
        expect(figure(empty).getAttribute('aria-label')).toBe(
            'Sparkline, no data',
        );
    });

    it('draws the line through the points, scaled to the data range', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        expect(part(el, 'line')?.getAttribute('d')).toBe('M4,16 L60,4 L116,10');
        expect(part(el, 'line')?.getAttribute('stroke-width')).toBe('2');
    });

    it('draws a single value as a dot in the middle, and a steady line through the middle', async () => {
        const single = await fixture(
            html`<hmi-sparkline .data=${[7]}></hmi-sparkline>`,
        );
        const dot = part(single, 'dot') as SVGElement;
        expect([dot.getAttribute('cx'), dot.getAttribute('cy')]).toEqual([
            '60',
            '10',
        ]);
        const flat = await fixture(
            html`<hmi-sparkline .data=${[3, 3, 3]}></hmi-sparkline>`,
        );
        expect(part(flat, 'line')?.getAttribute('d')).toBe(
            'M4,10 L60,10 L116,10',
        );
    });

    it('scales to min and max when they are set', async () => {
        const el = await fixture(
            html`<hmi-sparkline min="0" max="20" .data=${[0, 10]}></hmi-sparkline>`,
        );
        expect(part(el, 'line')?.getAttribute('d')).toBe('M4,16 L116,10');
    });

    it('keeps the line upright and in view when min or max is set past every value', async () => {
        const ys = (el: HmiSparkline) =>
            [
                ...(part(el, 'line')?.getAttribute('d') ?? '').matchAll(
                    /,(-?[\d.]+)/g,
                ),
            ].map((m) => Number(m[1]));
        const above = await fixture(
            html`<hmi-sparkline min="0" .data=${[-9, -2]}></hmi-sparkline>`,
        );
        // -9 to 0: -9 at the bottom, -2 near the top.
        expect(ys(above)[0]).toBe(16);
        expect(ys(above)[1]).toBeCloseTo(4 + 12 * (2 / 9));
        const below = await fixture(
            html`<hmi-sparkline max="3" .data=${[4, 14]}></hmi-sparkline>`,
        );
        // 3 to 14: 14 at the top.
        expect(ys(below)[1]).toBe(4);
        expect(ys(below)[0]).toBeCloseTo(4 + 12 * (10 / 11));
        const swapped = await fixture(
            html`<hmi-sparkline min="20" max="0" .data=${[0, 10]}></hmi-sparkline>`,
        );
        expect(part(swapped, 'line')?.getAttribute('d')).toBe('M4,16 L116,10');
    });

    it('ignores a min or max that is not a number', async () => {
        const el = await fixture(
            html`<hmi-sparkline min="abc" .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        expect(part(el, 'line')?.getAttribute('d')).toBe('M4,16 L60,4 L116,10');
    });

    it('insets the plot by the stroke width', async () => {
        const el = await fixture(
            html`<hmi-sparkline stroke-width="4" .data=${[0, 10]}></hmi-sparkline>`,
        );
        expect(part(el, 'line')?.getAttribute('d')).toBe('M6,14 L114,6');
    });

    it('fills the area under the line only with area', async () => {
        const plain = await fixture(
            html`<hmi-sparkline .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        expect(part(plain, 'area')).toBeNull();
        const filled = await fixture(
            html`<hmi-sparkline area .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        expect(part(filled, 'area')?.getAttribute('d')).toBe(
            'M4,16 L60,4 L116,10 L116,16 L4,16 Z',
        );
        expect(
            Number(getComputedStyle(part(filled, 'area') as Element).opacity),
        ).toBeCloseTo(0.15);
    });

    it('marks the last value with marks="last" only', async () => {
        const plain = await fixture(
            html`<hmi-sparkline .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        expect(part(plain, 'dot')).toBeNull();
        const dotted = await fixture(
            html`<hmi-sparkline marks="last" .data=${[0, 10, 5]}></hmi-sparkline>`,
        );
        const dot = part(dotted, 'last') as SVGElement;
        expect(dot.getAttribute('r')).toBe('3');
        expect(dot.getAttribute('cx')).toBe('116');
        expect(dot.getAttribute('cy')).toBe('10');
    });

    it('marks the first, last, highest and lowest values, one dot a place with every mark it has', async () => {
        const el = await fixture(
            html`<hmi-sparkline marks="low high first last" .data=${[4, 9, 2, 6, 9]}></hmi-sparkline>`,
        );
        const dots = [
            ...(el.shadowRoot?.querySelectorAll('[part~="dot"]') ?? []),
        ];
        expect(dots.map((d) => d.getAttribute('part'))).toEqual([
            'dot first',
            'dot high',
            'dot low',
            'dot last',
        ]);
        const peak = await fixture(
            html`<hmi-sparkline marks="high last" .data=${[1, 3, 9]}></hmi-sparkline>`,
        );
        const only = peak.shadowRoot?.querySelectorAll('[part~="dot"]');
        expect(only).toHaveLength(1);
        expect(only?.[0]?.getAttribute('part')).toBe('dot last high');
    });

    it('draws a value with a gap on each side as a dot', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[3, null, 8, null, 5, 6]}></hmi-sparkline>`,
        );
        const dots = [
            ...(el.shadowRoot?.querySelectorAll('[part~="dot"]') ?? []),
        ];
        expect(dots.map((d) => d.getAttribute('cx'))).toEqual(['4', '48.8']);
    });

    it('colours the line, area and dot from color, tokens included', async () => {
        const el = await fixture(
            html`<hmi-sparkline
                style="--primary: rgb(1, 2, 3)"
                area
                marks="last"
                .data=${[0, 10, 5]}
            ></hmi-sparkline>`,
        );
        for (const name of ['line', 'area', 'dot']) {
            const style = getComputedStyle(part(el, name) as Element);
            const painted = name === 'line' ? style.stroke : style.fill;
            expect(painted).toBe('rgb(1, 2, 3)');
        }
        el.color = 'rgb(9, 8, 7)';
        await el.updateComplete;
        expect(getComputedStyle(part(el, 'line') as Element).stroke).toBe(
            'rgb(9, 8, 7)',
        );
    });

    it('takes width and height', async () => {
        const el = await fixture(
            html`<hmi-sparkline width="200" height="48" .data=${[0, 10]}></hmi-sparkline>`,
        );
        const svg = part(el, 'base') as SVGElement;
        expect(svg.getAttribute('width')).toBe('200');
        expect(svg.getAttribute('viewBox')).toBe('0 0 200 48');
        expect(part(el, 'line')?.getAttribute('d')).toBe('M4,44 L196,4');
    });

    it('updates when the data changes', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[0, 10]}></hmi-sparkline>`,
        );
        el.data = [10, 0];
        await el.updateComplete;
        expect(part(el, 'line')?.getAttribute('d')).toBe('M4,4 L116,16');
    });
});

describe('hmi-sparkline for assistive technology', () => {
    const description = (el: HmiSparkline) =>
        el.shadowRoot?.querySelector('#description')?.textContent;
    const rows = (el: HmiSparkline) =>
        [...(el.shadowRoot?.querySelectorAll('tbody tr') ?? [])].map((r) =>
            [...r.children].map((c) => c.textContent?.trim()),
        );

    it('is described by a summary of its ends and extremes', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[5, 2, null, 14, 9]}></hmi-sparkline>`,
        );
        expect(figure(el).getAttribute('aria-describedby')).toBe('description');
        expect(description(el)).toBe('From 5 to 9, lowest 2, highest 14.');
        const one = await fixture(
            html`<hmi-sparkline .data=${[7]}></hmi-sparkline>`,
        );
        expect(description(one)).toBe('One value, 7.');
    });

    it('writes its summary with value-format, and gives way to description', async () => {
        const el = await fixture(
            html`<hmi-sparkline locale="en" value-format='{"style":"percent"}' .data=${[0.1, 0.25]}></hmi-sparkline>`,
        );
        expect(description(el)).toBe(
            'From 10% to 25%, lowest 10%, highest 25%.',
        );
        el.description = 'Sign-ups doubled.';
        await el.updateComplete;
        expect(description(el)).toBe('Sign-ups doubled.');
    });

    it('has no summary without a value to draw', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[null]}></hmi-sparkline>`,
        );
        expect(figure(el).hasAttribute('aria-describedby')).toBe(false);
    });

    it('takes named values: the names head its rows and its summary’s ends', async () => {
        const el = await fixture(
            html`<hmi-sparkline .data=${[
                { label: 'Jan', value: 3 },
                { label: 'Feb', value: null },
                { label: 'Mar', value: 14 },
                { label: 'Apr', value: 9 },
            ]}></hmi-sparkline>`,
        );
        expect(rows(el)).toEqual([
            ['Jan', '3'],
            ['Feb', ''],
            ['Mar', '14'],
            ['Apr', '9'],
        ]);
        expect(description(el)).toBe(
            'From 3 in Jan to 9 in Apr, lowest 3 in Jan, highest 14 in Mar.',
        );
        expect(part(el, 'line')?.getAttribute('d')).toBe(
            'M4,16 M78.66666666666667,4 L116,9.454545454545455',
        );
    });

    it('shows its table as wide as its caption needs', async () => {
        const el = await fixture(
            html`<hmi-sparkline show-table label="Sign-ups this week" .data=${[1, 2]}></hmi-sparkline>`,
        );
        const caption = el.shadowRoot?.querySelector('caption') as HTMLElement;
        const line = Number.parseFloat(getComputedStyle(caption).lineHeight);
        expect(caption.getBoundingClientRect().height).toBeLessThan(line * 2);
        expect(el.getBoundingClientRect().width).toBeGreaterThanOrEqual(
            caption.getBoundingClientRect().width,
        );
    });
});

describe('Sparkline (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(Sparkline, {
                    data: [4, 8, 5],
                    label: 'Trend',
                    area: true,
                    marks: 'last',
                    strokeWidth: 3,
                }),
            );
        });
        const el = host.querySelector('hmi-sparkline') as HmiSparkline;
        await el.updateComplete;
        expect(el.area).toBe(true);
        expect(el.marks).toBe('last');
        expect(el.strokeWidth).toBe(3);
        expect(figure(el).getAttribute('aria-label')).toBe('Trend');
        expect(part(el, 'dot')).not.toBeNull();
        await act(async () => root.unmount());
    });
});

describe('hmi-sparkline gaps', () => {
    it('leaves a gap for a null or NaN value, and no mark after a gap at the end', async () => {
        const el = await fixture(
            html`<hmi-sparkline marks="last" .data=${[0, 1, null, 3, 4, Number.NaN]}></hmi-sparkline>`,
        );
        const d = part(el, 'line')?.getAttribute('d') ?? '';
        expect(d).not.toContain('NaN');
        expect(d.match(/M/g)).toHaveLength(2);
        expect(part(el, 'dot')).toBeNull();
    });
});
