import { html, nothing, svg } from 'lit';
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
    inBox,
    isValue,
    paletteColor,
    renderCartesianGrid,
    renderPlotClip,
    renderXAxisLabels,
    renderYAxisLabels,
    shownValues,
} from '../shared/chart.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './bar-chart.styles.js';

/** One series of a bar chart. */
export type BarChartSeries = CategorySeries;

/** A value of a bar chart with its category. */
export type BarChartValue = CategoryValue;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type BarChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type BarChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Multi-series grouped bar chart: a group of bars per category, over a shared
 * horizontal grid, with y-axis value ticks and x-axis category labels. A pure
 * SVG, with no dependencies. With no `series`, or only empty ones, nothing is
 * rendered.
 *
 * A series' `data` is one value per category, in the order of `labels`, or a
 * list of `{ label, value }`, each placed by its category: the categories are
 * then `labels` followed by any the values name that `labels` doesn't, so
 * `labels` is only needed for their order or for a category with no value.
 *
 * Each category has an equal slot, which its bars share, with a gap around the
 * group and a smaller one between the series' bars. The value range takes in
 * zero and every value, widened to round ticks, unless `min` and `max` say
 * otherwise, and a negative value's bar hangs below zero. A value that is
 * `null`, `NaN` or missing has no bar, and a bar past `min` or `max` is cut at
 * the plot's edge. The tick labels are written in the page's language, or
 * `locale`, with `value-format`. Series colours are any CSS colour, including
 * tokens such as `var(--primary)`; a series with no `color` takes the theme's
 * chart colours, `--chart-1` to `--chart-8`, in turn, so a legend beside the
 * chart has to list the same colours. Without `width` it fills the width of its
 * box and follows it; the height is `height` in px, `width / aspect` with
 * `aspect`, or the height the page gives it with `fit-height`. Without
 * `label`, the chart names itself by its series and categories, such as “Bar
 * chart, 2 series, Jan to Jun”.
 *
 * The x-axis shows only the labels that fit side by side, the first and the
 * last among them. The chart draws a bar for every value, which an SVG does
 * comfortably up to about 2,000: past that, sum or average the categories
 * where the data is, with `aggregate()` from
 * `@ninoverse/hmi-components/wc/chart-data` and its `sum` or `mean` method, and
 * pass the chart what it returns.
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
 * @tag hmi-bar-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A horizontal grid line.
 * @csspart axis-label - A y-axis or x-axis label.
 * @csspart bar - One bar.
 *
 * @example
 * const chart = document.querySelector('hmi-bar-chart');
 * chart.labels = ['Q1', 'Q2'];
 * chart.series = [{ label: 'Product A', data: [42, 55], color: 'var(--primary)' }];
 */
@customElement('hmi-bar-chart')
export class HmiBarChart extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        cartesianGridStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** The series to plot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: BarChartSeries[] = [];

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
            'Bar chart',
            this.series,
            categoryData(this.series, this.labels),
        );
    }

    protected override dataTable() {
        const data = categoryData(this.series, this.labels);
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
        const data = categoryData(this.series, this.labels);
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const scale = categoryScale({
            data: { ...data, values: shownValues(data.values, shown) },
            width,
            height,
            min: this.min,
            max: this.max,
            yTicks,
            charWidth: axisCharWidth(this.base),
            format: (value, step, top) => this.#format.format(value, step, top),
        });
        if (!scale) return nothing;
        const { count, plotW, plotH, left, top, lo, hi, yAt } = scale;
        // Bars grow from zero, or from the edge of a range that leaves it out.
        const zeroY = yAt(Math.min(Math.max(0, lo), hi));
        // Each category occupies an equal slot; bars within a group share it,
        // with outer gaps around the group and inner gaps between series bars.
        const slot = plotW / count;
        const groupPad = slot * 0.18;
        const groupW = slot - groupPad * 2;
        // The series shown share the group, each in its place among them.
        const places = this.series
            .map((_, si) => (shown(si) ? si : -1))
            .filter((si) => si >= 0);
        const bars = Math.max(1, places.length);
        const barGap = bars > 1 ? groupW * 0.08 : 0;
        const barW = (groupW - barGap * (bars - 1)) / bars;
        const barX = (si: number, i: number) =>
            left + slot * i + groupPad + places.indexOf(si) * (barW + barGap);
        const lanes = categoryLanes(
            this.series,
            data,
            shown,
            (v) => this.#format.format(v),
            (si, i, v) => {
                const y = yAt(v);
                const top = Math.min(y, zeroY);
                const x = barX(si, i);
                return {
                    x: x + barW / 2,
                    y: top,
                    mark: {
                        rect: [x, top, Math.max(0, barW), Math.abs(zeroY - y)],
                    },
                    // The pointer is on a bar anywhere over or under it.
                    hit: inBox(x, scale.top, Math.max(0, barW), plotH),
                };
            },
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
            <defs>${renderPlotClip(left, top, plotW, plotH, 0)}</defs>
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
                data.labels.map((text, i) => ({
                    x: left + slot * i + slot / 2,
                    text,
                })),
                height,
                width,
                axisCharWidth(this.base),
            )}
            <g clip-path="url(#plot)">${Array.from({ length: count }, (_, i) =>
                this.series.map((s, si) => {
                    const value = data.values[si]?.[i];
                    if (!shown(si) || !isValue(value)) return nothing;
                    const y = yAt(value);
                    return svg`<rect
                        part="bar"
                        class="bar"
                        x=${barX(si, i)}
                        y=${Math.min(y, zeroY)}
                        width=${Math.max(0, barW)}
                        height=${Math.abs(zeroY - y)}
                        rx="2"
                        style=${styleMap({ fill: s.color ?? paletteColor(si) })}
                    />`;
                }),
            )}</g>
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-bar-chart': HmiBarChart;
    }
}
