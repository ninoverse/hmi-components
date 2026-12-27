import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './radar-chart.js';
import type { HmiRadarChart, RadarChartSeries } from './radar-chart.js';
import { RadarChart } from './radar-chart.react.js';

const AXES = ['A', 'B', 'C', 'D'];
const SERIES: RadarChartSeries[] = [
    { label: 'One', data: [100, 50, 100, 0], color: 'rgb(255, 0, 0)' },
    { label: 'Two', data: [20, 20, 20, 20] },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    // The width it fills: square, it is drawn 300 by 300.
    host.style.width = '300px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-radar-chart') as HmiRadarChart;
    await el.updateComplete;
    return el;
}

const all = (el: HmiRadarChart, name: string) =>
    Array.from(el.shadowRoot?.querySelectorAll(`[part~="${name}"]`) ?? []);

const texts = (el: HmiRadarChart, name: string) =>
    all(el, name).map((t) => t.textContent?.trim());

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

// "x,y x,y …" as pairs of numbers.
const pairs = (el: Element | undefined) =>
    (el?.getAttribute('points') ?? '')
        .split(' ')
        .map((p) => p.split(',').map(Number) as [number, number]);

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-radar-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-radar-chart')).toBeDefined();
    });

    it('keeps its square with nothing drawn under three axes or without values', async () => {
        const two = await fixture(
            html`<hmi-radar-chart .labels=${['A', 'B']} .series=${[{ label: 'A', data: [1, 2] }]}></hmi-radar-chart>`,
        );
        expect(all(two, 'area')).toHaveLength(0);
        expect(two.getBoundingClientRect().height).toBe(300);
        const noSeries = await fixture(
            html`<hmi-radar-chart .labels=${AXES}></hmi-radar-chart>`,
        );
        expect(all(noSeries, 'ring')).toHaveLength(0);
        expect(noSeries.getBoundingClientRect().height).toBe(300);
        const empty = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${[{ label: 'A', data: [] }]}></hmi-radar-chart>`,
        );
        expect(all(empty, 'area')).toHaveLength(0);
    });

    it('takes labels and series as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-radar-chart
                labels='["A","B","C"]'
                series='[{"label":"A","data":[1,2,3]}]'
            ></hmi-radar-chart>`,
        );
        expect(all(el, 'area')).toHaveLength(0);
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const box = all(el, 'base')[0]?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Radar chart, 2 series, 4 axes',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 300');
    });

    it('names the image from label and takes a width', async () => {
        const el = await fixture(
            html`<hmi-radar-chart
                label="Skills"
                width="200"
                .labels=${AXES}
                .series=${SERIES}
            ></hmi-radar-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Skills');
        expect(svg.getAttribute('viewBox')).toBe('0 0 200 200');
    });

    it('puts the rings on round numbers, each with its value on a chip on the top spoke', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${[{ label: 'A', data: [87, 40, 60, 20] }]}></hmi-radar-chart>`,
        );
        // 0 to 87 widens to 0 to 100, in fifths: the centre is 0, unlabelled.
        expect(all(el, 'ring')).toHaveLength(5);
        expect(texts(el, 'ring-label')).toEqual([
            '20',
            '40',
            '60',
            '80',
            '100',
        ]);
        // Each ring's value sits on its ring, on the top spoke, on a chip
        // centred there.
        const outer = pairs(all(el, 'ring')[4])[0] as [number, number];
        const label = all(el, 'ring-label')[4] as SVGTextElement;
        expect(num(label, 'y')).toBeCloseTo(outer[1], 3);
        expect(num(label, 'x')).toBeCloseTo(outer[0], 3);
        const chips = all(el, 'ring-chip');
        expect(chips).toHaveLength(5);
        const chip = chips[4] as SVGRectElement;
        expect(num(chip, 'x') + num(chip, 'width') / 2).toBeCloseTo(
            outer[0],
            3,
        );
        expect(num(chip, 'y') + num(chip, 'height') / 2).toBeCloseTo(
            outer[1],
            3,
        );
        const box = chip.getBoundingClientRect();
        const text = label.getBoundingClientRect();
        expect(box.left).toBeLessThanOrEqual(text.left);
        expect(box.right).toBeGreaterThanOrEqual(text.right);
        expect(getComputedStyle(chip).fill).not.toBe('none');
    });

    it('keeps the outer ring’s value, and those inward with room, when the chips crowd', async () => {
        const el = await fixture(
            html`<hmi-radar-chart width="110" .labels=${AXES} .series=${[{ label: 'A', data: [87, 40, 60, 20] }]}></hmi-radar-chart>`,
        );
        const shown = texts(el, 'ring-label');
        expect(shown.length).toBeLessThan(5);
        expect(shown[shown.length - 1]).toBe('100');
        const ys = all(el, 'ring-chip').map((c) => num(c, 'y'));
        const height = num(all(el, 'ring-chip')[0] as Element, 'height');
        for (let i = 1; i < ys.length; i++)
            expect(
                (ys[i - 1] as number) - (ys[i] as number),
            ).toBeGreaterThanOrEqual(height);
    });

    it('aims for rings rings, on round numbers', async () => {
        const el = await fixture(
            html`<hmi-radar-chart rings="2" .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        expect(texts(el, 'ring-label')).toEqual(['50', '100']);
    });

    it('writes the ring values with value-format', async () => {
        const el = await fixture(
            html`<hmi-radar-chart
                locale="en"
                value-format='{"style":"percent"}'
                .labels=${AXES}
                .series=${[{ label: 'A', data: [0.4, 0.8, 0.2, 0.6] }]}
            ></hmi-radar-chart>`,
        );
        expect(texts(el, 'ring-label')).toEqual(['20%', '40%', '60%', '80%']);
    });

    it('labels the centre where it isn’t zero', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${[{ label: 'A', data: [40, -20, 30, -10] }]}></hmi-radar-chart>`,
        );
        expect(texts(el, 'ring-label')[0]).toBe('-20');
    });

    it('draws a spoke and a label per axis, from the top, clockwise', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const spokes = all(el, 'spoke');
        const labels = all(el, 'axis-label');
        expect(spokes).toHaveLength(4);
        expect(labels.map((l) => l.textContent?.trim())).toEqual(AXES);
        // The first spoke runs from the centre straight up.
        expect(num(spokes[0], 'x1')).toBe(150);
        expect(num(spokes[0], 'y1')).toBe(150);
        expect(num(spokes[0], 'x2')).toBeCloseTo(150, 3);
        expect(num(spokes[0], 'y2')).toBeLessThan(150);
        // The second points right, its label starting past the spoke's end.
        expect(num(spokes[1], 'x2')).toBeGreaterThan(150);
        expect(labels[1]?.getAttribute('text-anchor')).toBe('start');
        expect(num(labels[1], 'x')).toBeGreaterThan(num(spokes[1], 'x2'));
        expect(labels[3]?.getAttribute('text-anchor')).toBe('end');
        expect(labels[0]?.getAttribute('text-anchor')).toBe('middle');
    });

    it('draws a polygon per series, a vertex per axis, scaled from the centre', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const areas = all(el, 'area');
        expect(areas).toHaveLength(2);
        const r = 150 - num(all(el, 'spoke')[0], 'y2');
        // 0..100: 100 is the radius, 50 half of it, 0 the centre.
        const [a, b, c, d] = pairs(areas[0]) as [number, number][];
        expect(a?.[1]).toBeCloseTo(150 - r, 3);
        expect(b?.[0]).toBeCloseTo(150 + r / 2, 3);
        expect(c?.[1]).toBeCloseTo(150 + r, 3);
        expect(d?.[0]).toBeCloseTo(150, 3);
        expect(d?.[1]).toBeCloseTo(150, 3);
    });

    it('takes the range from min and max', async () => {
        const el = await fixture(
            html`<hmi-radar-chart
                max="200"
                .labels=${AXES}
                .series=${[{ label: 'A', data: [100, 100, 100, 100] }]}
            ></hmi-radar-chart>`,
        );
        const r = 150 - num(all(el, 'spoke')[0], 'y2');
        // 100 of 0..200 is half the radius.
        expect(pairs(all(el, 'area')[0])[0]?.[1]).toBeCloseTo(150 - r / 2, 3);
    });

    it('draws the polygons translucent, with a stroke, from the series colour then the chart colour of its place', async () => {
        const el = await fixture(
            html`<hmi-radar-chart
                style="--chart-1: rgb(1, 2, 3); --chart-2: rgb(4, 5, 6)"
                .labels=${AXES}
                .series=${[SERIES[0] as RadarChartSeries, SERIES[1] as RadarChartSeries]}
            ></hmi-radar-chart>`,
        );
        const [one, two] = all(el, 'area').map((a) => getComputedStyle(a));
        expect(one?.fill).toBe('rgb(255, 0, 0)');
        expect(one?.stroke).toBe('rgb(255, 0, 0)');
        expect(one?.fillOpacity).toBe('0.2');
        expect(one?.strokeWidth).toBe('2px');
        // The second series has no colour: it takes the palette entry at its index.
        expect(two?.fill).toBe('rgb(4, 5, 6)');
        expect(two?.stroke).toBe('rgb(4, 5, 6)');
    });

    it('updates when the series change', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        el.series = [SERIES[0] as RadarChartSeries];
        await el.updateComplete;
        expect(all(el, 'area')).toHaveLength(1);
    });
});

