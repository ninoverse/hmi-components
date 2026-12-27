import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    AXIS,
    axisCharWidth,
    axisLeft,
    ChartFormat,
    type ChartPoint,
    cartesianGridStyles,
    chartStyles,
    counted,
    extent,
    isValue,
    niceTicks,
    paletteColor,
    renderCartesianGrid,
    renderPlotClip,
    renderXAxisLabels,
    renderYAxisLabels,
    seriesSummary,
} from '../shared/chart.js';
import { type PointShape, shapeAt, shapePath } from '../shared/point-shape.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    type ChartTable,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './scatter-plot.styles.js';

/** A single `{ x, y }` data point, with an optional name. A point whose `x` or `y` is `null` or `NaN` is left out. */
export interface ScatterPlotPoint {
    x: number | null;
    y: number | null;
    /** What the point is, such as a country: its tooltip's heading and its row in the table, after the series. */
    label?: string;
}

/** A point's shape: `circle`, `square`, `triangle`, `diamond`, `cross` or `star`. */
export type ScatterPlotShape = PointShape;

/** One series of a scatter plot. */
export interface ScatterPlotSeries {
    /** The series name. */
    label: string;
    /** The points to plot. */
    data: readonly ScatterPlotPoint[];
    /** The series colour: any CSS colour, including a token such as `var(--primary)`. Defaults to the series' chart colour, `--chart-1` for the first. */
    color?: string;
    /** The shape of the series' points. @default 'circle', or the series' shape in turn with `shapes` */
    shape?: ScatterPlotShape;
}

// Whether a point can be drawn: both its `x` and its `y` are numbers.
const drawn = (
    p: ScatterPlotPoint,
): p is ScatterPlotPoint & { x: number; y: number } =>
    isValue(p.x) && isValue(p.y);

