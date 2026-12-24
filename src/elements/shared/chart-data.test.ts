import { describe, expect, it } from 'vitest';
import {
    type AggregateMethod,
    aggregate,
    aggregatePoints,
    aggregateValues,
} from './chart-data.js';

const methods: AggregateMethod[] = ['min-max', 'lttb', 'mean', 'sum', 'last'];

/** A wave with one sharp peak and one sharp dip, `n` values long. */
function wave(n: number): number[] {
    const values = Array.from({ length: n }, (_, i) => Math.sin(i / 50) * 10);
    values[Math.floor(n * 0.37)] = 1000;
    values[Math.floor(n * 0.71)] = -1000;
    return values;
}

describe('aggregateValues', () => {
    it.each(
        methods,
    )('returns an input no longer than buckets unchanged, by %s', (method) => {
        const data = [3, null, 5, Number.NaN, 2];
        const out = aggregateValues(data, { buckets: 5, method });
        expect(out.index).toEqual([0, 1, 2, 3, 4]);
        expect(out.data).toEqual(data);
    });

    it.each(methods)('returns nothing for no values, by %s', (method) => {
        expect(aggregateValues([], { buckets: 10, method })).toEqual({
            data: [],
            index: [],
        });
    });

    it.each([
        'min-max',
        'lttb',
    ] as const)('keeps the first and last values, by %s', (method) => {
        const data = wave(10_000);
        const out = aggregateValues(data, { buckets: 100, method });
        expect(out.index[0]).toBe(0);
        expect(out.index.at(-1)).toBe(9_999);
        expect(out.data[0]).toBe(data[0]);
        expect(out.data.at(-1)).toBe(data[9_999]);
    });

    it('keeps the lowest and highest value of every bucket by min-max, so the peaks stay', () => {
        const data = wave(10_000);
        const out = aggregateValues(data, { buckets: 100 });
        expect(Math.max(...(out.data as number[]))).toBe(1000);
        expect(Math.min(...(out.data as number[]))).toBe(-1000);
        expect(out.index).toContain(3_700);
        expect(out.index).toContain(7_100);
        // Up to two a bucket, and the first and last.
        expect(out.data.length).toBeLessThanOrEqual(202);
        expect(out.data.length).toBeGreaterThan(100);
    });

    it('keeps one value a bucket by lttb, and a peak that stands out', () => {
        const data = wave(10_000);
        const out = aggregateValues(data, { buckets: 100, method: 'lttb' });
        expect(out.data).toHaveLength(100);
        expect(out.data).toContain(1000);
        expect(out.data).toContain(-1000);
    });

    it('keeps each value its source place, in order', () => {
        const data = wave(5_000);
        for (const method of methods) {
            const out = aggregateValues(data, { buckets: 50, method });
            expect(out.index).toEqual([...out.index].sort((a, b) => a - b));
            if (
                method === 'min-max' ||
                method === 'lttb' ||
                method === 'last'
            ) {
                out.index.forEach((source, k) => {
                    expect(out.data[k]).toBe(data[source]);
                });
            }
        }
    });

    it('averages, sums or takes the last of each bucket', () => {
        const data = [1, 2, 3, 4, 5, 6, 7, 8];
        expect(aggregateValues(data, { buckets: 4, method: 'mean' })).toEqual({
            data: [1.5, 3.5, 5.5, 7.5],
            index: [0, 2, 4, 6],
        });
        expect(aggregateValues(data, { buckets: 4, method: 'sum' })).toEqual({
            data: [3, 7, 11, 15],
            index: [0, 2, 4, 6],
        });
        expect(aggregateValues(data, { buckets: 4, method: 'last' })).toEqual({
            data: [2, 4, 6, 8],
            index: [1, 3, 5, 7],
        });
    });

    it('passes over gaps, and keeps a gap where a bucket has nothing else', () => {
        const data = [1, null, Number.NaN, null, 3, null, 5, 6];
        expect(
            aggregateValues(data, { buckets: 4, method: 'mean' }).data,
        ).toEqual([1, null, 3, 5.5]);
        expect(
            aggregateValues(data, { buckets: 4, method: 'sum' }).data,
        ).toEqual([1, null, 3, 11]);
        expect(
            aggregateValues(data, { buckets: 4, method: 'last' }).data,
        ).toEqual([1, null, 3, 6]);
        const minMax = aggregateValues(data, { buckets: 4 });
        expect(minMax.index).toEqual([0, 2, 4, 6, 7]);
        expect(minMax.data).toEqual([1, Number.NaN, 3, 5, 6]);
    });

    it('keeps a gap by lttb where a bucket has nothing else', () => {
        const data = [
            ...Array.from({ length: 40 }, (_, i) => i),
            ...Array.from({ length: 20 }, () => null),
            ...Array.from({ length: 40 }, (_, i) => i),
        ];
        const out = aggregateValues(data, { buckets: 12, method: 'lttb' });
        const gap = out.data.indexOf(null);
        expect(gap).toBeGreaterThan(0);
        expect(out.index[gap]).toBeGreaterThanOrEqual(40);
        expect(out.index[gap]).toBeLessThan(60);
    });

    it('turns down a bucket count under 1 and an unknown method', () => {
        expect(() => aggregateValues([1, 2], { buckets: 0 })).toThrow(
            RangeError,
        );
        expect(() => aggregateValues([1, 2], { buckets: Number.NaN })).toThrow(
            RangeError,
        );
        expect(() =>
            aggregateValues([1, 2], {
                buckets: 1,
                method: 'median' as AggregateMethod,
            }),
        ).toThrow(RangeError);
    });
});

