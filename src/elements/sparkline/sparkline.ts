import { html, isServer, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type CategoryValue,
    CHART_PRIMARY,
    ChartFormat,
    counted,
    drawnValues,
    extent,
    isValue,
    lastResult,
    linePath,
    runs,
} from '../shared/chart.js';
import {
    type ChartSize,
    HmiDataChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './sparkline.styles.js';

/** A point a sparkline can mark with a dot: its first or last value, or its highest or lowest. */
export type SparklineMark = 'first' | 'last' | 'high' | 'low';

const MARKS: readonly SparklineMark[] = ['first', 'last', 'high', 'low'];

/** A value of a sparkline's `data`: a number, `null` for a gap, or a value with its name, such as its day. */
export type SparklineValue = number | null | CategoryValue;

const named = (entry: unknown): entry is CategoryValue =>
    typeof entry === 'object' && entry !== null;

/**
 * The range a sparkline draws its values on, from the data's `[lo, hi]` and
 * the page's `min` and `max`: an end that isn't a number is unset; an end set
 * past every value runs the range from it to the farthest value, so the line
 * stays upright and in view; ends set the wrong way round are swapped.
 */
export function sparklineRange(
    lo: number,
    hi: number,
    min?: number,
    max?: number,
): [number, number] {
    const hasMin = isValue(min);
    const hasMax = isValue(max);
    let from = hasMin ? min : lo;
    let to = hasMax ? max : hi;
    if (hasMin && !hasMax && from > hi) [from, to] = [lo, from];
    else if (hasMax && !hasMin && to < lo) [from, to] = [to, hi];
    if (to < from) [from, to] = [to, from];
    return [from, to];
}

/**
 * Compact, axis-less trend line for inline contexts: a sentence, a table cell,
 * a card. Pure SVG path math, the same approach the larger Cartesian charts
 * take.
 *
 * `data` is the values in order: numbers, or `{ label, value }` pairs that
 * name each value, such as its day, as the line chart's data does. A value
 * that is `null` or `NaN` is a gap in the line, and a value with a gap on each
 * side, or the only one, is a dot. With no `data`, nothing is drawn.
 *
 * `color` is any CSS colour, including a token such as `var(--primary)`. It sets
 * the `color` of the drawing, and the line, the area and the dots all use
 * `currentColor`, because an SVG presentation attribute cannot resolve a CSS
 * custom property. `marks` puts a dot on its first, last, highest or lowest
 * value, such as `marks="high low last"`.
 *
 * The values span its height: the lowest at the bottom, the highest at the
 * top, and a steady line in the middle. `min` and `max` fix the range, so
 * sparklines side by side share a scale; a value past them is cut at the edge,
 * and an end set past every value runs the range from it to the farthest one.
 *
 * It sits in the line of text, 15 base wide and 2.5 base tall, 120 by 20 px at
 * the default 8px base: as wide as `width` when set, and otherwise as wide as
 * the page makes it, such as `width: 100%` on the host. The height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fit-height`. The line is a quarter base wide unless `stroke-width` sets it.
 *
 * With more values than it is wide in px, it decimates: it draws about one
 * value a pixel, each pixel's column keeping its lowest and highest value, so
 * the line keeps its shape and every peak and dip, and its table lists the
 * values drawn. `no-decimate` draws every value. Every value still reaches the
 * page, though, and past about 2,000 values that costs: shrink the data where
 * it is, with `aggregateValues()` from
 * `@ninoverse/hmi-components/wc/chart-data`, and pass the sparkline what it
 * returns.
 *
 * To assistive technology it is a figure, named by `label`, or by how many
 * values it has, such as “Sparkline, 12 values”, and described by
 * `description`, or by a summary of its ends and extremes, such as “From 4 to
 * 14, lowest 4, highest 14.”, in English: a page in another language sets its
 * own. It holds a table of its values in place of the drawing, a row each,
 * headed by its name or its place, the values written in the page's language,
 * or `locale`, with `value-format`. `show-table` shows the table under it too.
 *
 * @tag hmi-sparkline
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the values, shown under the sparkline with `show-table`.
 * @csspart line - The trend line.
 * @csspart area - The tint under the line, present with `area`.
 * @csspart dot - A dot: a value with no neighbour, or one `marks` names, which also has the mark's own part, `first`, `last`, `high` or `low`.
 *
 * @example
 * const spark = document.querySelector('hmi-sparkline');
 * spark.data = [4, 8, 5, 10, 7, 12, 9, 14];
 */
@customElement('hmi-sparkline')
export class HmiSparkline extends HmiDataChart {
    static override styles = [baseStyles, sizedChartStyles, styles];

    /** Its height is unset by default, so that {@link fallbackSize} reckons it from the base: 15 by 2.5 base, 120 by 20 at the default 8px. */
    static override defaultSize = { width: 120, height: Number.NaN };

    /** The values to plot, in order: numbers, `null` for a gap, or `{ label, value }` pairs that name them. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor data: readonly SparklineValue[] = [];

    /** Line and area colour: any CSS colour. The default is `--primary`, or an ink card's first chart colour. @default 'var(--on-panel-chart-1, var(--primary))' */
    @property() accessor color = CHART_PRIMARY;

    /** Line stroke width in px. Unset, a quarter base: 2px at the default 8px. */
    @property({ type: Number, attribute: 'stroke-width' })
    accessor strokeWidth: number | undefined;

    /** Fill the area under the line. @default false */
    @property({ type: Boolean }) accessor area = false;

    /** The values to mark with a dot, separated by spaces: any of `first`, `last`, `high` and `low`, such as `high low last`. A gap at an end leaves no dot there. @default '' */
    @property() accessor marks = '';

    /** The lower bound of the value range. Defaults to the data's minimum. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The upper bound of the value range. Defaults to the data's maximum. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The language the values of its table and summary are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values of its table and summary are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    /** Turn off decimation: draw every value, and list every one in the data table, however many there are. @default false */
    @property({ type: Boolean, attribute: 'no-decimate' })
    accessor noDecimate = false;

    readonly #format = new ChartFormat(this);

    /** The values and their names, apart. */
    readonly #values = lastResult(
        (data: readonly SparklineValue[], _edits: number) => ({
            values: data.map((v) => (named(v) ? v.value : v)),
            names: data.map((v) => (named(v) ? v.label : undefined)),
        }),
    );

    readonly #drawn = lastResult(
        (data: readonly (number | null)[], width: number, decimate: boolean) =>
            drawnValues(data, width, decimate),
    );

    /** Goes up on an update no property asked for, as `requestUpdate()` after `data` was changed in place, so it is read again. */
    #edits = 0;

    /** What the last drawing drew, which the table lists. */
    #lastDrawn: ReturnType<typeof drawnValues> | undefined;

    protected override get fallbackSize(): ChartSize {
        return { width: this.base * 15, height: this.base * 2.5 };
    }

    readonly #internals = isServer ? undefined : this.attachInternals();

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed);
        if (changed.size === 0) this.#edits++;
        // Its styles size the host where the page sets no width: as
        // `:state(unsized)`, and `:state(table-shown)` with its table shown.
        const states = this.#internals?.states as CustomStateSet | undefined;
        const unsized = !(
            Number.isFinite(this.width) && (this.width as number) > 0
        );
        if (unsized) states?.add('unsized');
        else states?.delete('unsized');
        if (this.showTable) states?.add('table-shown');
        else states?.delete('table-shown');
    }

    get #data() {
        return this.#values(this.data, this.#edits);
    }

    /** The values that can be drawn, each with its place in `data`. */
    #shown(): { value: number; at: number }[] {
        const out: { value: number; at: number }[] = [];
        this.#data.values.forEach((value, at) => {
            if (isValue(value)) out.push({ value, at });
        });
        return out;
    }

    protected override chartName(): string {
        const count = this.#shown().length;
        return count === 0
            ? 'Sparkline, no data'
            : `Sparkline, ${counted(count, 'value', 'values')}`;
    }

    /** Where the page sets no `description`, its ends and extremes, such as “From 4 to 14, lowest 4, highest 14.”. */
    protected override chartDescription(): string {
        if (this.description) return this.description;
        const shown = this.#shown();
        const first = shown[0];
        const last = shown[shown.length - 1];
        if (!first || !last) return '';
        const { names } = this.#data;
        const say = ({ value, at }: { value: number; at: number }) => {
            const name = names[at];
            const text = this.#format.format(value);
            return name ? `${text} in ${name}` : text;
        };
        if (shown.length === 1) return `One value, ${say(first)}.`;
        let low = first;
        let high = first;
        for (const point of shown) {
            if (point.value < low.value) low = point;
            if (point.value > high.value) high = point;
        }
        return `From ${say(first)} to ${say(last)}, lowest ${say(low)}, highest ${say(high)}.`;
    }

    /** A row per value drawn, headed by its name, else by its place in `data` from 1. */
    protected override dataTable() {
        const { values, names } = this.#data;
        const { data, index } = this.#lastDrawn ?? {
            data: values,
            index: undefined,
        };
        if (!data.some(isValue)) return undefined;
        return {
            columns: [],
            rows: data.map((v, i) => {
                const at = index?.[i] ?? i;
                return {
                    label: names[at] ?? String(at + 1),
                    cells: [isValue(v) ? this.#format.format(v) : ''],
                };
            }),
        };
    }

    /** The marks asked for, as `marks` names them. */
    #marks(): SparklineMark[] {
        const asked = this.marks.split(/\s+/);
        return MARKS.filter((mark) => asked.includes(mark));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { base } = this;
        const strokeWidth =
            Number.isFinite(this.strokeWidth) && (this.strokeWidth ?? 0) >= 0
                ? (this.strokeWidth as number)
                : base / 4;
        this.#lastDrawn = undefined;
        const { values } = this.#data;
        if (values.length === 0) return nothing;
        const marks = this.#marks();
        const radius = strokeWidth + base / 8;
        const pad = strokeWidth + base / 4;
        const innerW = width - pad * 2;
        const innerH = height - pad * 2;
        // About one value a pixel: what is drawn, and where each came from.
        const drawn = this.#drawn(values, innerW, !this.noDecimate);
        this.#lastDrawn = drawn;
        const { data, index } = drawn;
        const count = values.length;
        const [lo, hi] = sparklineRange(...extent(data), this.min, this.max);
        const span = hi - lo;
        // A value that can't be drawn is a gap in the line.
        const points = data.map((value, i) => {
            if (!isValue(value)) return undefined;
            const at = index[i] ?? i;
            const x =
                count === 1
                    ? pad + innerW / 2
                    : pad + (innerW * at) / (count - 1);
            // A steady line, with nothing to span, runs through the middle.
            const y =
                span > 0
                    ? pad + innerH - ((value - lo) / span) * innerH
                    : pad + innerH / 2;
            return [x, y] as const;
        });
        if (!points.some(Boolean)) return nothing;
        const line = linePath(points);
        const areaPath = runs(points)
            .map(({ points: run }) => {
                const first = run[0] as readonly [number, number];
                const last = run[run.length - 1] as readonly [number, number];
                return `${linePath(run)} L${last[0]},${height - pad} L${first[0]},${height - pad} Z`;
            })
            .join(' ');
        return html`<svg
            part="base"
            class="base"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
            style=${this.frameStyle}
        >
            <g style=${styleMap({ color: this.color })}>
            ${
                this.area
                    ? svg`<path part="area" class="area" d=${areaPath} fill="currentColor" />`
                    : nothing
            }
            <path
                part="line"
                class="line"
                d=${line}
                fill="none"
                stroke="currentColor"
                stroke-width=${strokeWidth}
                stroke-linecap="round"
                stroke-linejoin="round"
            />
            ${this.#dots(points, data, marks).map(
                ({ point, parts }) =>
                    svg`<circle part=${['dot', ...parts].join(' ')} class="dot" cx=${point[0]} cy=${point[1]} r=${radius} fill="currentColor" />`,
            )}
            </g>
        </svg>`;
    }

    /**
     * The dots to draw: a value with no neighbour, which no line shows, and
     * each value `marks` names, a dot each place, with every mark it has.
     */
    #dots(
        points: readonly (readonly [number, number] | undefined)[],
        data: readonly (number | null)[],
        marks: readonly SparklineMark[],
    ): { point: readonly [number, number]; parts: SparklineMark[] }[] {
        const at = new Map<number, SparklineMark[]>();
        points.forEach((point, i) => {
            if (point && !points[i - 1] && !points[i + 1]) at.set(i, []);
        });
        const shown = data.flatMap((v, i) => (isValue(v) ? [i] : []));
        const place: Record<SparklineMark, number | undefined> = {
            first: points[0] ? 0 : undefined,
            last: points[points.length - 1] ? points.length - 1 : undefined,
            high: undefined,
            low: undefined,
        };
        for (const i of shown) {
            const v = data[i] as number;
            const high =
                place.high === undefined ? undefined : data[place.high];
            const low = place.low === undefined ? undefined : data[place.low];
            if (high == null || v > high) place.high = i;
            if (low == null || v < low) place.low = i;
        }
        for (const mark of marks) {
            const i = place[mark];
            if (i === undefined) continue;
            at.set(i, [...(at.get(i) ?? []), mark]);
        }
        return [...at.entries()]
            .sort(([a], [b]) => a - b)
            .map(([i, parts]) => ({
                point: points[i] as readonly [number, number],
                parts,
            }));
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-sparkline': HmiSparkline;
    }
}
