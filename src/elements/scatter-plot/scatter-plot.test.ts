import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { HmiChartTooltip } from '../chart-tooltip/chart-tooltip.js';
import type { HmiLegend } from '../legend/legend.js';
import './scatter-plot.js';
import type { HmiScatterPlot, ScatterPlotSeries } from './scatter-plot.js';
import { ScatterPlot } from './scatter-plot.react.js';

const SERIES: ScatterPlotSeries[] = [
    {
        label: 'A',
        color: 'rgb(255, 0, 0)',
        data: [
            { x: 0, y: 0 },
            { x: 50, y: 50 },
            { x: 100, y: 100 },
        ],
    },
    { label: 'B', data: [{ x: 20, y: 80 }] },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-scatter-plot') as HmiScatterPlot;
    await el.updateComplete;
    return el;
}

const all = (el: HmiScatterPlot, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGElement>(`[part~="${name}"]`) ?? [],
    );

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-scatter-plot', () => {
    it('registers', () => {
        expect(customElements.get('hmi-scatter-plot')).toBeDefined();
    });

    it('renders nothing without series, or with only empty ones', async () => {
        const none = await fixture(html`<hmi-scatter-plot></hmi-scatter-plot>`);
        expect(none.shadowRoot?.querySelector('svg')).toBeNull();
        const empty = await fixture(
            html`<hmi-scatter-plot .series=${[{ label: 'A', data: [] }]}></hmi-scatter-plot>`,
        );
        expect(empty.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes series as a property only: the attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                series='[{"name":"A","data":[{"x":1,"y":1}]}]'
            ></hmi-scatter-plot>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Scatter plot, 2 series, 4 points',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 520 260');
    });

    it('names the image from label and takes a size', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                label="Height versus weight"
                width="300"
                height="200"
                .series=${SERIES}
            ></hmi-scatter-plot>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Height versus weight',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 200');
    });

    it('draws a marker per point, across every series', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        expect(all(el, 'point')).toHaveLength(4);
    });

    it('places each point on ranges that fit the data', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        const points = all(el, 'point');
        // Plot area 464 x 220 at (44, 12): x 0..100, y 0..100.
        expect(num(points[0], 'cx')).toBeCloseTo(44, 3);
        expect(num(points[0], 'cy')).toBeCloseTo(232, 3);
        expect(num(points[1], 'cx')).toBeCloseTo(276, 3);
        expect(num(points[1], 'cy')).toBeCloseTo(122, 3);
        expect(num(points[2], 'cx')).toBeCloseTo(508, 3);
        expect(num(points[2], 'cy')).toBeCloseTo(12, 3);
    });

    it('takes the ranges from x-min, x-max, y-min and y-max', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                x-min="-100"
                x-max="100"
                y-min="0"
                y-max="200"
                .series=${[{ label: 'A', data: [{ x: 0, y: 100 }] }]}
            ></hmi-scatter-plot>`,
        );
        const point = all(el, 'point')[0];
        expect(num(point, 'cx')).toBeCloseTo(276, 3);
        expect(num(point, 'cy')).toBeCloseTo(122, 3);
    });

    it('lets the y range dip below zero for negative data', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 0, y: -40 },
                            { x: 1, y: 40 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        const [low, high] = all(el, 'point');
        expect(num(low, 'cy')).toBeCloseTo(232, 3);
        expect(num(high, 'cy')).toBeCloseTo(12, 3);
    });

    it('sizes the markers from radius', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot radius="7" .series=${SERIES}></hmi-scatter-plot>`,
        );
        expect(all(el, 'point')[0]?.getAttribute('r')).toBe('7');
        const dflt = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        expect(all(dflt, 'point')[0]?.getAttribute('r')).toBe('4');
    });

    it('fills each marker from its series colour, defaulting to the chart colour of its place', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                style="--chart-2: rgb(1, 2, 3)"
                .series=${SERIES}
            ></hmi-scatter-plot>`,
        );
        const points = all(el, 'point');
        expect(getComputedStyle(points[0] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(points[3] as Element).fill).toBe(
            'rgb(1, 2, 3)',
        );
    });

    it('draws the markers at full strength, with an edge in the surface colour', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                style="--surface: rgb(9, 8, 7)"
                .series=${SERIES}
            ></hmi-scatter-plot>`,
        );
        const point = getComputedStyle(all(el, 'point')[0] as Element);
        expect(point.fillOpacity).toBe('1');
        expect(point.stroke).toBe('rgb(9, 8, 7)');
        expect(point.paintOrder).toBe('stroke');
    });

    it('draws a grid line at each tick of both axes', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                x-ticks="2"
                y-ticks="3"
                .series=${SERIES}
            ></hmi-scatter-plot>`,
        );
        const lines = all(el, 'grid-line');
        // 0 to 100 in about 2 or 3 bands is 0, 50 and 100 on both axes.
        expect(lines).toHaveLength(6);
        expect(
            lines.filter((l) => l.getAttribute('y1') === l.getAttribute('y2')),
        ).toHaveLength(3);
    });

    it('labels both axes with round tick values', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        expect(all(el, 'axis-label').map((l) => l.textContent?.trim())).toEqual(
            [
                ...['0', '20', '40', '60', '80', '100'],
                ...['0', '20', '40', '60', '80', '100'],
            ],
        );
    });

    it('updates when the series change', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        el.series = [{ label: 'A', data: [{ x: 1, y: 1 }] }];
        await el.updateComplete;
        expect(all(el, 'point')).toHaveLength(1);
    });
});

describe('ScatterPlot (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(ScatterPlot, {
                    series: SERIES,
                    label: 'Groups',
                    xTicks: 2,
                }),
            );
        });
        const el = host.querySelector('hmi-scatter-plot') as HmiScatterPlot;
        await el.updateComplete;
        expect(el.xTicks).toBe(2);
        expect(figure(el).getAttribute('aria-label')).toBe('Groups');
        expect(all(el, 'point')).toHaveLength(4);
        await act(async () => root.unmount());
    });
});

describe('hmi-scatter-plot scales', () => {
    it('leaves out a point whose x or y is null or NaN', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 1, y: 1 },
                            { x: Number.NaN, y: 2 },
                            { x: 3, y: null },
                            { x: 4, y: 4 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        const points = all(el, 'point');
        expect(points).toHaveLength(2);
        expect(points.every((p) => Number.isFinite(num(p, 'cy')))).toBe(true);
    });

    it('writes both axes in the page language', async () => {
        const el = await fixture(
            html`<div lang="it"><hmi-scatter-plot
                x-ticks="2"
                y-ticks="2"
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 0, y: 0 },
                            { x: 0.5, y: 20_000 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot></div>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        // From 10,000 the y ticks are short, in Italian's own form.
        expect(all(el, 'axis-label').map((l) => l.textContent?.trim())).toEqual(
            ['0', '10K', '20K', '0,0', '0,2', '0,4', '0,6'],
        );
    });
});

