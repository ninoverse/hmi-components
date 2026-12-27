import { html, isServer, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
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
    niceTicks,
    paletteColor,
    seriesSummary,
    wholeCount,
    wrapLabel,
} from '../shared/chart.js';
import { dashArray, dashAt, type LineDash } from '../shared/line-dash.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './radar-chart.styles.js';

/** One series of a radar chart: with `dash`, its outline is drawn in that pattern. */
export type RadarChartSeries = CategorySeries & {
    /** How the outline is drawn. @default 'solid', or the series' pattern in turn with `patterns` */
    dash?: LineDash;
};

/** A value of a radar chart with its axis. */
export type RadarChartValue = CategoryValue;

/** An outline's pattern: `solid`, `dashed`, `dotted` or `dash-dot`. */
export type RadarChartDash = LineDash;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type RadarChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export type RadarChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/** The axis labels' font size, in base units, as `chartStyles` sets it. */
const LABEL_FONT = 1.25;

/** How many series are filled by default: past it, outlines only. */
const MAX_FILLS = 3;

/** A dot's radius, in px, as on the line chart. */
const DOT = 3;

/** A label's box, in the drawing's coordinates. */
interface Box {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

const overlaps = (a: Box, b: Box) =>
    a.left < b.right &&
    b.left < a.right &&
    a.top < b.bottom &&
    b.top < a.bottom;

/**
 * Radar (spider) chart: each series is a closed outline over a polar grid of
 * concentric rings and radial spokes, one spoke per axis. A pure SVG, with no
 * dependencies. It needs three axes: with fewer, or no values, it keeps its
 * square with nothing drawn, and with no values names itself “Radar chart, no
 * data”.
 *
 * The axes are `labels`, one per spoke, from the top, clockwise, or
 * anticlockwise on a right-to-left page. A series' `data` is one value per
 * axis, in the order of `labels`, or a list of `{ label, value }`, each placed
 * on its axis: the axes are then `labels` followed by any the values name that
 * `labels` doesn't. An axis past `labels` is named by its place, from 1, as in
 * the table. A label too long for the room around the drawing ends in “…”, and
 * where the labels don't fit side by side only those that do are shown: every
 * axis keeps its full name in the tooltip and the table.
 *
 * The rings sit on round numbers, about `rings` of them, each with its value
 * on a chip on the top spoke, written in the page's language, or `locale`,
 * with `value-format`; where the chips wouldn't fit, the outer ring's is kept
 * and, inward, those with room. The range takes in zero and every value, widened to the
 * rings around it, unless `min` and `max` say otherwise: a `min` or `max` set
 * is kept as it is, reversed ends are swapped, and one that isn't a number is
 * ignored. A value outside the range is drawn at the centre or the outer ring,
 * and keeps its own number in the tooltip and the table.
 *
 * A value that is `null`, `NaN` or missing is a gap: the outline breaks either
 * side of its axis, the series is drawn with no fill, and a dot marks each
 * value it has. `show-dots` draws a dot at every value, and a value with no
 * neighbour always has one. Up to `max-fills` series shown, 3 by default, are
 * filled; past it they are outlines only. The series the reader is on comes to
 * the front, filled, and the others fade. Series with no `color` take the
 * theme's chart colours, `--chart-1` to `--chart-8`, in turn; besides colour,
 * a series' `dash` draws its outline dashed, dotted or dash-dot, and
 * `patterns` gives the series those patterns in turn. Without `width` it fills
 * the width of its box and follows it, drawn square by default, `aspect` being
 * 1; the height is `height` in px without `aspect`, or the height the page
 * gives it with `fit-height`, the chart centred in its box. Without `label`,
 * the chart names itself by its series and axes, such as “Radar chart, 2
 * series, 5 axes”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, a row per axis and a
 * column per series, in place of the drawing, the values written in the
 * page's language, or `locale`, with `value-format`. `show-table` shows the
 * table under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move along a series, the next axis's way, and from one series to the
 * next, Home and End go to the ends, and Escape puts the tooltip away. The
 * pointer shows the point it is on. That point is ringed, its values show in
 * the chart's own tooltip, a key's move is read out, and `hmi-point-focus`
 * fires. With `legend`, a legend under the chart names each series, and a
 * press on an entry hides or shows it: `hiddenSeries` holds the hidden series,
 * which stay in the table, and `hmi-hidden-series-change` fires.
 *
 * @tag hmi-radar-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a series: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart ring - One concentric grid ring.
 * @csspart ring-label - The value of a ring, on the top spoke.
 * @csspart ring-chip - The chip behind a ring's value.
 * @csspart spoke - One radial spoke.
 * @csspart axis-label - One axis label.
 * @csspart area - One series' outline, filled where the series is.
 * @csspart dot - A dot at a value.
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

    /** The value at the centre, kept as it is. Unset, 0, or a round number under the smallest value if lower. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The value at the outer ring, kept as it is. Unset, a round number over the largest value, or 0 if higher. */
    @property({ type: Number }) accessor max: number | undefined;

