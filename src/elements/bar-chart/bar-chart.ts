import {
    html,
    nothing,
    type PropertyValues,
    type SVGTemplateResult,
    svg,
} from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    AXIS,
    AXIS_FONT,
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
    type DrawnCategories,
    inBox,
    isValue,
    LABEL_GAP,
    labelWidth,
    lastResult,
    paletteColor,
    peakCategories,
    renderCartesianGrid,
    renderPlotClip,
    renderXAxisLabels,
    renderYAxisLabels,
    shownValues,
    stackCategories,
    wrapLabel,
} from '../shared/chart.js';
import {
    type FillPattern,
    patternAt,
    renderFillPattern,
} from '../shared/fill-pattern.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './bar-chart.styles.js';

/** Which way a bar chart's bars run: up from the bottom, or across from the side. */
export type BarChartOrientation = 'vertical' | 'horizontal';

/** One series of a bar chart: with `pattern`, its bars are filled with that texture. */
export type BarChartSeries = CategorySeries & {
    /** How the series' bars are filled. @default 'solid', or the series' texture in turn with `patterns` */
    pattern?: FillPattern;
};

/** A bar's texture: `solid`, `stripes`, `dots` or `cross`. */
export type BarChartPattern = FillPattern;

/** How the series stack: `normal`, each on those before it, or `percent`, each as its share of 100%. */
export type BarChartStack = ChartStack;

/** A value of a bar chart with its category. */
export type BarChartValue = CategoryValue;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type BarChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type BarChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/** The room left at each side of a category's group, as a share of its slot. */
const OUTER = 0.18;

/** The room between two bars of a group, as a share of each bar's own room. */
const INNER = 0.15;

/** The widest a bar is drawn, in units of the base. */
const MAX_BAR = 12;

/** The thinnest a bar is drawn, in px: past it, neighbouring categories merge. */
const MIN_BAR = 2;

/** How tall a line of the axis labels is, in units of the base. */
const LINE = AXIS_FONT * 1.2;