describe('RadarChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(RadarChart, {
                    labels: AXES,
                    series: SERIES,
                    label: 'Skills',
                    rings: 3,
                }),
            );
        });
        const el = host.querySelector('hmi-radar-chart') as HmiRadarChart;
        await el.updateComplete;
        expect(el.rings).toBe(3);
        expect(figure(el).getAttribute('aria-label')).toBe('Skills');
        expect(all(el, 'area')).toHaveLength(2);
        await act(async () => root.unmount());
    });
});

const key = async (el: HmiRadarChart, k: string) => {
    figure(el).dispatchEvent(
        new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true }),
    );
    await el.updateComplete;
};

const FIVE = ['A', 'B', 'C', 'D', 'E'];

describe('hmi-radar-chart range', () => {
    it('draws a value under min at the centre, and one over max on the outer ring', async () => {
        const el = await fixture(
            html`<hmi-radar-chart min="40" max="50" .labels=${FIVE} .series=${[{ label: 'S', data: [45, 10, 45, 100, 45] }]}></hmi-radar-chart>`,
        );
        const r = 150 - num(all(el, 'spoke')[0], 'y2');
        const [, under, , over] = pairs(all(el, 'area')[0]);
        expect(under?.[0]).toBeCloseTo(150, 3);
        expect(under?.[1]).toBeCloseTo(150, 3);
        expect(
            Math.hypot((over?.[0] ?? 0) - 150, (over?.[1] ?? 0) - 150),
        ).toBeCloseTo(r, 3);
        // The table keeps the value as given.
        expect(el.shadowRoot?.querySelector('tbody')?.textContent).toContain(
            '100',
        );
    });

    it('ignores a min or max that isn’t a number, and swaps reversed ends', async () => {
        const bad = await fixture(
            html`<hmi-radar-chart min="abc" .labels=${FIVE} .series=${[{ label: 'S', data: [80, 20, 60, 40, 90] }]}></hmi-radar-chart>`,
        );
        expect(pairs(all(bad, 'area')[0]).flat().every(Number.isFinite)).toBe(
            true,
        );
        expect(texts(bad, 'ring-label')).toEqual([
            '20',
            '40',
            '60',
            '80',
            '100',
        ]);
        const reversed = await fixture(
            html`<hmi-radar-chart min="100" max="0" .labels=${FIVE} .series=${[{ label: 'S', data: [80, 20, 60, 40, 90] }]}></hmi-radar-chart>`,
        );
        const r = 150 - num(all(reversed, 'spoke')[0], 'y2');
        // 80 of 0..100: the outer ring is 100, as with the ends the right way round.
        expect(pairs(all(reversed, 'area')[0])[0]?.[1]).toBeCloseTo(
            150 - 0.8 * r,
            3,
        );
    });
});

