import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { HmiChartTooltip } from '../chart-tooltip/chart-tooltip.js';
import type { HmiLegend } from '../legend/legend.js';
import './bar-chart.js';
import type { BarChartSeries, HmiBarChart } from './bar-chart.js';
import { BarChart } from './bar-chart.react.js';

const SERIES: BarChartSeries[] = [
    { label: 'A', data: [100, 50], color: 'rgb(255, 0, 0)' },
    { label: 'B', data: [25, 75] },
];
const LABELS = ['Q1', 'Q2'];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-bar-chart') as HmiBarChart;
    await el.updateComplete;
    return el;
}

const all = (el: HmiBarChart, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGElement>(`[part~="${name}"]`) ?? [],
    );

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

/** How far a rounded bar reaches past its base, cut away there: the base, 8px. */
const REACH = 8;

/** The part of a bar that shows, `[top, bottom]`: a rounded bar's reach past its base is cut away. */
const shownSpan = (bar: Element | undefined): [number, number] => {
    const y = num(bar, 'y');
    const h = num(bar, 'height');
    if (bar?.hasAttribute('data-flat')) return [y, y + h];
    return bar?.getAttribute('clip-path') === 'url(#down)'
        ? [y + REACH, y + h]
        : [y, y + h - REACH];
};

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-bar-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-bar-chart')).toBeDefined();
    });

    it('renders nothing without series, or with only empty ones', async () => {
        const none = await fixture(html`<hmi-bar-chart></hmi-bar-chart>`);
        expect(none.shadowRoot?.querySelector('svg')).toBeNull();
        const empty = await fixture(
            html`<hmi-bar-chart .series=${[{ label: 'A', data: [] }]}></hmi-bar-chart>`,
        );
        expect(empty.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes series and labels as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                series='[{"name":"A","data":[1,2]}]'
                labels='["a","b"]'
            ></hmi-bar-chart>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES} .labels=${LABELS}></hmi-bar-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Bar chart, 2 series, Q1 to Q2',
        );
        expect(svg.getAttribute('viewBox')).toBe('0 0 520 260');
    });

    it('names the image from label and takes a size', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                label="Units"
                width="300"
                height="200"
                .series=${SERIES}
            ></hmi-bar-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Units');
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 200');
    });

    it('draws a bar per series per category, grouped in equal slots', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES} .labels=${LABELS}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect(bars).toHaveLength(4);
        // Plot width 464 over 2 categories: a 232 slot, 41.76 of padding each side.
        const slot = 232;
        const pad = slot * 0.18;
        expect(num(bars[0], 'x')).toBeCloseTo(44 + pad, 3);
        // Within a category, the second series' bar sits to the right of the first.
        expect(num(bars[1], 'x')).toBeGreaterThan(
            num(bars[0], 'x') + num(bars[0], 'width'),
        );
        // The second category starts a slot later.
        expect(num(bars[2], 'x')).toBeCloseTo(num(bars[0], 'x') + slot, 3);
    });

    it('scales each bar to its value from the zero line', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES} .labels=${LABELS}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        // Plot height 220, 0..100: the largest bar reaches the top.
        expect(shownSpan(bars[0])[0]).toBeCloseTo(12, 3);
        expect(shownSpan(bars[0])[1]).toBeCloseTo(232, 3);
        expect(shownSpan(bars[1])[0]).toBeCloseTo(232 - 55, 3);
        expect(shownSpan(bars[1])[1]).toBeCloseTo(232, 3);
    });

    it('hangs a negative bar below the zero line', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                min="-50"
                max="50"
                .series=${[{ label: 'A', data: [-25, 25] }]}
            ></hmi-bar-chart>`,
        );
        const [below, above] = all(el, 'bar') as SVGElement[];
        // Zero is at the middle of the 220-high plot area: y = 12 + 110.
        expect(shownSpan(below)[0]).toBeCloseTo(122, 3);
        expect(below?.getAttribute('clip-path')).toBe('url(#down)');
        expect(shownSpan(above)[1]).toBeCloseTo(122, 3);
        expect(above?.getAttribute('clip-path')).toBe('url(#up)');
    });

    it('draws no bar for a missing value', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                .series=${[
                    { label: 'A', data: [10, 20] },
                    { label: 'B', data: [10] },
                ]}
            ></hmi-bar-chart>`,
        );
        expect(all(el, 'bar')).toHaveLength(3);
    });

    it('fills each bar from its series colour, defaulting to the chart colour of its place', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                style="--chart-2: rgb(1, 2, 3)"
                .series=${SERIES}
            ></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect(getComputedStyle(bars[0] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(bars[1] as Element).fill).toBe('rgb(1, 2, 3)');
    });

    it('rounds the far end of each bar by the theme, and keeps its end at zero square', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                style="--corner-extra-small: 4px"
                min="-50"
                .series=${[{ label: 'A', data: [40, -40] }]}
            ></hmi-bar-chart>`,
        );
        const [up, down] = all(el, 'bar');
        expect(getComputedStyle(up as Element).rx).toBe('4px');
        // Each reaches past zero, into the side that is cut away.
        const zero = num(
            el.shadowRoot?.querySelector('[part="baseline"]') ?? undefined,
            'y1',
        );
        expect(num(up, 'y') + num(up, 'height')).toBeCloseTo(zero + REACH, 3);
        expect(num(down, 'y')).toBeCloseTo(zero - REACH, 3);
        const clip = (id: string) =>
            el.shadowRoot?.querySelector(`clipPath#${id} rect`) ?? undefined;
        expect(num(clip('up'), 'y') + num(clip('up'), 'height')).toBeCloseTo(
            zero,
            3,
        );
        expect(num(clip('down'), 'y')).toBeCloseTo(zero, 3);
    });

    it('draws square bars where the theme’s corners are square', async () => {
        const el = await fixture(
            html`<hmi-bar-chart style="--corner-extra-small: 0" .series=${SERIES}></hmi-bar-chart>`,
        );
        expect(getComputedStyle(all(el, 'bar')[0] as Element).rx).toBe('0px');
    });

    it('draws a horizontal grid line at each y tick, and no vertical ones', async () => {
        const el = await fixture(
            html`<hmi-bar-chart y-ticks="3" .series=${SERIES}></hmi-bar-chart>`,
        );
        // 0 to 100 in about 3 bands is 0, 50 and 100.
        const lines = all(el, 'grid-line');
        expect(lines).toHaveLength(3);
        expect(
            lines.every((l) => l.getAttribute('y1') === l.getAttribute('y2')),
        ).toBe(true);
    });

    it('labels the y axis from the range, and each category at the middle of its slot', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES} .labels=${LABELS}></hmi-bar-chart>`,
        );
        const labels = all(el, 'axis-label');
        expect(labels.map((l) => l.textContent?.trim())).toEqual([
            '0',
            '20',
            '40',
            '60',
            '80',
            '100',
            'Q1',
            'Q2',
        ]);
        expect(num(labels[6], 'x')).toBe(44 + 116);
        expect(num(labels[7], 'x')).toBe(44 + 232 + 116);
    });

    it('updates when the series change', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES}></hmi-bar-chart>`,
        );
        el.series = [{ label: 'A', data: [1] }];
        await el.updateComplete;
        expect(all(el, 'bar')).toHaveLength(1);
    });
});