    /** About how many rings to draw: the rings take round numbers, so the count may differ by one or two. @default 4 */
    @property({ type: Number }) accessor rings = 4;

    /** How many series shown are filled: past it, outlines only. 0 fills none. The series the reader is on is filled whatever it is. @default 3 */
    @property({ type: Number, attribute: 'max-fills' }) accessor maxFills =
        MAX_FILLS;

    /** Give the series without a `dash` the outline patterns in turn: solid, dashed, dotted, then dash-dot. @default false */
    @property({ type: Boolean }) accessor patterns = false;

    /** Draw a dot at every value. A value with no neighbour has one anyway. @default false */
    @property({ type: Boolean, attribute: 'show-dots' }) accessor showDots =
        false;

    /** The language the ring values and the table are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the ring values and the table are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /**
     * Whether the chart is laid out right to left, once the first update is
     * done: the server can't tell, and hydration takes over its nodes without
     * writing the client's own values into them.
     */
    get #rtl(): boolean {
        return (
            !isServer &&
            this.hasUpdated &&
            this.isConnected &&
            this.matches(':dir(rtl)')
        );
    }

    protected override firstUpdated(changed: PropertyValues): void {
        super.firstUpdated(changed);
        if (this.matches(':dir(rtl)'))
            void this.updateComplete.then(() => this.requestUpdate());
    }

    protected override get runsLeft(): boolean {
        return this.#rtl;
    }

    #data() {
        return categoryData(this.series, this.labels);
    }

    /** Whether any series has a value. */
    #valued(values: readonly (readonly (number | null)[])[]): boolean {
        for (const v of everyValue(values)) if (isValue(v)) return true;
        return false;
    }

    protected override chartName(): string {
        const data = this.#data();
        if (!this.#valued(data.values)) return 'Radar chart, no data';
        return `Radar chart, ${seriesSummary(this.series)}, ${counted(data.count, 'axis', 'axes')}`;
    }

    protected override dataTable() {
        const data = this.#data();
        if (!this.#valued(data.values)) return undefined;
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

    /** The value range and its rings, from the series shown and `min`, `max` and `rings`. */
    #ticks(values: readonly (readonly (number | null)[])[]) {
        const shown = values.filter((_, si) => this.shown(si));
        const [dataLo, dataHi] = extent(everyValue(shown));
        let min = isValue(this.min) ? this.min : undefined;
        let max = isValue(this.max) ? this.max : undefined;
        if (min !== undefined && max !== undefined && min > max)
            [min, max] = [max, min];
        const lo = Math.min(0, dataLo, max ?? 0);
        const hi = Math.max(0, dataHi, min ?? 0);
        return niceTicks(lo, hi, wholeCount(this.rings, 4), min, max);
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const data = this.#data();
        const n = data.count;
        const frame = (content: unknown) => html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            ${content}
        </svg>`;
        if (n < 3 || !this.#valued(data.values)) {
            this.explore([]);
            return frame(nothing);
        }
        const rtl = this.#rtl;
        const base = this.base;
        const font = base * LABEL_FONT;
        const charWidth = font * 0.62;
        const gap = base;
        const size = Math.min(width, height);
        // The spokes, from the top, the next axis's way.
        const angle = (i: number) =>
            ((rtl ? -1 : 1) * (i / n) * 2 - 0.5) * Math.PI;
        // A label is at most a quarter of the drawing wide: longer ones are cut.
        const maxChars = Math.max(4, Math.floor((size / 4 - gap) / charWidth));
        const names = Array.from({ length: n }, (_, i) => {
            const full = data.labels[i] || String(i + 1);
            return wrapLabel(full, maxChars)[0] ?? full;
        });
        const longest = Math.max(...names.map((t) => t.length)) * charWidth;
        const radius = Math.max(
            0,
            Math.min(width / 2 - gap - longest, height / 2 - gap - font * 1.5),
        );
        const cx = width / 2;
        const cy = height / 2;
        const polar = (r: number, i: number) => {
            const a = angle(i);
            return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
        };
        const ticks = this.#ticks(data.values);
        const span = ticks.hi - ticks.lo || 1;
        // A value outside the range stops at the centre or the outer ring.
        const reach = (v: number) =>
            Math.min(1, Math.max(0, (v - ticks.lo) / span)) * radius;
        const at = (v: number, i: number) => polar(reach(v), i);
        const shown = (si: number) => this.shown(si);
        const colour = (si: number) =>
            this.series[si]?.color ?? paletteColor(si);
        const lanes = categoryLanes(
            this.series,
            data,
            shown,
            (v) => this.#format.format(v),
            (si, i, v) => {
                const [x, y] = at(v, i);
                return { x, y, mark: { circle: 4, color: colour(si) } };
            },
            undefined,
            'line',
            (si) => this.#dash(si),
        );

        // The rings, on the ticks past the centre, and the outer edge.
        const ringValues = ticks.values.filter((v) => v > ticks.lo);
        if (ringValues[ringValues.length - 1] !== ticks.hi)
            ringValues.push(ticks.hi);
        const ringPoints = (r: number) =>
            Array.from({ length: n }, (_, i) => polar(r, i).join(',')).join(
                ' ',
            );
        const top = Math.max(Math.abs(ticks.lo), Math.abs(ticks.hi));
        const write = (v: number) => this.#format.format(v, ticks.step, top);
        // The ring values on the top spoke, each on a chip in the surface's
        // colour, so no outline or fill runs through it; from the outer ring
        // in, a chip and a little apart, and the centre's only where it isn't
        // zero.
        const chipHeight = font + base * 0.5;
        const ringLabels: { y: number; text: string; width: number }[] = [];
        let lastY = Number.NEGATIVE_INFINITY;
        const valued = ticks.lo === 0 ? ringValues : [ticks.lo, ...ringValues];
        for (const v of [...valued].reverse()) {
            const y = cy - reach(v);
            if (y - lastY < chipHeight + 2) continue;
            const text = write(v);
            ringLabels.unshift({
                y,
                text,
                width: text.length * charWidth + base,
            });
            lastY = y;
        }

        // The axis labels, each beyond its spoke and anchored away from the
        // drawing; where they would overlap, only those that fit.
        const labels = names.map((text, i) => {
            const a = angle(i);
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const [x, y] = polar(radius + gap, i);
            const w = text.length * charWidth;
            const anchor =
                Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
            const ly = y + sin * font * 0.5;
            const left =
                anchor === 'middle'
                    ? x - w / 2
                    : anchor === 'start'
                      ? x
                      : x - w;
            return {
                i,
                text,
                x,
                y: ly,
                anchor,
                box: {
                    left,
                    right: left + w,
                    top: ly - font * 0.7,
                    bottom: ly + font * 0.7,
                },
            };
        });
        const kept: typeof labels = [];
        for (const label of labels) {
            const last = kept[kept.length - 1];
            const first = kept[0];
            if (last && overlaps(last.box, label.box)) continue;
            if (first && first !== last && overlaps(first.box, label.box))
                continue;
            kept.push(label);
        }

        // Which series to draw, the reader's last, and which are filled.
        const reader = this.readerSeries;
        const showing = this.series
            .map((_, si) => si)
            .filter((si) => shown(si));
        const order = [
            ...showing.filter((si) => si !== reader),
            ...showing.filter((si) => si === reader),
        ];
        const limit = Number.isFinite(this.maxFills)
            ? Math.max(0, Math.floor(this.maxFills))
            : MAX_FILLS;
        const filled = showing.length <= limit;
        const focused = reader !== undefined && showing.includes(reader);

        const areas = order.map((si) => {
            const values = Array.from(
                { length: n },
                (_, i) => (data.values[si] ?? [])[i],
            );
            const has = (i: number) => isValue(values[(i + n) % n]);
            const points = values.map((v, i) =>
                isValue(v) ? at(v, i) : undefined,
            );
            const gapped = values.some((v) => !isValue(v));
            const current = focused && si === reader;
            const fill = !gapped && (filled || current);
            const c = colour(si);
            const dashes = dashArray(this.#dash(si));
            const classes = `area${fill ? ' filled' : ''}${focused && !current ? ' faded' : ''}${current ? ' current' : ''}`;
            let outline: unknown;
            if (!gapped) {
                outline = svg`<polygon
                    part="area"
                    class=${classes}
                    points=${points.map((p) => p?.join(',')).join(' ')}
                    stroke-dasharray=${ifDefined(dashes)}
                    style=${styleMap({ fill: fill ? c : 'none', stroke: c })}
                />`;
            } else {
                // Each pair of neighbouring values, round the circle, is a
                // stroke; a run of them one path.
                let d = '';
                for (let i = 0; i < n; i++) {
                    const p = points[i];
                    const next = points[(i + 1) % n];
                    if (!p || !next) continue;
                    if (!has(i - 1) || i === 0) d += `M${p.join(',')}`;
                    d += `L${next.join(',')}`;
                }
                outline = svg`<path
                    part="area"
                    class=${classes}
                    d=${d}
                    stroke-dasharray=${ifDefined(dashes)}
                    style=${styleMap({ fill: 'none', stroke: c })}
                />`;
            }
            const dots = points.map((p, i) =>
                p && (this.showDots || gapped || (!has(i - 1) && !has(i + 1)))
                    ? svg`<circle part="dot" class=${`dot${focused && !current ? ' faded' : ''}`} cx=${p[0]} cy=${p[1]} r=${DOT} style=${styleMap({ fill: c })} />`
                    : nothing,
            );
            return svg`<g class="series">${outline}${dots}</g>`;
        });

        return frame(svg`
            ${ringValues.map(
                (v) =>
                    svg`<polygon part="ring" class="ring" points=${ringPoints(reach(v))} />`,
            )}
            ${Array.from({ length: n }, (_, i) => {
                const [x, y] = polar(radius, i);
                return svg`<line part="spoke" class="spoke" x1=${cx} y1=${cy} x2=${x} y2=${y} />`;
            })}
            ${areas}
            ${ringLabels.map(
                ({ y, text, width }) =>
                    svg`<rect part="ring-chip" class="ring-chip" x=${cx - width / 2} y=${y - chipHeight / 2} width=${width} height=${chipHeight} />
                        <text part="ring-label" class="axis-label ring-label" x=${cx} y=${y} text-anchor="middle" dominant-baseline="central">${text}</text>`,
            )}
            ${kept.map(
                (l) =>
                    svg`<text part="axis-label" class="axis-label" x=${l.x} y=${l.y} text-anchor=${l.anchor} dominant-baseline="middle">${l.text}</text>`,
            )}
            ${this.explore(lanes)}
        `);
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-radar-chart': HmiRadarChart;
    }
}
