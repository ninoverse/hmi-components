import { html, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    axisCharWidth,
    type CategorySeries,
    type CategoryValue,
    ChartFormat,
    cartesianGridStyles,
    categoryChartName,
    categoryData,
    categoryLanes,
    categoryScale,
    categoryTable,
    chartStyles,
    columnSpans,
    type DrawnCategories,
    drawnCategories,
    inBox,
    isValue,
    lastResult,
    linePath,
    paletteColor,
    renderCartesianGrid,
    renderPlotClip,
    renderXAxisLabels,
    renderYAxisLabels,
    shownValues,
} from '../shared/chart.js';
import { dashArray, dashAt, type LineDash } from '../shared/line-dash.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './line-chart.styles.js';

/** One series of a line chart: with `dash`, its line is drawn in that pattern. */
export type LineChartSeries = CategorySeries & {
    /** How the line is drawn. @default 'solid', or the series' pattern in turn with `patterns` */
    dash?: LineDash;
};

/** A line's pattern: `solid`, `dashed`, `dotted` or `dash-dot`. */
export type LineChartDash = LineDash;

/** The least room between two points for `show-dots` to draw their dots, in px: two dots' widths. */
const DOT_ROOM = 12;

/** A value of a line chart with its category. */
export type LineChartValue = CategoryValue;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type LineChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type LineChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Multi-series Cartesian line chart: each series is a polyline over a shared
 * horizontal grid, with y-axis value ticks and x-axis category labels. A pure
 * SVG, with no dependencies. With no `series`, or only empty ones, nothing is
 * rendered. A value with no value beside it, as with a single category or
 * between two gaps, is drawn as a dot.
 *
 * A series' `data` is one value per category, in the order of `labels`, or a
 * list of `{ label, value }`, each placed by its category: the categories are
 * then `labels` followed by any the values name that `labels` doesn't, so
 * `labels` is only needed for their order or for a category with no value.
 *
 * The value range takes in every value, widened to round ticks, and zero too
 * with `zero`, unless `min` and `max` say otherwise, and a mark past them is
 * cut at the plot's edge. A value that is `null`, `NaN` or missing is a gap:
 * the line stops before it and starts again after it. The tick labels are
 * written in the page's language, or `locale`, with `value-format`; from
 * 10,000 on they take the language's compact form, such as “4B”, while the
 * tooltip and the table write each value in full. A series with no `color`
 * takes the theme's chart colours, `--chart-1` to `--chart-8`, in turn; any
 * CSS colour works. Besides colour, a series' `dash` draws its line dashed,
 * dotted or dash-dot, and `patterns` gives the series those patterns in turn,
 * so lines stay apart without colour, and past the eighth series, where the
 * colours start again. With `legend`, the legend's keys show the same
 * colours and patterns. Without `width` it
 * fills the width of its box and follows it; the height is `height` in px,
 * `width / aspect` with `aspect`, or the height the page gives it with
 * `fit-height`. Without `label`, the chart names itself by its series and
 * categories, such as “Line chart, 2 series, Jan to Jun”.
 *
 * With more categories than the plot is wide in px, it decimates: it draws
 * about one category a pixel, each pixel's column keeping its lowest and
 * highest value, so the line keeps its shape and every peak and dip, and the
 * first and the last category stay. The data table, the keyboard and the
 * pointer go through the categories drawn, and `hmi-point-focus` still gives
 * a point's place in `series`. `no-decimate` draws every value. The x-axis shows only
 * the labels that fit side by side, the first and the last among them. Every
 * value still reaches the page, though, and past about 2,000 values that
 * costs: shrink the data where it is, with `aggregate()` from
 * `@ninoverse/hmi-components/wc/chart-data`, and pass the chart what it
 * returns.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, a row per category and a
 * column per series, in place of the drawing. `show-table` shows the table
 * under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move along a series and from one series to the next, Home and End go to
 * the ends, and Escape puts the tooltip away. The pointer shows the point it is
 * on. That point is ringed, its values show in the chart's own tooltip, a key's
 * move is read out, and `hmi-point-focus` fires. With `legend`, a legend under
 * the chart names each series, and a press on an entry hides or shows it:
 * `hiddenSeries` holds the hidden series, which stay in the table, and
 * `hmi-hidden-series-change` fires. The value range follows the series shown;
 * with every series hidden it is the one they all have.
 *
 * A key's move reads the series the reader is on first, then the others at
 * that category, and the tooltip lists that series first, in bold.
 *
 * @tag hmi-line-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A horizontal grid line.
 * @csspart axis-label - A y-axis or x-axis label.
 * @csspart line - A series' polyline.
 * @csspart dot - A data point, present with `show-dots` where the points are 12px apart or more, and for a value with no value beside it.
 *
 * @example
 * const chart = document.querySelector('hmi-line-chart');
 * chart.labels = ['Jan', 'Feb', 'Mar'];
 * chart.series = [{ label: 'Revenue', data: [32, 40, 38] }, { label: 'Forecast', data: [30, 38, 41], dash: 'dashed' }];
 */
