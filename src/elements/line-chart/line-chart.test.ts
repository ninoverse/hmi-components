import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import './line-chart.js';
import type { HmiLineChart, LineChartSeries } from './line-chart.js';
import { LineChart } from './line-chart.react.js';

const SERIES: LineChartSeries[] = [
    { label: 'Revenue', data: [0, 50, 100], color: 'rgb(255, 0, 0)' },
    { label: 'Costs', data: [20, 40, 60] },
];
const LABELS = ['Jan', 'Feb', 'Mar'];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-line-chart') as HmiLineChart;
    await el.updateComplete;
    return el;
}

const all = (el: HmiLineChart, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGElement>(`[part~="${name}"]`) ?? [],
    );

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-line-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-line-chart')).toBeDefined();
    });

    it('renders nothing without series, or with only empty ones', async () => {
        const none = await fixture(html`<hmi-line-chart></hmi-line-chart>`);
        expect(none.shadowRoot?.querySelector('svg')).toBeNull();
        const empty = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'A', data: [] }]}></hmi-line-chart>`,
        );
        expect(empty.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes series and labels as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-line-chart
                series='[{"name":"A","data":[1,2]}]'
                labels='["a","b"]'
            ></hmi-line-chart>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-line-chart .series=${SERIES} .labels=${LABELS}></hmi-line-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Line chart, 2 series, Jan to Mar',
        );
        expect(svg.getAttribute('width')).toBe('520');
        expect(svg.getAttribute('height')).toBe('260');
        expect(svg.getAttribute('viewBox')).toBe('0 0 520 260');
    });

    it('names the image from label and takes a size', async () => {
        const el = await fixture(
            html`<hmi-line-chart
                label="Monthly revenue"
                width="300"
                height="200"
                .series=${SERIES}
            ></hmi-line-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Monthly revenue');
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 200');
    });

    it('draws a polyline per series through the scaled points', async () => {
        const el = await fixture(
            html`<hmi-line-chart .series=${SERIES} .labels=${LABELS}></hmi-line-chart>`,
        );
        const lines = all(el, 'line');
        expect(lines).toHaveLength(2);
        // Plot area: left 44, right 12, top 12, bottom 28 of 520 x 260.
        // x spans 44..508 over 3 points; y spans 232..12 for 0..100.
        expect(lines[0]?.getAttribute('d')).toBe('M44,232 L276,122 L508,12');
    });

    it('paints each series from its colour, defaulting to the chart colour of its place', async () => {
        const el = await fixture(
            html`<hmi-line-chart
                style="--chart-2: rgb(1, 2, 3)"
                .series=${SERIES}
            ></hmi-line-chart>`,
        );
        const lines = all(el, 'line');
        expect(getComputedStyle(lines[0] as Element).stroke).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(lines[1] as Element).stroke).toBe(
            'rgb(1, 2, 3)',
        );
    });

    it('draws horizontal grid lines only, one more than yTicks', async () => {
        const el = await fixture(
            html`<hmi-line-chart y-ticks="5" .series=${SERIES}></hmi-line-chart>`,
        );
        const lines = all(el, 'grid-line');
        expect(lines).toHaveLength(6);
        expect(
            lines.every((l) => l.getAttribute('y1') === l.getAttribute('y2')),
        ).toBe(true);
    });

    it('labels the y axis from the range, and the x axis from labels', async () => {
        const el = await fixture(
            html`<hmi-line-chart .series=${SERIES} .labels=${LABELS}></hmi-line-chart>`,
        );
        const labels = all(el, 'axis-label').map((l) => l.textContent?.trim());
        expect(labels).toEqual([
            '0',
            '20',
            '40',
            '60',
            '80',
            '100',
            'Jan',
            'Feb',
            'Mar',
        ]);
    });

    it('takes the range from min and max', async () => {
        const el = await fixture(
            html`<hmi-line-chart min="0" max="200" y-ticks="2" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(all(el, 'axis-label').map((l) => l.textContent?.trim())).toEqual(
            ['0', '100', '200'],
        );
    });

    it('draws dots only with show-dots', async () => {
        const plain = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        expect(all(plain, 'dot')).toHaveLength(0);
        const dotted = await fixture(
            html`<hmi-line-chart show-dots .series=${SERIES}></hmi-line-chart>`,
        );
        const dots = all(dotted, 'dot');
        expect(dots).toHaveLength(6);
        expect(dots[0]?.getAttribute('r')).toBe('3');
        expect(dots[0]?.getAttribute('cx')).toBe('44');
        expect(getComputedStyle(dots[0] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
    });

    it('centres a single point', async () => {
        const el = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'A', data: [10] }]}></hmi-line-chart>`,
        );
        expect(all(el, 'line')[0]?.getAttribute('d')).toMatch(/^M276,/);
    });

    it('updates when the series change', async () => {
        const el = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        el.series = [{ label: 'A', data: [1, 2] }];
        await el.updateComplete;
        expect(all(el, 'line')).toHaveLength(1);
    });

    it('places values that carry their category, the categories following labels', async () => {
        const el = await fixture(
            html`<hmi-line-chart
                .labels=${['Jan', 'Feb']}
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { label: 'Feb', value: 20 },
                            { label: 'Jan', value: 10 },
                        ],
                    },
                    { label: 'B', data: [{ label: 'Mar', value: 5 }] },
                ]}
            ></hmi-line-chart>`,
        );
        const xLabels = all(el, 'axis-label')
            .filter((l) => l.getAttribute('text-anchor') === 'middle')
            .map((l) => l.textContent?.trim());
        expect(xLabels).toEqual(['Jan', 'Feb', 'Mar']);
        const [a, b] = all(el, 'line').map((l) => l.getAttribute('d') ?? '');
        // A runs over Jan and Feb; B is a single point, at Mar.
        expect(a?.split(' ')).toHaveLength(2);
        expect(b).toMatch(/^M508,/);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Line chart, 2 series, Jan to Mar',
        );
    });

    it('spans a narrow container at its own height before it measures', async () => {
        const host = document.createElement('div');
        host.style.width = '260px';
        document.body.append(host);
        render(html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`, host);
        const el = host.querySelector('hmi-line-chart') as HmiLineChart;
        await el.updateComplete;
        const rect = (all(el, 'base')[0] as SVGElement).getBoundingClientRect();
        expect(rect.width).toBe(260);
        expect(rect.height).toBe(260);
    });
});

describe('LineChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(LineChart, {
                    series: SERIES,
                    labels: LABELS,
                    label: 'Revenue',
                    showDots: true,
                    yTicks: 2,
                }),
            );
        });
        const el = host.querySelector('hmi-line-chart') as HmiLineChart;
        await el.updateComplete;
        expect(el.showDots).toBe(true);
        expect(figure(el).getAttribute('aria-label')).toBe('Revenue');
        expect(all(el, 'dot')).toHaveLength(6);
        await act(async () => root.unmount());
    });
});

// The first update writes in the server's language; the page's follows it.
const settled = async (
    el: HTMLElement & { updateComplete: Promise<boolean> },
) => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
};

describe('hmi-line-chart scales and numbers', () => {
    const texts = (el: HmiLineChart) =>
        all(el, 'axis-label').map((l) => l.textContent?.trim());

    it('writes the tick labels in the language of the nearest lang', async () => {
        const el = await fixture(
            html`<div lang="de"><hmi-line-chart zero .series=${[{ label: 'A', data: [0, 1_500, 3_000] }]}></hmi-line-chart></div>`,
        );
        await settled(el);
        expect(texts(el)).toEqual(['0', '1.000', '2.000', '3.000']);
    });

    it('writes them in locale over the page language', async () => {
        const el = await fixture(
            html`<div lang="en"><hmi-line-chart locale="de" zero .series=${[{ label: 'A', data: [0, 1_500, 3_000] }]}></hmi-line-chart></div>`,
        );
        await settled(el);
        expect(texts(el)).toEqual(['0', '1.000', '2.000', '3.000']);
    });

    it('writes them with value-format, at the decimals the step needs', async () => {
        const el = await fixture(
            html`<hmi-line-chart value-format='{"style":"percent"}' .series=${[{ label: 'A', data: [0, 0.37] }]}></hmi-line-chart>`,
        );
        expect(texts(el)).toEqual(['0%', '10%', '20%', '30%', '40%']);
        const fine = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'A', data: [0, 0.3] }]}></hmi-line-chart>`,
        );
        expect(texts(fine)).toEqual(['0.0', '0.1', '0.2', '0.3']);
    });

    it('makes room for long tick labels inside the chart', async () => {
        const el = await fixture(
            html`<hmi-line-chart value-format='{"notation":"standard"}' .series=${[{ label: 'A', data: [0, 1_234_567] }]}></hmi-line-chart>`,
        );
        const labels = all(el, 'axis-label') as SVGTextElement[];
        expect(labels.map((l) => l.textContent?.trim())).toContain('1,500,000');
        for (const label of labels)
            expect(label.getBBox().x).toBeGreaterThanOrEqual(0);
    });

    it('leaves a gap for a null or NaN value, and starts the line again after it', async () => {
        const el = await fixture(
            html`<hmi-line-chart show-dots .series=${[{ label: 'A', data: [10, Number.NaN, 30, null, 50, 60] }]}></hmi-line-chart>`,
        );
        const d = all(el, 'line')[0]?.getAttribute('d') ?? '';
        expect(d).not.toContain('NaN');
        expect(d.match(/M/g)).toHaveLength(3);
        expect(all(el, 'dot')).toHaveLength(4);
    });

    it('cuts the marks past max at the plot edge', async () => {
        const el = await fixture(
            html`<hmi-line-chart max="20" .series=${[{ label: 'A', data: [10, 40] }]}></hmi-line-chart>`,
        );
        const line = all(el, 'line')[0] as SVGElement;
        const clip = line.closest('[clip-path]')?.getAttribute('clip-path');
        expect(clip).toBe('url(#plot)');
        const rect = el.shadowRoot?.querySelector('clipPath#plot rect');
        expect(Number(rect?.getAttribute('y'))).toBeGreaterThanOrEqual(0);
    });

    it('draws no NaN with y-ticks="0"', async () => {
        const el = await fixture(
            html`<hmi-line-chart y-ticks="0" .series=${SERIES}></hmi-line-chart>`,
        );
        const ys = all(el, 'grid-line').map((l) =>
            Number(l.getAttribute('y1')),
        );
        expect(ys.length).toBeGreaterThan(1);
        expect(ys.every(Number.isFinite)).toBe(true);
    });
});

