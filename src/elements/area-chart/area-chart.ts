import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type CategorySeries,
    type CategoryValue,
    ChartFormat,
    cartesianGridStyles,
    categoryChartName,
    categoryData,
    categoryScale,
    categoryTable,
    chartStyles,
    isValue,
    linePath,
    paletteColor,
    renderCartesianGrid,
    renderPlotClip,
    renderXAxisLabels,
    renderYAxisLabels,
    runs,
} from '../shared/chart.js';
import { HmiDataChart, sizedChartStyles } from '../shared/sized-chart.js';
import { styles } from './area-chart.styles.js';

/** One series of an area chart. */
export type AreaChartSeries = CategorySeries;

/** A value of an area chart with its category. */
export type AreaChartValue = CategoryValue;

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
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, a row per category and a
 * column per series, in place of the drawing. `show-table` shows the table
 * under the chart too.
 *
 * @tag hmi-area-chart
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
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
export class HmiAreaChart extends HmiDataChart {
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

    protected override chartName(): string {
        return categoryChartName(
            'Area chart',
            this.series,
            categoryData(this.series, this.labels),
        );
    }

    protected override dataTable() {
        const data = categoryData(this.series, this.labels);
        if (data.empty) return undefined;
        return categoryTable(this.series, data, (v) => this.#format.format(v));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { yTicks } = this;
        const data = categoryData(this.series, this.labels);
        const scale = categoryScale({
            data,
            width,
            height,
            min: this.min,
            max: this.max,
            yTicks,
            format: (value, step) => this.#format.format(value, step),
        });
        if (!scale) return nothing;
        const { count, plotW, plotH, left, top, lo, hi, yAt } = scale;
        const xAt = (i: number) =>
            count === 1 ? left + plotW / 2 : left + (plotW * i) / (count - 1);
        // The area fills down to zero, or to the edge of a range that leaves it out.
        const baseY = yAt(Math.min(Math.max(0, lo), hi));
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
                data.labels.map((text, i) => ({ x: xAt(i), text })),
                height,
            )}
            <g clip-path="url(#plot)">${this.series.map((s, si) => {
                const color = s.color ?? paletteColor(si);
                const points = (data.values[si] ?? []).map((v, i) =>
                    isValue(v) ? ([xAt(i), yAt(v)] as const) : undefined,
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
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-area-chart': HmiAreaChart;
    }
}
