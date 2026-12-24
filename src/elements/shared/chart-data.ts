/**
 * Shrinks a chart's data before it reaches the page: what a chart can show is
 * about one value per pixel of its width, and every value past that is sent,
 * parsed and drawn for nothing. Run it where the data is, in a Server
 * Component, a route handler or Node, and pass what it returns to the chart.
 * The module has no Lit, no DOM and no side effects.
 *
 * Each function returns the data in the shape the charts take, with `index`:
 * where each kept value was in the data it was given. A chart's
 * `hmi-point-focus` reports a point's place in the data the chart received;
 * `index` turns that back into the source row.
 *
 * @example
 * ```ts
 * import { aggregate } from '@ninoverse/hmi-components/wc/chart-data';
 *
 * const { series, labels, index } = aggregate(
 *     { series: [{ label: 'Load', data: readings }], labels: times },
 *     { buckets: 800 },
 * );
 * // <hmi-line-chart .series=${series} .labels=${labels}>, and on
 * // hmi-point-focus, the source row is readings[index[event.detail.index]].
 * ```
 *
 * @module
 */
import {
    type CategorySeries,
    type CategoryValue,
    categoryData,
    isValue as drawable,
} from './chart-values.js';

export type { CategorySeries, CategoryValue };

// A local binding, called in every loop: an imported one may be read through
// a module record on each call, as Vitest's and some bundlers' interop do.
const isValue = drawable;

/**
 * How a bucket of values becomes what the chart draws:
 *
 * - `min-max`: the bucket's lowest and highest values, in their order, so
 *   every peak and every dip stays. Up to two values a bucket.
 * - `lttb`: Largest-Triangle-Three-Buckets, the one value a bucket that keeps
 *   the line's shape best. Smoother than `min-max`, but a narrow peak can go.
 * - `mean`: the bucket's average, named after its first category.
 * - `sum`: the bucket's total, named after its first category, such as a
 *   week's sales from daily ones.
 * - `last`: the bucket's last value, named after its last category, such as
 *   a closing price.
 */
export type AggregateMethod = 'min-max' | 'lttb' | 'mean' | 'sum' | 'last';

/** How {@link aggregate} and {@link aggregateValues} shrink the data. */
export interface AggregateOptions {
    /**
     * How many buckets to cut the categories into: about the plot's width in
     * px. Data with no more categories than this comes back unchanged. A whole
     * number, 1 or more.
     */
    buckets: number;
    /** How each bucket is reduced. @default 'min-max' */
    method?: AggregateMethod;
}

/** A category chart's data, as line, area and bar charts take it. */
export interface CategoryChartData {
    series: readonly CategorySeries[];
    /** The categories, in order. Optional, as on the charts. */
    labels?: readonly string[];
}

/** One series of {@link aggregate}'s result: its values a plain list, one per kept category. */
export type AggregatedSeries = Omit<CategorySeries, 'data'> & {
    data: (number | null)[];
};

/** What {@link aggregate} returns: the chart's `series` and `labels`, and where each category came from. */
export interface AggregatedCategories {
    /** Each series, its other fields as given, its `data` a value per kept category: `null` is a gap. */
    series: AggregatedSeries[];
    /**
     * The kept categories' names. Once the data is thinned, a category the
     * source left unnamed is named by its place in the source, from 1, as the
     * chart would.
     */
    labels: string[];
    /**
     * Each kept category's place in the source: the category kept, or, for
     * `mean` and `sum`, the bucket's first.
     */
    index: number[];
}

/** What {@link aggregateValues} returns: the values a sparkline takes, and where each came from. */
export interface AggregatedValues {
    data: (number | null)[];
    /** Each kept value's place in the source, as {@link AggregatedCategories.index}. */
    index: number[];
}

/** An `{ x, y }` point. A point whose `x` or `y` is `null` or `NaN` is left out. */
export interface XYPoint {
    x: number | null;
    y: number | null;
}

/** One series of `{ x, y }` points, as the scatter plot takes it. */
export interface XYSeries {
    label: string;
    data: readonly XYPoint[];
    color?: string;
}

/** How {@link aggregatePoints} shrinks the points. */
export interface AggregatePointsOptions {
    /**
     * How many columns the grid has: about the plot's width in px over a
     * marker's width. A series with no more points than this comes back
     * unchanged. A whole number, 1 or more.
     */
    buckets: number;
    /** How many rows the grid has. A whole number, 1 or more. @default buckets */
    rows?: number;
}

/** What {@link aggregatePoints} returns: the scatter plot's `series`, and where each point came from. */
export interface AggregatedPoints {
    series: (Omit<XYSeries, 'data'> & { data: XYPoint[] })[];
    /** Each series' kept points' places in its source `data`. */
    index: number[][];
}

const methods: readonly AggregateMethod[] = [
    'min-max',
    'lttb',
    'mean',
    'sum',
    'last',
];

function whole(value: number, name: string): number {
    if (!Number.isFinite(value) || value < 1) {
        throw new RangeError(`${name} must be 1 or more, not ${value}`);
    }
    return Math.floor(value);
}

