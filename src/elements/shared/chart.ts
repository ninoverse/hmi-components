import {
    css,
    isServer,
    type ReactiveController,
    type ReactiveElement,
    type SVGTemplateResult,
    svg,
} from 'lit';
import type { ChartTooltipItem } from '../chart-tooltip/chart-tooltip.js';
import { aggregate, aggregateValues } from './chart-data.js';
import {
    type CategoryData,
    type CategorySeries,
    isValue,
} from './chart-values.js';
import type { FillPattern } from './fill-pattern.js';
import type { LineDash } from './line-dash.js';
import type { PointShape } from './point-shape.js';
import type { ChartTable } from './sized-chart.js';

export {
    type CategoryData,
    type CategorySeries,
    type CategoryValue,
    categoryData,
    isValue,
} from './chart-values.js';

/** What the grid needs to know about the plot area. */
export interface CartesianGridOptions {
    /** Grid area width in px. */
    width: number;
    /** Grid area height in px. */
    height: number;
    /** Number of horizontal grid lines, less one: `rows` bands. */
    rows: number;
    /** Number of vertical grid lines, less one: `cols` bands. */
    cols: number;
    /** Inset from each edge, in px. */
    padding: number;
    /** Draw the horizontal lines. */
    horizontal: boolean;
    /** Draw the vertical lines. */
    vertical: boolean;
    /** Where the horizontal lines go, as y coordinates in the grid area. Evenly spaced without them. */
    rowsAt?: readonly number[];
    /** Where the vertical lines go, as x coordinates in the grid area. Evenly spaced without them. */
    colsAt?: readonly number[];
}

/**
 * The lines of a Cartesian grid, as an SVG `<g>` to place inside a chart's own
 * `<svg>`. The charts that draw a grid share it. Style the lines with {@link cartesianGridStyles}: an SVG
 * presentation attribute cannot resolve a CSS custom property, so the stroke
 * comes from a class.
 */
export function renderCartesianGrid({
    width,
    height,
    rows,
    cols,
    padding,
    horizontal,
    vertical,
    rowsAt,
    colsAt,
}: CartesianGridOptions): SVGTemplateResult {
    const left = padding;
    const right = width - padding;
    const top = padding;
    const bottom = height - padding;
    const innerW = right - left;
    const innerH = bottom - top;
    const bands = (n: number) => wholeCount(n, 1);
    const hLines = !horizontal
        ? []
        : rowsAt
          ? rowsAt.map((y) => top + y)
          : Array.from(
                { length: bands(rows) + 1 },
                (_, i) => top + (innerH * i) / bands(rows),
            );
    const vLines = !vertical
        ? []
        : colsAt
          ? colsAt.map((x) => left + x)
          : Array.from(
                { length: bands(cols) + 1 },
                (_, i) => left + (innerW * i) / bands(cols),
            );
    return svg`<g class="cartesian-grid">
        ${hLines.map(
            (y) =>
                svg`<line part="grid-line" class="cartesian-grid__line" x1=${left} y1=${y} x2=${right} y2=${y} />`,
        )}
        ${vLines.map(
            (x) =>
                svg`<line part="grid-line" class="cartesian-grid__line" x1=${x} y1=${top} x2=${x} y2=${bottom} />`,
        )}
    </g>`;
}

/** The stroke of the grid lines, for every element that renders them. */
export const cartesianGridStyles = css`
    .cartesian-grid__line {
        stroke: var(--_chart-grid);
        stroke-width: 1;
    }
`;

/**
 * The default colour of the item at `index`: the theme's chart colours,
 * `--chart-1` to `--chart-8`, in order, `--chart-1` being the primary. The
 * theme generator orders them so neighbours stay apart under colour
 * blindness; past eight they repeat. A theme written by hand without them
 * falls back to the primary. In an ink card they are the card's
 * `--on-panel-chart-1` to `8`, the other scheme's colours, which hold 3:1 on
 * the inverse surface.
 */
export function paletteColor(index: number): string {
    const n = (Math.max(0, Math.floor(index)) % 8) + 1;
    return `var(--on-panel-chart-${n}, var(--chart-${n}, var(--primary)))`;
}

/**
 * The primary as a chart's single colour, the default of a gauge, a heatmap
 * and a sparkline: `--primary` on the page, and in an ink card the first of
 * its chart colours, the other scheme's primary.
 */
export const CHART_PRIMARY = 'var(--on-panel-chart-1, var(--primary))';

/**
 * The colours a chart draws its text and its quiet parts in, as private
 * properties on the host, which each chart's styles read: the colours of an
 * ink or accent card around it, its `--on-panel*` tokens, else the page's.
 * Text and muted text; the surface behind the chart, which parts marks and
 * mixes a heatmap's shades; an empty track, such as a gauge's or the gaps of
 * a funnel; the grid; and an edge that has to show, such as a zero line.
 * Every chart has them through `sizedChartStyles`.
 */