describe('aggregate', () => {
    it('returns data no longer than buckets unchanged, each series a plain list in the order of labels', () => {
        const out = aggregate(
            {
                series: [
                    { label: 'A', data: [1, 2, 3], color: 'red' },
                    {
                        label: 'B',
                        data: [
                            { label: 'Mar', value: 9 },
                            { label: 'Jan', value: 7 },
                        ],
                    },
                ],
                labels: ['Jan', 'Feb', 'Mar'],
            },
            { buckets: 10 },
        );
        expect(out).toEqual({
            series: [
                { label: 'A', data: [1, 2, 3], color: 'red' },
                { label: 'B', data: [7, null, 9] },
            ],
            labels: ['Jan', 'Feb', 'Mar'],
            index: [0, 1, 2],
        });
    });

    it('returns nothing for no series and no labels', () => {
        expect(aggregate({ series: [] }, { buckets: 10 })).toEqual({
            series: [],
            labels: [],
            index: [],
        });
        expect(
            aggregate({ series: [{ label: 'A', data: [] }] }, { buckets: 10 }),
        ).toEqual({
            series: [{ label: 'A', data: [] }],
            labels: [],
            index: [],
        });
    });

    it('keeps every series’ peaks, each series its real value at every category kept', () => {
        const a = wave(10_000);
        const b = a.map((v) => -v + 3);
        b[123] = 5000;
        const labels = a.map((_, i) => `t${i}`);
        const out = aggregate(
            {
                series: [
                    { label: 'A', data: a },
                    { label: 'B', data: b },
                ],
                labels,
            },
            { buckets: 100 },
        );
        expect(out.series[0]?.data).toContain(1000);
        expect(out.series[0]?.data).toContain(-1000);
        expect(out.series[1]?.data).toContain(5000);
        out.index.forEach((source, k) => {
            expect(out.labels[k]).toBe(`t${source}`);
            expect(out.series[0]?.data[k]).toBe(a[source]);
            expect(out.series[1]?.data[k]).toBe(b[source]);
        });
        // No gap where the source had none.
        expect(out.series.flatMap((s) => s.data)).not.toContain(null);
        expect(out.index.length).toBeLessThanOrEqual(2 + 100 * 2 * 2);
    });

    it('names an averaged or summed bucket after its first category, and a last one after its last', () => {
        const input = {
            series: [{ label: 'Sales', data: [1, 2, 3, 4, 5, 6] }],
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        };
        expect(aggregate(input, { buckets: 2, method: 'sum' })).toEqual({
            series: [{ label: 'Sales', data: [6, 15] }],
            labels: ['Mon', 'Thu'],
            index: [0, 3],
        });
        expect(aggregate(input, { buckets: 2, method: 'last' }).labels).toEqual(
            ['Wed', 'Sat'],
        );
    });

    it('names a category the source left unnamed by its place in the source, once thinned', () => {
        const out = aggregate(
            { series: [{ label: 'A', data: [1, 2, 3, 4, 5, 6, 7, 8] }] },
            { buckets: 4, method: 'mean' },
        );
        expect(out.labels).toEqual(['1', '3', '5', '7']);
        expect(
            aggregate(
                { series: [{ label: 'A', data: [1, 2] }] },
                { buckets: 4 },
            ).labels,
        ).toEqual([]);
    });

    it('lines up `{ label, value }` series by category before thinning', () => {
        const labels = Array.from({ length: 1000 }, (_, i) => `c${i}`);
        const out = aggregate(
            {
                series: [
                    {
                        label: 'A',
                        data: labels.map((label, i) => ({
                            label,
                            value: i === 500 ? 99 : 1,
                        })),
                    },
                ],
            },
            { buckets: 10 },
        );
        expect(out.series[0]?.data).toContain(99);
        expect(out.labels[out.series[0]?.data.indexOf(99) ?? -1]).toBe('c500');
    });
});