/**
 * Multi-series bar chart: a group of bars per category, over a shared grid,
 * with value ticks on one axis and the categories on the other. A pure SVG,
 * with no dependencies. With no `series`, or only empty ones, nothing is
 * rendered.
 *
 * A series' `data` is one value per category, in the order of `labels`, or a
 * list of `{ label, value }`, each placed by its category: the categories are
 * then `labels` followed by any the values name that `labels` doesn't, so
 * `labels` is only needed for their order or for a category with no value.
 *
 * Each category has an equal slot, which its bars share, with room around the
 * group and a little between its bars, however many series there are; a bar
 * is at most 12 base wide, the group centred in its slot. The value range
 * takes in zero and every value, widened to round ticks, unless `min` and
 * `max` say otherwise, and a mark past them is cut at the plot's edge. A bar
 * grows from zero, drawn a little stronger than the grid, or from the edge of
 * a range that leaves zero out, and a negative value's bar hangs below zero.
 * A bar's corners follow the theme's `--corner-extra-small`, at its far end
 * only. A value that is `null`, `NaN` or missing has no bar. The tick labels
 * are written in the page's language, or `locale`, with `value-format`; from
 * 10,000 on they take the language's compact form, such as “4B”, while the
 * tooltip and the table write each value in full.
 *
 * With `orientation="horizontal"`, the categories run down the side and the
 * bars grow across, the values along the bottom: a category's name then reads
 * in full up to about a third of the width. Vertical, a name too long for its slot
 * takes two lines, then ends in an ellipsis; only where a slot can't hold a
 * few characters do the names thin out to those that fit, the first and the
 * last among them. A name cut short is whole in the tooltip and the table.
 *
 * The series stand side by side. With `stack`, they pile up instead, in
 * order: with `normal`, each category is one bar, each series a segment on
 * those before it, positives up and negatives down, so the bar's end is the
 * total; with `percent`, each category's bar is 100%, so each segment is its
 * series' share. The tooltip, the readout and the table still give each
 * series' own value, and the tooltip ends with the total, named by
 * `total-label`.
 *
 * A series with no `color` takes the theme's chart colours, `--chart-1` to
 * `--chart-8`, in turn; any CSS colour works. Besides colour, a series'
 * `pattern` draws its bars as stripes, dots or a cross-hatch in its colour,
 * outlined in it and open between its lines, where whatever the chart sits
 * on shows, and `patterns` gives the series those textures in turn,
 * so series past the eighth, where the colours start again, stay apart, and so
 * does a page printed in grey. With `legend`, the legend's keys show the same
 * colours and textures. Without `width` it fills the width of its box and
 * follows it; the height is `height` in px, `width / aspect` with `aspect`, or
 * the height the page gives it with `fit-height`. Without `label`, the chart
 * names itself by its series and categories, such as “Bar chart, 2 series, Jan
 * to Jun”, or “Stacked bar chart” with `stack`.
 *
 * With more categories than leave each bar 2px, it thins: neighbouring
 * categories merge, each run of them drawn as the one holding the value
 * furthest from zero, or the largest pile with `stack`, so every peak stays.
 * The data table, the keyboard and the pointer go through the categories
 * drawn, and `hmi-point-focus` still gives a point's place in `series`.
 * `no-decimate` draws every bar. Every value still reaches the page, though,
 * and past about 2,000 values that costs: sum or average the categories where
 * the data is, with `aggregate()` from
 * `@ninoverse/hmi-components/wc/chart-data` and its `sum` or `mean` method,
 * and pass the chart what it returns.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, a row per category and a
 * column per series, in place of the drawing. `show-table` shows the table
 * under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move along a series and from one series to the next, Right and Left
 * along and Up and Down across, or the other way round in a horizontal chart;
 * Home and End go to the ends, and Escape puts the tooltip away. The pointer
 * shows the point it is on. That point is ringed, its values show in the
 * chart's own tooltip, a key's move is read out, leading with the reader's
 * series, and `hmi-point-focus` fires. With `legend`, a legend under the chart
 * names each series, and a press on an entry hides or shows it:
 * `hiddenSeries` holds the hidden series, which stay in the table, and
 * `hmi-hidden-series-change` fires. The value range follows the series shown;
 * with every series hidden it is the one they all have.
 *
 * @tag hmi-bar-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart grid-line - A grid line, at a value tick.
 * @csspart baseline - The line at zero, which the bars grow from.
 * @csspart axis-label - A value tick's label, or a category's name.
 * @csspart bar - One bar, or one series' segment of a stacked bar: a `<rect>`, its far end rounded by `--corner-extra-small`.
 *
 * @example
 * const chart = document.querySelector('hmi-bar-chart');
 * chart.labels = ['Q1', 'Q2', 'Q3'];
 * chart.series = [{ label: 'Product A', data: [42, 55, 48] }, { label: 'Product B', data: [30, 38, 44] }];
 * chart.stack = 'normal';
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

    /** About how many bands the value ticks cut the range into, up the side or, with a horizontal chart, along the bottom: the ticks fall on round numbers, 1, 2 or 5 times a power of ten, so their count can differ by one or two. @default 4 */
    @property({ type: Number, attribute: 'y-ticks' }) accessor yTicks = 4;

    /** The language the numbers are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. The axis labels take the decimals their step needs unless it sets them. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    /** Which way the bars run: `vertical`, up from the bottom, or `horizontal`, across, with the categories down the side and the values along the bottom. Any other value runs them up. @default 'vertical' */
    @property() accessor orientation: BarChartOrientation = 'vertical';

    /** Pile the series up, in order, instead of standing them side by side: `normal`, each segment on those before it, so the bar's end is the total, or `percent`, each category's bar 100%, so each segment is its series' share. Any other value stands them side by side. @default undefined */
    @property() accessor stack: BarChartStack | undefined;

    /** The name of the tooltip's last row with `stack`, the total of the series shown. @default 'Total' */
    @property({ attribute: 'total-label' }) accessor totalLabel = 'Total';

    /** Give the series without a `pattern` the textures in turn: solid, stripes, dots, then cross. @default false */
    @property({ type: Boolean }) accessor patterns = false;

    /** Turn off thinning: draw every bar, and list every category in the data table, however many there are. @default false */
    @property({ type: Boolean, attribute: 'no-decimate' })
    accessor noDecimate = false;

    readonly #format = new ChartFormat(this);

    protected override get categoriesDown(): boolean {
        return this.orientation === 'horizontal';
    }

    /** The stack drawn, or `undefined` for bars side by side. */
    #stack(): ChartStack | undefined {
        return chartStack(this.stack);
    }

    protected override chartName(): string {
        const stack = this.#stack();
        const kind =
            stack === 'percent'
                ? '100% stacked bar chart'
                : stack
                  ? 'Stacked bar chart'
                  : 'Bar chart';
        return categoryChartName(kind, this.series, this.#data());
    }

    readonly #categories = lastResult(
        (series: BarChartSeries[], labels: string[], _edits: number) =>
            categoryData(series, labels),
    );

    /** The stack of every category, kept while the data, the series shown and the stack stay. */
    readonly #stacked = lastResult(
        (values: CategoryData['values'], hidden: string, stack: ChartStack) =>
            stackCategories(values, unhidden(hidden), stack),
    );

    /** The categories drawn in `buckets` groups, kept while the data, the series shown and the stack stay. */
    readonly #peaks = lastResult(
        (
            data: CategoryData,
            buckets: number,
            hidden: string,
            stack: ChartStack | undefined,
        ) => {
            const shown = unhidden(hidden);
            return peakCategories(data, buckets, (i) => {
                let most = 0;
                let pile = 0;
                data.values.forEach((row, si) => {
                    const v = row[i];
                    if (!shown(si) || !isValue(v)) return;
                    most = Math.max(most, Math.abs(v));
                    pile += Math.abs(v);
                });
                return stack ? pile : most;
            });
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

    /** The texture of the series at `index`. */
    #pattern(index: number): FillPattern {
        return (
            this.series[index]?.pattern ??
            (this.patterns ? patternAt(index) : 'solid')
        );
    }

    /** Whether any series' bars have a texture: the keys then show it. */
    #patterned(): boolean {
        return this.series.some((_, i) => this.#pattern(i) !== 'solid');
    }

    protected override legendItems() {
        const patterned = this.#patterned();
        return this.series.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
            ...(patterned ? { pattern: this.#pattern(i) } : {}),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { yTicks } = this;
        const horizontal = this.categoriesDown;
        const stack = this.#stack();
        const all = this.#data();
        const base = this.base;
        const charWidth = axisCharWidth(base);
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const rows = shownValues(all.values, shown);
        const hidden = rows.every((row, si) => row === all.values[si])
            ? ''
            : all.values.flatMap((_, si) => (shown(si) ? [] : [si])).join(',');
        // Stacked, the range is the piles'; with every series hidden, the
        // piles of them all.
        const stackedAll = stack && this.#stacked(all.values, hidden, stack);
        const scaleOf = (bottom: number = AXIS.bottom) =>
            categoryScale({
                data: {
                    ...all,
                    values: stackedAll
                        ? [...stackedAll.lower, ...stackedAll.upper].map(
                              (row) => Array.from(row, (v) => v ?? null),
                          )
                        : rows,
                },
                width,
                height,
                min: this.min,
                max: this.max,
                yTicks,
                bottom,
                charWidth,
                format:
                    stack === 'percent'
                        ? (value) => this.#format.percent(value / 100)
                        : (value, step, top) =>
                              this.#format.format(value, step, top),
            });
        let scale = scaleOf();
        this.#lastDrawn = undefined;
        if (!scale) return nothing;
        const { lo, hi, span } = scale;
        // The plot: the categories run along it, the values across.
        let left: number;
        const top = AXIS.top;
        let plotW: number;
        let plotH: number;
        let valueAt: (value: number) => number;
        if (horizontal) {
            let longest = 0;
            for (const label of all.labels) {
                longest = Math.max(longest, labelWidth(label, charWidth));
            }
            const last = scale.yLabels[scale.yLabels.length - 1] ?? '';
            left = Math.ceil(
                Math.min(Math.max(longest + 12, AXIS.left), width / 3),
            );
            const right = Math.max(
                AXIS.right,
                Math.ceil(labelWidth(last, charWidth) / 2) + 2,
            );
            plotW = width - left - right;
            plotH = scale.plotH;
            const from = left;
            valueAt = (v) => from + ((v - lo) / span) * plotW;
        } else {
            ({ left, plotW, plotH } = scale);
            valueAt = scale.yAt;
        }
        const along = horizontal ? plotH : plotW;
        // The series shown share each group, each in its place among them;
        // stacked, each category is one bar.
        const places = this.series
            .map((_, si) => (shown(si) ? si : -1))
            .filter((si) => si >= 0);
        const bars = stack ? 1 : Math.max(1, places.length);
        // Each category needs room for its bars at 2px: past that,
        // neighbouring categories merge, each run drawn as its peak.
        const room =
            (bars * MIN_BAR + (bars - 1) * MIN_BAR * INNER) / (1 - 2 * OUTER);
        const drawn = this.noDecimate
            ? peakCategories(all, Number.POSITIVE_INFINITY, () => 0)
            : this.#peaks(all, Math.floor(along / room), hidden, stack);
        this.#lastDrawn = drawn;
        const { data, index } = drawn;
        const count = Math.max(1, data.count);
        const slot = along / count;
        // A name too long for its slot takes two lines, where the slot holds
        // a few characters; the plot gives up a line under it for that.
        const chars = (slot - LABEL_GAP) / charWidth;
        const wraps =
            !horizontal &&
            chars >= 4 &&
            data.labels.some((label) => label.length > chars);
        if (wraps) {
            scale = scaleOf(AXIS.bottom + Math.ceil(LINE * base)) ?? scale;
            plotH = scale.plotH;
            valueAt = scale.yAt;
        }
        // Bars share their group, a gap between each a share of their own
        // room, and are at most MAX_BAR base wide, the group centred.
        const groupW = slot * (1 - 2 * OUTER);
        const barW = Math.min(
            (groupW / (bars - INNER)) * (1 - INNER),
            MAX_BAR * base,
        );
        const gap = (barW * INNER) / (1 - INNER);
        const offset = (slot - (bars * barW + (bars - 1) * gap)) / 2;
        const start = horizontal ? top : left;
        const barAt = (si: number, at: number) =>
            start +
            slot * at +
            offset +
            (stack ? 0 : places.indexOf(si)) * (barW + gap);
        const zero = valueAt(Math.min(Math.max(0, lo), hi));
        // Each segment's ends, in values: stacked, its band's; else zero and
        // its value.
        const ends = (si: number, at: number, v: number): [number, number] => {
            if (!stackedAll) return [Math.min(Math.max(0, lo), hi), v];
            const i = index[at] ?? at;
            return [
                stackedAll.lower[si]?.[i] ?? 0,
                stackedAll.upper[si]?.[i] ?? v,
            ];
        };
        // Stacked, only the far end of each pile is rounded.
        const outermost = (at: number, from: number, to: number): boolean => {
            if (!stackedAll) return true;
            const i = index[at] ?? at;
            let far = to;
            for (const row of stackedAll.upper) {
                const end = row[i];
                if (end === undefined) continue;
                far = to >= from ? Math.max(far, end) : Math.min(far, end);
            }
            return far === to;
        };
        /** A segment's box, `[x, y, width, height]`. */
        const box = (si: number, at: number, from: number, to: number) => {
            const a = valueAt(from);
            const b = valueAt(to);
            const pos = barAt(si, at);
            const w = Math.max(0, barW);
            return horizontal
                ? ([Math.min(a, b), pos, Math.abs(b - a), w] as const)
                : ([pos, Math.min(a, b), w, Math.abs(b - a)] as const);
        };
        const lanes = categoryLanes(
            this.series,
            data,
            shown,
            (v) => this.#format.format(v),
            (si, _i, v, at) => {
                const [from, to] = ends(si, at, v);
                const [x, y, w, h] = box(si, at, from, to);
                // The pointer is on a bar anywhere across the plot from it;
                // stacked, on the segment nearest it.
                return {
                    x: horizontal
                        ? stackedAll
                            ? x + w / 2
                            : valueAt(to)
                        : x + w / 2,
                    y: horizontal
                        ? y + h / 2
                        : stackedAll
                          ? y + h / 2
                          : valueAt(to),
                    mark: { rect: [x, y, w, h] },
                    hit: horizontal
                        ? inBox(left, y, plotW, h)
                        : inBox(x, top, w, plotH),
                };
            },
            index,
            undefined,
            undefined,
            this.#patterned() ? (si) => this.#pattern(si) : undefined,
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
        const fills = this.series.map((s, si) => {
            const color = s.color ?? paletteColor(si);
            const pattern = this.#pattern(si);
            return {
                color,
                pattern,
                fill: pattern === 'solid' ? color : `url(#fill-${si})`,
            };
        });
        const ticks = scale.ticks.values;
        // A rounded bar reaches past its base, by more than any corner, into
        // the side of zero it doesn't grow on, which is cut away: only its far
        // end shows round. A pile's far segment is cut at its own base, so its
        // reach never shows over the segment under it, textured or not.
        const reach = base;
        const cuts: SVGTemplateResult[] = [];
        // A textured bar is open between its lines: the grid is cut out
        // behind it, so whatever the chart sits on shows there.
        const knockouts: SVGTemplateResult[] = [];
        const cut = (id: string, up: boolean, at: number) => {
            const [x, y, w, h] = horizontal
                ? up
                    ? [at, top, left + plotW - at, plotH]
                    : [left, top, at - left, plotH]
                : up
                  ? [left, top, plotW, at - top]
                  : [left, at, plotW, top + plotH - at];
            cuts.push(
                svg`<clipPath id=${id}><rect x=${x} y=${y} width=${Math.max(0, w)} height=${Math.max(0, h)} /></clipPath>`,
            );
            return `url(#${id})`;
        };
        const barsDrawn = Array.from({ length: data.count }, (_, at) => {
            const segments = this.series.map((_s, si) => {
                const v = data.values[si]?.[at];
                if (!shown(si) || !isValue(v)) return nothing;
                const [from, to] = ends(si, at, v);
                let [x, y, w, h] = box(si, at, from, to);
                const round = outermost(at, from, to);
                const up = to >= from;
                const textured = fills[si]?.pattern !== 'solid';
                const clip = !round
                    ? undefined
                    : from === 0 || !stackedAll
                      ? `url(#${up ? 'up' : 'down'})`
                      : cut(
                            `cut-${at}-${up ? 'up' : 'down'}`,
                            up,
                            valueAt(from),
                        );
                if (round) {
                    if (horizontal) {
                        w += reach;
                        if (up) x -= reach;
                    } else {
                        h += reach;
                        if (!up) y -= reach;
                    }
                }
                if (textured) {
                    knockouts.push(
                        svg`<rect class="bar" ?data-flat=${!round} x=${x} y=${y} width=${w} height=${h} clip-path=${round ? clip : nothing} />`,
                    );
                }
                return svg`<rect
                        part="bar"
                        class="bar"
                        ?data-flat=${!round}
                        x=${x}
                        y=${y}
                        width=${w}
                        height=${h}
                        clip-path=${round ? clip : nothing}
                        data-pattern=${textured ? (fills[si]?.pattern ?? nothing) : nothing}
                        style=${styleMap({ fill: fills[si]?.fill, stroke: textured ? fills[si]?.color : undefined })}
                    />`;
            });
            return stackedAll ? segments.reverse() : segments;
        });
        const hasZero = lo <= 0 && hi >= 0;
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            <defs>
                ${renderPlotClip(left, top, plotW, plotH, 0)}
                ${
                    horizontal
                        ? svg`<clipPath id="up"><rect x=${zero} y=${top} width=${Math.max(0, left + plotW - zero)} height=${plotH} /></clipPath><clipPath id="down"><rect x=${left} y=${top} width=${Math.max(0, zero - left)} height=${plotH} /></clipPath>`
                        : svg`<clipPath id="up"><rect x=${left} y=${top} width=${plotW} height=${Math.max(0, zero - top)} /></clipPath><clipPath id="down"><rect x=${left} y=${zero} width=${plotW} height=${Math.max(0, top + plotH - zero)} /></clipPath>`
                }
                ${cuts}
                ${fills.map(({ pattern, color }, si) =>
                    shown(si)
                        ? (renderFillPattern(`fill-${si}`, pattern, color) ??
                          nothing)
                        : nothing,
                )}
            </defs>
            ${
                knockouts.length
                    ? svg`<mask id="knockout" maskUnits="userSpaceOnUse" x="0" y="0" width=${width} height=${height}><rect width=${width} height=${height} fill="white" /><g fill="black">${knockouts}</g></mask>`
                    : nothing
            }
            <g mask=${knockouts.length ? 'url(#knockout)' : nothing}>
            <g transform=${`translate(${left}, ${top})`}>
                ${renderCartesianGrid({
                    width: plotW,
                    height: plotH,
                    rows: yTicks,
                    cols: yTicks,
                    rowsAt: ticks.map((v) => valueAt(v) - top),
                    colsAt: ticks.map((v) => valueAt(v) - left),
                    padding: 0,
                    horizontal: !horizontal,
                    vertical: horizontal,
                })}
            </g>
            </g>
            ${
                horizontal
                    ? [
                          renderXAxisLabels(
                              ticks.map((v, i) => ({
                                  x: valueAt(v),
                                  text: scale.yLabels[i] ?? '',
                              })),
                              height,
                              width,
                              charWidth,
                          ),
                          this.#sideLabels(
                              data.labels,
                              left,
                              top,
                              slot,
                              charWidth,
                          ),
                      ]
                    : [
                          renderYAxisLabels(
                              ticks,
                              scale.yLabels,
                              valueAt,
                              left,
                          ),
                          wraps
                              ? this.#wrappedLabels(
                                    data.labels,
                                    left,
                                    slot,
                                    chars,
                                    height,
                                    width,
                                    charWidth,
                                )
                              : renderXAxisLabels(
                                    data.labels.map((text, i) => ({
                                        x: left + slot * i + slot / 2,
                                        text,
                                    })),
                                    height,
                                    width,
                                    charWidth,
                                ),
                      ]
            }
            <g clip-path="url(#plot)">${barsDrawn}</g>
            ${
                hasZero
                    ? horizontal
                        ? svg`<line part="baseline" class="baseline" x1=${zero} y1=${top} x2=${zero} y2=${top + plotH} />`
                        : svg`<line part="baseline" class="baseline" x1=${left} y1=${zero} x2=${left + plotW} y2=${zero} />`
                    : nothing
            }
            ${this.explore(lanes)}
        </svg>`;
    }

    /**
     * The categories' names under the plot, each on up to two lines in its
     * slot, cut with an ellipsis past that, kept inside the drawing.
     */
    #wrappedLabels(
        labels: readonly string[],
        left: number,
        slot: number,
        chars: number,
        height: number,
        width: number,
        charWidth: number,
    ) {
        const line = LINE * this.base;
        return labels.map((label, i) => {
            const lines = wrapLabel(label, chars, 2);
            let half = 0;
            for (const l of lines) {
                half = Math.max(half, labelWidth(l, charWidth) / 2);
            }
            const x = Math.max(
                half,
                Math.min(left + slot * i + slot / 2, width - half),
            );
            return svg`<text part="axis-label" class="axis-label axis-tick" x=${x} y=${height - AXIS.bottom - line + 18} text-anchor="middle">${lines.map(
                (l, n) =>
                    svg`<tspan x=${x} dy=${n === 0 ? 0 : line}>${l}</tspan>`,
            )}</text>`;
        });
    }

    /**
     * The categories' names down the side of a horizontal chart, each ending
     * against the plot and cut with an ellipsis past the room there: every
     * one while the slots are a line tall, else every nth.
     */
    #sideLabels(
        labels: readonly string[],
        left: number,
        top: number,
        slot: number,
        charWidth: number,
    ) {
        const chars = (left - 12) / charWidth;
        const every = Math.max(1, Math.ceil((LINE * this.base) / slot));
        return labels.map((label, i) =>
            i % every === 0
                ? svg`<text part="axis-label" class="axis-label axis-tick" x=${left - 8} y=${top + slot * i + slot / 2} text-anchor="end" dominant-baseline="middle">${wrapLabel(label, chars, 1)[0]}</text>`
                : nothing,
        );
    }
}

/** Whether the series at an index is shown, from the hidden ones' indexes, joined by commas. */
function unhidden(hidden: string): (series: number) => boolean {
    const off = new Set(hidden ? hidden.split(',').map(Number) : []);
    return (si) => !off.has(si);
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-bar-chart': HmiBarChart;
    }
}