export const chartColours = css`
    :host {
        --_chart-text: var(--on-panel, var(--on-surface));
        --_chart-text-muted: var(--on-panel-variant, var(--on-surface-variant));
        --_chart-surface: var(--on-panel-surface, var(--surface));
        --_chart-track: var(--on-panel-track, var(--surface-container-highest));
        --_chart-grid: var(--on-panel-track, var(--outline-variant));
        --_chart-edge: var(--on-panel-outline, var(--outline));
    }
`;

/** Space the Cartesian charts leave around the plot area, in px. */
export const AXIS = { left: 44, bottom: 28, top: 12, right: 12 } as const;

/** One part of a whole: a donut's segment or a funnel's stage. */
export interface ChartItem {
    /** The item's name. */
    label: string;
    /** The item's magnitude. `null` or `NaN` counts as nothing. */
    value: number | null;
    /** The item's colour: any CSS colour, including a token such as `var(--primary)`. Defaults to the item's chart colour, `--chart-1` for the first. */
    color?: string;
}

/**
 * The name a category chart gives itself without `label`: its kind, its
 * series and its categories, such as “Line chart, 2 series, Jan to Jun”.
 */
export function categoryChartName(
    kind: string,
    series: readonly { label: string }[],
    data: CategoryData,
): string {
    return `${kind}, ${seriesSummary(series)}, ${categorySummary(data.labels, data.count)}`;
}

/**
 * A category chart's data as a table: a row per category, headed by its
 * label, or its place from 1 where `labels` has none, and a column per series,
 * each value written by `write`, a gap left empty.
 */
export function categoryTable(
    series: readonly { label: string }[],
    data: CategoryData,
    write: (value: number) => string,
): ChartTable {
    return {
        columns: series.map((s) => s.label),
        rows: Array.from({ length: data.count }, (_, i) => ({
            label: data.labels[i] ?? String(i + 1),
            cells: data.values.map((row) => {
                const value = row[i];
                return isValue(value) ? write(value) : '';
            }),
        })),
    };
}

/**
 * A donut's or a funnel's items as a table: a row per item, headed by its
 * label, with its value and its share of `whole`, such as “820 (68%)”; an
 * item with no value has an empty cell, a negative one its value alone, with
 * no share, and one that `hidden` marks says “hidden” in place of its share.
 */
export function itemTable(
    items: readonly ChartItem[],
    whole: number,
    format: ChartFormat,
    hidden: (index: number) => boolean = () => false,
): ChartTable {
    return {
        columns: [],
        rows: items.map((item, i) => {
            const { value } = item;
            let cell = '';
            if (isValue(value)) {
                const written = format.format(value);
                cell = hidden(i)
                    ? `${written} (hidden)`
                    : value < 0
                      ? written
                      : `${written} (${format.share(value / (whole || 1))})`;
            }
            return { label: item.label, cells: [cell] };
        }),
    };
}

/** The mark a chart rings at the point a reader is at, in the drawing's coordinates. */
export type ChartMark =
    /** A dot of this radius at the point, in `color`, in `shape` if it is not a circle: for a line or a scatter point. */
    | { circle: number; color: string; shape?: PointShape }
    /** A box, `[x, y, width, height]`: a bar or a cell. */
    | { rect: readonly [number, number, number, number] }
    /** A shape: a segment, a band or a polygon's corner. */
    | { path: string };

/** A point a reader can be at, by keyboard or pointer, with what its tooltip says. */
export interface ChartPoint {
    /** The series, or the item, it belongs to, as an index. */
    series: number;
    /** Its place in its series: its category, or its place in the data. */
    index: number;
    value: number;
    /** Where the tooltip points, in the drawing's coordinates. */
    x: number;
    y: number;
    mark: ChartMark;
    /** Whether the pointer at `x`, `y` is on it. Without it, the pointer is on it within `HIT_RADIUS` of its `x` and `y`. */
    hit?: (x: number, y: number) => boolean;
    /** The tooltip's heading, such as the category. */
    heading: string;
    /** The tooltip's rows, such as each series' value at the category. */
    rows: ChartTooltipItem[];
}

/** How near a point the pointer is on it, in px: about a fingertip. */
export const HIT_RADIUS = 24;

/** Whether `x`, `y` is in the box at `left`, `top`, `width` wide and `height` tall. */
export const inBox =
    (left: number, top: number, width: number, height: number) =>
    (x: number, y: number): boolean =>
        x >= left && x <= left + width && y >= top && y <= top + height;

/** The point the pointer at `x`, `y` is on: of those it is on, the one whose `x` and `y` are nearest. */
export function pointAt(
    lanes: readonly (readonly ChartPoint[])[],
    x: number,
    y: number,
): ChartPoint | undefined {
    let best: ChartPoint | undefined;
    let nearest = Number.POSITIVE_INFINITY;
    for (const lane of lanes) {
        for (const point of lane) {
            const distance = Math.hypot(point.x - x, point.y - y);
            const on = point.hit ? point.hit(x, y) : distance <= HIT_RADIUS;
            if (on && distance < nearest) {
                best = point;
                nearest = distance;
            }
        }
    }
    return best;
}