describe('hmi-radar-chart gaps and dots', () => {
    it('breaks the outline either side of a gap, with no fill and a dot at each value', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${['A', 'B', 'C', 'D']} .series=${[{ label: 'S', data: [10, null, Number.NaN, 40] }]}></hmi-radar-chart>`,
        );
        const area = all(el, 'area')[0] as SVGElement;
        expect(area.tagName).toBe('path');
        // D to A only: B and C have no value.
        expect((area.getAttribute('d')?.match(/L/g) ?? []).length).toBe(1);
        expect(getComputedStyle(area).fill).toBe('none');
        expect(all(el, 'dot')).toHaveLength(2);
    });

    it('draws a dot for a value with no neighbour, and every value with show-dots', async () => {
        const lone = await fixture(
            html`<hmi-radar-chart .labels=${FIVE} .series=${[{ label: 'S', data: [null, 60, null, null, null] }]}></hmi-radar-chart>`,
        );
        expect(all(lone, 'dot')).toHaveLength(1);
        const dots = await fixture(
            html`<hmi-radar-chart show-dots .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        expect(all(dots, 'dot')).toHaveLength(8);
        const none = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        expect(all(none, 'dot')).toHaveLength(0);
    });
});

describe('hmi-radar-chart labels', () => {
    it('cuts a long axis name with an ellipsis, inside the drawing', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${['Customer satisfaction', 'Time to first response', 'Resolution rate', 'Net promoter score', 'Escalations avoided']} .series=${[{ label: 'Q1', data: [80, 60, 70, 50, 90] }]}></hmi-radar-chart>`,
        );
        const labels = all(el, 'axis-label') as SVGTextElement[];
        expect(labels.some((l) => l.textContent?.endsWith('…'))).toBe(true);
        const svgBox = all(el, 'base')[0]?.getBoundingClientRect() as DOMRect;
        for (const l of labels) {
            const b = l.getBoundingClientRect();
            expect(b.left).toBeGreaterThanOrEqual(svgBox.left - 0.5);
            expect(b.right).toBeLessThanOrEqual(svgBox.right + 0.5);
        }
        // The tooltip keeps the full name.
        figure(el).focus();
        await el.updateComplete;
        await key(el, 'ArrowRight');
        const tip = el.shadowRoot?.querySelector(
            'hmi-chart-tooltip',
        ) as HTMLElement & { heading: string };
        expect(tip.heading).toBe('Time to first response');
    });

    it('keeps the labels clear of the rings at a larger base', async () => {
        const el = await fixture(
            html`<hmi-radar-chart style="--hmi-base: 10px" width="200" .labels=${['Speed', 'Power', 'Range', 'Defense', 'Control', 'Stamina']} .series=${SERIES}></hmi-radar-chart>`,
        );
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        await el.updateComplete;
        const ring = all(el, 'ring').at(-1)?.getBoundingClientRect() as DOMRect;
        const side = all(
            el,
            'axis-label',
        )[1]?.getBoundingClientRect() as DOMRect;
        expect(side.left).toBeGreaterThanOrEqual(ring.right - 0.5);
    });

    it('shows only the axis names that fit when there are many', async () => {
        const n = 60;
        const el = await fixture(
            html`<hmi-radar-chart width="400" .labels=${Array.from({ length: n }, (_, i) => `Axis ${i + 1}`)} .series=${[{ label: 'S', data: Array.from({ length: n }, (_, i) => i) }]}></hmi-radar-chart>`,
        );
        const boxes = all(el, 'axis-label').map((l) =>
            l.getBoundingClientRect(),
        );
        expect(boxes.length).toBeLessThan(n);
        expect(boxes[0]).toBeDefined();
        for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
                const a = boxes[i] as DOMRect;
                const b = boxes[j] as DOMRect;
                const hit =
                    a.left < b.right &&
                    b.left < a.right &&
                    a.top < b.bottom &&
                    b.top < a.bottom;
                expect(hit).toBe(false);
            }
        }
        expect(all(el, 'spoke')).toHaveLength(n);
    });

    it('names an axis past labels by its place, as the table does', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${['A', 'B', 'C']} .series=${[{ label: 'S', data: [1, 2, 3, 4, 5] }]}></hmi-radar-chart>`,
        );
        expect(texts(el, 'axis-label')).toEqual(['A', 'B', 'C', '4', '5']);
    });

    it('runs anticlockwise right to left, the arrow keys with it', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.width = '300px';
        document.body.append(host);
        render(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
            host,
        );
        const el = host.querySelector('hmi-radar-chart') as HmiRadarChart;
        await el.updateComplete;
        await new Promise((r) => setTimeout(r));
        await el.updateComplete;
        // The second axis is to the left of the centre.
        expect(num(all(el, 'spoke')[1], 'x2')).toBeLessThan(150);
        figure(el).focus();
        await el.updateComplete;
        const seen: number[] = [];
        el.addEventListener('hmi-point-focus', (e) =>
            seen.push((e as CustomEvent).detail.index),
        );
        await key(el, 'ArrowLeft');
        expect(seen).toEqual([1]);
    });
});

