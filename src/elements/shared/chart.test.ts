import { describe, expect, it } from 'vitest';
import {
    axisLeft,
    extent,
    linePath,
    niceTicks,
    renderCartesianGrid,
    runs,
    wholeCount,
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
        expect(ticks(5, 5)).toEqual([5, 5.5, 6, 6.5, 7, 7.5]);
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