/** Where a category chart's value is drawn, and how it is ringed and hit. */
export type CategoryPlace = (
    series: number,
    index: number,
    value: number,
    /** Its place among the categories drawn, where that differs from `index`. */
    drawnAt: number,
) => Pick<ChartPoint, 'x' | 'y' | 'mark' | 'hit'>;

/**
 * A category chart's points: a lane per series it shows, a point per value
 * it draws, placed by `place`. A point's tooltip is its category, with each
 * shown series' value there, written by `write`, keyed by `marker`, the
 * shape the chart's legend draws, `dash`, a line's pattern, and `pattern`,
 * a bar's texture: the point's
 * own series first and marked `current`, so the tooltip and what a key's
 * move reads say which series the reader is on. `index` gives each
 * category's place in the data the chart was given, where it draws only some
 * of them: a point's `index`, and what `place` takes, is that place.
 */
export function categoryLanes(
    series: readonly CategorySeries[],
    data: CategoryData,
    shown: (series: number) => boolean,
    write: (value: number) => string,
    place: CategoryPlace,
    index?: readonly number[],
    marker?: ChartTooltipItem['marker'],
    dash?: (series: number) => LineDash,
    pattern?: (series: number) => FillPattern,
): ChartPoint[][] {
    const rows = (index: number, own: number): ChartTooltipItem[] => {
        const all = series.flatMap((s, si) => {
            const value = data.values[si]?.[index];
            if (!shown(si) || !isValue(value)) return [];
            return [
                {
                    label: s.label,
                    value: write(value),
                    color: s.color ?? paletteColor(si),
                    ...(marker ? { marker } : {}),
                    ...(dash ? { dash: dash(si) } : {}),
                    ...(pattern ? { pattern: pattern(si) } : {}),
                    ...(si === own ? { current: true } : {}),
                },
            ];
        });
        return [
            ...all.filter((r) => r.current),
            ...all.filter((r) => !r.current),
        ];
    };
    return series.map((_, si) => {
        if (!shown(si)) return [];
        return (data.values[si] ?? []).flatMap((value, at) => {
            if (!isValue(value)) return [];
            const source = index?.[at] ?? at;
            return [
                {
                    series: si,
                    index: source,
                    value,
                    ...place(si, source, value, at),
                    heading: data.labels[at] ?? String(source + 1),
                    rows: rows(at, si),
                },
            ];
        });
    });
}

/** Every value of every row, in turn, for `extent()`. */
export function* everyValue(
    rows: readonly (readonly (number | null)[])[],
): Generator<number | null> {
    for (const row of rows) yield* row;
}

/** `n` and the noun for it, such as "1 point" or "3 points". */
export const counted = (n: number, one: string, many: string): string =>
    `${n} ${n === 1 ? one : many}`;

/** What the series are, for a chart's name: the one series' name, or how many there are. */
export function seriesSummary(series: readonly { label: string }[]): string {
    const [only] = series;
    return series.length === 1 && only?.label
        ? only.label
        : `${series.length} series`;
}

/** What the categories cover, for a chart's name: "Jan to Jun", or how many there are. */
export function categorySummary(
    labels: readonly string[],
    count: number,
): string {
    const first = labels[0];
    const last = labels[count - 1] ?? labels[labels.length - 1];
    if (!first || !last) return counted(count, 'value', 'values');
    return first === last ? first : `${first} to ${last}`;
}

/** A count of 1 or more, such as grid bands or ticks: a whole number, else `fallback`. */
export function wholeCount(value: number, fallback: number): number {
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : fallback;
}

/**
 * The smallest and largest of the values that can be drawn, without spreading
 * them into a call; `[0, 0]` when there are none.
 */
export function extent(
    values: Iterable<number | null | undefined>,
): [number, number] {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const value of values) {
        if (!isValue(value)) continue;
        if (value < lo) lo = value;
        if (value > hi) hi = value;
    }
    return lo > hi ? [0, 0] : [lo, hi];
}

/** The round step, 1, 2 or 5 times a power of ten, nearest to cutting `span` into `count` bands. */
function niceStep(span: number, count: number): number {
    const raw = span / count;
    const power = 10 ** Math.floor(Math.log10(raw));
    const f = raw / power;
    // The thresholds are the geometric means of 1, 2, 5 and 10.
    return (
        (f >= Math.sqrt(50)
            ? 10
            : f >= Math.sqrt(10)
              ? 5
              : f >= Math.sqrt(2)
                ? 2
                : 1) * power
    );
}

/** `value` to `digits` decimals, without the float error of a multiple of a step, and never -0. */
const round = (value: number, digits: number) =>
    Number(value.toFixed(digits)) + 0;

