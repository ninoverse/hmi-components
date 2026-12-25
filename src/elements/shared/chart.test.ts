import { describe, expect, it } from 'vitest';
import {
    axisLeft,
    type ChartPoint,
    categoryChartName,
    categoryData,
    categoryLanes,
    categorySummary,
    columnSpans,
    drawnCategories,
    drawnValues,
    extent,
    fittingLabels,
    HIT_RADIUS,
    inBox,
    lastResult,
    linePath,
    niceTicks,
    peakCategories,
    pointAt,
    renderCartesianGrid,
    renderXAxisLabels,
    runs,
    seriesSummary,
    stackCategories,
    wholeCount,
    wrapLabel,
} from './chart.js';

describe('niceTicks', () => {
    const ticks = (
        lo: number,
        hi: number,
        count = 4,
        min?: number,
        max?: number,
    ) => niceTicks(lo, hi, count, min, max).values;

    it('puts the ticks on round numbers, 1, 2 or 5 times a power of ten', () => {
        expect(ticks(0, 1)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
        expect(ticks(0, 37)).toEqual([0, 10, 20, 30, 40]);
        expect(ticks(0, 1_234_567)).toEqual([0, 500_000, 1_000_000, 1_500_000]);
        expect(ticks(0, 0.3)).toEqual([0, 0.1, 0.2, 0.3]);
    });

    it('widens the range to the ticks around it', () => {
        const t = niceTicks(-3.7, 0.4, 4);
        expect([t.lo, t.hi, t.step]).toEqual([-4, 1, 1]);
    });

    it('keeps a min or max the page sets, with round ticks inside it', () => {
        expect(ticks(900, 1350, 4, 900)).toEqual([
            900, 1000, 1100, 1200, 1300, 1400,
        ]);
        const t = niceTicks(0, 40, 4, undefined, 20);
        expect([t.lo, t.hi]).toEqual([0, 20]);
        expect(t.values).toEqual([0, 5, 10, 15, 20]);
    });

    it('gives a flat range a band of its own', () => {
        expect(ticks(0, 0)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
        // The value in the middle of its band.
        expect(ticks(5, 5)).toEqual([3, 4, 5, 6, 7]);
    });

    it('takes a count below 1 as 1', () => {
        expect(ticks(0, 10, 0)).toEqual([0, 10]);
        expect(ticks(0, 10, Number.NaN)).toEqual([0, 10]);
    });
});

describe('extent', () => {
    it('skips the values that cannot be drawn', () => {
        expect(extent([3, null, Number.NaN, -2, undefined, 7])).toEqual([
            -2, 7,
        ]);
    });

    it('is 0 to 0 with nothing to draw', () => {
        expect(extent([null, Number.NaN])).toEqual([0, 0]);
    });
});

describe('linePath', () => {
    it('starts again after a gap', () => {
        expect(linePath([[0, 0], [1, 1], undefined, [3, 3], [4, 4]])).toBe(
            'M0,0 L1,1 M3,3 L4,4',
        );
    });

    it('gives the runs between gaps, each with its first index', () => {
        expect(runs([1, undefined, 3, 4, undefined])).toEqual([
            { start: 0, points: [1] },
            { start: 2, points: [3, 4] },
        ]);
    });
});

describe('counts', () => {
    it('takes a whole number of 1 or more, else the fallback', () => {
        expect(wholeCount(3.7, 4)).toBe(3);
        expect(wholeCount(0, 4)).toBe(4);
        expect(wholeCount(-1, 4)).toBe(4);
        expect(wholeCount(Number.NaN, 4)).toBe(4);
    });

    it('draws a grid with no rows or columns as one band, with no NaN', () => {
        const template = renderCartesianGrid({
            width: 100,
            height: 50,
            rows: 0,
            cols: 0,
            padding: 0,
            horizontal: true,
            vertical: true,
        });
        // The template's values hold the lines' coordinates: a NaN would be null.
        const values = JSON.stringify(template.values);
        expect(values).toContain('100');
        expect(values).not.toContain('null');
    });
});

describe('axisLeft', () => {
    it('makes room for the longest label', () => {
        expect(axisLeft(['0', '50', '100'])).toBe(44);
        expect(
            axisLeft(['0', '500,000', '1,000,000', '1,500,000']),
        ).toBeGreaterThan(9 * 6);
    });
});

describe('categoryData', () => {
    it('takes a plain list as one value per category, in the order of labels', () => {
        const series = [
            { label: 'A', data: [1, null, 3] },
            { label: 'B', data: [4] },
        ];
        const data = categoryData(series, ['Jan', 'Feb', 'Mar']);
        expect(data.labels).toEqual(['Jan', 'Feb', 'Mar']);
        expect(data.values).toEqual([[1, null, 3], [4]]);
        expect(data.values[0]).toBe(series[0]?.data);
        expect(data.count).toBe(3);
        expect(data.empty).toBe(false);
    });

    it('counts the categories past the labels', () => {
        const data = categoryData(
            [{ label: 'A', data: [1, 2, 3, 4] }],
            ['Jan'],
        );
        expect(data.labels).toEqual(['Jan']);
        expect(data.count).toBe(4);
        expect(categoryData([], ['Jan', 'Feb']).count).toBe(2);
    });

    it('collects the categories the values name, in the order they first appear', () => {
        const data = categoryData(
            [
                {
                    label: 'A',
                    data: [
                        { label: 'Feb', value: 2 },
                        { label: 'Jan', value: 1 },
                    ],
                },
                {
                    label: 'B',
                    data: [
                        { label: 'Mar', value: 6 },
                        { label: 'Feb', value: 5 },
                    ],
                },
            ],
            [],
        );
        expect(data.labels).toEqual(['Feb', 'Jan', 'Mar']);
        expect(data.values).toEqual([
            [2, 1, null],
            [5, null, 6],
        ]);
    });

    it('keeps the order of labels, and an empty category, adding the rest after them', () => {
        const data = categoryData(
            [
                {
                    label: 'A',
                    data: [
                        { label: 'Mar', value: 3 },
                        { label: 'Jan', value: 1 },
                        { label: 'May', value: 5 },
                    ],
                },
            ],
            ['Jan', 'Feb', 'Mar'],
        );
        expect(data.labels).toEqual(['Jan', 'Feb', 'Mar', 'May']);
        expect(data.values).toEqual([[1, null, 3, 5]]);
        expect(data.count).toBe(4);
    });

    it('lines a plain series up with labelled ones by position', () => {
        const data = categoryData(
            [
                { label: 'A', data: [{ label: 'Jan', value: 1 }] },
                { label: 'B', data: [7, 8] },
            ],
            [],
        );
        expect(data.labels).toEqual(['Jan']);
        expect(data.values).toEqual([[1], [7, 8]]);
        expect(data.count).toBe(2);
    });

    it('is empty without series, or with only empty ones', () => {
        expect(categoryData([], ['Jan']).empty).toBe(true);
        expect(categoryData([{ label: 'A', data: [] }], []).empty).toBe(true);
        expect(categoryData([{ label: 'A', data: [null] }], []).empty).toBe(
            false,
        );
    });
});

describe('a chart’s own name', () => {
    it('says what the series are: the one series’ name, or how many', () => {
        expect(seriesSummary([{ label: 'Revenue' }])).toBe('Revenue');
        expect(seriesSummary([{ label: '' }])).toBe('1 series');
        expect(seriesSummary([{ label: 'A' }, { label: 'B' }])).toBe(
            '2 series',
        );
    });

    it('says what the categories cover: first to last, or how many', () => {
        expect(categorySummary(['Jan', 'Feb', 'Mar'], 3)).toBe('Jan to Mar');
        expect(categorySummary(['Jan'], 1)).toBe('Jan');
        expect(categorySummary([], 1)).toBe('1 value');
        expect(categorySummary([], 12)).toBe('12 values');
    });

    it('puts the kind, the series and the categories together', () => {
        const series = [
            { label: 'A', data: [1, 2] },
            { label: 'B', data: [3, 4] },
        ];
        expect(
            categoryChartName(
                'Line chart',
                series,
                categoryData(series, ['Q1', 'Q2']),
            ),
        ).toBe('Line chart, 2 series, Q1 to Q2');
    });
});

describe('pointAt', () => {
    const point = (x: number, y: number, extra: Partial<ChartPoint> = {}) =>
        ({
            series: 0,
            index: x,
            value: 0,
            x,
            y,
            mark: { path: '' },
            heading: '',
            rows: [],
            ...extra,
        }) as ChartPoint;

    it('finds the nearest point within the hit radius', () => {
        const lanes = [[point(0, 0), point(30, 0)], [point(10, 20)]];
        expect(pointAt(lanes, 4, 0)?.index).toBe(0);
        expect(pointAt(lanes, 9, 15)?.index).toBe(10);
        expect(pointAt(lanes, 0, -HIT_RADIUS)?.index).toBe(0);
        expect(pointAt(lanes, 0, -HIT_RADIUS - 1)).toBeUndefined();
    });

    it('takes a point’s own hit area over the radius', () => {
        const bar = point(50, 0, { hit: inBox(40, 0, 20, 200) });
        expect(pointAt([[bar]], 45, 180)).toBe(bar);
        expect(pointAt([[bar]], 39, 0)).toBeUndefined();
    });
});

describe('categoryLanes', () => {
    const series = [
        { label: 'A', data: [1, null, 3] },
        { label: 'B', data: [4, 5, 6], color: 'red' },
    ];
    const data = categoryData(series, ['Jan', 'Feb']);
    const place = (s: number, i: number) => ({
        x: i,
        y: s,
        mark: { path: '' },
    });

    it('gives a lane per series and a point per value, with every series at its category', () => {
        const lanes = categoryLanes(series, data, () => true, String, place);
        expect(lanes.map((l) => l.map((p) => p.index))).toEqual([
            [0, 2],
            [0, 1, 2],
        ]);
        expect(lanes[1]?.[1]).toMatchObject({
            series: 1,
            index: 1,
            value: 5,
            heading: 'Feb',
            rows: [{ label: 'B', value: '5', color: 'red' }],
        });
        // A category without a label is named by its place.
        expect(lanes[0]?.[1]?.heading).toBe('3');
        expect(lanes[0]?.[0]?.rows.map((r) => r.label)).toEqual(['A', 'B']);
    });

    it('leaves a hidden series out of the lanes and the tooltips', () => {
        const lanes = categoryLanes(
            series,
            data,
            (s) => s !== 0,
            String,
            place,
        );
        expect(lanes[0]).toEqual([]);
        expect(lanes[1]?.[0]?.rows.map((r) => r.label)).toEqual(['B']);
    });
});

describe('drawnCategories', () => {
    const data = (n: number) =>
        categoryData(
            [
                {
                    label: 'A',
                    data: Array.from({ length: n }, (_, i) =>
                        i === 7 ? 999 : i % 10,
                    ),
                },
                { label: 'B', data: Array.from({ length: n }, () => 1) },
            ],
            Array.from({ length: n }, (_, i) => `c${i}`),
        );

    it('draws every category with no more than one a pixel, or without decimate', () => {
        const few = data(50);
        expect(drawnCategories(few, 50, true).data).toBe(few);
        const many = data(5000);
        const all = drawnCategories(many, 100, false);
        expect(all.data).toBe(many);
        expect(all.index).toHaveLength(5000);
    });

    it('keeps up to two categories a pixel, shared by the series, with each one’s place', () => {
        const { data: drawn, index } = drawnCategories(data(5000), 100, true);
        expect(drawn.count).toBe(index.length);
        expect(index.length).toBeLessThanOrEqual(2 * 2 * 100 + 2);
        expect(index[0]).toBe(0);
        expect(index.at(-1)).toBe(4999);
        expect(index).toContain(7);
        expect(drawn.values).toHaveLength(2);
        expect(drawn.values[0]?.[index.indexOf(7)]).toBe(999);
        expect(drawn.labels[index.indexOf(7)]).toBe('c7');
    });

    it('names a category the labels leave unnamed by its place from 1', () => {
        const source = categoryData(
            [{ label: 'A', data: Array.from({ length: 300 }, (_, i) => i) }],
            [],
        );
        const { data: drawn, index } = drawnCategories(source, 10, true);
        expect(drawn.labels.at(-1)).toBe('300');
        expect(drawn.labels[1]).toBe(String((index[1] as number) + 1));
    });
});

describe('drawnValues', () => {
    it('keeps a sparkline’s lowest and highest value, and its ends', () => {
        const values = Array.from({ length: 1000 }, (_, i) =>
            i === 400 ? -5 : i === 600 ? 50 : i % 3,
        );
        const { data, index } = drawnValues(values, 20, true);
        expect(data.length).toBeLessThanOrEqual(42);
        expect(data).toContain(-5);
        expect(data).toContain(50);
        expect(index[0]).toBe(0);
        expect(index.at(-1)).toBe(999);
        expect(drawnValues(values, 20, false).data).toBe(values);
    });
});

describe('fittingLabels', () => {
    const at = (texts: string[], step: number) =>
        texts.map((text, i) => ({ x: i * step, text }));

    it('keeps every label that fits', () => {
        const items = at(['Jan', 'Feb', 'Mar'], 60);
        expect(fittingLabels(items)).toEqual(items);
    });

    it('keeps every nth label of crowded ones, and the first and the last', () => {
        const texts = Array.from({ length: 101 }, (_, i) => `L${i}`);
        const kept = fittingLabels(at(texts, 4)).map((l) => l.text);
        expect(kept[0]).toBe('L0');
        expect(kept.at(-1)).toBe('L100');
        // L100's 4 characters take 29.76px at 12px, and 8 more between:
        // every 10th.
        expect(kept.slice(0, 3)).toEqual(['L0', 'L10', 'L20']);
        const xs = fittingLabels(at(texts, 4)).map((l) => l.x);
        for (let i = 1; i < xs.length; i++) {
            expect(
                (xs[i] as number) - (xs[i - 1] as number),
            ).toBeGreaterThanOrEqual(37.76);
        }
    });

    it('keeps one or two labels as they are', () => {
        expect(fittingLabels([])).toEqual([]);
        const two = at(['A long label', 'Another one'], 2);
        expect(fittingLabels(two)).toEqual(two);
    });
});

describe('columnSpans', () => {
    it('reaches halfway to each neighbour, and as far past the ends', () => {
        expect(columnSpans([0, 10, 30], 5)).toEqual([
            [-5, 5],
            [5, 20],
            [20, 40],
        ]);
        expect(columnSpans([50], 25)).toEqual([[25, 75]]);
    });
});

describe('lastResult', () => {
    it('returns the last result while the arguments are the same', () => {
        let calls = 0;
        const sum = lastResult((list: number[], n: number) => {
            calls++;
            return list.reduce((a, b) => a + b, n);
        });
        const list = [1, 2, 3];
        expect(sum(list, 0)).toBe(6);
        expect(sum(list, 0)).toBe(6);
        expect(calls).toBe(1);
        expect(sum([1, 2, 3], 0)).toBe(6);
        expect(sum(list, 1)).toBe(7);
        expect(calls).toBe(3);
    });
});

describe('renderXAxisLabels', () => {
    const xs = (items: { x: number; text: string }[], width: number) =>
        renderXAxisLabels(items, 100, width).map((t) => t.values[0]);

    it('centres each label on its x, moving one in that would cross the edge', () => {
        expect(
            xs(
                [
                    { x: 2, text: 'Day 1' },
                    { x: 100, text: 'Jan' },
                    { x: 198, text: 'Day 500' },
                ],
                200,
            ),
        ).toEqual([18.6, 100, 200 - 26.04].map((x) => expect.closeTo(x, 6)));
    });
});

describe('stackCategories', () => {
    const all = () => true;

    it('piles each series on those before it, a gap adding nothing', () => {
        const { lower, upper, totals } = stackCategories(
            [
                [10, 20, null],
                [5, null, 7],
                [1, 2, 3],
            ],
            all,
            'normal',
        );
        expect(lower).toEqual([
            [0, 0, undefined],
            [10, undefined, 0],
            [15, 20, 7],
        ]);
        expect(upper).toEqual([
            [10, 20, undefined],
            [15, undefined, 7],
            [16, 22, 10],
        ]);
        expect(totals).toEqual([16, 22, 10]);
    });

    it('piles a negative value down from zero, on those of its sign', () => {
        const { lower, upper, totals } = stackCategories(
            [[10], [-4], [-6], [5]],
            all,
            'normal',
        );
        expect(lower.map((r) => r[0])).toEqual([0, 0, -4, 10]);
        expect(upper.map((r) => r[0])).toEqual([10, -4, -10, 15]);
        expect(totals).toEqual([5]);
    });

    it('leaves out the series not shown', () => {
        const { upper, totals } = stackCategories(
            [[10], [5], [1]],
            (si) => si !== 1,
            'normal',
        );
        expect(upper.map((r) => r[0])).toEqual([10, undefined, 11]);
        expect(totals).toEqual([11]);
    });

    it('scales each pile to 100 with percent, the totals still the values', () => {
        const { upper, totals } = stackCategories(
            [
                [10, 0],
                [30, 0],
            ],
            all,
            'percent',
        );
        expect(upper).toEqual([
            [25, 0],
            [100, 0],
        ]);
        expect(totals).toEqual([40, 0]);
    });
});

describe('peakCategories', () => {
    const data = categoryData(
        [{ label: 'A', data: [1, 9, 2, 3, -12, 4, 5, 6] }],
        [],
    );
    const weight = (i: number) => Math.abs(data.values[0]?.[i] ?? 0);

    it('keeps every category while they fit', () => {
        expect(peakCategories(data, 8, weight).index).toEqual([
            0, 1, 2, 3, 4, 5, 6, 7,
        ]);
    });

    it('draws each run of neighbours as its peak, by its weight', () => {
        const { index, data: drawn } = peakCategories(data, 4, weight);
        expect(index).toEqual([1, 3, 4, 7]);
        expect(drawn.values[0]).toEqual([9, 3, -12, 6]);
        expect(drawn.labels).toEqual(['2', '4', '5', '8']);
        expect(drawn.count).toBe(4);
    });
});

describe('wrapLabel', () => {
    it('keeps a label that fits', () => {
        expect(wrapLabel('Jan', 6, 2)).toEqual(['Jan']);
    });

    it('breaks between words, up to the lines it has', () => {
        expect(wrapLabel('North America', 8, 2)).toEqual(['North', 'America']);
    });

    it('ends what does not fit with an ellipsis', () => {
        expect(wrapLabel('Middle East and North Africa', 8, 2)).toEqual([
            'Middle',
            'East an…',
        ]);
        expect(wrapLabel('Internationalisation', 6, 1)).toEqual(['Inter…']);
    });
});