function methodOf(method: AggregateMethod | undefined): AggregateMethod {
    const chosen = method ?? 'min-max';
    if (!methods.includes(chosen)) {
        throw new RangeError(
            `method must be one of ${methods.join(', ')}, not ${String(method)}`,
        );
    }
    return chosen;
}

type Row = readonly (number | null | undefined)[];

/** Where bucket `b` of `buckets` over `n` values starts. */
const edge = (b: number, n: number, buckets: number) =>
    Math.floor((b * n) / buckets);

/**
 * The places to keep, sorted, for the methods that keep source values: each
 * row's own picks, so that every row shows its real value at every place and
 * no line gets a new break. A bucket where no row has a value keeps its first
 * place, a gap, so the break still shows.
 */
function picks(
    rows: readonly Row[],
    n: number,
    buckets: number,
    method: 'min-max' | 'lttb',
): number[] {
    const keep = new Uint8Array(n);
    keep[0] = 1;
    keep[n - 1] = 1;
    if (method === 'min-max') {
        for (let b = 0; b < buckets; b++) {
            const from = edge(b, n, buckets);
            const to = edge(b + 1, n, buckets);
            let any = false;
            for (const row of rows) {
                let lo = -1;
                let hi = -1;
                for (let i = from; i < to; i++) {
                    const v = row[i];
                    if (!isValue(v)) continue;
                    if (lo < 0 || v < (row[lo] as number)) lo = i;
                    if (hi < 0 || v > (row[hi] as number)) hi = i;
                }
                if (lo >= 0) {
                    keep[lo] = 1;
                    keep[hi] = 1;
                    any = true;
                }
            }
            if (!any && from < to) keep[from] = 1;
        }
    } else {
        for (const row of rows) lttb(row, n, buckets, keep);
        // A middle bucket where no row has a value keeps a gap.
        const middle = Math.max(buckets - 2, 0);
        for (let b = 0; b < middle; b++) {
            const from = 1 + edge(b, n - 2, middle);
            const to = 1 + edge(b + 1, n - 2, middle);
            if (!rows.some((row) => hasValue(row, from, to))) keep[from] = 1;
        }
    }
    const kept: number[] = [];
    for (let i = 0; i < n; i++) if (keep[i]) kept.push(i);
    return kept;
}

function hasValue(row: Row, from: number, to: number): boolean {
    for (let i = from; i < to; i++) if (isValue(row[i])) return true;
    return false;
}

/**
 * Marks in `keep` the places Largest-Triangle-Three-Buckets picks for `row`:
 * its first and last, and in each of `buckets - 2` middle buckets the value
 * that makes the largest triangle with the last pick and the next bucket's
 * average. Gaps are passed over.
 */
function lttb(row: Row, n: number, buckets: number, keep: Uint8Array): void {
    const middle = Math.max(buckets - 2, 0);
    let a = isValue(row[0]) ? 0 : -1;
    for (let b = 0; b < middle; b++) {
        const from = 1 + edge(b, n - 2, middle);
        const to = 1 + edge(b + 1, n - 2, middle);
        // The next bucket's average, or the last value for the last bucket.
        const nextFrom = to;
        const nextTo = b + 1 < middle ? 1 + edge(b + 2, n - 2, middle) : n;
        let cx = 0;
        let cy = 0;
        let count = 0;
        for (let i = nextFrom; i < nextTo; i++) {
            const v = row[i];
            if (!isValue(v)) continue;
            cx += i;
            cy += v;
            count++;
        }
        let best = -1;
        let area = -1;
        for (let i = from; i < to; i++) {
            const v = row[i];
            if (!isValue(v)) continue;
            if (a < 0 || count === 0) {
                // Nothing to measure against: keep the first value.
                best = i;
                break;
            }
            const ay = row[a] as number;
            const size = Math.abs(
                (a - cx / count) * (v - ay) - (a - i) * (cy / count - ay),
            );
            if (size > area) {
                area = size;
                best = i;
            }
        }
        if (best >= 0) {
            keep[best] = 1;
            a = best;
        }
    }
}

/** Each row reduced to a value per bucket, by `mean`, `sum` or `last`. */
function reduce(
    rows: readonly Row[],
    n: number,
    buckets: number,
    method: 'mean' | 'sum' | 'last',
): { index: number[]; values: (number | null)[][] } {
    const index: number[] = [];
    const values: (number | null)[][] = rows.map(() => []);
    for (let b = 0; b < buckets; b++) {
        const from = edge(b, n, buckets);
        const to = edge(b + 1, n, buckets);
        if (from === to) continue;
        index.push(method === 'last' ? to - 1 : from);
        rows.forEach((row, r) => {
            let total = 0;
            let count = 0;
            let last: number | null = null;
            for (let i = from; i < to; i++) {
                const v = row[i];
                if (!isValue(v)) continue;
                total += v;
                count++;
                last = v;
            }
            values[r]?.push(
                count === 0
                    ? null
                    : method === 'last'
                      ? last
                      : method === 'sum'
                        ? total
                        : total / count,
            );
        });
    }
    return { index, values };
}