/** The digits after the decimal point that a step's multiples need. */
export function stepDecimals(step: number): number {
    return Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
}

/** An axis's range and its ticks. */
export interface Ticks {
    /** The lower end of the range. */
    lo: number;
    /** The upper end of the range. */
    hi: number;
    /** The distance between two ticks. */
    step: number;
    /** The ticks: the multiples of `step` from `lo` to `hi`. */
    values: number[];
}

/**
 * Ticks on round numbers, 1, 2 or 5 times a power of ten, about `count` bands
 * apart. The range is `lo` to `hi` widened to the ticks around them; a `min`
 * or `max` set by the page is kept as it is.
 */
export function niceTicks(
    lo: number,
    hi: number,
    count: number,
    min?: number,
    max?: number,
): Ticks {
    const bands = wholeCount(count, 1);
    let from = isValue(min) ? min : lo;
    let to = isValue(max) ? max : hi;
    if (to < from) [from, to] = [to, from];
    if (to === from) {
        // A flat range: a band around the value, the value in its middle
        // where neither end is set, or 0 to 1 for zeros.
        const pad = Math.abs(from) / 2 || 1;
        if (from !== 0 && !isValue(min) && !isValue(max)) {
            from -= pad / 2;
            to += pad / 2;
        } else if (!isValue(max)) to = from + pad;
        else from = to - pad;
    }
    // Widen the ends to the ticks around them, and pick the step again for
    // the wider range, which may want the next round step.
    let step = niceStep(to - from, bands);
    const widen = () => {
        const d = stepDecimals(step);
        if (!isValue(min))
            from = round(Math.floor(from / step + 1e-9) * step, d);
        if (!isValue(max)) to = round(Math.ceil(to / step - 1e-9) * step, d);
    };
    for (let i = 0; i < 3; i++) {
        widen();
        const next = niceStep(to - from, bands);
        if (next === step) break;
        step = next;
    }
    widen();
    const digits = stepDecimals(step);
    const values: number[] = [];
    for (
        let k = Math.ceil(from / step - 1e-9);
        k <= Math.floor(to / step + 1e-9);
        k++
    ) {
        values.push(round(k * step, digits));
    }
    return { lo: from, hi: to, step, values };
}

/** The geometry a category chart is drawn in. */
export interface CategoryScale {
    /** The y-axis ticks, and the labels the chart writes for them. */
    ticks: Ticks;
    /** How many categories there are. */
    count: number;
    /** Plot area width, in px. */
    plotW: number;
    /** Plot area height, in px. */
    plotH: number;
    /** Left edge of the plot area, in px. */
    left: number;
    /** Top edge of the plot area, in px. */
    top: number;
    /** Lower end of the value range. */
    lo: number;
    /** Upper end of the value range. */
    hi: number;
    /** `hi - lo`, or 1 for a flat range. */
    span: number;
    /** The y coordinate of a value. */
    yAt: (value: number) => number;
    /** The y-axis tick labels, one per tick. */
    yLabels: string[];
}

export interface CategoryScaleOptions {
    /** The values, lined up by `categoryData()`. */
    data: CategoryData;
    width: number;
    height: number;
    /** Lower end of the range; defaults to 0, or the smallest value if lower, on a round number. */
    min: number | undefined;
    /** Upper end of the range; defaults to 0, or the largest value if higher, on a round number. */
    max: number | undefined;
    yTicks: number;
    /** Take zero into the range, so a bar or an area grows from it. @default true */
    zero?: boolean;
    /** The room under the plot, for the x-axis labels, in px. @default AXIS.bottom */
    bottom?: number;
    /** About how wide a character of the axis labels is, in px: {@link axisCharWidth}. */
    charWidth?: number;
    /** Writes a tick's value as its label, given the step between ticks and the largest tick's size. */
    format: (value: number, step: number, top: number) => string;
}

/** The size of the axes' tick labels, in units of the base. */
export const AXIS_FONT = 1.5;

/**
 * About how wide a character of the axes' tick labels is, in px, at `base`:
 * 0.62em, the body fonts' digits with room to spare. A chart measures its
 * base once it is on the page; before that, as on the server, it is 8px.
 */
export const axisCharWidth = (base = 8): number => base * AXIS_FONT * 0.62;

/** The room the y-axis labels take left of the plot, from the longest of them, and 8px to the plot. */
export function axisLeft(
    labels: readonly string[],
    charWidth = axisCharWidth(),
): number {
    let longest = 0;
    for (const label of labels) longest = Math.max(longest, label.length);
    return Math.max(AXIS.left, Math.ceil(longest * charWidth) + 12);
}

/**
 * The values a chart with a legend takes its range from: those of the series
 * it shows, or, with every series hidden, of all of them, so the axes keep the
 * numbers they have with every series shown.
 */
export function shownValues<T>(
    values: readonly (readonly T[])[],
    shown: (series: number) => boolean,
): (readonly T[])[] {
    const any = values.some((row, si) => shown(si) && row.some(isValue));
    return values.map((row, si) => (!any || shown(si) ? row : []));
}

