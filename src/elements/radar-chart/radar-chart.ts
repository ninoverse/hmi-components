import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type CategorySeries,
    type CategoryValue,
    ChartFormat,
    categoryData,
    categoryLanes,
    categoryTable,
    chartStyles,
    counted,
    everyValue,
    extent,
    isValue,
    paletteColor,
    seriesSummary,
    wholeCount,
} from '../shared/chart.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './radar-chart.styles.js';

/** One series of a radar chart. */
export type RadarChartSeries = CategorySeries;

/** A value of a radar chart with its axis. */
export type RadarChartValue = CategoryValue;

// Space left around the polygon for the axis labels, in px.
const PAD = 36;

// The point on spoke `i` of `n` at distance `r` from the centre, `cx`, `cy`:
// the first spoke points up, and they follow clockwise.
const polar = (cx: number, cy: number, r: number, i: number, n: number) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const;
};

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type RadarChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type RadarChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Radar (spider) chart: each series is a closed polygon over a polar grid of
 * concentric rings and radial spokes, one spoke per axis. A pure SVG, with no
 * dependencies. With fewer than three axes, or no values, nothing is rendered.
 *
 * The axes are `labels`, one per spoke. A series' `data` is one value per
 * axis, in the order of `labels`, or a list of `{ label, value }`, each placed
 * on its axis: the axes are then `labels` followed by any the values name that
 * `labels` doesn't.
 *
 * The value range takes in zero and every value, unless `min` and `max` say
 * otherwise. A value that is `null`, `NaN` or missing is left out of its
 * series' polygon. Series with no `color` take the theme's chart colours,
 * `--chart-1` to `--chart-8`, in turn, so a legend beside the chart has to list
 * the same colours. Without `width` it fills the width of its box and follows
 * it, drawn square by default, `aspect` being 1; the height is `height` in px
 * without `aspect`, or the height the page gives it with `fit-height`, the
 * chart centred in its box. Without `label`, the chart names itself by its
 * series and axes, such as “Radar chart, 2 series, 5 axes”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, a row per axis and a
 * column per series, in place of the drawing, the values written in the
 * page's language, or `locale`, with `value-format`. `show-table` shows the
 * table under the chart too.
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
 * @tag hmi-radar-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart ring - One concentric grid ring.
 * @csspart spoke - One radial spoke.
 * @csspart axis-label - One axis label.
 * @csspart area - One series polygon.
 *
 * @example
 * const radar = document.querySelector('hmi-radar-chart');
 * radar.labels = ['Speed', 'Power', 'Range'];
 * radar.series = [{ label: 'Alpha', data: [80, 65, 70] }];
 */
@customElement('hmi-radar-chart')
export class HmiRadarChart extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    static override defaultSize = { width: 300, height: 300 };

    static override defaultAspect = 1;

    /** The axes, one per spoke, in order. A property only: there is no attribute. Optional where the values carry their own. @default [] */
    @property({ type: Array, attribute: false }) accessor labels: string[] = [];

    /** The series to plot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: RadarChartSeries[] = [];

    /** The value at the centre. Defaults to 0, or the smallest value if lower. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The value at the outer ring. Defaults to the largest value or 0, whichever is higher. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The number of concentric grid rings. @default 4 */
    @property({ type: Number }) accessor rings = 4;

    /** The language the values of its table are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values of its table are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    protected override chartName(): string {
        const { count } = categoryData(this.series, this.labels);
        return `Radar chart, ${seriesSummary(this.series)}, ${counted(count, 'axis', 'axes')}`;
    }

    protected override dataTable() {
        const data = categoryData(this.series, this.labels);
        if (data.count < 3 || data.empty) return undefined;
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
        const data = categoryData(this.series, this.labels);
        const n = data.count;
        if (n < 3 || data.empty) return nothing;
        const cx = width / 2;
        const cy = height / 2;
        const radius = Math.max(0, Math.min(width, height) / 2 - PAD);
        // A hidden series leaves the range to the ones shown.
        const shown = (si: number) => this.shown(si);
        const [dataLo, dataHi] = extent(
            everyValue(data.values.filter((_, si) => shown(si))),
        );
        const lo = this.min ?? Math.min(0, dataLo);
        const hi = this.max ?? Math.max(0, dataHi);
        const span = hi - lo || 1;
        const rings = wholeCount(this.rings, 4);
        const at = (v: number, i: number) =>
            polar(cx, cy, ((v - lo) / span) * radius, i, n);
        const lanes = categoryLanes(
            this.series,
            data,
            shown,
            (v) => this.#format.format(v),
            (si, i, v) => {
                const [x, y] = at(v, i);
                return {
                    x,
                    y,
                    mark: {
                        circle: 4,
                        color: this.series[si]?.color ?? paletteColor(si),
                    },
                };
            },
        );
        const ringPoints = (r: number) =>
            Array.from({ length: n }, (_, i) =>
                polar(cx, cy, r, i, n).join(','),
            ).join(' ');
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            ${Array.from(
                { length: rings },
                (_, i) =>
                    svg`<polygon part="ring" class="ring" points=${ringPoints((radius * (i + 1)) / rings)} />`,
            )}
            ${Array.from({ length: n }, (_, i) => {
                const [x, y] = polar(cx, cy, radius, i, n);
                const [lx, ly] = polar(cx, cy, radius + 16, i, n);
                const text = data.labels[i] ?? '';
                return svg`<line part="spoke" class="spoke" x1=${cx} y1=${cy} x2=${x} y2=${y} />
                    <text
                        part="axis-label"
                        class="axis-label"
                        x=${lx}
                        y=${ly}
                        text-anchor="middle"
                        dominant-baseline="middle"
                    >${text}</text>`;
            })}
            ${this.series.map((s, si) => {
                if (!shown(si)) return nothing;
                const color = s.color ?? paletteColor(si);
                // An axis with no value to draw is left out of the polygon.
                const points = (data.values[si] ?? [])
                    .flatMap((v, i) => (isValue(v) ? [at(v, i).join(',')] : []))
                    .join(' ');
                return svg`<polygon
                    part="area"
                    class="area"
                    points=${points}
                    style=${styleMap({ fill: color, stroke: color })}
                />`;
            })}
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-radar-chart': HmiRadarChart;
    }
}