describe('aggregatePoints', () => {
    it('returns a series no longer than buckets unchanged', () => {
        const data = [
            { x: 1, y: 1 },
            { x: null, y: 2 },
            { x: 1, y: 1 },
        ];
        const out = aggregatePoints(
            { series: [{ label: 'A', data, color: 'red' }] },
            { buckets: 3 },
        );
        expect(out).toEqual({
            series: [{ label: 'A', data, color: 'red' }],
            index: [[0, 1, 2]],
        });
    });

    it('returns nothing for no series or no points', () => {
        expect(aggregatePoints({ series: [] }, { buckets: 4 })).toEqual({
            series: [],
            index: [],
        });
        expect(
            aggregatePoints(
                { series: [{ label: 'A', data: [] }] },
                { buckets: 4 },
            ),
        ).toEqual({ series: [{ label: 'A', data: [] }], index: [[]] });
    });

    it('keeps the first point of each grid cell, in source order, and the outliers', () => {
        // A dense cloud near the origin and one outlier far out.
        const data = Array.from({ length: 10_000 }, (_, i) => ({
            x: (i % 100) / 100,
            y: Math.floor(i / 100) / 100,
        }));
        data.push({ x: 50, y: 50 });
        data.push({ x: Number.NaN, y: 3 });
        const out = aggregatePoints(
            { series: [{ label: 'A', data }] },
            { buckets: 10 },
        );
        const kept = out.index[0] ?? [];
        expect(kept[0]).toBe(0);
        expect(kept).toContain(10_000);
        expect(kept).not.toContain(10_001);
        expect(kept).toEqual([...kept].sort((a, b) => a - b));
        expect(out.series[0]?.data).toEqual(kept.map((i) => data[i]));
        // At most a point a cell.
        expect(kept.length).toBeLessThanOrEqual(100);
    });

    it('lays one grid over every series, and keeps the rows given', () => {
        const line = (y: number) =>
            Array.from({ length: 1000 }, (_, i) => ({ x: i, y }));
        const out = aggregatePoints(
            {
                series: [
                    { label: 'Low', data: line(0) },
                    { label: 'High', data: line(100) },
                ],
            },
            { buckets: 20, rows: 2 },
        );
        expect(out.index[0]).toHaveLength(20);
        expect(out.index[1]).toHaveLength(20);
        const one = aggregatePoints(
            { series: [{ label: 'Low', data: line(0) }] },
            { buckets: 20, rows: 1 },
        );
        expect(one.index[0]).toHaveLength(20);
    });

    it('turns down buckets or rows under 1', () => {
        expect(() => aggregatePoints({ series: [] }, { buckets: 0 })).toThrow(
            RangeError,
        );
        expect(() =>
            aggregatePoints({ series: [] }, { buckets: 4, rows: -1 }),
        ).toThrow(RangeError);
    });
});