/**
 * The scale of a chart that plots one value per category: line, area and bar.
 * `undefined` when there is nothing to plot, so the chart renders nothing.
 */
export function categoryScale({
    data,
    width,
    height,
    min,
    max,
    yTicks,
    zero = true,
    bottom = AXIS.bottom,
    charWidth,
    format,
}: CategoryScaleOptions): CategoryScale | undefined {
    const { count, values, empty } = data;
    if (empty) return undefined;
    const plotH = height - AXIS.top - bottom;
    // With `zero`, the range takes in zero, so a bar or an area grows from
    // it. It is read row by row: a generator over every value costs with
    // large data.
    let dataLo = Number.POSITIVE_INFINITY;
    let dataHi = Number.NEGATIVE_INFINITY;
    for (const row of values) {
        if (!row.some(isValue)) continue;
        const [rowLo, rowHi] = extent(row);
        dataLo = Math.min(dataLo, rowLo);
        dataHi = Math.max(dataHi, rowHi);
    }
    if (dataLo > dataHi) [dataLo, dataHi] = [0, 0];
    if (zero) {
        dataLo = Math.min(dataLo, 0);
        dataHi = Math.max(dataHi, 0);
    }
    const ticks = niceTicks(dataLo, dataHi, yTicks, min, max);
    const { lo, hi } = ticks;
    const span = hi - lo || 1;
    const top = Math.max(Math.abs(lo), Math.abs(hi));
    const yLabels = ticks.values.map((v) => format(v, ticks.step, top));
    const left = axisLeft(yLabels, charWidth);
    return {
        ticks,
        count,
        plotW: width - left - AXIS.right,
        plotH,
        left,
        top: AXIS.top,
        lo,
        hi,
        span,
        yAt: (value) => AXIS.top + plotH - ((value - lo) / span) * plotH,
        yLabels,
    };
}

/**
 * A category chart's data as a line or an area chart draws it: `data`, the
 * categories drawn, with each series' value there, and `index`, each drawn
 * category's place in the data the chart was given.
 */
export interface DrawnCategories {
    data: CategoryData;
    index: readonly number[];
}

/**
 * The categories a line or an area chart draws across `width` px: every one
 * while there are no more than `width`, or without `decimate`; else about one
 * a pixel, by the `min-max` of `aggregate()`, the series sharing the
 * categories kept, so the line keeps its shape and every peak and dip at that
 * width, and the first and last category stay.
 */
export function drawnCategories(
    data: CategoryData,
    width: number,
    decimate: boolean,
): DrawnCategories {
    const buckets = Math.floor(width);
    if (!decimate || data.empty || buckets < 1 || data.count <= buckets) {
        return {
            data,
            index: Array.from({ length: data.count }, (_, i) => i),
        };
    }
    // The rows are already lined up: the labels are taken here, by place.
    const { series, index } = aggregate(
        { series: data.values.map((row) => ({ label: '', data: row })) },
        { buckets },
    );
    return {
        data: {
            labels: index.map((i) => data.labels[i] ?? String(i + 1)),
            values: series.map((s) => s.data),
            count: index.length,
            empty: false,
        },
        index,
    };
}

/**
 * The categories a bar chart draws in `buckets` groups: every one while there
 * are no more than `buckets`; else the categories cut into `buckets` runs of
 * neighbours, each run drawn as the one of its categories that `weight` puts
 * highest, the first of them on a tie, so a bar chart thinned keeps every
 * peak at that width.
 */
export function peakCategories(
    data: CategoryData,
    buckets: number,
    weight: (index: number) => number,
): DrawnCategories {
    const n = Math.floor(buckets);
    if (data.empty || n < 1 || data.count <= n) {
        return {
            data,
            index: Array.from({ length: data.count }, (_, i) => i),
        };
    }
    const index: number[] = [];
    for (let b = 0; b < n; b++) {
        const from = Math.floor((b * data.count) / n);
        const to = Math.floor(((b + 1) * data.count) / n);
        let best = from;
        let most = weight(from);
        for (let i = from + 1; i < to; i++) {
            const w = weight(i);
            if (w > most) {
                best = i;
                most = w;
            }
        }
        index.push(best);
    }
    return {
        data: {
            labels: index.map((i) => data.labels[i] ?? String(i + 1)),
            values: data.values.map((row) => index.map((i) => row[i] ?? null)),
            count: index.length,
            empty: false,
        },
        index,
    };
}

/**
 * The values a sparkline draws across `width` px, with each one's place in
 * its `data`: as {@link drawnCategories}, for one series.
 */
export function drawnValues(
    data: readonly (number | null)[],
    width: number,
    decimate: boolean,
): { data: readonly (number | null)[]; index: readonly number[] } {
    const buckets = Math.floor(width);
    if (!decimate || buckets < 1 || data.length <= buckets) {
        return { data, index: Array.from(data, (_, i) => i) };
    }
    return aggregateValues(data, { buckets });
}

