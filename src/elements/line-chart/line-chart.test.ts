import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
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
            html`<div lang="it"><hmi-line-chart .series=${[{ label: 'A', data: [0, 15_000, 30_000] }]}></hmi-line-chart></div>`,
        );
        await settled(el);
        expect(texts(el)).toEqual(['0', '10.000', '20.000', '30.000']);
    });

    it('writes them in locale over the page language', async () => {
        const el = await fixture(
            html`<div lang="en"><hmi-line-chart locale="it" .series=${[{ label: 'A', data: [0, 15_000, 30_000] }]}></hmi-line-chart></div>`,
        );
        await settled(el);
        expect(texts(el)).toEqual(['0', '10.000', '20.000', '30.000']);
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
            html`<hmi-line-chart .series=${[{ label: 'A', data: [0, 1_234_567] }]}></hmi-line-chart>`,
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