describe('hmi-line-chart review fixes', () => {
    const ticks = (el: HmiLineChart) =>
        (all(el, 'axis-label') as SVGTextElement[])
            .filter((t) => t.getAttribute('text-anchor') === 'end')
            .map((t) => t.textContent?.trim());

    it('draws a value with no value beside it as a dot', async () => {
        const one = await fixture(
            html`<hmi-line-chart .labels=${['Jan']} .series=${[{ label: 'A', data: [32] }]}></hmi-line-chart>`,
        );
        expect(all(one, 'dot')).toHaveLength(1);
        const gaps = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'A', data: [5, null, 7, null, null, 4, 6] }]}></hmi-line-chart>`,
        );
        // The 5 and the 7 stand alone; the 4 and the 6 have their line.
        const dots = all(gaps, 'dot');
        expect(dots).toHaveLength(2);
        const line = all(gaps, 'line')[0]?.getAttribute('d') ?? '';
        const xs = line.match(/M([\d.]+)/g)?.map((m) => Number(m.slice(1)));
        expect(dots.map((d) => Number(d.getAttribute('cx')))).toEqual(
            xs?.slice(0, 2),
        );
    });

    it('draws show-dots only where the points stand 12px apart', async () => {
        const dense = await fixture(
            html`<hmi-line-chart show-dots width="520" .series=${[{ label: 'A', data: Array.from({ length: 400 }, (_, i) => i % 7) }]}></hmi-line-chart>`,
        );
        expect(all(dense, 'dot')).toHaveLength(0);
        const sparse = await fixture(
            html`<hmi-line-chart show-dots width="520" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(all(sparse, 'dot')).toHaveLength(6);
    });

    it('fits the value axis to the data, and takes zero in with zero', async () => {
        const data = [{ label: 'Index', data: [985, 1002, 996, 1018] }];
        const fitted = await fixture(
            html`<hmi-line-chart .series=${data}></hmi-line-chart>`,
        );
        expect(ticks(fitted)).toEqual([
            '980',
            '990',
            '1,000',
            '1,010',
            '1,020',
        ]);
        const zero = await fixture(
            html`<hmi-line-chart zero .series=${data}></hmi-line-chart>`,
        );
        expect(ticks(zero)[0]).toBe('0');
        const negative = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'T', data: [-12, -3] }]}></hmi-line-chart>`,
        );
        expect(ticks(negative).at(-1)).not.toBe('0');
    });

    it('keeps the axis of every series when every series is hidden', async () => {
        const shown = await fixture(
            html`<hmi-line-chart legend .series=${SERIES}></hmi-line-chart>`,
        );
        const hidden = await fixture(
            html`<hmi-line-chart legend .hiddenSeries=${[0, 1]} .series=${SERIES}></hmi-line-chart>`,
        );
        expect(all(hidden, 'line')).toHaveLength(0);
        expect(ticks(hidden)).toEqual(ticks(shown));
    });

    it('keeps the y-axis labels left of the plot right to left', async () => {
        const el = await fixture(
            html`<div dir="rtl"><hmi-line-chart .series=${[{ label: 'A', data: [120_000, 600_000] }]}></hmi-line-chart></div>`,
        );
        const plot = (
            all(el, 'grid-line')[0] as SVGElement
        ).getBoundingClientRect();
        const labels = (all(el, 'axis-label') as SVGTextElement[]).filter(
            (t) => t.getAttribute('text-anchor') === 'end',
        );
        expect(labels.length).toBeGreaterThan(0);
        for (const label of labels)
            expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
                plot.left,
            );
    });

    it('centres the legend under a chart of a set width', async () => {
        const el = await fixture(
            html`<div style="width: 900px"><hmi-line-chart legend width="520" .series=${SERIES}></hmi-line-chart></div>`,
        );
        const svg = (all(el, 'base')[0] as SVGElement).getBoundingClientRect();
        const legend = (
            all(el, 'legend')[0] as Element
        ).getBoundingClientRect();
        expect(legend.left + legend.width / 2).toBeCloseTo(
            svg.left + svg.width / 2,
            0,
        );
    });

    it('writes the tick labels in the body font, with digits of one width, at 1.5 base units', async () => {
        const el = await fixture(
            html`<hmi-line-chart style="--font-default: monospace" .series=${SERIES}></hmi-line-chart>`,
        );
        const style = getComputedStyle(all(el, 'axis-label')[0] as SVGElement);
        expect(style.fontFamily).toBe('monospace');
        expect(style.fontVariantNumeric).toBe('tabular-nums');
        expect(style.fontSize).toBe('12px');
    });

    it('writes ticks from 10,000 on in compact form, the tooltip and the table in full', async () => {
        const el = await fixture(
            html`<hmi-line-chart .labels=${['Jan', 'Feb']} .series=${[{ label: 'Bytes', data: [1_200_000_000, 4_000_000_000] }]}></hmi-line-chart>`,
        );
        expect(ticks(el)).toEqual(['1B', '2B', '3B', '4B']);
        const cells = Array.from(
            el.shadowRoot?.querySelectorAll('tbody td') ?? [],
        ).map((c) => c.textContent?.trim());
        expect(cells).toEqual(['1,200,000,000', '4,000,000,000']);
        const fine = await fixture(
            html`<hmi-line-chart .series=${[{ label: 'A', data: [10_000, 12_000] }]}></hmi-line-chart>`,
        );
        expect(ticks(fine)).toEqual(['10K', '10.5K', '11K', '11.5K', '12K']);
    });

    it('reads the series the reader is on first, and marks its row in the tooltip', async () => {
        const el = await fixture(
            html`<hmi-line-chart .labels=${LABELS} .series=${SERIES}></hmi-line-chart>`,
        );
        figure(el).focus();
        await el.updateComplete;
        const said = () =>
            el.shadowRoot?.querySelector('[aria-live]')?.textContent ?? '';
        const rows = () =>
            (
                el.shadowRoot?.querySelector(
                    '[part~="tooltip"]',
                ) as HTMLElement & {
                    items: { label: string; current?: boolean }[];
                }
            ).items;
        expect(said()).toBe('Revenue, Jan: 0, Costs 20');
        expect(rows()[0]).toMatchObject({ label: 'Revenue', current: true });
        await userEvent.keyboard('{ArrowDown}');
        await el.updateComplete;
        expect(said()).toBe('Costs, Jan: 20, Revenue 0');
        expect(rows()[0]).toMatchObject({ label: 'Costs', current: true });
        expect(rows()[1]?.current).toBeUndefined();
    });

    it('draws a series in its dash pattern, and the legend and tooltip keys with it', async () => {
        const el = await fixture(
            html`<hmi-line-chart legend .labels=${LABELS} .series=${[
                SERIES[0],
                { ...SERIES[1], dash: 'dashed' },
            ]}></hmi-line-chart>`,
        );
        const lines = all(el, 'line');
        expect(lines[0]?.getAttribute('stroke-dasharray')).toBeNull();
        expect(lines[1]?.getAttribute('stroke-dasharray')).toBe('6 5');
        const legend = all(el, 'legend')[0] as unknown as {
            items: { dash?: string }[];
        };
        expect(legend.items.map((i) => i.dash)).toEqual(['solid', 'dashed']);
        figure(el).focus();
        await el.updateComplete;
        const tip = el.shadowRoot?.querySelector(
            '[part~="tooltip"]',
        ) as HTMLElement & {
            items: { dash?: string }[];
        };
        expect(tip.items.map((i) => i.dash)).toEqual(['solid', 'dashed']);
    });

    it('hands out the patterns in turn with patterns, never the same colour and pattern twice', async () => {
        const series = Array.from({ length: 10 }, (_, i) => ({
            label: `S${i + 1}`,
            data: [i, i + 1],
        }));
        const el = await fixture(
            html`<hmi-line-chart patterns .series=${series}></hmi-line-chart>`,
        );
        const dashes = all(el, 'line').map((l) =>
            l.getAttribute('stroke-dasharray'),
        );
        expect(dashes.slice(0, 4)).toEqual([null, '6 5', '0 4', '8 4 0 4']);
        // Series 9 and 10 take the colours of 1 and 2, with another pattern.
        expect(dashes[8]).not.toBe(dashes[0]);
        expect(dashes[9]).not.toBe(dashes[1]);
    });
});