/**
 * How a chart stacks its series: `normal` piles each series on those before
 * it, so the top of the pile is the total; `percent` scales each category's
 * pile to 100, so each band is its series' share.
 */
export type ChartStack = 'normal' | 'percent';

/** A chart's `stack`, or `undefined` for a value it doesn't know: the series then overlap. */
export const chartStack = (value: unknown): ChartStack | undefined =>
    value === 'normal' || value === 'percent' ? value : undefined;

/** Each series' band in a stack, and each category's total. */
export interface StackedCategories {
    /** Each series' lower end at each category: `undefined` where it has no value or isn't shown. */
    lower: (number | undefined)[][];
    /** Each series' upper end at each category, the end its line is drawn at. */
    upper: (number | undefined)[][];
    /** Each category's total, the sum of the values of the series shown. */
    totals: number[];
}

/**
 * The series' `values` stacked, in order, the series shown alone: a positive
 * value piles up from zero and a negative one down from it, each on those of
 * its sign before it, and a series with no value at a category adds nothing
 * there. With `percent`, each value is its share of the category's values,
 * taken whole, in percent.
 */
export function stackCategories(
    values: readonly (readonly (number | null)[])[],
    shown: (series: number) => boolean,
    stack: ChartStack,
): StackedCategories {
    let count = 0;
    for (const row of values) count = Math.max(count, row.length);
    const lower = values.map(() => new Array<number | undefined>(count));
    const upper = values.map(() => new Array<number | undefined>(count));
    const totals = new Array<number>(count);
    for (let i = 0; i < count; i++) {
        let total = 0;
        let whole = 0;
        values.forEach((row, si) => {
            const v = row[i];
            if (!shown(si) || !isValue(v)) return;
            total += v;
            whole += Math.abs(v);
        });
        totals[i] = total;
        let up = 0;
        let down = 0;
        values.forEach((row, si) => {
            const v = row[i];
            if (!shown(si) || !isValue(v)) return;
            const size =
                stack === 'percent' ? (whole ? (v / whole) * 100 : 0) : v;
            const from = size < 0 ? down : up;
            const to = from + size;
            if (size < 0) down = to;
            else up = to;
            (lower[si] as (number | undefined)[])[i] = from;
            (upper[si] as (number | undefined)[])[i] = to;
        });
    }
    return { lower, upper, totals };
}

/**
 * `fn`, keeping its last result: called again with the same arguments, the
 * same by identity, it returns that result. A chart reads its data several
 * times a render, and again on each move of the pointer; with large data,
 * each read costs.
 */
export function lastResult<A extends readonly unknown[], R>(
    fn: (...args: A) => R,
): (...args: A) => R {
    let last: { args: A; result: R } | undefined;
    return (...args: A): R => {
        if (
            last &&
            last.args.length === args.length &&
            last.args.every((arg, i) => Object.is(arg, args[i]))
        ) {
            return last.result;
        }
        const result = fn(...args);
        last = { args, result };
        return result;
    };
}

/**
 * Where the pointer is on each of `xs`, points sorted along the x-axis, as
 * `[from, to]`: from halfway to the point before to halfway to the point
 * after, each end reaching as far past it as it reaches in. A lone point
 * reaches `half` each way.
 */
export function columnSpans(
    xs: readonly number[],
    half: number,
): [number, number][] {
    return xs.map((x, i) => {
        if (xs.length === 1) return [x - half, x + half];
        const before = xs[i - 1];
        const after = xs[i + 1];
        const back = before === undefined ? undefined : (x - before) / 2;
        const ahead = after === undefined ? undefined : (after - x) / 2;
        return [x - (back ?? ahead ?? 0), x + (ahead ?? back ?? 0)];
    });
}

/**
 * A line through `points`, as an SVG path: a point that is `undefined`, for a
 * value that can't be drawn, ends a run, and the line starts again after it.
 */
export function linePath(
    points: readonly (readonly [number, number] | undefined)[],
): string {
    const parts: string[] = [];
    let drawing = false;
    for (const point of points) {
        if (!point) {
            drawing = false;
            continue;
        }
        parts.push(`${drawing ? 'L' : 'M'}${point[0]},${point[1]}`);
        drawing = true;
    }
    return parts.join(' ');
}

/** The runs of points between gaps, each with the index of its first point. */
export function runs<T>(
    points: readonly (T | undefined)[],
): { start: number; points: T[] }[] {
    const out: { start: number; points: T[] }[] = [];
    let run: { start: number; points: T[] } | undefined;
    points.forEach((point, i) => {
        if (point === undefined) {
            run = undefined;
            return;
        }
        if (!run) {
            run = { start: i, points: [] };
            out.push(run);
        }
        run.points.push(point);
    });
    return out;
}

/**
 * The plot area as a clip path, so a mark past `min` or `max` stops at its
 * edge. `bleed` leaves room for a line's stroke and a dot at the edge.
 */