/** Detail of `hmi-point-focus`: the point the reader moved to; `value` is its `y`. */
export type ScatterPlotPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type ScatterPlotHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Scatter plot: each series is a set of `{ x, y }` points drawn as markers over
 * a shared grid, with numeric ticks on both axes. A pure SVG, with no
 * dependencies. With no `series`, or only empty ones, nothing is rendered.
 *
 * Both ranges fit the data, each widened to round ticks, and take in zero too
 * with `zero`; `x-min`, `x-max`, `y-min` and `y-max` override any end, and a
 * point past them is cut at the plot's edge. A point whose `x` or `y` is
 * `null` or `NaN` is left out. The numbers are written in the page's
 * language, or `locale`, with `value-format`, or `x-format` and `y-format`
 * for an axis of its own, such as `{"useGrouping":false}` for years; from
 * 10,000 the ticks are short, such as “4B”, and the tooltip and the table
 * write them in full. `x-label` and `y-label` say what each axis measures:
 * they are drawn beside the axes and name the values in the tooltip, the
 * table and what is read out.
 *
 * A series takes the theme's chart colours, `--chart-1` to `--chart-8`, in
 * turn, or its own `color`: any CSS colour, including a token. A legend from
 * `legend` lists the same colours. Besides colour, a series' `shape` draws its
 * points as squares, triangles, diamonds, crosses or stars, each the size of
 * the circle, and `shapes` gives the series those shapes in turn, drawn in the
 * legend's and the tooltip's keys too. A point is solid, with a thin edge in
 * `--chart-point-edge`, the surface's colour by default, so dots that touch
 * stay apart. Its radius is `radius`, else half the base. A point's `label`
 * names it, after its series. Without `width` it fills the width of its box
 * and follows it; the height is `height` in px, `width / aspect` with
 * `aspect`, or the height the page gives it with `fit-height`. Without
 * `label`, the chart names itself by its series and points, such as “Scatter
 * plot, 2 series, 40 points”.
 *
 * The chart draws every point, since leaving one out would change what the
 * cloud shows, and an SVG does it comfortably up to about 2,000 points: past
 * that, shrink the points where the data is, with `aggregatePoints()` from
 * `@ninoverse/hmi-components/wc/chart-data`, which keeps a point in each cell of
 * a grid, and pass the chart what it returns.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its points, a row each with its
 * series, `x` and `y`, in place of the drawing. `show-table` shows the table
 * under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move along a series from left to right, Up and Down to the nearest
 * point of the series before or after, Home and End go to the ends, and Escape
 * puts the tooltip away. Points of a series on the same spot are one stop,
 * whose tooltip counts them with `count-label`. The pointer shows the point it
 * is on. That point is ringed, its values show in the chart's own tooltip, a
 * key's move is read out, and `hmi-point-focus` fires. With `legend`, a legend
 * under the chart names each series, and a press on an entry hides or shows
 * it: `hiddenSeries` holds the hidden series, which stay in the table, and
 * `hmi-hidden-series-change` fires.
 *
 * @tag hmi-scatter-plot
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`, `value` its `y`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the points, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A horizontal or vertical grid line.
 * @csspart axis-label - A y-axis or x-axis tick label.
 * @csspart axis-title - What an axis measures, from `x-label` or `y-label`.
 * @csspart point - One marker. `data-shape` names its shape.
 * @cssprop --chart-point-edge - The colour of a point's thin edge. @default var(--surface), or an ink or accent card's surface
 *
 * @example
 * const plot = document.querySelector('hmi-scatter-plot');
 * plot.series = [{ label: 'Europe', data: [{ x: 45000, y: 81.3, label: 'Germany' }] }];
 */
@customElement('hmi-scatter-plot')
export class HmiScatterPlot extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        cartesianGridStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** The series to plot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: ScatterPlotSeries[] = [];

    /** The lower end of the x range. Defaults to the smallest x, taken down to a round tick. */
    @property({ type: Number, attribute: 'x-min' }) accessor xMin:
        | number
        | undefined;

    /** The upper end of the x range. Defaults to the largest x, taken up to a round tick. */
    @property({ type: Number, attribute: 'x-max' }) accessor xMax:
        | number
        | undefined;

    /** The lower end of the y range. Defaults to the smallest y, taken down to a round tick. */
    @property({ type: Number, attribute: 'y-min' }) accessor yMin:
        | number
        | undefined;

    /** The upper end of the y range. Defaults to the largest y, taken up to a round tick. */
    @property({ type: Number, attribute: 'y-max' }) accessor yMax:
        | number
        | undefined;

    /** Take zero into both ranges, so each axis starts, or ends, at zero. @default false */
    @property({ type: Boolean }) accessor zero = false;

    /** About how many bands the x-axis ticks cut the range into, on round numbers. @default 5 */
    @property({ type: Number, attribute: 'x-ticks' }) accessor xTicks = 5;

    /** About how many bands the y-axis ticks cut the range into, on round numbers. @default 4 */
    @property({ type: Number, attribute: 'y-ticks' }) accessor yTicks = 4;

    /** What the x axis measures, such as “GDP per head”: drawn under it, and naming the x values in the tooltip, the table and what is read out. @default '' */
    @property({ attribute: 'x-label' }) accessor xLabel = '';

    /** What the y axis measures: drawn up beside it, and naming the y values in the tooltip, the table and what is read out. @default '' */
    @property({ attribute: 'y-label' }) accessor yLabel = '';

    /** The language the numbers are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormatOptions`, such as `{ style: 'percent' }`, and JSON in the attribute; `x-format` and `y-format` replace it for one axis. The axis labels take the decimals their step needs unless it sets them. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    /** How the x values are written, in place of `value-format`: `Intl.NumberFormatOptions`, such as `{ useGrouping: false }` for years, and JSON in the attribute. */
    @property({ type: Object, attribute: 'x-format' })
    accessor xFormat: Intl.NumberFormatOptions | undefined;

    /** How the y values are written, in place of `value-format`: `Intl.NumberFormatOptions`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'y-format' })
    accessor yFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** The marker radius in px. Unset, half the base, 4px at the default 8px. */
    @property({ type: Number }) accessor radius: number | undefined;

    /** Give the series without a `shape` the point shapes in turn: circle, square, triangle, diamond, cross, then star. @default false */
    @property({ type: Boolean }) accessor shapes = false;

    /** The tooltip's row that counts the points of a series on the same spot. @default 'Points here' */
    @property({ attribute: 'count-label' }) accessor countLabel = 'Points here';

    #radius(): number {
        const r = this.radius;
        return typeof r === 'number' && r > 0 ? r : this.base / 2;
    }

    #shape(index: number): PointShape {
        return (
            this.series[index]?.shape ??
            (this.shapes ? shapeAt(index) : 'circle')
        );
    }

    #x = (v: number, step?: number, top?: number) =>
        this.#format.format(v, step, top, this.xFormat ?? this.valueFormat);

    #y = (v: number, step?: number, top?: number) =>
        this.#format.format(v, step, top, this.yFormat ?? this.valueFormat);

    protected override get placesAcross(): boolean {
        return false;
    }

    protected override chartName(): string {
        const points = this.series.reduce(
            (n, s) => n + s.data.filter(drawn).length,
            0,
        );
        return `Scatter plot, ${seriesSummary(this.series)}, ${counted(points, 'point', 'points')}`;
    }

    /** A row per point, headed by its series and its name, with its `x` and its `y`. */
    protected override dataTable(): ChartTable | undefined {
        const rows = this.series.flatMap((s) =>
            s.data.filter(drawn).map((p) => ({
                label: p.label ? `${s.label}, ${p.label}` : s.label,
                cells: [this.#x(p.x), this.#y(p.y)],
            })),
        );
        return rows.length > 0
            ? { columns: [this.xLabel || 'x', this.yLabel || 'y'], rows }
            : undefined;
    }

    protected override legendItems() {
        return this.series.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
            marker: 'circle' as const,
            shape: this.#shape(i),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { xTicks, yTicks, xLabel, yLabel } = this;
        const all = this.series.flatMap((s) => s.data.filter(drawn));
        if (all.length === 0) return nothing;
        const radius = this.#radius();
        // The ranges are the shown series', or every one's when none shows.
        const shownPoints = this.series.flatMap((s, si) =>
            this.shown(si) ? s.data.filter(drawn) : [],
        );
        const points = shownPoints.length > 0 ? shownPoints : all;
        const span = (values: number[]): [number, number] => {
            const [lo, hi] = extent(values);
            return this.zero ? [Math.min(0, lo), Math.max(0, hi)] : [lo, hi];
        };
        const x = niceTicks(
            ...span(points.map((p) => p.x)),
            xTicks,
            this.xMin,
            this.xMax,
        );
        const y = niceTicks(
            ...span(points.map((p) => p.y)),
            yTicks,
            this.yMin,
            this.yMax,
        );
        const xTop = Math.max(Math.abs(x.lo), Math.abs(x.hi));
        const yTop = Math.max(Math.abs(y.lo), Math.abs(y.hi));
        const yLabels = y.values.map((v) => this.#y(v, y.step, yTop));
        const charWidth = axisCharWidth(this.base);
        // An axis title takes a line beside its axis.
        const titleRoom = this.base * 2.5;
        const left = axisLeft(yLabels, charWidth) + (yLabel ? titleRoom : 0);
        const bottom = AXIS.bottom + (xLabel ? titleRoom : 0);
        const plotW = width - left - AXIS.right;
        const plotH = height - AXIS.top - bottom;
        const xSpan = x.hi - x.lo || 1;
        const ySpan = y.hi - y.lo || 1;
        const xAt = (v: number) => left + ((v - x.lo) / xSpan) * plotW;
        const yAt = (v: number) =>
            AXIS.top + plotH - ((v - y.lo) / ySpan) * plotH;
        const xName = xLabel || 'x';
        const yName = yLabel || 'y';
        // A lane per series shown, its points from left to right; the points
        // of a series on the same pixel are one stop, which counts them.
        const lanes: ChartPoint[][] = this.series.map((s, si) => {
            if (!this.shown(si)) return [];
            const color = s.color ?? paletteColor(si);
            const shape = this.#shape(si);
            const spots = new Map<
                string,
                {
                    p: ScatterPlotPoint & { x: number; y: number };
                    index: number;
                    count: number;
                }
            >();
            for (const [index, p] of s.data.entries()) {
                if (!drawn(p)) continue;
                const key = `${Math.round(xAt(p.x))},${Math.round(yAt(p.y))}`;
                const spot = spots.get(key);
                if (spot) spot.count++;
                else spots.set(key, { p, index, count: 1 });
            }
            return [...spots.values()]
                .sort((a, b) => a.p.x - b.p.x || b.p.y - a.p.y)
                .map(({ p, index, count }) => ({
                    series: si,
                    index,
                    value: p.y,
                    x: xAt(p.x),
                    y: yAt(p.y),
                    mark: { circle: radius, color, shape },
                    heading: p.label ? `${s.label}, ${p.label}` : s.label,
                    rows: [
                        { label: xName, value: this.#x(p.x) },
                        { label: yName, value: this.#y(p.y) },
                        ...(count > 1
                            ? [
                                  {
                                      label: this.countLabel,
                                      value: this.#format.format(
                                          count,
                                          1,
                                          undefined,
                                          {},
                                      ),
                                  },
                              ]
                            : []),
                    ],
                }));
        });
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            <defs>${renderPlotClip(left, AXIS.top, plotW, plotH, radius * 1.7 + 1)}</defs>
            <g transform=${`translate(${left}, ${AXIS.top})`}>
                ${renderCartesianGrid({
                    width: plotW,
                    height: plotH,
                    rows: yTicks,
                    cols: xTicks,
                    padding: 0,
                    horizontal: true,
                    vertical: true,
                    rowsAt: y.values.map((v) => yAt(v) - AXIS.top),
                    colsAt: x.values.map((v) => xAt(v) - left),
                })}
            </g>
            ${renderYAxisLabels(y.values, yLabels, yAt, left)}
            ${renderXAxisLabels(
                x.values.map((v) => ({
                    x: xAt(v),
                    text: this.#x(v, x.step, xTop),
                })),
                height - (xLabel ? titleRoom : 0),
                width,
                charWidth,
            )}
            ${
                xLabel
                    ? svg`<text part="axis-title" class="axis-label axis-title" x=${left + plotW / 2} y=${height - this.base * 0.75} text-anchor="middle">${xLabel}</text>`
                    : nothing
            }
            ${
                yLabel
                    ? svg`<text part="axis-title" class="axis-label axis-title" transform="rotate(-90)" x=${-(AXIS.top + plotH / 2)} y=${this.base * 1.25} text-anchor="middle" dominant-baseline="middle">${yLabel}</text>`
                    : nothing
            }
            <g clip-path="url(#plot)">${this.series.flatMap((s, si) => {
                if (!this.shown(si)) return [];
                const fill = styleMap({ fill: s.color ?? paletteColor(si) });
                const shape = this.#shape(si);
                return s.data
                    .filter(drawn)
                    .map((p) =>
                        shape === 'circle'
                            ? svg`<circle part="point" class="point" data-shape="circle" cx=${xAt(p.x)} cy=${yAt(p.y)} r=${radius} style=${fill} />`
                            : svg`<path part="point" class="point" data-shape=${shape} d=${shapePath(shape, xAt(p.x), yAt(p.y), radius)} style=${fill} />`,
                    );
            })}</g>
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-scatter-plot': HmiScatterPlot;
    }
}