/** `rows` shrunk to `buckets` by `method`: each row's values, and where each came from. */
function shrink(
    rows: readonly Row[],
    n: number,
    buckets: number,
    method: AggregateMethod,
): { index: number[]; values: (number | null)[][] } {
    if (n <= buckets) {
        const index = Array.from({ length: n }, (_, i) => i);
        return {
            index,
            values: rows.map((row) => index.map((i) => row[i] ?? null)),
        };
    }
    if (method === 'min-max' || method === 'lttb') {
        const index = picks(rows, n, buckets, method);
        return {
            index,
            values: rows.map((row) => index.map((i) => row[i] ?? null)),
        };
    }
    return reduce(rows, n, buckets, method);
}

/**
 * Shrinks a category chart's data, the `series` and `labels` of a line, area
 * or bar chart, to about `buckets` categories. The series share the
 * categories kept: with `min-max` and `lttb`, each series' own picks, so every
 * series keeps its peaks and shows its real value at every category kept,
 * which is up to two categories a bucket for each series.
 *
 * Data with no more categories than `buckets` comes back as it is, each
 * series' `data` as a plain list in the order of `labels`. A category where
 * no series has a value stays a gap. Throws a `RangeError` for a `buckets`
 * under 1 or an unknown `method`.
 */
export function aggregate(
    { series, labels = [] }: CategoryChartData,
    { buckets, method }: AggregateOptions,
): AggregatedCategories {
    const count = whole(buckets, 'buckets');
    const how = methodOf(method);
    const data = categoryData(series, labels);
    const n = data.count;
    const { index, values } = shrink(data.values, n, count, how);
    return {
        series: series.map((s, si) => ({ ...s, data: values[si] ?? [] })),
        labels:
            n <= count
                ? data.labels.slice(0, n)
                : index.map((i) => data.labels[i] ?? String(i + 1)),
        index,
    };
}

/**
 * Shrinks a plain list of values, a sparkline's `data`, to about `buckets`
 * values, as {@link aggregate} does for one series.
 */
export function aggregateValues(
    data: readonly (number | null)[],
    { buckets, method }: AggregateOptions,
): AggregatedValues {
    const { index, values } = shrink(
        [data],
        data.length,
        whole(buckets, 'buckets'),
        methodOf(method),
    );
    return { data: values[0] ?? [], index };
}

/**
 * Shrinks a scatter plot's `series` by laying a grid of `buckets` columns and
 * `rows` rows over all their points, and keeping, in each series, the first
 * point in each cell that has any. The cloud keeps its outline, its edges
 * and its outliers, as the plot draws them at that size; only how crowded a
 * crowded area looks is lost. Points stay in their source order.
 *
 * A series with no more points than `buckets` comes back as it is. A point
 * whose `x` or `y` is `null` or `NaN` is left out of a series that is
 * shrunk, as the plot leaves it out. Throws a `RangeError` for a `buckets` or
 * `rows` under 1.
 */
export function aggregatePoints(
    { series }: { series: readonly XYSeries[] },
    { buckets, rows }: AggregatePointsOptions,
): AggregatedPoints {
    const cols = whole(buckets, 'buckets');
    const lines = rows === undefined ? cols : whole(rows, 'rows');
    let xlo = Number.POSITIVE_INFINITY;
    let xhi = Number.NEGATIVE_INFINITY;
    let ylo = Number.POSITIVE_INFINITY;
    let yhi = Number.NEGATIVE_INFINITY;
    for (const s of series) {
        for (const { x, y } of s.data) {
            if (!isValue(x) || !isValue(y)) continue;
            if (x < xlo) xlo = x;
            if (x > xhi) xhi = x;
            if (y < ylo) ylo = y;
            if (y > yhi) yhi = y;
        }
    }
    const cell = (v: number, lo: number, hi: number, size: number) =>
        hi > lo
            ? Math.min(size - 1, Math.floor(((v - lo) / (hi - lo)) * size))
            : 0;
    const index: number[][] = [];
    const out = series.map((s) => {
        if (s.data.length <= cols) {
            index.push(s.data.map((_, i) => i));
            return { ...s, data: [...s.data] };
        }
        // A flag a cell, or a set where the grid is too large for one.
        const flags =
            cols * lines <= 1 << 24 ? new Uint8Array(cols * lines) : undefined;
        const taken = new Set<number>();
        const kept: number[] = [];
        for (let i = 0; i < s.data.length; i++) {
            const { x, y } = s.data[i] as XYPoint;
            if (!isValue(x) || !isValue(y)) continue;
            const at =
                cell(y, ylo, yhi, lines) * cols + cell(x, xlo, xhi, cols);
            if (flags) {
                if (flags[at]) continue;
                flags[at] = 1;
            } else {
                if (taken.has(at)) continue;
                taken.add(at);
            }
            kept.push(i);
        }
        index.push(kept);
        return { ...s, data: kept.map((i) => s.data[i] as XYPoint) };
    });
    return { series: out, index };
}