export function renderPlotClip(
    left: number,
    top: number,
    width: number,
    height: number,
    bleed = 4,
): SVGTemplateResult {
    return svg`<clipPath id="plot"><rect
        x=${left - bleed}
        y=${top - bleed}
        width=${Math.max(0, width + bleed * 2)}
        height=${Math.max(0, height + bleed * 2)}
    /></clipPath>`;
}

/** The y-axis tick labels, right-aligned against the plot area. */
export function renderYAxisLabels(
    values: readonly number[],
    labels: readonly string[],
    yAt: (value: number) => number,
    left: number,
): SVGTemplateResult[] {
    return values.map(
        (v, i) =>
            svg`<text part="axis-label" class="axis-label axis-tick" x=${left - 8} y=${yAt(v)} text-anchor="end" dominant-baseline="middle">${labels[i]}</text>`,
    );
}

/** The room left between two x-axis labels, in px. */
export const LABEL_GAP = 8;

/** About how wide an axis label is, in px, as `axisLeft()` reckons it. */
export const labelWidth = (text: string | number, charWidth: number): number =>
    String(text).length * charWidth;

/**
 * The x-axis labels that fit side by side, `items` sorted along the axis:
 * the first and the last, and between them each label at least the widest
 * label's width and a gap past the one kept before it, so evenly spaced
 * categories keep every nth. A label's width is reckoned from its length, as
 * `axisLeft()` reckons it, so the server draws the same labels.
 */
export function fittingLabels<T extends { x: number; text: string | number }>(
    items: readonly T[],
    charWidth = axisCharWidth(),
): T[] {
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last || items.length <= 2) return [...items];
    let longest = 0;
    for (const { text } of items) {
        longest = Math.max(longest, labelWidth(text, charWidth));
    }
    const room = longest + LABEL_GAP;
    const kept: T[] = [first];
    for (let i = 1; i < items.length - 1; i++) {
        const item = items[i] as T;
        if (item.x - (kept[kept.length - 1] as T).x >= room) kept.push(item);
    }
    // The last stays, and gives way to none: those too near it go.
    while (kept.length > 1 && last.x - (kept[kept.length - 1] as T).x < room) {
        kept.pop();
    }
    kept.push(last);
    return kept;
}

/**
 * `text` in at most `lines` lines of about `chars` characters, as an axis
 * reckons a label's width: broken between words, a word too long for a line
 * cut, and what doesn't fit ending in an ellipsis.
 */
export function wrapLabel(text: string, chars: number, lines = 1): string[] {
    const room = Math.max(1, Math.floor(chars));
    const cut = (line: string) =>
        line.length > room
            ? `${line.slice(0, Math.max(1, room - 1)).trimEnd()}…`
            : line;
    const out: string[] = [];
    let line = '';
    const words = text.trim().split(/\s+/);
    for (const [i, word] of words.entries()) {
        const next = line ? `${line} ${word}` : word;
        if (next.length <= room || !line) {
            line = next;
            continue;
        }
        if (out.length === lines - 1) {
            out.push(cut(`${line} ${words.slice(i).join(' ')}`));
            return out;
        }
        out.push(cut(line));
        line = word;
    }
    out.push(cut(line));
    return out.slice(0, lines);
}

/**
 * The x-axis labels, each centred on its x coordinate, under the plot area,
 * or moved in as far as it takes to stay inside the chart's `width`: only
 * those that fit, as {@link fittingLabels} picks them.
 */
export function renderXAxisLabels(
    items: readonly { x: number; text: string | number }[],
    height: number,
    width: number,
    charWidth = axisCharWidth(),
): SVGTemplateResult[] {
    const inside = items.map(({ x, text }) => {
        const half = labelWidth(text, charWidth) / 2;
        return { x: Math.max(half, Math.min(x, width - half)), text };
    });
    return fittingLabels(inside, charWidth).map(
        ({ x, text }) =>
            svg`<text part="axis-label" class="axis-label axis-tick" x=${x} y=${height - AXIS.bottom + 18} text-anchor="middle">${text}</text>`,
    );
}

/**
 * What every chart's SVG shares: it fits its container's width, and the axis
 * labels use the body font, with digits of one width, in a quiet token
 * colour. The axes don't mirror right to left, so neither do their labels:
 * an end-anchored label stays left of the plot. The Cartesian charts' tick
 * labels are `AXIS_FONT` base units.
 */
export const chartStyles = css`
    :host {
        display: block;
    }

    .chart {
        display: block;
        max-width: 100%;
        height: auto;
    }

    .axis-label {
        fill: var(--_chart-text-muted);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.25);
        font-variant-numeric: tabular-nums;
        direction: ltr;
    }

    .axis-tick {
        font-size: calc(var(--_base) * ${AXIS_FONT});
    }
`;

