import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import './area-chart.js';
import type { AreaChartSeries, HmiAreaChart } from './area-chart.js';
import { AreaChart } from './area-chart.react.js';

const SERIES: AreaChartSeries[] = [
    { label: 'Pro', data: [0, 50, 100], color: 'rgb(255, 0, 0)' },
    { label: 'Free', data: [20, 40, 60] },
];
const LABELS = ['Jan', 'Feb', 'Mar'];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-area-chart') as HmiAreaChart;
    await el.updateComplete;
    return el;
}

const all = (el: HmiAreaChart, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGElement>(`[part~="${name}"]`) ?? [],
    );

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-area-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-area-chart')).toBeDefined();
    });

    it('renders nothing without series, or with only empty ones', async () => {
        const none = await fixture(html`<hmi-area-chart></hmi-area-chart>`);
        expect(none.shadowRoot?.querySelector('svg')).toBeNull();
        const empty = await fixture(
            html`<hmi-area-chart .series=${[{ label: 'A', data: [] }]}></hmi-area-chart>`,
        );
        expect(empty.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes series and labels as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-area-chart
                series='[{"name":"A","data":[1,2]}]'
                labels='["a","b"]'
            ></hmi-area-chart>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${SERIES} .labels=${LABELS}></hmi-area-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Area chart, 2 series, Jan to Mar',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 520 260');
    });

    it('names the image from label and takes a size', async () => {
        const el = await fixture(
            html`<hmi-area-chart
                label="Active users"
                width="300"
                height="200"
                .series=${SERIES}
            ></hmi-area-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Active users');
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 200');
    });

    it('draws a line and a fill per series, the fill closed down to the zero line', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${SERIES} .labels=${LABELS}></hmi-area-chart>`,
        );
        expect(all(el, 'line')).toHaveLength(2);
        expect(all(el, 'area')).toHaveLength(2);
        expect(all(el, 'line')[0]?.getAttribute('d')).toBe(
            'M44,232 L276,122 L508,12',
        );
        expect(all(el, 'area')[0]?.getAttribute('d')).toBe(
            'M44,232 L276,122 L508,12 L508,232 L44,232 Z',
        );
    });

    it('closes the fill at the bottom of the range when it is above zero', async () => {
        const el = await fixture(
            html`<hmi-area-chart
                min="50"
                max="100"
                .series=${[{ label: 'A', data: [60, 80] }]}
            ></hmi-area-chart>`,
        );
        expect(all(el, 'area')[0]?.getAttribute('d')).toMatch(
            /L508,232 L44,232 Z$/,
        );
    });

    it('paints the line and the fill from the series colour, the fill faint', async () => {
        const el = await fixture(
            html`<hmi-area-chart
                style="--chart-2: rgb(1, 2, 3)"
                .series=${SERIES}
            ></hmi-area-chart>`,
        );
        expect(getComputedStyle(all(el, 'line')[0] as Element).stroke).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(all(el, 'area')[0] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(all(el, 'area')[1] as Element).fill).toBe(
            'rgb(1, 2, 3)',
        );
        expect(
            Number(getComputedStyle(all(el, 'area')[0] as Element).opacity),
        ).toBeCloseTo(0.18);
    });

    it('draws a horizontal grid line at each y tick, and no vertical ones', async () => {
        const el = await fixture(
            html`<hmi-area-chart y-ticks="3" .series=${SERIES}></hmi-area-chart>`,
        );
        // 0 to 100 in about 3 bands is 0, 50 and 100.
        const lines = all(el, 'grid-line');
        expect(lines).toHaveLength(3);
        expect(
            lines.every((l) => l.getAttribute('y1') === l.getAttribute('y2')),
        ).toBe(true);
    });

    it('labels the y axis from the range, and the x axis from labels', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${SERIES} .labels=${LABELS}></hmi-area-chart>`,
        );
        expect(all(el, 'axis-label').map((l) => l.textContent?.trim())).toEqual(
            ['0', '20', '40', '60', '80', '100', 'Jan', 'Feb', 'Mar'],
        );
    });

    it('updates when the series change', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${SERIES}></hmi-area-chart>`,
        );
        el.series = [{ label: 'A', data: [1, 2] }];
        await el.updateComplete;
        expect(all(el, 'area')).toHaveLength(1);
    });
});

describe('AreaChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(AreaChart, {
                    series: SERIES,
                    labels: LABELS,
                    label: 'Active users',
                    yTicks: 2,
                }),
            );
        });
        const el = host.querySelector('hmi-area-chart') as HmiAreaChart;
        await el.updateComplete;
        expect(el.yTicks).toBe(2);
        expect(figure(el).getAttribute('aria-label')).toBe('Active users');
        expect(all(el, 'grid-line')).toHaveLength(3);
        await act(async () => root.unmount());
    });
});