describe('hmi-radar-chart fills', () => {
    const series = (n: number) =>
        Array.from({ length: n }, (_, i) => ({
            label: `S${i}`,
            data: [20 + i * 10, 50, 60, 70],
        }));
    const filled = (el: HmiRadarChart) =>
        all(el, 'area').filter((a) => getComputedStyle(a).fill !== 'none')
            .length;

    it('fills up to three series, and draws outlines only past it', async () => {
        const three = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${series(3)}></hmi-radar-chart>`,
        );
        expect(filled(three)).toBe(3);
        const four = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${series(4)}></hmi-radar-chart>`,
        );
        expect(filled(four)).toBe(0);
    });

    it('takes the cut-off from max-fills', async () => {
        const none = await fixture(
            html`<hmi-radar-chart max-fills="0" .labels=${AXES} .series=${series(1)}></hmi-radar-chart>`,
        );
        expect(filled(none)).toBe(0);
        const many = await fixture(
            html`<hmi-radar-chart max-fills="5" .labels=${AXES} .series=${series(5)}></hmi-radar-chart>`,
        );
        expect(filled(many)).toBe(5);
        const bad = await fixture(
            html`<hmi-radar-chart max-fills="abc" .labels=${AXES} .series=${series(3)}></hmi-radar-chart>`,
        );
        expect(filled(bad)).toBe(3);
    });

    it('brings the reader’s series to the front, filled, and fades the others', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${series(5)}></hmi-radar-chart>`,
        );
        figure(el).focus();
        await el.updateComplete;
        await key(el, 'ArrowDown');
        await key(el, 'ArrowDown');
        const areas = all(el, 'area');
        const last = areas[areas.length - 1] as SVGElement;
        expect(last.classList.contains('current')).toBe(true);
        expect(getComputedStyle(last).fill).not.toBe('none');
        expect(areas.filter((a) => a.classList.contains('faded'))).toHaveLength(
            4,
        );
        expect(
            Number(getComputedStyle(areas[0] as SVGElement).opacity),
        ).toBeLessThan(1);
    });
});

describe('hmi-radar-chart patterns', () => {
    it('draws a series’ dash, and the patterns in turn with patterns, keyed in the legend', async () => {
        const el = await fixture(
            html`<hmi-radar-chart patterns legend .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const [one, two] = all(el, 'area');
        expect(one?.getAttribute('stroke-dasharray')).toBeNull();
        expect(two?.getAttribute('stroke-dasharray')).toBe('6 5');
        const own = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${[{ ...SERIES[0], dash: 'dotted' }]}></hmi-radar-chart>`,
        );
        expect(all(own, 'area')[0]?.getAttribute('stroke-dasharray')).toBe(
            '0 4',
        );
        const legend = el.shadowRoot?.querySelector(
            'hmi-legend',
        ) as HTMLElement & { items: { marker?: string; dash?: string }[] };
        expect(legend.items.map((i) => [i.marker, i.dash])).toEqual([
            ['line', 'solid'],
            ['line', 'dashed'],
        ]);
    });
});

describe('hmi-radar-chart without data', () => {
    it('names itself as having no data, with no table and no tab stop', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES}></hmi-radar-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Radar chart, no data',
        );
        expect(el.shadowRoot?.querySelector('table')).toBeNull();
        expect(figure(el).hasAttribute('tabindex')).toBe(false);
    });

    it('keeps the table of values on fewer than three axes', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${['A', 'B']} .series=${[{ label: 'S', data: [1, 2] }]}></hmi-radar-chart>`,
        );
        expect(el.shadowRoot?.querySelector('tbody')?.textContent).toContain(
            '2',
        );
    });
});

describe('hmi-radar-chart events', () => {
    it('dispatches hmi-point-focus with detail', async () => {
        const el = await fixture(
            html`<hmi-radar-chart .labels=${AXES} .series=${SERIES}></hmi-radar-chart>`,
        );
        const seen: CustomEvent[] = [];
        const on = (e: Event) => seen.push(e as CustomEvent);
        document.addEventListener('hmi-point-focus', on);
        figure(el).focus();
        await el.updateComplete;
        await key(el, 'ArrowRight');
        document.removeEventListener('hmi-point-focus', on);
        const last = seen[seen.length - 1] as CustomEvent;
        expect(last.detail).toEqual({ series: 0, index: 1, value: 50 });
        expect(last.bubbles).toBe(true);
        expect(last.composed).toBe(true);
    });
});
