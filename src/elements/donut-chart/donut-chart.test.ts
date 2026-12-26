import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './donut-chart.js';
import type { DonutChartItem, HmiDonutChart } from './donut-chart.js';
import { DonutChart } from './donut-chart.react.js';

const ITEMS: DonutChartItem[] = [
    { label: 'A', value: 50, color: 'rgb(255, 0, 0)' },
    { label: 'B', value: 50 },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    // The width it fills: square, it is drawn 220 by 220.
    host.style.width = '220px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-donut-chart') as HmiDonutChart;
    await el.updateComplete;
    // Give the slot's `slotchange` a turn.
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const all = (el: HmiDonutChart, name: string) =>
    Array.from(el.shadowRoot?.querySelectorAll(`[part~="${name}"]`) ?? []);

// The numbers of an arc path: M x,y A r,r 0 large 1 x,y L x,y A r,r 0 large 0 x,y Z,
// so the outer arc ends at index 7, 8.
const nums = (d: string | null) =>
    (d?.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-donut-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-donut-chart')).toBeDefined();
    });

    it('keeps its place with an empty ring, and no tab stop, without a share to draw', async () => {
        for (const items of [[], [{ label: 'A', value: 0 }]]) {
            const el = await fixture(
                html`<hmi-donut-chart .items=${items}></hmi-donut-chart>`,
            );
            expect(all(el, 'segment')).toHaveLength(0);
            expect(all(el, 'track')).toHaveLength(1);
            expect(el.getBoundingClientRect().height).toBe(220);
            expect(figure(el).hasAttribute('tabindex')).toBe(false);
            expect(figure(el).getAttribute('aria-label')).toBe(
                'Donut chart, no data',
            );
        }
    });

    it('takes items as a property only: the attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-donut-chart items='[{"label":"A","value":1}]'></hmi-donut-chart>`,
        );
        expect(all(el, 'segment')).toHaveLength(0);
    });

    it('draws a named image, square in the width of its box', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        const svg = el.shadowRoot?.querySelector('svg') as SVGElement;
        expect(all(el, 'base')[0]).toBe(svg);
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Donut chart, 2 segments',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 220 220');
        expect(el.getBoundingClientRect().height).toBe(220);
    });

    it('names the image from label and takes a width', async () => {
        const el = await fixture(
            html`<hmi-donut-chart label="Traffic" width="120" .items=${ITEMS}></hmi-donut-chart>`,
        );
        const svg = el.shadowRoot?.querySelector('svg') as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Traffic');
        expect(svg.getAttribute('viewBox')).toBe('0 0 120 120');
    });

    it('draws one arc per segment', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        expect(all(el, 'segment')).toHaveLength(2);
    });

    it('sizes the ring from the radius and the thickness', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        const d = all(el, 'segment')[0]?.getAttribute('d') ?? '';
        // Outer radius 108 (110 - 2), inner radius 108 * (1 - 0.32).
        expect(d).toContain('A108,108 0 0 1');
        expect(d).toMatch(/A73\.4\d*,73\.4\d* 0 0 0/);
    });

    it('leaves a gap between segments', async () => {
        const el = await fixture(
            html`<hmi-donut-chart gap="0" .items=${ITEMS}></hmi-donut-chart>`,
        );
        const [a, b] = all(el, 'segment').map((s) => nums(s.getAttribute('d')));
        // With no gap, the first arc ends where the second starts: the bottom.
        expect(a?.[7]).toBeCloseTo(b?.[0] ?? Number.NaN, 3);
        expect(a?.[8]).toBeCloseTo(b?.[1] ?? Number.NaN, 3);
        const gapped = await fixture(
            html`<hmi-donut-chart gap="10" .items=${ITEMS}></hmi-donut-chart>`,
        );
        const [c, d] = all(gapped, 'segment').map((s) =>
            nums(s.getAttribute('d')),
        );
        expect(c?.[7]).not.toBeCloseTo(d?.[0] ?? Number.NaN, 1);
    });

    it('draws the large-arc flag for a segment over half the ring', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                .items=${[{ label: 'A', value: 75 }, { label: 'B', value: 25 }]}
            ></hmi-donut-chart>`,
        );
        const [big, small] = all(el, 'segment');
        expect(big?.getAttribute('d')).toContain('A108,108 0 1 1');
        expect(small?.getAttribute('d')).toContain('A108,108 0 0 1');
    });

    it('draws a lone segment as a whole ring, with no gap at the top', async () => {
        for (const gap of ['0', '2']) {
            const el = await fixture(
                html`<hmi-donut-chart gap=${gap} .items=${[{ label: 'A', value: 10 }]}></hmi-donut-chart>`,
            );
            const d = all(el, 'segment')[0]?.getAttribute('d') ?? '';
            // Two half circles out, two back round the hole.
            expect(d).toBe(
                'M110,2 A108,108 0 1 1 110,218 A108,108 0 1 1 110,2 Z M110,36.56 A73.44,73.44 0 1 0 110,183.44 A73.44,73.44 0 1 0 110,36.56 Z',
            );
        }
    });

    it('draws nothing for an item with no share: zero, negative, null or NaN', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                .items=${[
                    { label: 'A', value: 10 },
                    { label: 'Zero', value: 0 },
                    { label: 'Neg', value: -5 },
                    { label: 'Null', value: null },
                    { label: 'NaN', value: Number.NaN },
                    { label: 'B', value: 10 },
                ]}
            ></hmi-donut-chart>`,
        );
        expect(all(el, 'segment')).toHaveLength(2);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Donut chart, 2 segments',
        );
    });

    it('never draws a segment wider than its share: one narrower than the gap keeps its sweep', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                .items=${[
                    { label: 'Big', value: 974 },
                    { label: 'T1', value: 3 },
                    { label: 'T2', value: 8 },
                    { label: 'T3', value: 15 },
                ]}
            ></hmi-donut-chart>`,
        );
        const widths = all(el, 'segment')
            .slice(1)
            .map((s) => (s as SVGPathElement).getBBox().width);
        expect(widths[0]).toBeLessThan(widths[1] ?? 0);
        expect(widths[1]).toBeLessThan(widths[2] ?? 0);
    });

    it('leaves gaps of even width, in px, a quarter base by default', async () => {
        const gapAt = (el: HmiDonutChart) => {
            const [a, b] = all(el, 'segment').map((s) =>
                nums(s.getAttribute('d')),
            );
            const outer = Math.hypot(
                (a?.[7] ?? 0) - (b?.[0] ?? 0),
                (a?.[8] ?? 0) - (b?.[1] ?? 0),
            );
            // The first segment's inner corner at its end, the second's at its start.
            const inner = Math.hypot(
                (a?.[9] ?? 0) - (b?.at(-2) ?? 0),
                (a?.[10] ?? 0) - (b?.at(-1) ?? 0),
            );
            return [outer, inner];
        };
        const el = await fixture(
            html`<hmi-donut-chart gap="6" .items=${ITEMS}></hmi-donut-chart>`,
        );
        const [outer, inner] = gapAt(el);
        expect(outer).toBeCloseTo(6, 1);
        expect(inner).toBeCloseTo(6, 1);
        const byDefault = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        expect(gapAt(byDefault)[0]).toBeCloseTo(2, 1);
        const base = await fixture(
            html`<hmi-donut-chart style="--hmi-base: 10px" .items=${ITEMS}></hmi-donut-chart>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        await base.updateComplete;
        expect(gapAt(base)[0]).toBeCloseTo(2.5, 1);
    });

    it('takes the default for a gap or a thickness that is not a number, and keeps the thickness from 0.05 to 1', async () => {
        const errors: string[] = [];
        const onError = (e: ErrorEvent) => errors.push(e.message);
        window.addEventListener('error', onError);
        const d = async (attrs: { gap?: string; thickness?: string }) => {
            const el = await fixture(
                html`<hmi-donut-chart
                    gap=${attrs.gap ?? '2'}
                    thickness=${attrs.thickness ?? '0.32'}
                    .items=${ITEMS}
                ></hmi-donut-chart>`,
            );
            return all(el, 'segment').map((s) => s.getAttribute('d'));
        };
        const plain = await d({});
        expect(await d({ thickness: 'abc' })).toEqual(plain);
        expect(await d({ gap: 'abc' })).toEqual(plain);
        expect(await d({ gap: '-6' })).toEqual(plain);
        expect(await d({ thickness: '1.5' })).toEqual(
            await d({ thickness: '1' }),
        );
        expect(await d({ thickness: '0' })).toEqual(
            await d({ thickness: '0.05' }),
        );
        for (const path of await d({ thickness: 'abc', gap: 'abc' }))
            expect(path).not.toContain('NaN');
        window.removeEventListener('error', onError);
        expect(errors).toEqual([]);
    });

    it('fills each arc from its colour, then the chart colours in turn', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                style="--chart-1: rgb(1, 1, 1); --chart-2: rgb(2, 2, 2); --chart-3: rgb(3, 3, 3)"
                .items=${[
                    { label: 'A', value: 1, color: 'rgb(255, 0, 0)' },
                    { label: 'B', value: 1 },
                    { label: 'C', value: 1 },
                ]}
            ></hmi-donut-chart>`,
        );
        // A set colour wins; a missing one takes the palette entry at its own index.
        expect(all(el, 'segment').map((s) => getComputedStyle(s).fill)).toEqual(
            ['rgb(255, 0, 0)', 'rgb(2, 2, 2)', 'rgb(3, 3, 3)'],
        );
    });

    it('hides the centre until something is slotted', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        expect((all(el, 'center')[0] as HTMLElement).hidden).toBe(true);
    });

    it('shows the slotted centre label over the hole', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}>
                <span slot="center">1.2k</span>
            </hmi-donut-chart>`,
        );
        const center = all(el, 'center')[0] as HTMLElement;
        expect(center.hidden).toBe(false);
        // The square inside the hole, centred: its half side is the inner
        // radius over √2, so its corners touch the hole's edge.
        const half = (108 * (1 - 0.32)) / Math.SQRT2;
        const box = center.getBoundingClientRect();
        const host = el.getBoundingClientRect();
        expect(box.left - host.left).toBeCloseTo(110 - half, 1);
        expect(box.top - host.top).toBeCloseTo(110 - half, 1);
        expect(box.width).toBeCloseTo(half * 2, 1);
        expect(box.height).toBeCloseTo(half * 2, 1);
        const slot = center.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedNodes()).toHaveLength(1);
    });

    it('keeps the centre label over the hole when the drawing is narrower than its box', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS} width="160">
                <span slot="center">1.2k</span>
            </hmi-donut-chart>`,
        );
        const svg = (all(el, 'base')[0] as Element).getBoundingClientRect();
        const box = (
            all(el, 'center')[0] as HTMLElement
        ).getBoundingClientRect();
        expect(el.getBoundingClientRect().width).toBe(220);
        expect(svg.width).toBe(160);
        const half = (78 * (1 - 0.32)) / Math.SQRT2;
        expect(box.left - svg.left).toBeCloseTo(80 - half, 1);
        expect(box.width).toBeCloseTo(half * 2, 1);
    });

    it('lays the centre label out in the middle, in the display font', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}>
                <span slot="center">1.2k</span>
            </hmi-donut-chart>`,
        );
        const style = getComputedStyle(all(el, 'center')[0] as Element);
        expect(style.display).toBe('flex');
        expect(style.justifyContent).toBe('center');
        expect(style.fontWeight).toBe('700');
    });

    it('keeps the centre over the hole in a box wider than tall', async () => {
        const el = await fixture(
            html`<hmi-donut-chart aspect="2" .items=${ITEMS}>
                <span slot="center">1.2k</span>
            </hmi-donut-chart>`,
        );
        // 220 by 110: the ring's outer radius is 53, centred at 110, 55.
        const half = (53 * (1 - 0.32)) / Math.SQRT2;
        const box = (
            all(el, 'center')[0] as HTMLElement
        ).getBoundingClientRect();
        const host = el.getBoundingClientRect();
        expect(box.left - host.left).toBeCloseTo(110 - half, 1);
        expect(box.top - host.top).toBeCloseTo(55 - half, 1);
        expect(box.width).toBeCloseTo(half * 2, 1);
    });

    it('sizes the centre text with the hole: 2 base at 220px, from 1.5 to 4 base', async () => {
        const size = async (width: number) => {
            const el = await fixture(
                html`<hmi-donut-chart width=${width} .items=${ITEMS}>
                    <span slot="center">1.2k</span>
                </hmi-donut-chart>`,
            );
            const span = el.querySelector('span') as HTMLElement;
            return Number.parseFloat(getComputedStyle(span).fontSize);
        };
        expect(await size(220)).toBeCloseTo(16, 0);
        expect(await size(80)).toBe(12);
        expect(await size(800)).toBe(32);
    });

    it('keeps the centre over the hole right to left, with a width narrower than its box', async () => {
        const el = await fixture(
            html`<hmi-donut-chart dir="rtl" width="160" .items=${ITEMS}>
                <span slot="center">1.2k</span>
            </hmi-donut-chart>`,
        );
        const svg = (all(el, 'base')[0] as Element).getBoundingClientRect();
        const box = (
            all(el, 'center')[0] as HTMLElement
        ).getBoundingClientRect();
        // The drawing sits at the right of its 220px box.
        expect(svg.right).toBeCloseTo(el.getBoundingClientRect().right, 0);
        expect(box.left + box.width / 2).toBeCloseTo(
            svg.left + svg.width / 2,
            0,
        );
    });

    it('writes each item’s share of the segments shown, to a decimal under 1%, and none for a negative value', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                .items=${[
                    { label: 'Big', value: 994 },
                    { label: 'Tiny', value: 3 },
                    { label: 'Some', value: 3 },
                    { label: 'Neg', value: -5 },
                ]}
            ></hmi-donut-chart>`,
        );
        const cells = () =>
            Array.from(
                el.shadowRoot?.querySelectorAll('tbody td') ?? [],
                (c) => c.textContent,
            );
        expect(cells()).toEqual(['994 (99%)', '3 (0.3%)', '3 (0.3%)', '-5']);
        el.hiddenSeries = [0];
        await el.updateComplete;
        expect(cells()).toEqual(['994 (hidden)', '3 (50%)', '3 (50%)', '-5']);
    });

    it('tells, in its tooltip and readout, the share of the segments shown', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        el.hiddenSeries = [0];
        await el.updateComplete;
        figure(el).focus();
        await el.updateComplete;
        const said = el.shadowRoot?.querySelector('[aria-live]')?.textContent;
        expect(said).toBe('B: 50 (100%)');
    });

    it('keeps its place with an empty ring when every segment is hidden', async () => {
        const el = await fixture(
            html`<hmi-donut-chart legend .items=${ITEMS}></hmi-donut-chart>`,
        );
        const before = el.getBoundingClientRect().height;
        el.hiddenSeries = [0, 1];
        await el.updateComplete;
        expect(all(el, 'segment')).toHaveLength(0);
        expect(all(el, 'track')).toHaveLength(1);
        expect(el.getBoundingClientRect().height).toBe(before);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Donut chart, 2 segments',
        );
    });

    it('folds the smallest items past max-items into “Other”, last and in the outline colour, keeping every item in its table', async () => {
        const nine = Array.from({ length: 9 }, (_, i) => ({
            label: `S${i + 1}`,
            value: 90 - i * 10,
        }));
        const el = await fixture(
            html`<hmi-donut-chart
                legend
                style="--chart-1: rgb(1, 1, 1); --outline: rgb(9, 9, 9)"
                .items=${nine}
            ></hmi-donut-chart>`,
        );
        const segments = all(el, 'segment');
        expect(segments).toHaveLength(8);
        expect(getComputedStyle(segments[7] as Element).fill).toBe(
            'rgb(9, 9, 9)',
        );
        expect(el.shadowRoot?.querySelectorAll('tbody tr')).toHaveLength(9);
        const legend = el.shadowRoot?.querySelector('hmi-legend') as Element & {
            items: { label: string }[];
        };
        expect(legend.items.map((i) => i.label).at(-1)).toBe('Other');
        // “Other” holds S8 and S9, 20 and 10: its tooltip names them.
        figure(el).focus();
        await el.updateComplete;
        figure(el).dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'End',
                bubbles: true,
                composed: true,
            }),
        );
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector('[aria-live]')?.textContent).toBe(
            'Other: 30 (7%), S8 20, S9 10',
        );
        // Its index, in hiddenSeries and events, is items.length.
        const seen: number[][] = [];
        el.addEventListener('hmi-hidden-series-change', (e) =>
            seen.push((e as CustomEvent).detail.hiddenSeries),
        );
        const buttons = legend.shadowRoot?.querySelectorAll('button');
        (buttons?.[7] as HTMLButtonElement).click();
        await el.updateComplete;
        expect(seen).toEqual([[9]]);
        expect(all(el, 'segment')).toHaveLength(7);
        el.maxItems = 0;
        el.hiddenSeries = [];
        await el.updateComplete;
        expect(all(el, 'segment')).toHaveLength(9);
    });

    it('fills a segment with its pattern, or the textures in turn with patterns, the legend keys alike', async () => {
        const el = await fixture(
            html`<hmi-donut-chart
                legend
                patterns
                .items=${[...ITEMS, { label: 'C', value: 50, pattern: 'cross' }]}
            ></hmi-donut-chart>`,
        );
        const segments = all(el, 'segment');
        expect(segments.map((s) => s.getAttribute('data-pattern'))).toEqual([
            null,
            'stripes',
            'cross',
        ]);
        expect(segments[1]?.getAttribute('style')).toContain('url(#fill-1)');
        const legend = el.shadowRoot?.querySelector('hmi-legend') as Element & {
            items: { pattern?: string }[];
        };
        expect(legend.items.map((i) => i.pattern)).toEqual([
            'solid',
            'stripes',
            'cross',
        ]);
    });

    it('updates when the items change', async () => {
        const el = await fixture(
            html`<hmi-donut-chart .items=${ITEMS}></hmi-donut-chart>`,
        );
        el.items = [{ label: 'A', value: 1 }];
        await el.updateComplete;
        expect(all(el, 'segment')).toHaveLength(1);
    });
});

describe('DonutChart (React wrapper)', () => {
    it('mounts through the React wrapper, with the centre as a slotted child', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    DonutChart,
                    { items: ITEMS, label: 'Traffic', width: 160 },
                    createElement('span', { slot: 'center' }, '1.2k'),
                ),
            );
        });
        const el = host.querySelector('hmi-donut-chart') as HmiDonutChart;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(el.width).toBe(160);
        expect(figure(el).getAttribute('aria-label')).toBe('Traffic');
        expect(all(el, 'segment')).toHaveLength(2);
        expect((all(el, 'center')[0] as HTMLElement).hidden).toBe(false);
        await act(async () => root.unmount());
    });
});