describe('hmi-area-chart scales', () => {
    const ys = (d: string | null | undefined) =>
        [...(d ?? '').matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m) =>
            Number(m[2]),
        );

    it('keeps an all-negative area inside the plot, filled up to zero at its top', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${[{ label: 'A', data: [-40, -5, -20] }]}></hmi-area-chart>`,
        );
        const y = ys(all(el, 'area')[0]?.getAttribute('d'));
        expect(Math.min(...y)).toBeCloseTo(12, 6);
        expect(Math.max(...y)).toBeLessThanOrEqual(232);
    });

    it('closes an area for each run between gaps', async () => {
        const el = await fixture(
            html`<hmi-area-chart .series=${[{ label: 'A', data: [10, 20, null, 30, 40] }]}></hmi-area-chart>`,
        );
        const d = all(el, 'area')[0]?.getAttribute('d') ?? '';
        expect(d).not.toContain('NaN');
        expect(d.match(/Z/g)).toHaveLength(2);
        expect(all(el, 'line')[0]?.getAttribute('d')?.match(/M/g)).toHaveLength(
            2,
        );
    });
});

describe('hmi-area-chart overlap, patterns and stacks', () => {
    /** The y of each vertex of a path, in order. */
    const ys = (d: string | null | undefined) =>
        [...(d ?? '').matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m) =>
            Number(m[2]),
        );
    const tip = (el: HmiAreaChart) =>
        el.shadowRoot?.querySelector('[part~="tooltip"]') as HTMLElement & {
            items: { label: string; value: string; dash?: string }[];
        };
    const legend = (el: HmiAreaChart) =>
        all(el, 'legend')[0] as unknown as {
            items: { marker?: string; dash?: string }[];
        };

    it('draws a value with no value beside it as a dot', async () => {
        const one = await fixture(
            html`<hmi-area-chart .labels=${['Jan']} .series=${[{ label: 'A', data: [32] }]}></hmi-area-chart>`,
        );
        expect(all(one, 'dot')).toHaveLength(1);
        const gaps = await fixture(
            html`<hmi-area-chart .series=${[{ label: 'A', data: [5, null, 7, null, null, 4, 6] }]}></hmi-area-chart>`,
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

    it('draws every line over every fill', async () => {
        const el = await fixture(
            html`<hmi-area-chart .labels=${LABELS} .series=${SERIES}></hmi-area-chart>`,
        );
        const parts = Array.from(
            el.shadowRoot?.querySelectorAll('[part~="area"], [part~="line"]') ??
                [],
            (p) => p.getAttribute('part'),
        );
        expect(parts).toEqual(['area', 'area', 'line', 'line']);
    });

    it('fades each fill as more series overlap, so where all overlap the tint stays at 40%', async () => {
        const opacity = (el: HmiAreaChart) =>
            Number(getComputedStyle(all(el, 'area')[0] as Element).opacity);
        const two = await fixture(
            html`<hmi-area-chart .labels=${LABELS} .series=${SERIES}></hmi-area-chart>`,
        );
        expect(opacity(two)).toBeCloseTo(0.18, 5);
        const ten = await fixture(
            html`<hmi-area-chart .labels=${LABELS} .series=${Array.from(
                { length: 10 },
                (_, i) => ({ label: `S${i + 1}`, data: [i, i + 1, i + 2] }),
            )}></hmi-area-chart>`,
        );
        const each = opacity(ten);
        expect(each).toBeLessThan(0.18);
        expect(1 - (1 - each) ** 10).toBeCloseTo(0.4, 2);
    });

    it('draws a series in its dash pattern, and the legend and tooltip keys as lines with it', async () => {
        const el = await fixture(
            html`<hmi-area-chart legend .labels=${LABELS} .series=${[
                SERIES[0],
                { ...SERIES[1], dash: 'dashed' },
            ]}></hmi-area-chart>`,
        );
        const lines = all(el, 'line');
        expect(lines[0]?.getAttribute('stroke-dasharray')).toBeNull();
        expect(lines[1]?.getAttribute('stroke-dasharray')).toBe('6 5');
        expect(legend(el).items.map((i) => [i.marker, i.dash])).toEqual([
            ['line', 'solid'],
            ['line', 'dashed'],
        ]);
        figure(el).focus();
        await el.updateComplete;
        expect(tip(el).items.map((i) => i.dash)).toEqual(['solid', 'dashed']);
    });

    it('keeps square keys while no series has a pattern, and hands patterns out in turn with patterns', async () => {
        const plain = await fixture(
            html`<hmi-area-chart legend .labels=${LABELS} .series=${SERIES}></hmi-area-chart>`,
        );
        expect(legend(plain).items.map((i) => i.marker)).toEqual([
            undefined,
            undefined,
        ]);
        const el = await fixture(
            html`<hmi-area-chart patterns .series=${Array.from(
                { length: 4 },
                (_, i) => ({ label: `S${i + 1}`, data: [i, i + 1] }),
            )}></hmi-area-chart>`,
        );
        expect(
            all(el, 'line').map((l) => l.getAttribute('stroke-dasharray')),
        ).toEqual([null, '6 5', '0 4', '8 4 0 4']);
    });

    it('stacks each series on those before it with stack="normal", the range following the totals', async () => {
        const el = await fixture(
            html`<hmi-area-chart stack="normal" .labels=${LABELS} .series=${[
                { label: 'A', data: [10, 20, 30] },
                { label: 'B', data: [5, 5, 50] },
            ]}></hmi-area-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Stacked area chart, 2 series, Jan to Mar',
        );
        const ticks = (all(el, 'axis-label') as SVGTextElement[])
            .filter((t) => t.getAttribute('text-anchor') === 'end')
            .map((t) => Number(t.textContent));
        expect(Math.max(...ticks)).toBeGreaterThanOrEqual(80);
        const [a, b] = all(el, 'line').map((l) => ys(l.getAttribute('d')));
        const [bandB] = all(el, 'area').slice(1);
        // B's line is at A + B; its band closes back along A's line.
        expect(b?.[2]).toBeLessThan(a?.[2] ?? 0);
        expect(ys(bandB?.getAttribute('d')).slice(3).reverse()).toEqual(a);
        // A gap adds nothing: the band below is a single fill per run.
        expect(all(el, 'area')[0]?.getAttribute('d')?.match(/Z/g)).toHaveLength(
            1,
        );
    });

    it('gives each series its own value in the tooltip and the readout, then the total', async () => {
        const el = await fixture(
            html`<hmi-area-chart stack="normal" .labels=${LABELS} .series=${[
                { label: 'A', data: [10, 20, 30] },
                { label: 'B', data: [5, null, 50] },
            ]}></hmi-area-chart>`,
        );
        figure(el).focus();
        await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}');
        await el.updateComplete;
        expect(tip(el).items.map((i) => `${i.label} ${i.value}`)).toEqual([
            'B 50',
            'A 30',
            'Total 80',
        ]);
        expect(
            el.shadowRoot?.querySelector('[aria-live]')?.textContent?.trim(),
        ).toBe('B, Mar: 50, A 30, Total 80');
        // The table keeps the values as given.
        expect(
            Array.from(el.shadowRoot?.querySelectorAll('tbody tr') ?? [], (r) =>
                Array.from(r.children, (c) => c.textContent?.trim()),
            ),
        ).toEqual([
            ['Jan', '10', '5'],
            ['Feb', '20', ''],
            ['Mar', '30', '50'],
        ]);
    });

    it('shows each series as its share with stack="percent", the top of the pile at 100%', async () => {
        const el = await fixture(
            html`<hmi-area-chart stack="percent" total-label="Sum" .labels=${LABELS} .series=${[
                { label: 'A', data: [10, 20, 30] },
                { label: 'B', data: [30, 20, 10] },
            ]}></hmi-area-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            '100% stacked area chart, 2 series, Jan to Mar',
        );
        const ticks = (all(el, 'axis-label') as SVGTextElement[])
            .filter((t) => t.getAttribute('text-anchor') === 'end')
            .map((t) => t.textContent);
        expect(ticks.at(-1)).toBe('100%');
        const [a, b] = all(el, 'line').map((l) => ys(l.getAttribute('d')));
        // The top of the pile is the plot's top; A is a quarter, a half and three quarters.
        expect(b).toEqual([12, 12, 12]);
        expect(a?.[1]).toBeCloseTo((12 + 232) / 2, 6);
        figure(el).focus();
        await el.updateComplete;
        expect(tip(el).items.at(-1)).toMatchObject({
            label: 'Sum',
            value: '40',
        });
    });

    it('overlaps the series for a stack it does not know', async () => {
        const el = await fixture(
            html`<hmi-area-chart stack="sideways" .labels=${LABELS} .series=${SERIES}></hmi-area-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toMatch(/^Area chart/);
        const [a, b] = all(el, 'area').map((p) => ys(p.getAttribute('d')));
        // Both fills close down to the same base.
        expect(a?.at(-1)).toBe(b?.at(-1));
    });
});
