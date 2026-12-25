import { html, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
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
    runs,
    shownValues,
} from '../shared/chart.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './area-chart.styles.js';

/** One series of an area chart. */
export type AreaChartSeries = CategorySeries;

/** A value of an area chart with its category. */
export type AreaChartValue = CategoryValue;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type AreaChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type AreaChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Multi-series area chart: each series is a line with a tinted fill down to the
 * baseline, over a shared horizontal grid, with y-axis value ticks and x-axis
 * category labels. A pure SVG, with no dependencies. With no `series`, or only
 * empty ones, nothing is rendered.
 *
 * A series' `data` is one value per category, in the order of `labels`, or a
 * list of `{ label, value }`, each placed by its category: the categories are
 * then `labels` followed by any the values name that `labels` doesn't, so
 * `labels` is only needed for their order or for a category with no value.
 *
 * The value range takes in zero and every value, widened to round ticks, unless
 * `min` and `max` say otherwise, and a mark past them is cut at the plot's
 * edge. The fill reaches to zero, or to the edge of a range that leaves zero
 * out. A value that is `null`, `NaN` or missing is a gap: the line and its fill
 * stop before it and start again after it. The tick labels are written in the
 * page's language, or `locale`, with `value-format`. The fill is at low
 * opacity, so overlapping series stay legible. Series colours are any CSS
 * colour, including tokens such as `var(--primary)`; a series with no `color`
 * takes the theme's chart colours, `--chart-1` to `--chart-8`, in turn, so a
 * legend beside the chart has to list the same colours. Without `width` it
 * fills the width of its box and follows it; the height is `height` in px,
 * `width / aspect` with `aspect`, or the height the page gives it with
 * `fit-height`. Without `label`, the chart names itself by its series and
 * categories, such as “Area chart, 2 series, Jan to Jun”.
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
 * `hmi-hidden-series-change` fires.
 *
 * @tag hmi-area-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A horizontal grid line.
 * @csspart axis-label - A y-axis or x-axis label.
 * @csspart area - A series' tinted fill.
 * @csspart line - A series' line.
 *
 * @example
 * const chart = document.querySelector('hmi-area-chart');
 * chart.labels = ['Jan', 'Feb', 'Mar'];
 * chart.series = [{ label: 'Pro', data: [20, 28, 26], color: 'var(--primary)' }];
 */
@customElement('hmi-area-chart')
export class HmiAreaChart extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        cartesianGridStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** The series to plot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: AreaChartSeries[] = [];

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

    /** Turn off decimation: draw every value, and list every category in the data table, however many there are. @default false */
    @property({ type: Boolean, attribute: 'no-decimate' })
    accessor noDecimate = false;

    protected override chartName(): string {
        return categoryChartName('Area chart', this.series, this.#data());
    }

    readonly #categories = lastResult(
        (series: AreaChartSeries[], labels: string[], _edits: number) =>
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

    protected override legendItems() {
        return this.series.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { yTicks } = this;
        const all = this.#data();
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const scale = categoryScale({
            data: { ...all, values: shownValues(all.values, shown) },
            width,
            height,
            min: this.min,
            max: this.max,
            yTicks,
            charWidth: axisCharWidth(this.base),
            format: (value, step, top) => this.#format.format(value, step, top),
        });
        this.#lastDrawn = undefined;
        if (!scale) return nothing;
        const { count, plotW, plotH, left, top, lo, hi, yAt } = scale;
        const xAt = (i: number) =>
            count === 1 ? left + plotW / 2 : left + (plotW * i) / (count - 1);
        // About one category a pixel: what is drawn, and where each came from.
        const drawn = this.#drawn(all, plotW, !this.noDecimate);
        this.#lastDrawn = drawn;
        const { data, index } = drawn;
        const xs = index.map(xAt);
        // The area fills down to zero, or to the edge of a range that leaves it out.
        const baseY = yAt(Math.min(Math.max(0, lo), hi));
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
        );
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
                axisCharWidth(this.base),
            )}
            <g clip-path="url(#plot)">${this.series.map((s, si) => {
                if (!shown(si)) return nothing;
                const color = s.color ?? paletteColor(si);
                const points = (data.values[si] ?? []).map((v, i) =>
                    isValue(v)
                        ? ([xs[i] ?? xAt(i), yAt(v)] as const)
                        : undefined,
                );
                // Each run between gaps is its own area, closed down to the base.
                const area = runs(points)
                    .map(({ points: run }) => {
                        const first = run[0] as readonly [number, number];
                        const last = run[run.length - 1] as readonly [
                            number,
                            number,
                        ];
                        return `${linePath(run)} L${last[0]},${baseY} L${first[0]},${baseY} Z`;
                    })
                    .join(' ');
                return svg`<g>
                    <path part="area" class="area" d=${area} style=${styleMap({ fill: color })} />
                    <path part="line" class="line" d=${linePath(points)} fill="none" style=${styleMap({ stroke: color })} />
                </g>`;
            })}</g>
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-area-chart': HmiAreaChart;
    }
}
