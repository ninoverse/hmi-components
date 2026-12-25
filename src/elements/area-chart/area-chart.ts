import { html, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    axisCharWidth,
    type CategoryData,
    type CategorySeries,
    type CategoryValue,
    ChartFormat,
    type ChartStack,
    cartesianGridStyles,
    categoryChartName,
    categoryData,
    categoryLanes,
    categoryScale,
    categoryTable,
    chartStack,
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
    stackCategories,
} from '../shared/chart.js';
import { dashArray, dashAt, type LineDash } from '../shared/line-dash.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './area-chart.styles.js';

/** One series of an area chart: with `dash`, its line is drawn in that pattern. */
export type AreaChartSeries = CategorySeries & {
    /** How the series' line is drawn. @default 'solid', or the series' pattern in turn with `patterns` */
    dash?: LineDash;
};

/** A line's pattern: `solid`, `dashed`, `dotted` or `dash-dot`. */
export type AreaChartDash = LineDash;

/** How the series stack: `normal`, each on those before it, or `percent`, each as its share of 100%. */
export type AreaChartStack = ChartStack;

/** Where every fill overlaps, the most their tints add up to: the lines stay legible over it. */
const PILE = 0.4;

/** The tint of a fill alone. */
const FILL = 0.18;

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
 * empty ones, nothing is rendered. A value with no value beside it, as with a
 * single category or between two gaps, is drawn as a dot.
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
 * page's language, or `locale`, with `value-format`; from 10,000 on they take
 * the language's compact form, such as “4B”, while the tooltip and the table
 * write each value in full.
 *
 * The series overlap, each filled from zero, the fills faint and the lines
 * drawn over every fill, so a line stays in sight over the fills after it; the
 * more series are shown, the fainter each fill, so where they all overlap the
 * tint stays light. With `stack`, the series pile up instead, in order: with
 * `normal`, each series' band sits on those before it, so its thickness is its
 * value and the top line is the total; with `percent`, each category's pile is
 * 100%, so each band is its series' share. A gap adds nothing to the pile.
 * The tooltip, the readout and the table still give each series' own value,
 * and the tooltip ends with the total, named by `total-label`.
 *
 * A series with no `color` takes the theme's chart colours, `--chart-1` to
 * `--chart-8`, in turn; any CSS colour works. Besides colour, a series' `dash`
 * draws its line dashed, dotted or dash-dot, and `patterns` gives the series
 * those patterns in turn, so equal series stay apart, and series past the
 * eighth, where the colours start again. With `legend`, the legend's keys show
 * the same colours, and, once a series has a pattern, the same lines. Without
 * `width` it fills the width of its box and follows it; the height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fit-height`. Without `label`, the chart names itself by its series and
 * categories, such as “Area chart, 2 series, Jan to Jun”, or “Stacked area
 * chart” with `stack`.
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
 * @tag hmi-area-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A horizontal grid line.
 * @csspart axis-label - A y-axis or x-axis label.
 * @csspart area - A series' tinted fill, or its band with `stack`.
 * @csspart line - A series' line.
 * @csspart dot - A value with no value beside it, which has no line to show it.
 *
 * @example
 * const chart = document.querySelector('hmi-area-chart');
 * chart.labels = ['Jan', 'Feb', 'Mar'];
 * chart.series = [{ label: 'Web', data: [40, 42, 45] }, { label: 'iOS', data: [30, 33, 35] }];
 * chart.stack = 'normal';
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

    /** Pile the series up, in order, instead of overlapping them: `normal`, each band on those before it, so the top line is the total, or `percent`, each category's pile 100%, so each band is its series' share. Any other value overlaps them. @default undefined */
    @property() accessor stack: AreaChartStack | undefined;

    /** Give the series without a `dash` the line patterns in turn: solid, dashed, dotted, then dash-dot. @default false */
    @property({ type: Boolean }) accessor patterns = false;

    /** The name of the tooltip's last row with `stack`, the total of the series shown. @default 'Total' */
    @property({ attribute: 'total-label' }) accessor totalLabel = 'Total';

    /** The stack drawn, or `undefined` for overlapping series. */
    #stack(): ChartStack | undefined {
        return chartStack(this.stack);
    }

    protected override chartName(): string {
        const stack = this.#stack();
        const kind =
            stack === 'percent'
                ? '100% stacked area chart'
                : stack
                  ? 'Stacked area chart'
                  : 'Area chart';
        return categoryChartName(kind, this.series, this.#data());
    }

    readonly #categories = lastResult(
        (series: AreaChartSeries[], labels: string[], _edits: number) =>
            categoryData(series, labels),
    );

    readonly #drawn = lastResult(drawnCategories);

    /** The stack of every category, kept while the data, the series shown and the stack stay. */
    readonly #stacked = lastResult(
        (values: CategoryData['values'], hidden: string, stack: ChartStack) => {
            const off = new Set(hidden ? hidden.split(',').map(Number) : []);
            return stackCategories(values, (si) => !off.has(si), stack);
        },
    );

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

    /** Whether any series' line has a pattern: the keys are then lines, so they show it. */
    #patterned(): boolean {
        return this.series.some((_, i) => this.#dash(i) !== 'solid');
    }

    protected override legendItems() {
        const lines = this.#patterned();
        return this.series.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
            ...(lines ? { marker: 'line' as const, dash: this.#dash(i) } : {}),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { yTicks } = this;
        const stack = this.#stack();
        const all = this.#data();
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const rows = shownValues(all.values, shown);
        // Stacked, the range is the piles'; with every series hidden, the
        // piles of them all.
        const stackedAll =
            stack &&
            this.#stacked(
                all.values,
                rows.every((row, si) => row === all.values[si])
                    ? ''
                    : all.values
                          .flatMap((_, si) => (shown(si) ? [] : [si]))
                          .join(','),
                stack,
            );
        const charWidth = axisCharWidth(this.base);
        const scale = categoryScale({
            data: {
                ...all,
                values: stackedAll
                    ? [...stackedAll.lower, ...stackedAll.upper].map((row) =>
                          Array.from(row, (v) => v ?? null),
                      )
                    : rows,
            },
            width,
            height,
            min: this.min,
            max: this.max,
            yTicks,
            charWidth,
            format:
                stack === 'percent'
                    ? (value) => this.#format.percent(value / 100)
                    : (value, step, top) =>
                          this.#format.format(value, step, top),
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
        // Each series' ends at each category drawn: stacked, its band's; else
        // its value and the base.
        const upperAt = (si: number, at: number): number | undefined => {
            if (stackedAll) return stackedAll.upper[si]?.[index[at] ?? at];
            const v = data.values[si]?.[at];
            return isValue(v) ? v : undefined;
        };
        const lowerAt = (si: number, at: number): number | undefined =>
            stackedAll ? stackedAll.lower[si]?.[index[at] ?? at] : undefined;
        const lines = this.#patterned();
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
                    y: yAt(upperAt(si, at) ?? v),
                    mark: {
                        circle: 4,
                        color: this.series[si]?.color ?? paletteColor(si),
                    },
                    hit: inBox(from, top, to - from, plotH),
                };
            },
            index,
            lines ? 'line' : undefined,
            lines ? (si) => this.#dash(si) : undefined,
        );
        if (stackedAll) {
            // The tooltip, and what a key's move reads, end with the total.
            for (const lane of lanes) {
                for (const point of lane) {
                    point.rows = [
                        ...point.rows,
                        {
                            label: this.totalLabel,
                            value: this.#format.format(
                                stackedAll.totals[point.index] ?? 0,
                            ),
                        },
                    ];
                }
            }
        }
        // Overlapping fills add up: the more there are, the fainter each, so
        // where they all overlap the tint stays at `PILE`.
        const filled = this.series.filter(
            (_, si) => shown(si) && (data.values[si] ?? []).some(isValue),
        ).length;
        const opacity = stackedAll
            ? FILL
            : Math.min(FILL, 1 - (1 - PILE) ** (1 / Math.max(1, filled)));
        const drawnSeries = this.series.flatMap((s, si) => {
            if (!shown(si)) return [];
            const color = s.color ?? paletteColor(si);
            const at = (y: number | undefined, i: number) =>
                y === undefined
                    ? undefined
                    : ([xs[i] ?? xAt(i), yAt(y)] as const);
            const points = (data.values[si] ?? []).map((_, i) =>
                at(upperAt(si, i), i),
            );
            // Each run between gaps is its own area: closed down to the base,
            // or, stacked, back along the top of the band below.
            const area = runs(points.map((p, i) => (p ? { p, i } : undefined)))
                .map(({ points: run }) => {
                    const upper = run.map(({ p }) => p);
                    const bottom = stackedAll
                        ? run
                              .map(
                                  ({ p, i }) =>
                                      [p[0], yAt(lowerAt(si, i) ?? 0)] as const,
                              )
                              .reverse()
                        : [
                              [upper[upper.length - 1]?.[0] ?? 0, baseY],
                              [upper[0]?.[0] ?? 0, baseY],
                          ];
                    return `${linePath(upper)} ${bottom.map(([x, y]) => `L${x},${y}`).join(' ')} Z`;
                })
                .join(' ');
            // A value with none beside it has no line to show it.
            const lone = points.flatMap((p, i) =>
                p && !points[i - 1] && !points[i + 1] ? [p] : [],
            );
            return [{ si, color, points, area, lone }];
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
            <g clip-path="url(#plot)" style=${styleMap({ '--_area-opacity': String(opacity) })}>
                ${drawnSeries.map(
                    ({ area, color }) =>
                        svg`<path part="area" class="area" d=${area} style=${styleMap({ fill: color })} />`,
                )}
                ${drawnSeries.map(
                    ({ si, points, color }) =>
                        svg`<path part="line" class="line" d=${linePath(points)} fill="none" stroke-dasharray=${ifDefined(dashArray(this.#dash(si)))} style=${styleMap({ stroke: color })} />`,
                )}
                ${drawnSeries.map(({ lone, color }) =>
                    lone.map(
                        ([x, y]) =>
                            svg`<circle part="dot" class="dot" cx=${x} cy=${y} r="3" style=${styleMap({ fill: color })} />`,
                    ),
                )}
            </g>
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-area-chart': HmiAreaChart;
    }
}