/** What a chart that writes numbers has: the language and the format to write them in. */
export interface NumberFormatting {
    locale: string;
    valueFormat: Intl.NumberFormatOptions | undefined;
}

const formats = new Map<string, Intl.NumberFormat>();

/** The language of the nearest `lang` around `el`, across shadow roots, else the browser's. */
function pageLang(el: Element): string {
    let node: Element | null = el;
    while (node) {
        const found = node.closest('[lang]') as HTMLElement | null;
        if (found?.lang) return found.lang;
        const root = node.getRootNode();
        node = root instanceof ShadowRoot ? root.host : null;
    }
    return globalThis.navigator?.language || 'en';
}

/**
 * Writes a chart's numbers through `Intl.NumberFormat`, in `locale`, else the
 * language of the nearest `lang` on the page, else the browser's. The server
 * can't see the page, so it writes in `locale`, else English, and so does a
 * chart's first update, which hydration takes over without writing; a chart
 * in another language then writes its numbers again.
 */
export class ChartFormat implements ReactiveController {
    readonly #host: ReactiveElement & NumberFormatting;
    #wrote = '';

    constructor(host: ReactiveElement & NumberFormatting) {
        this.#host = host;
        host.addController(this);
    }

    #lang(): string {
        const host = this.#host;
        if (host.locale) return host.locale;
        return isServer || !host.hasUpdated ? 'en' : pageLang(host);
    }

    /**
     * `value`, written with `valueFormat`. With `step`, the distance between
     * an axis's ticks, it has the decimals the step needs, unless
     * `valueFormat` sets them; a percentage's step is a fraction of one.
     * With `top` too, the size of the axis's largest tick, from 10,000 on
     * it is in the language's compact form, such as “4B”, to the digit the
     * step needs, unless `valueFormat` sets a `notation` or a style.
     * `own` replaces `valueFormat`, for an axis with a format of its own.
     */
    format(
        value: number,
        step?: number,
        top?: number,
        own: Intl.NumberFormatOptions | undefined = this.#host.valueFormat,
    ): string {
        const options = own ?? {};
        let digits: Intl.NumberFormatOptions = {};
        const setsDigits =
            options.maximumFractionDigits !== undefined ||
            options.minimumFractionDigits !== undefined ||
            options.maximumSignificantDigits !== undefined;
        if (
            step !== undefined &&
            top !== undefined &&
            top >= 10_000 &&
            step > 0 &&
            !setsDigits &&
            options.notation === undefined &&
            options.style !== 'percent'
        ) {
            // A step is 1, 2 or 5 times a power of ten: its last digit is the
            // last one the ticks need.
            const significant =
                Math.floor(Math.log10(top) + 1e-9) -
                Math.floor(Math.log10(step) + 1e-9) +
                1;
            digits = {
                notation: 'compact',
                maximumSignificantDigits: Math.min(
                    21,
                    Math.max(1, significant),
                ),
            };
        } else if (
            step !== undefined &&
            options.notation !== 'compact' &&
            !setsDigits
        ) {
            const shift = options.style === 'percent' ? 2 : 0;
            const d = Math.min(20, Math.max(0, stepDecimals(step) - shift));
            digits = { minimumFractionDigits: d, maximumFractionDigits: d };
        }
        return this.#write(value, options, digits);
    }

    /** `fraction`, a share of a whole, as a whole percentage. */
    percent(fraction: number): string {
        return this.#write(
            fraction,
            { style: 'percent' },
            { maximumFractionDigits: 0 },
        );
    }

    /** `fraction`, a share of a whole, as a percentage: whole, or to one decimal under 1%, and “<0.1%” under that, so a sliver doesn't read as nothing. */
    share(fraction: number): string {
        if (fraction > 0 && fraction < 0.0005)
            return `<${this.#write(0.001, { style: 'percent' }, { maximumFractionDigits: 1 })}`;
        const small = fraction > 0 && fraction < 0.01;
        return this.#write(
            fraction,
            { style: 'percent' },
            { maximumFractionDigits: small ? 1 : 0 },
        );
    }

    #write(
        value: number,
        options: Intl.NumberFormatOptions,
        digits: Intl.NumberFormatOptions,
    ): string {
        const lang = this.#lang();
        this.#wrote = lang;
        const key = JSON.stringify([lang, options, digits]);
        let format = formats.get(key);
        if (!format) {
            try {
                format = new Intl.NumberFormat(lang, { ...digits, ...options });
            } catch {
                // A tag or an option `Intl` doesn't accept: English, plain.
                format = new Intl.NumberFormat('en', digits);
            }
            formats.set(key, format);
        }
        return format.format(value);
    }

    hostUpdated(): void {
        // The first update writes in the server's language: once it is done,
        // write again in the page's, if that differs.
        const host = this.#host;
        if (isServer || host.hasUpdated || !this.#wrote) return;
        if (host.locale || pageLang(host) === this.#wrote) return;
        void host.updateComplete.then(() => host.requestUpdate());
    }
}