const labels = (el: HmiScatterPlot) =>
    all(el, 'axis-label').map((l) => l.textContent?.trim());

const tooltipOf = (el: HmiScatterPlot) =>
    el.shadowRoot?.querySelector('hmi-chart-tooltip') as HmiChartTooltip;

const readout = (el: HmiScatterPlot) =>
    el.shadowRoot?.querySelector('[aria-live]')?.textContent?.trim();

const line = (ys: number[], x0 = 0): ScatterPlotSeries[] => [
    { label: 'A', data: ys.map((y, i) => ({ x: x0 + i, y })) },
];

describe('hmi-scatter-plot ranges and numbers', () => {
    it('fits the y range to the data, far from zero, and takes zero in with zero', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                .series=${line([985, 1002, 996, 1018])}
            ></hmi-scatter-plot>`,
        );
        const y = all(el, 'axis-label').filter(
            (l) => l.getAttribute('text-anchor') === 'end',
        );
        expect(Number(y[0]?.textContent?.replace(/,/g, ''))).toBeGreaterThan(
            900,
        );
        el.zero = true;
        await el.updateComplete;
        expect(labels(el)[0]).toBe('0');
        // zero takes it into x too.
        el.series = line([5, 6], 50);
        await el.updateComplete;
        expect(labels(el)).toContain('0');
        expect(
            all(el, 'axis-label')
                .filter((l) => l.getAttribute('text-anchor') !== 'end')
                .map((l) => l.textContent?.trim())[0],
        ).toBe('0');
    });

    it('writes big ticks short on both axes, and the tooltip in full', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                .series=${[
                    {
                        label: 'Bytes',
                        data: [
                            { x: 1e6, y: 1.2e9 },
                            { x: 5e6, y: 3.1e9 },
                            { x: 9e6, y: 4e9 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        expect(labels(el)).toContain('4B');
        expect(labels(el)).toEqual(
            expect.arrayContaining(['0', '2M', '4M', '6M', '8M', '10M']),
        );
        figure(el).focus();
        await el.updateComplete;
        expect(tooltipOf(el).items.map((r) => r.value)).toEqual([
            '1,000,000',
            '1,200,000,000',
        ]);
    });

    it('writes each axis in its own format, over value-format', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                show-table
                x-format='{"useGrouping":false}'
                y-format='{"style":"percent"}'
                value-format='{"style":"currency","currency":"EUR"}'
                .series=${[
                    {
                        label: 'Share',
                        data: [
                            { x: 1990, y: 0.3 },
                            { x: 2020, y: 0.5 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        expect(labels(el)).toContain('1990');
        expect(labels(el)).toContain('2020');
        expect(labels(el)).toContain('50%');
        const cells = [
            ...(el.shadowRoot?.querySelectorAll('tbody td') ?? []),
        ].map((c) => c.textContent?.trim());
        expect(cells).toEqual(['1990', '30%', '2020', '50%']);
    });
});

describe('hmi-scatter-plot points', () => {
    it('takes its default radius from the base', async () => {
        const el = await fixture(
            html`<div style="--hmi-base: 10px"><hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot></div>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(all(el, 'point')[0]?.getAttribute('r')).toBe('5');
    });

    it('draws the series in shapes in turn with shapes, each the circle’s area, in the legend’s keys too', async () => {
        const series = ['A', 'B', 'C', 'D'].map((label, i) => ({
            label,
            data: [{ x: i, y: i }],
        }));
        const el = await fixture(
            html`<hmi-scatter-plot
                legend
                shapes
                .series=${[...series.slice(0, 3), { ...series[3], shape: 'star' }]}
            ></hmi-scatter-plot>`,
        );
        const points = all(el, 'point');
        expect(points.map((p) => p.dataset.shape)).toEqual([
            'circle',
            'square',
            'triangle',
            'star',
        ]);
        // The square has the circle's area, πr².
        const box = (points[1] as SVGGraphicsElement).getBBox();
        expect(box.width * box.height).toBeCloseTo(Math.PI * 16, 0);
        const legend = el.shadowRoot?.querySelector('hmi-legend') as HmiLegend;
        await legend.updateComplete;
        expect(
            [
                ...(legend.shadowRoot?.querySelectorAll<HTMLElement>(
                    '[part~="swatch"]',
                ) ?? []),
            ].map((k) => [k.dataset.shape, !!k.querySelector('svg path')]),
        ).toEqual([
            ['circle', true],
            ['square', true],
            ['triangle', true],
            ['star', true],
        ]);
        // Without shapes, every point is a circle.
        el.shapes = false;
        await el.updateComplete;
        expect(all(el, 'point').map((p) => p.dataset.shape)).toEqual([
            'circle',
            'circle',
            'circle',
            'star',
        ]);
    });

    it('names a point by its label, after its series, in the tooltip and the table', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                show-table
                .series=${[
                    {
                        label: 'Europe',
                        data: [
                            { x: 1, y: 2, label: 'Germany' },
                            { x: 3, y: 4 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        expect(
            [...(el.shadowRoot?.querySelectorAll('tbody th') ?? [])].map((t) =>
                t.textContent?.trim(),
            ),
        ).toEqual(['Europe, Germany', 'Europe']);
        figure(el).focus();
        await el.updateComplete;
        expect(tooltipOf(el).heading).toBe('Europe, Germany');
        expect(readout(el)).toBe('Europe, Germany: x 1, y 2');
    });

    it('makes the points of a series on the same spot one stop, which counts them', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                .series=${[
                    {
                        label: 'Visits',
                        data: [
                            ...Array.from({ length: 5 }, () => ({
                                x: 3,
                                y: 5,
                            })),
                            { x: 6, y: 8 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        expect(all(el, 'point')).toHaveLength(6);
        figure(el).focus();
        await el.updateComplete;
        expect(readout(el)).toBe('Visits: x 3, y 5, Points here 5');
        await userEvent.keyboard('{ArrowRight}');
        await el.updateComplete;
        expect(readout(el)).toBe('Visits: x 6, y 8');
        el.countLabel = 'Here';
        await userEvent.keyboard('{ArrowLeft}');
        await el.updateComplete;
        expect(readout(el)).toBe('Visits: x 3, y 5, Here 5');
    });
});

describe('hmi-scatter-plot axes', () => {
    it('draws x-label and y-label as axis titles, naming the values in the tooltip, the readout and the table', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                show-table
                x-label="Height"
                y-label="Weight"
                .series=${SERIES}
            ></hmi-scatter-plot>`,
        );
        const titles = all(el, 'axis-title');
        expect(titles.map((t) => t.textContent?.trim())).toEqual([
            'Height',
            'Weight',
        ]);
        expect(titles[1]?.getAttribute('transform')).toBe('rotate(-90)');
        // The titles take room beside the axes: the plot starts further in.
        const first = all(el, 'point')[0];
        expect(num(first, 'cx')).toBeGreaterThan(44);
        expect(num(first, 'cy')).toBeLessThan(232);
        expect(
            [...(el.shadowRoot?.querySelectorAll('thead th') ?? [])].map((t) =>
                t.textContent?.trim(),
            ),
        ).toEqual(['Height', 'Weight']);
        figure(el).focus();
        await el.updateComplete;
        expect(tooltipOf(el).items.map((r) => r.label)).toEqual([
            'Height',
            'Weight',
        ]);
        expect(readout(el)).toBe('A: Height 0, Weight 0');
    });

    it('draws no axis title without x-label and y-label', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot .series=${SERIES}></hmi-scatter-plot>`,
        );
        expect(all(el, 'axis-title')).toHaveLength(0);
    });
});

describe('hmi-scatter-plot keyboard', () => {
    it('moves Down and Up to the nearest point of the next series on screen, not the same place in its data', async () => {
        const el = await fixture(
            html`<hmi-scatter-plot
                width="400"
                height="400"
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 0, y: 0 },
                            { x: 50, y: 50 },
                        ],
                    },
                    {
                        label: 'B',
                        data: [
                            { x: 100, y: 100 },
                            { x: 0, y: 100 },
                            { x: 52, y: 48 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        );
        figure(el).focus();
        await userEvent.keyboard('{ArrowRight}{ArrowDown}');
        await el.updateComplete;
        expect(readout(el)).toBe('B: x 52, y 48');
        await userEvent.keyboard('{ArrowUp}');
        await el.updateComplete;
        expect(readout(el)).toBe('A: x 50, y 50');
    });
});