describe('BarChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(BarChart, {
                    series: SERIES,
                    labels: LABELS,
                    label: 'Units',
                    yTicks: 2,
                }),
            );
        });
        const el = host.querySelector('hmi-bar-chart') as HmiBarChart;
        await el.updateComplete;
        expect(el.yTicks).toBe(2);
        expect(figure(el).getAttribute('aria-label')).toBe('Units');
        expect(all(el, 'bar')).toHaveLength(4);
        await act(async () => root.unmount());
    });
});

describe('hmi-bar-chart scales', () => {
    // The plot runs from 12 to 232 at the default height of 260.
    const inside = (bar: Element | undefined) => {
        const [top, bottom] = shownSpan(bar);
        return top >= 12 - 1e-6 && bottom <= 232 + 1e-6;
    };

    it('keeps all-negative bars inside the plot, hanging from zero at its top', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${[{ label: 'A', data: [-40, -5] }]}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect(bars.every(inside)).toBe(true);
        expect(shownSpan(bars[0])[0]).toBeCloseTo(12, 6);
    });

    it('cuts a bar past max at the plot edge', async () => {
        const el = await fixture(
            html`<hmi-bar-chart max="20" .series=${[{ label: 'A', data: [40] }]}></hmi-bar-chart>`,
        );
        const bar = all(el, 'bar')[0] as SVGElement;
        expect(
            bar.parentElement
                ?.closest('[clip-path]')
                ?.getAttribute('clip-path'),
        ).toBe('url(#plot)');
        const rect = el.shadowRoot?.querySelector('clipPath#plot rect');
        expect(num(rect ?? undefined, 'y')).toBe(12);
        expect(num(rect ?? undefined, 'height')).toBe(220);
    });

    it('draws no bar for a null or NaN value', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${[{ label: 'A', data: [10, null, Number.NaN, 0] }]}></hmi-bar-chart>`,
        );
        expect(all(el, 'bar')).toHaveLength(2);
    });
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const REGIONS = [
    'North America',
    'South America',
    'Western Europe',
    'Eastern Europe',
    'Middle East',
    'South-East Asia',
];

/** The chart's own tooltip. */
const tip = (el: Element) =>
    el.shadowRoot?.querySelector('hmi-chart-tooltip') as HmiChartTooltip;

/** What the chart read out last. */
const readOut = (el: Element) =>
    el.shadowRoot?.querySelector('[aria-live]')?.textContent?.trim();

/** The categories' names the chart draws, a line per `<tspan>` where it wraps. */
const names = (el: Element) =>
    all(el as HmiBarChart, 'axis-label')
        .filter((t) => t.getAttribute('text-anchor') !== 'end')
        .map((t) => t.textContent?.trim());

describe('hmi-bar-chart groups and sizes', () => {
    it('keeps every bar of many series in its group, wider than a pixel', async () => {
        const el = await fixture(
            html`<hmi-bar-chart width="390" .labels=${MONTHS} .series=${Array.from(
                { length: 14 },
                (_, k) => ({ label: `S${k}`, data: MONTHS.map(() => 10 + k) }),
            )}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect(bars).toHaveLength(84);
        expect(bars.every((b) => num(b, 'width') > 1)).toBe(true);
        // The first category's bars stay inside its slot, in order.
        const xs = bars.slice(0, 14).map((b) => num(b, 'x'));
        expect([...xs].sort((a, b) => a - b)).toEqual(xs);
        expect((xs.at(-1) ?? 0) + num(bars[13], 'width')).toBeLessThan(
            44 + (390 - 44 - 12) / 6,
        );
    });

    it('draws a bar at most 12 base wide, centred in its slot', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .labels=${['Jan']} .series=${[{ label: 'A', data: [32] }]}></hmi-bar-chart>`,
        );
        const [bar] = all(el, 'bar');
        expect(num(bar, 'width')).toBe(96);
        // The plot runs from 44 to 508: its middle is 276.
        expect(num(bar, 'x') + 48).toBeCloseTo(276, 6);
    });

    it('draws the line at zero over the grid, and none for a range that leaves zero out', async () => {
        const el = await fixture(
            html`<hmi-bar-chart style="--outline: rgb(9, 8, 7)" .series=${SERIES}></hmi-bar-chart>`,
        );
        const line = el.shadowRoot?.querySelector('[part="baseline"]');
        expect(num(line ?? undefined, 'y1')).toBeCloseTo(232, 6);
        expect(getComputedStyle(line as Element).stroke).toBe('rgb(9, 8, 7)');
        const far = await fixture(
            html`<hmi-bar-chart min="900" .series=${[{ label: 'A', data: [985, 1018] }]}></hmi-bar-chart>`,
        );
        expect(far.shadowRoot?.querySelector('[part="baseline"]')).toBeNull();
    });

    it('wraps a long name onto two lines, then cuts it, keeping every category named', async () => {
        const el = await fixture(
            html`<hmi-bar-chart width="520" .labels=${REGIONS} .series=${SERIES}></hmi-bar-chart>`,
        );
        const labels = all(el, 'axis-label').filter(
            (t) => t.getAttribute('text-anchor') === 'middle',
        );
        expect(labels).toHaveLength(6);
        expect(
            Array.from(labels[0]?.querySelectorAll('tspan') ?? [], (t) =>
                t.textContent?.trim(),
            ),
        ).toEqual(['North', 'America']);
        // The table and the tooltip keep the whole name.
        expect(
            el.shadowRoot?.querySelector('tbody th')?.textContent?.trim(),
        ).toBe('North America');
        const narrow = await fixture(
            html`<hmi-bar-chart width="390" .labels=${REGIONS.map((r) => (r === 'Middle East' ? 'Middle East and North Africa' : r))} .series=${SERIES}></hmi-bar-chart>`,
        );
        const middle = all(narrow, 'axis-label').filter(
            (t) => t.getAttribute('text-anchor') === 'middle',
        )[4];
        const lines = Array.from(
            middle?.querySelectorAll('tspan') ?? [],
            (t) => t.textContent?.trim() ?? '',
        );
        expect(lines).toHaveLength(2);
        expect(lines[1]?.endsWith('…')).toBe(true);
    });
});

describe('hmi-bar-chart thinning', () => {
    const many = Array.from({ length: 600 }, (_, i) => `D${i + 1}`);
    // A flat series with one spike, at D334.
    const spiked = many.map((_, i) => (i === 333 ? 1000 : 10 + (i % 5)));

    it('merges neighbouring categories past 2px a bar, keeping each run’s peak', async () => {
        const el = await fixture(
            html`<hmi-bar-chart width="520" .labels=${many} .series=${[{ label: 'A', data: spiked }]}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect(bars.length).toBeLessThan(600);
        expect(bars.every((b) => num(b, 'width') >= 2)).toBe(true);
        // The table lists what is drawn, the spike among it.
        const rows = Array.from(
            el.shadowRoot?.querySelectorAll('tbody tr') ?? [],
            (r) => r.textContent?.replace(/\s+/g, ' ').trim(),
        );
        expect(rows).toHaveLength(bars.length);
        expect(rows).toContain('D334 1,000');
    });

    it('reports a merged bar by its place in the data', async () => {
        const el = await fixture(
            html`<hmi-bar-chart width="520" .labels=${many} .series=${[{ label: 'A', data: spiked }]}></hmi-bar-chart>`,
        );
        const events: CustomEvent[] = [];
        el.addEventListener('hmi-point-focus', (e) =>
            events.push(e as CustomEvent),
        );
        figure(el).focus();
        await el.updateComplete;
        expect(events.at(-1)?.detail.series).toBe(0);
        await userEvent.keyboard('{End}');
        expect(events.at(-1)?.detail.index).toBeGreaterThan(590);
    });

    it('draws every bar with no-decimate', async () => {
        const el = await fixture(
            html`<hmi-bar-chart no-decimate width="520" .labels=${many} .series=${[{ label: 'A', data: spiked }]}></hmi-bar-chart>`,
        );
        expect(all(el, 'bar')).toHaveLength(600);
    });
});