@customElement('hmi-line-chart')
export class HmiLineChart extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        cartesianGridStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** The series to plot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: LineChartSeries[] = [];

    /** The categories, the x-axis labels, in order. A property only: there is no attribute. Optional where the values carry their own. @default [] */
    @property({ type: Array, attribute: false }) accessor labels: string[] = [];

    /** The lower end of the value range. Defaults to the smallest value or 0, whichever is lower, taken down to a round tick. A mark below it is cut at the plot's edge. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The upper end of the value range. Defaults to the largest value or 0, whichever is higher, taken up to a round tick. A mark above it is cut at the plot's edge. */
    @property({ type: Number }) accessor max: number | undefined;

    /** About how many bands the y-axis ticks cut the range into: the ticks fall on round numbers, 1, 2 or 5 times a power of ten, so their count can differ by one or two. @default 4 */
    @property({ type: Number, attribute: 'y-ticks' }) accessor yTicks = 4;

    /** The language the numbers are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. The axis labels take the decimals their step needs unless it sets them. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** Take zero into the value range, so the axis starts, or ends, at zero. @default false */
    @property({ type: Boolean }) accessor zero = false;

    /** Give the series without a `dash` the line patterns in turn: solid, dashed, dotted, then dash-dot. @default false */
    @property({ type: Boolean }) accessor patterns = false;

    /** Draw a dot at each data point, where the points are 12px apart or more. @default false */
    @property({ type: Boolean, attribute: 'show-dots' }) accessor showDots =
        false;

    /** Turn off decimation: draw every value, and list every category in the data table, however many there are. @default false */
    @property({ type: Boolean, attribute: 'no-decimate' })
    accessor noDecimate = false;

    protected override chartName(): string {
        return categoryChartName('Line chart', this.series, this.#data());
    }

    readonly #categories = lastResult(
        (series: LineChartSeries[], labels: string[], _edits: number) =>
            categoryData(series, labels),
    );

    readonly #drawn = lastResult(drawnCategories);

    /** Goes up on an update no property asked for, as `requestUpdate()` after the data was changed in place, so the data is read again. */
    #edits = 0;

    /** The categories and each series' values there. */
    #data() {
        return this.#categories(this.series, this.labels, this.#edits);
    }

    /** What the last drawing drew, which the table lists. */
    #lastDrawn: DrawnCategories | undefined;

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed);
        if (changed.size === 0) this.#edits++;
    }

    protected override dataTable() {
        const data = this.#lastDrawn?.data ?? this.#data();
        if (data.empty) return undefined;
        return categoryTable(this.series, data, (v) => this.#format.format(v));
    }

    /** The pattern of the series at `index`. */
    #dash(index: number): LineDash {
        return (
            this.series[index]?.dash ??
            (this.patterns ? dashAt(index) : 'solid')
        );
    }

    protected override legendItems() {
        return this.series.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
            marker: 'line' as const,
            dash: this.#dash(i),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { yTicks } = this;
        const all = this.#data();
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const charWidth = axisCharWidth(this.base);
        const scale = categoryScale({
            data: { ...all, values: shownValues(all.values, shown) },
            width,
            height,
            min: this.min,
            max: this.max,
            yTicks,
            zero: this.zero,
            charWidth,
            format: (value, step, top) => this.#format.format(value, step, top),
        });
        this.#lastDrawn = undefined;
        if (!scale) return nothing;
        const { count, plotW, plotH, left, top, yAt } = scale;
        const xAt = (i: number) =>
            count === 1 ? left + plotW / 2 : left + (plotW * i) / (count - 1);
        // About one category a pixel: what is drawn, and where each came from.
        const drawn = this.#drawn(all, plotW, !this.noDecimate);
        this.#lastDrawn = drawn;
        const { data, index } = drawn;
        const xs = index.map(xAt);
        // The pointer is on a value anywhere in its category's column.
        const spans = columnSpans(xs, plotW / 2);
        const lanes = categoryLanes(
            this.series,
            data,
            shown,
            (v) => this.#format.format(v),
            (si, i, v, at) => {
                const [from, to] = spans[at] ?? [xAt(i), xAt(i)];
                return {
                    x: xAt(i),
                    y: yAt(v),
                    mark: {
                        circle: 4,
                        color: this.series[si]?.color ?? paletteColor(si),
                    },
                    hit: inBox(from, top, to - from, plotH),
                };
            },
            index,
            'line',
            (si) => this.#dash(si),
        );
        // Dots only where they stand apart: on dense data they would merge.
        let room = Number.POSITIVE_INFINITY;
        for (let i = 1; i < xs.length; i++) {
            room = Math.min(room, (xs[i] ?? 0) - (xs[i - 1] ?? 0));
        }
        const dotted = this.showDots && room >= DOT_ROOM;
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            <defs>${renderPlotClip(left, top, plotW, plotH)}</defs>
            <g transform=${`translate(${left}, ${top})`}>
                ${renderCartesianGrid({
                    width: plotW,
                    height: plotH,
                    rows: yTicks,
                    cols: 4,
                    rowsAt: scale.ticks.values.map((v) => yAt(v) - top),
                    padding: 0,
                    horizontal: true,
                    vertical: false,
                })}
            </g>
            ${renderYAxisLabels(scale.ticks.values, scale.yLabels, yAt, left)}
            ${renderXAxisLabels(
                data.labels.map((text, i) => ({ x: xs[i] ?? xAt(i), text })),
                height,
                width,
                charWidth,
            )}
            <g clip-path="url(#plot)">${this.series.map((s, si) => {
                if (!shown(si)) return nothing;
                const colour = s.color ?? paletteColor(si);
                const points = (data.values[si] ?? []).map((v, i) =>
                    isValue(v)
                        ? ([xs[i] ?? xAt(i), yAt(v)] as const)
                        : undefined,
                );
                // A value with none beside it has no line to show it.
                const lone = (i: number) =>
                    points[i] !== undefined &&
                    points[i - 1] === undefined &&
                    points[i + 1] === undefined;
                return svg`<g>
                    <path part="line" class="line" d=${linePath(points)} fill="none" stroke-dasharray=${ifDefined(dashArray(this.#dash(si)))} style=${styleMap({ stroke: colour })} />
                    ${points.map((p, i) =>
                        p && (dotted || lone(i))
                            ? svg`<circle part="dot" class="dot" cx=${p[0]} cy=${p[1]} r="3" style=${styleMap({ fill: colour })} />`
                            : nothing,
                    )}
                </g>`;
            })}</g>
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-line-chart': HmiLineChart;
    }
}
