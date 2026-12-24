// @vitest-environment node
import { expect, it } from 'vitest';
import {
    type AggregateMethod,
    aggregate,
    aggregatePoints,
    aggregateValues,
} from './chart-data.js';

const million = Array.from(
    { length: 1_000_000 },
    (_, i) => Math.sin(i / 1000) * 100 + (i % 7),
);
const points = million.map((y, x) => ({ x, y }));

/** The fastest of three runs, in ms: a server runs it warm, and one slow run is the machine, not the code. */
function fastest(run: () => void): number {
    let best = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 3; k++) {
        const start = performance.now();
        run();
        best = Math.min(best, performance.now() - start);
    }
    return best;
}

it('imports and runs in Node without a document', () => {
    expect(typeof document).toBe('undefined');
    expect(typeof window).toBe('undefined');
    const out = aggregate(
        { series: [{ label: 'A', data: [1, 5, 2, 8, 3] }] },
        { buckets: 2 },
    );
    expect(out.index[0]).toBe(0);
    expect(out.index.at(-1)).toBe(4);
});

it.each([
    'min-max',
    'lttb',
    'mean',
    'sum',
    'last',
] as AggregateMethod[])('aggregates 1,000,000 values in under 100 ms by %s', (method) => {
    expect(
        fastest(() => aggregateValues(million, { buckets: 1000, method })),
    ).toBeLessThan(100);
});

it('aggregates 1,000,000 points in under 100 ms', () => {
    expect(
        fastest(() =>
            aggregatePoints(
                { series: [{ label: 'A', data: points }] },
                { buckets: 200 },
            ),
        ),
    ).toBeLessThan(100);
});
