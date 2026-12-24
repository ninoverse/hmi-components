import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    AXIS,
    axisLeft,
    ChartFormat,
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
import {
    type ChartTable,
    HmiDataChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './scatter-plot.styles.js';

/** A single `{ x, y }` data point. A point whose `x` or `y` is `null` or `NaN` is left out. */
export interface ScatterPlotPoint {
    x: number | null;
    y: number | null;
}

/** One series of a scatter plot. */
export interface ScatterPlotSeries {
    /** The series name. */
    label: string;
    /** The points to plot. */
    data: readonly ScatterPlotPoint[];
    /** The series colour: any CSS colour, including a token such as `var(--primary)`. Defaults to the series' chart colour, `--chart-1` for the first. */
    color?: string;
}

// Whether a point can be drawn: both its `x` and its `y` are numbers.
const drawn = (p: ScatterPlotPoint): p is { x: number; y: number } =>
    isValue(p.x) && isValue(p.y);

/**
 * Scatter plot: each series is a set of `{ x, y }` points drawn as markers over
 * a shared grid, with numeric ticks on both axes. A pure SVG, with no
 * dependencies. With no `series`, or only empty ones, nothing is rendered.
 *
 * The x range takes in every x, and the y range zero and every y, each widened
 * to round ticks; `x-min`, `x-max`, `y-min` and `y-max` override any end, and a
 * point past them is cut at the plot's edge. A point whose `x` or `y` is `null`
 * or `NaN` is left out. The tick labels are written in the page's language, or
 * `locale`, with `value-format`. Series colours are any CSS colour, including
 * tokens such as `var(--primary)`; a series with no `color` takes the theme's
 * chart colours, `--chart-1` to `--chart-8`, in turn, so a legend beside the
 * chart has to list the same colours. Without `width` it fills the width of its
 * box and follows it; the height is `height` in px, `width / aspect` with
 * `aspect`, or the height the page gives it with `fit-height`. Without
 * `label`, the chart names itself by its series and points, such as “Scatter
 * plot, 2 series, 40 points”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its points, a row each with its
 * series, `x` and `y`, in place of the drawing. `show-table` shows the table
 * under the chart too.
 *
 * @tag hmi-scatter-plot
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the points, shown under the chart with `show-table`.
 * @csspart grid-line - A horizontal or vertical grid line.
 * @csspart axis-label - A y-axis or x-axis tick label.
 * @csspart point - One marker.
 *
 * @example
 * const plot = document.querySelector('hmi-scatter-plot');
 * plot.series = [{ label: 'Group A', data: [{ x: 12, y: 22 }, { x: 20, y: 35 }] }];
 */
@customElement('hmi-scatter-plot')
export class HmiScatterPlot extends HmiDataChart {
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

    /** The lower end of the y range. Defaults to the smallest y or 0, whichever is lower, taken down to a round tick. */
    @property({ type: Number, attribute: 'y-min' }) accessor yMin:
        | number
        | undefined;

    /** The upper end of the y range. Defaults to the largest y or 0, whichever is higher, taken up to a round tick. */
    @property({ type: Number, attribute: 'y-max' }) accessor yMax:
        | number
        | undefined;

    /** About how many bands the x-axis ticks cut the range into, on round numbers. @default 5 */
    @property({ type: Number, attribute: 'x-ticks' }) accessor xTicks = 5;

    /** About how many bands the y-axis ticks cut the range into, on round numbers. @default 4 */
    @property({ type: Number, attribute: 'y-ticks' }) accessor yTicks = 4;

    /** The language the numbers are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. The axis labels take the decimals their step needs unless it sets them. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** The marker radius in px. @default 4 */
    @property({ type: Number }) accessor radius = 4;

    protected override chartName(): string {
        const points = this.series.reduce(
            (n, s) => n + s.data.filter(drawn).length,
            0,
        );
        return `Scatter plot, ${seriesSummary(this.series)}, ${counted(points, 'point', 'points')}`;
    }

    /** A row per point, headed by its series, with its `x` and its `y`. */
    protected override dataTable(): ChartTable | undefined {
        const rows = this.series.flatMap((s) =>
            s.data.filter(drawn).map((p) => ({
                label: s.label,
                cells: [this.#format.format(p.x), this.#format.format(p.y)],
            })),
        );
        return rows.length > 0 ? { columns: ['x', 'y'], rows } : undefined;
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { xTicks, yTicks } = this;
        const points = this.series.flatMap((s) => s.data.filter(drawn));
        if (points.length === 0) return nothing;
        const [xDataLo, xDataHi] = extent(points.map((p) => p.x));
        const [yDataLo, yDataHi] = extent(points.map((p) => p.y));
        const x = niceTicks(xDataLo, xDataHi, xTicks, this.xMin, this.xMax);
        const y = niceTicks(
            Math.min(0, yDataLo),
            Math.max(0, yDataHi),
            yTicks,
            this.yMin,
            this.yMax,
        );
        const tick = (v: number, step: number) => this.#format.format(v, step);
        const yLabels = y.values.map((v) => tick(v, y.step));
        const left = axisLeft(yLabels);
        const plotW = width - left - AXIS.right;
        const plotH = height - AXIS.top - AXIS.bottom;
        const xSpan = x.hi - x.lo || 1;
        const ySpan = y.hi - y.lo || 1;
        const xAt = (v: number) => left + ((v - x.lo) / xSpan) * plotW;
        const yAt = (v: number) =>
            AXIS.top + plotH - ((v - y.lo) / ySpan) * plotH;
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            <defs>${renderPlotClip(left, AXIS.top, plotW, plotH, this.radius)}</defs>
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
                x.values.map((v) => ({ x: xAt(v), text: tick(v, x.step) })),
                height,
            )}
            <g clip-path="url(#plot)">${this.series.flatMap((s, si) =>
                s.data.filter(drawn).map(
                    (p) =>
                        svg`<circle
                            part="point"
                            class="point"
                            cx=${xAt(p.x)}
                            cy=${yAt(p.y)}
                            r=${this.radius}
                            style=${styleMap({ fill: s.color ?? paletteColor(si) })}
                        />`,
                ),
            )}</g>
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-scatter-plot': HmiScatterPlot;
    }
}