describe('hmi-bar-chart stacks', () => {
    const STACKED = [
        { label: 'A', data: [10, 20, 30] },
        { label: 'B', data: [5, null, 50] },
    ];

    it('piles each series on those before it with stack="normal", one bar a category', async () => {
        const el = await fixture(
            html`<hmi-bar-chart stack="normal" .labels=${['Jan', 'Feb', 'Mar']} .series=${STACKED}></hmi-bar-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Stacked bar chart, 2 series, Jan to Mar',
        );
        const bars = all(el, 'bar');
        expect(bars).toHaveLength(5);
        // Mar: B is drawn first, from 30 to 80, over A, from 0 to 30, on the
        // same x; 0 to 80 on a 0 to 80 range.
        const marB = bars[3];
        const marA = bars[4];
        expect(num(marA, 'x')).toBe(num(marB, 'x'));
        expect(marA?.hasAttribute('data-flat')).toBe(true);
        expect(shownSpan(marA)).toEqual([
            expect.closeTo(232 - (220 * 30) / 80, 3),
            expect.closeTo(232, 3),
        ]);
        expect(shownSpan(marB)[0]).toBeCloseTo(12, 3);
        // The top of the pile is rounded; the segment under it isn't.
        expect(marB?.hasAttribute('data-flat')).toBe(false);
        // Its reach past its base is cut there, at 30, not at zero, so it
        // never shows over A.
        const cutId = marB?.getAttribute('clip-path')?.match(/#([^)]+)/)?.[1];
        const cut = el.shadowRoot?.querySelector(`clipPath#${cutId} rect`);
        expect(
            num(cut ?? undefined, 'y') + num(cut ?? undefined, 'height'),
        ).toBeCloseTo(232 - (220 * 30) / 80, 3);
        // Feb has only A: its one segment is the far end.
        expect(bars[2]?.hasAttribute('data-flat')).toBe(false);
    });

    it('gives each series its own value in the tooltip and the readout, then the total', async () => {
        const el = await fixture(
            html`<hmi-bar-chart stack="normal" .labels=${['Jan', 'Feb', 'Mar']} .series=${STACKED}></hmi-bar-chart>`,
        );
        figure(el).focus();
        await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}');
        await el.updateComplete;
        expect(tip(el).items.map((i) => `${i.label} ${i.value}`)).toEqual([
            'B 50',
            'A 30',
            'Total 80',
        ]);
        expect(readOut(el)).toBe('B, Mar: 50, A 30, Total 80');
    });

    it('shows each series as its share with stack="percent", the axis to 100%', async () => {
        const el = await fixture(
            html`<hmi-bar-chart stack="percent" .labels=${['Jan', 'Feb', 'Mar']} .series=${STACKED}></hmi-bar-chart>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            '100% stacked bar chart, 2 series, Jan to Mar',
        );
        const ticks = all(el, 'axis-label')
            .filter((t) => t.getAttribute('text-anchor') === 'end')
            .map((t) => t.textContent?.trim());
        expect(ticks.at(-1)).toBe('100%');
        // Every pile reaches the top.
        const tops = [0, 2, 3].map((i) => shownSpan(all(el, 'bar')[i])[0]);
        for (const top of tops) expect(top).toBeCloseTo(12, 3);
    });

    it('stands the series side by side for a stack it does not know', async () => {
        const el = await fixture(
            html`<hmi-bar-chart stack="sideways" .labels=${['Jan', 'Feb', 'Mar']} .series=${STACKED}></hmi-bar-chart>`,
        );
        const [a, b] = all(el, 'bar');
        expect(num(b, 'x')).toBeGreaterThan(num(a, 'x'));
    });
});

describe('hmi-bar-chart horizontal', () => {
    it('runs the categories down the side and the bars across, the names in full', async () => {
        const el = await fixture(
            html`<hmi-bar-chart orientation="horizontal" width="600" .labels=${REGIONS} .series=${[{ label: 'A', data: [10, 20, 30, 40, 50, 60] }]}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        // Each bar further down, and longer.
        for (let i = 1; i < bars.length; i++) {
            expect(num(bars[i], 'y')).toBeGreaterThan(num(bars[i - 1], 'y'));
            expect(num(bars[i], 'width')).toBeGreaterThan(
                num(bars[i - 1], 'width'),
            );
        }
        const side = all(el, 'axis-label').filter(
            (t) => t.getAttribute('text-anchor') === 'end',
        );
        expect(side.map((t) => t.textContent?.trim())).toEqual(REGIONS);
        // The names end against the plot, where the bars start.
        const start = num(bars[0], 'x') + REACH;
        for (const t of side) expect(num(t, 'x')).toBe(start - 8);
        // The value ticks are along the bottom.
        expect(names(el).at(-1)).toBe('60');
    });

    it('cuts a name longer than a third of the width', async () => {
        const el = await fixture(
            html`<hmi-bar-chart orientation="horizontal" width="300" .labels=${['Middle East and North Africa']} .series=${[{ label: 'A', data: [1] }]}></hmi-bar-chart>`,
        );
        const name = all(el, 'axis-label').find(
            (t) => t.getAttribute('text-anchor') === 'end',
        );
        expect(name?.textContent?.trim().endsWith('…')).toBe(true);
        expect(num(name, 'x')).toBeLessThanOrEqual(100);
    });

    it('moves along a series with Up and Down, and across with Left and Right', async () => {
        const el = await fixture(
            html`<hmi-bar-chart orientation="horizontal" .labels=${['Jan', 'Feb', 'Mar']} .series=${[
                { label: 'A', data: [1, 2, 3] },
                { label: 'B', data: [4, 5, 6] },
            ]}></hmi-bar-chart>`,
        );
        const events: CustomEvent[] = [];
        el.addEventListener('hmi-point-focus', (e) =>
            events.push(e as CustomEvent),
        );
        figure(el).focus();
        await userEvent.keyboard('{ArrowDown}');
        expect(events.at(-1)?.detail).toEqual({
            series: 0,
            index: 1,
            value: 2,
        });
        await userEvent.keyboard('{ArrowRight}');
        expect(events.at(-1)?.detail).toEqual({
            series: 1,
            index: 1,
            value: 5,
        });
    });
});

describe('hmi-bar-chart orientation', () => {
    it('runs the bars up for any other value, and across once set to horizontal', async () => {
        const el = await fixture(
            html`<hmi-bar-chart orientation="sideways" width="600" .labels=${['Jan', 'Feb']} .series=${[{ label: 'A', data: [1, 2] }]}></hmi-bar-chart>`,
        );
        let [a, b] = all(el, 'bar');
        expect(num(b, 'x')).toBeGreaterThan(num(a, 'x'));
        // Both grow up from the same baseline.
        expect(num(b, 'y') + num(b, 'height')).toBeCloseTo(
            num(a, 'y') + num(a, 'height'),
        );
        el.orientation = 'horizontal';
        await el.updateComplete;
        [a, b] = all(el, 'bar');
        expect(num(b, 'y')).toBeGreaterThan(num(a, 'y'));
        // Both grow across from the same baseline.
        expect(num(b, 'x')).toBeCloseTo(num(a, 'x'));
    });
});

describe('hmi-bar-chart textures', () => {
    it('fills the series’ bars with textures in turn with patterns, in the legend’s keys too', async () => {
        const el = await fixture(
            html`<hmi-bar-chart patterns legend .series=${[
                { label: 'A', data: [1] },
                { label: 'B', data: [2] },
                { label: 'C', data: [3], pattern: 'cross' },
            ]}></hmi-bar-chart>`,
        );
        const bars = all(el, 'bar');
        expect((bars[0] as SVGElement).style.fill).not.toContain('url');
        expect((bars[1] as SVGElement).style.fill).toContain('#fill-1');
        expect(
            el.shadowRoot
                ?.querySelector('pattern#fill-1')
                ?.getAttribute('data-pattern'),
        ).toBe('stripes');
        expect(
            el.shadowRoot
                ?.querySelector('pattern#fill-2')
                ?.getAttribute('data-pattern'),
        ).toBe('cross');
        const legend = el.shadowRoot?.querySelector('hmi-legend') as HmiLegend;
        await legend.updateComplete;
        expect(
            Array.from(
                legend.shadowRoot?.querySelectorAll('[part="swatch"]') ?? [],
                (s) => s.getAttribute('data-pattern'),
            ),
        ).toEqual(['solid', 'stripes', 'cross']);
    });

    it('draws a texture in its series’ colour, outlined in it, the grid cut out behind it', async () => {
        const el = await fixture(
            html`<hmi-bar-chart
                .series=${[
                    { label: 'A', data: [1], color: 'rgb(200, 0, 0)' },
                    {
                        label: 'B',
                        data: [2],
                        color: 'rgb(0, 0, 200)',
                        pattern: 'stripes',
                    },
                ]}
            ></hmi-bar-chart>`,
        );
        const [solid, textured] = all(el, 'bar') as SVGElement[];
        expect(getComputedStyle(solid as Element).stroke).toBe('none');
        expect(textured?.dataset.pattern).toBe('stripes');
        expect(getComputedStyle(textured as Element).stroke).toBe(
            'rgb(0, 0, 200)',
        );
        expect(
            Number.parseFloat(
                getComputedStyle(textured as Element).strokeWidth,
            ),
        ).toBeGreaterThan(1);
        const pattern = el.shadowRoot?.querySelector('pattern#fill-1');
        // Nothing under the texture: what the chart sits on shows between
        // its lines, and the grid is cut out there, by the bar's own shape.
        expect(pattern?.querySelectorAll('rect')).toHaveLength(0);
        const grid = el.shadowRoot?.querySelector('[part="grid-line"]');
        expect(grid?.closest('[mask]')?.getAttribute('mask')).toBe(
            'url(#knockout)',
        );
        const cut = el.shadowRoot?.querySelectorAll('mask#knockout g rect');
        expect(cut).toHaveLength(1);
        for (const attr of ['x', 'y', 'width', 'height', 'clip-path']) {
            expect(cut?.[0]?.getAttribute(attr)).toBe(
                textured?.getAttribute(attr),
            );
        }
        expect(
            getComputedStyle(pattern?.querySelector('path') as Element).stroke,
        ).toBe('rgb(0, 0, 200)');
    });

    it('keys each tooltip row with its series’ texture', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${[
                { label: 'A', data: [1] },
                { label: 'B', data: [2], pattern: 'dots' },
            ]}></hmi-bar-chart>`,
        );
        figure(el).focus();
        await el.updateComplete;
        expect(tip(el).items.map((i) => i.pattern)).toEqual(['solid', 'dots']);
    });

    it('draws no texture without patterns or a pattern', async () => {
        const el = await fixture(
            html`<hmi-bar-chart .series=${SERIES}></hmi-bar-chart>`,
        );
        expect(el.shadowRoot?.querySelector('pattern')).toBeNull();
        expect(el.shadowRoot?.querySelector('mask')).toBeNull();
    });
});
