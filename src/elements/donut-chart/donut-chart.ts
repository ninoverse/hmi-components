import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import type { ChartTooltipItem } from '../chart-tooltip/chart-tooltip.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    ChartFormat,
    type ChartItem,
    type ChartPoint,
    counted,
    isValue,
    itemTable,
    paletteColor,
} from '../shared/chart.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import {
    type FillPattern,
    fillPatternKeyStyles,
    patternAt,
    renderFillPattern,
} from '../shared/fill-pattern.js';
import {
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './donut-chart.styles.js';

/** One segment of a donut chart: its share of the total sets the arc size. */
export interface DonutChartItem extends ChartItem {
    /** How the segment is filled. @default 'solid', or the segment's texture in turn with `patterns` */
    pattern?: FillPattern;
}

// To a thousandth of a px: the server and the browser then write the same
// path, whatever their last digit of floating point.
const round = (v: number) => Math.round(v * 1000) / 1000;

// The point on a circle centred on `cx`, `cy` at an angle in degrees, 0 at 12
// o'clock, clockwise.
const polar = (cx: number, cy: number, r: number, deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [
        round(cx + r * Math.cos(rad)),
        round(cy + r * Math.sin(rad)),
    ] as const;
};

const DEG = 180 / Math.PI;

// The angle, in degrees, that a gap `gap` px wide takes off each end of an arc
// of radius `r`, so the gap's sides run parallel.
const trim = (gap: number, r: number) =>
    gap > 0 && r > 0 ? Math.asin(Math.min(1, gap / 2 / r)) * DEG : 0;

/** A whole ring, its hole cut out by drawing it the other way round. */
function ringPath(cx: number, cy: number, r: number, innerR: number): string {
    const outer = `M${cx},${cy - r} A${r},${r} 0 1 1 ${cx},${cy + r} A${r},${r} 0 1 1 ${cx},${cy - r} Z`;
    if (innerR <= 0) return outer;
    return `${outer} M${cx},${cy - innerR} A${innerR},${innerR} 0 1 0 ${cx},${cy + innerR} A${innerR},${innerR} 0 1 0 ${cx},${cy - innerR} Z`;
}

/**
 * A segment from `from` to `to` degrees, its ends `gap` px apart from its
 * neighbours' with parallel sides. A segment narrower than the gap at the
 * rim keeps its whole sweep, so it is never drawn wider than its share; one
 * too narrow at the hole for its gap comes to a point.
 */
function segmentPath(
    cx: number,
    cy: number,
    r: number,
    innerR: number,
    from: number,
    to: number,
    gap: number,
): string {
    const sweep = to - from;
    let outerTrim = trim(gap, r);
    if (sweep <= 2 * outerTrim) outerTrim = 0;
    const padded = outerTrim > 0;
    const innerTrim = padded ? trim(gap, innerR) : 0;
    const start = from + outerTrim;
    const end = to - outerTrim;
    const [ox1, oy1] = polar(cx, cy, r, start);
    const [ox2, oy2] = polar(cx, cy, r, end);
    const outer = `M${ox1},${oy1} A${r},${r} 0 ${end - start > 180 ? 1 : 0} 1 ${ox2},${oy2}`;
    if (innerR > 0 && sweep > 2 * innerTrim) {
        const s = from + innerTrim;
        const e = to - innerTrim;
        const [ix2, iy2] = polar(cx, cy, innerR, e);
        const [ix1, iy1] = polar(cx, cy, innerR, s);
        return `${outer} L${ix2},${iy2} A${innerR},${innerR} 0 ${e - s > 180 ? 1 : 0} 0 ${ix1},${iy1} Z`;
    }
    // The point where the gaps' sides meet, on the segment's middle.
    const apex = padded ? gap / 2 / Math.sin(sweep / 2 / DEG) : 0;
    const [ax, ay] = polar(cx, cy, Math.min(apex, r), from + sweep / 2);
    return `${outer} L${ax},${ay} Z`;
}

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type DonutChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the segments now hidden, by index. */
export type DonutChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/** What an item counts for: a negative value, `null` or `NaN` counts as nothing. */
const amount = (item: DonutChartItem | undefined) =>
    item && isValue(item.value) ? Math.max(0, item.value) : 0;

/** How many folded items the “Other” segment's tooltip names before saying how many more. */
const OTHER_NAMED = 5;

/** A segment as drawn: an item, or “Other”, holding the smallest items. */
interface Segment {
    /** The item's index, or `items.length` for “Other”. */
    series: number;
    label: string;
    amount: number;
    color: string;
    pattern: FillPattern;
    /** For “Other”: the items it holds, by index. */
    holds?: number[];
}

/**
 * Donut (ring) chart: each segment is an arc sized by its share of the total,
 * clockwise from 12 o'clock in the order of `items`, with a hole in the
 * middle for a summary. A pure SVG, with no dependencies. An item whose value
 * is zero, negative, `null` or `NaN` has no share and draws nothing; with
 * none to draw, the chart keeps its place with an empty ring. A lone segment
 * is a whole ring.
 *
 * The segments are `gap` px apart, a quarter base by default, the sides of
 * each gap parallel; `gap="0"` lets them touch, so tell them apart by more
 * than colour then. A segment narrower than the gap keeps its true size,
 * with no gap. `thickness` is the ring's share of the radius, from 0.05 to 1,
 * a pie.
 *
 * Items with no `color` take the theme's chart colours, `--chart-1` to
 * `--chart-8`, in turn; any CSS colour works. A donut reads best with six
 * segments or fewer, the largest first unless the order means something:
 * past `max-items`, 8 by default, the smallest items fold into one “Other”
 * segment, named by `other-label`, in the `--outline` colour (an ink or
 * accent card's `--on-panel-outline`) and last on the
 * ring, and the segments kept take the chart colours in turn, so no colour
 * repeats; its tooltip names what it holds, and the table still lists every
 * item. `max-items="0"` draws every item. Its index, in `hiddenSeries` and in
 * events, is `items.length`. Besides colour, an item's `pattern` fills its
 * segment with stripes, dots or a cross-hatch in its colour, outlined in it,
 * and `patterns` gives the segments those textures in turn; with `legend`,
 * the legend's keys show the same colours and textures.
 *
 * The slotted `center` fills the square inside the hole, typically a total,
 * its text sized with the hole, and is real text: unlike v5, it is read by
 * assistive technology. Without `width` it fills the width of its box and
 * follows it, drawn square by default, `aspect` being 1; the height is
 * `height` in px without `aspect`, or the height the page gives it with
 * `fit-height`, the ring centred in its box. Without `label`, the chart names
 * itself by its segments, such as “Donut chart, 4 segments”, or “Donut chart,
 * no data”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds the centre, then a table of its items, each
 * with its value and its share of the segments shown, in place of the drawing,
 * the values written in the page's language, or `locale`, with
 * `value-format`. A share under 1% has one decimal; a negative value has no
 * share. `show-table` shows the table under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move from segment to segment, Home and End go to the ends, and Escape
 * puts the tooltip away. The pointer shows the point it is on. That point is
 * ringed, its value and its share of the segments shown show in the chart's
 * own tooltip, a key's move is read out, and `hmi-point-focus` fires. With
 * `legend`, a legend under the chart names each segment, and a press on an
 * entry hides or shows it: the rest close up, their shares now of what is
 * shown; `hiddenSeries` holds the hidden segments, which stay in the table,
 * saying “hidden”, and `hmi-hidden-series-change` fires.
 *
 * @tag hmi-donut-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a segment: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @slot center - The content of the hole.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the items, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart segment - One arc. `data-pattern` names its texture.
 * @csspart track - The empty ring drawn when no segment is shown.
 * @csspart center - The box over the hole, present with something in `center`.
 *
 * @example
 * const donut = document.querySelector('hmi-donut-chart');
 * donut.items = [{ label: 'Direct', value: 45 }, { label: 'Search', value: 30 }];
 */
@customElement('hmi-donut-chart')
export class HmiDonutChart extends HmiSeriesChart {
    static override styles = [
        baseStyles,
        sizedChartStyles,
        fillPatternKeyStyles,
        styles,
    ];

    static override defaultSize = { width: 220, height: 220 };

    static override defaultAspect = 1;

    /** The segments around the ring, clockwise from 12 o'clock. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor items: DonutChartItem[] = [];

    /** The ring's thickness, as a share of the radius, from 0.05 to 1, a pie. @default 0.32 */
    @property({ type: Number }) accessor thickness = 0.32;

    /** The gap between segments, in px. @default a quarter base, 2px at the default 8px */
    @property({ type: Number }) accessor gap: number | undefined;

    /** How many segments the ring draws at most: past it, the smallest items fold into one “Other”. 0 draws every item. @default 8 */
    @property({ type: Number, attribute: 'max-items' }) accessor maxItems = 8;

    /** The name of the segment the smallest items fold into past `max-items`. @default 'Other' */
    @property({ attribute: 'other-label' }) accessor otherLabel = 'Other';

    /** Give the segments without a `pattern` the textures in turn: solid, stripes, dots, then cross. @default false */
    @property({ type: Boolean }) accessor patterns = false;

    /** The language the values of its table are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values of its table are written: `Intl.NumberFormatOptions`, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    protected override chartName(): string {
        const drawn = this.items.filter((item) => amount(item) > 0).length;
        return drawn === 0
            ? 'Donut chart, no data'
            : `Donut chart, ${counted(drawn, 'segment', 'segments')}`;
    }

    /** The ring's thickness, a share of the radius: the default where it isn't a number. */
    get #thickness(): number {
        const t = this.thickness;
        return Number.isFinite(t) ? Math.min(1, Math.max(0.05, t)) : 0.32;
    }

    /** The gap in px: a quarter base where it is unset, negative or not a number. */
    get #gap(): number {
        const g = this.gap;
        return g !== undefined && Number.isFinite(g) && g >= 0
            ? g
            : this.base / 4;
    }

    /**
     * The segments the ring draws, in order, whether shown or hidden: every
     * item with a share, or, past `max-items`, the largest of them and
     * “Other” last, holding the rest.
     */
    #segments(): Segment[] {
        const { items } = this;
        const drawn = items
            .map((item, i) => ({ i, amount: amount(item) }))
            .filter((s) => s.amount > 0);
        const max = Math.floor(this.maxItems);
        const fold = Number.isFinite(max) && max > 0 && drawn.length > max;
        const segment = (i: number, at: number): Segment => {
            const item = items[i] as DonutChartItem;
            return {
                series: i,
                label: item.label,
                amount: amount(item),
                color: item.color ?? paletteColor(fold ? at : i),
                pattern:
                    item.pattern ??
                    (this.patterns ? patternAt(fold ? at : i) : 'solid'),
            };
        };
        if (!fold) return drawn.map(({ i }) => segment(i, i));
        const keep = new Set(
            [...drawn]
                .sort((a, b) => b.amount - a.amount || a.i - b.i)
                .slice(0, Math.max(1, max - 1))
                .map((s) => s.i),
        );
        const kept = drawn
            .filter((s) => keep.has(s.i))
            .map(({ i }, at) => segment(i, at));
        const holds = drawn.filter((s) => !keep.has(s.i));
        return [
            ...kept,
            {
                series: items.length,
                label: this.otherLabel,
                amount: holds.reduce((sum, s) => sum + s.amount, 0),
                color: 'var(--on-panel-outline, var(--outline))',
                pattern: this.patterns ? patternAt(kept.length) : 'solid',
                holds: holds.map((s) => s.i),
            },
        ];
    }

    /** The segments shown, and their total. */
    #shown(): { segments: Segment[]; total: number } {
        const segments = this.#segments().filter((s) => this.shown(s.series));
        return {
            segments,
            total: segments.reduce((sum, s) => sum + s.amount, 0),
        };
    }

    protected override dataTable() {
        if (!this.items.some((item) => amount(item) > 0)) return undefined;
        const other = this.#segments().find((s) => s.holds);
        const otherHidden = other ? !this.shown(other.series) : false;
        const folded = new Set(other?.holds);
        return itemTable(
            this.items,
            this.#shown().total,
            this.#format,
            (i) => !this.shown(i) || (otherHidden && folded.has(i)),
        );
    }

    protected override legendItems() {
        const segments = this.#segments();
        const patterned = segments.some((s) => s.pattern !== 'solid');
        const entry = (s: Segment) => ({
            series: s.series,
            label: s.label,
            color: s.color,
            ...(patterned ? { pattern: s.pattern } : {}),
        });
        // Without folding the legend names every item, those with no share
        // too, in their colours.
        if (segments.some((s) => s.holds)) return segments.map(entry);
        const at = new Map(segments.map((s) => [s.series, s]));
        return this.items.map((item, i) =>
            entry(
                at.get(i) ?? {
                    series: i,
                    label: item.label,
                    amount: 0,
                    color: item.color ?? paletteColor(i),
                    pattern:
                        item.pattern ??
                        (this.patterns ? patternAt(i) : 'solid'),
                },
            ),
        );
    }

    /** The tooltip's rows for a segment: its value and share, then, for “Other”, what it holds. */
    #rows(s: Segment, total: number): ChartTooltipItem[] {
        const rows: ChartTooltipItem[] = [
            {
                label: '',
                value: `${this.#format.format(s.amount)} (${this.#format.share(s.amount / total)})`,
                color: s.color,
                ...(s.pattern !== 'solid' ? { pattern: s.pattern } : {}),
            },
        ];
        const held = (s.holds ?? []).map((i) => this.items[i]);
        for (const item of held.slice(0, OTHER_NAMED)) {
            rows.push({
                label: item?.label ?? '',
                value: this.#format.format(amount(item)),
            });
        }
        if (held.length > OTHER_NAMED) {
            rows.push({
                label: '',
                value: `${held.length - OTHER_NAMED} more`,
            });
        }
        return rows;
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const gap = this.#gap;
        const { segments, total } = this.#shown();
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.max(0, Math.min(width, height) / 2 - 2);
        const innerR = r * (1 - this.#thickness);
        let cursor = 0;
        const lane: ChartPoint[] = [];
        const lone = segments.length === 1;
        const arcs =
            total > 0
                ? segments.map((s, k) => {
                      const sweep = (s.amount / total) * 360;
                      const from = cursor;
                      cursor += sweep;
                      const d = lone
                          ? ringPath(cx, cy, r, innerR)
                          : segmentPath(
                                cx,
                                cy,
                                r,
                                innerR,
                                from,
                                from + sweep,
                                gap,
                            );
                      const [x, y] = polar(
                          cx,
                          cy,
                          (r + innerR) / 2,
                          from + sweep / 2,
                      );
                      lane.push({
                          series: s.series,
                          index: s.series,
                          value: s.amount,
                          x,
                          y,
                          mark: { path: d },
                          // On the ring, within the segment's sweep.
                          hit: (px, py) => {
                              const dist = Math.hypot(px - cx, py - cy);
                              if (dist < innerR || dist > r) return false;
                              const deg =
                                  (Math.atan2(px - cx, cy - py) * DEG + 360) %
                                  360;
                              return deg >= from && deg < from + sweep;
                          },
                          heading: s.label,
                          rows: this.#rows(s, total),
                      });
                      const textured = s.pattern !== 'solid';
                      return svg`${
                          textured
                              ? svg`<defs>${renderFillPattern(`fill-${k}`, s.pattern, s.color)}</defs>`
                              : nothing
                      }<path
                          part="segment"
                          class="segment"
                          d=${d}
                          data-pattern=${textured ? s.pattern : nothing}
                          style=${styleMap({
                              fill: textured ? `url(#fill-${k})` : s.color,
                              stroke: textured ? s.color : undefined,
                          })}
                      />`;
                  })
                : svg`<path part="track" class="track" d=${ringPath(cx, cy, r, innerR)} />`;
        // The square inside the hole, its height a share of the frame's, so
        // it stays in the hole while the drawing is stretched to its box
        // before measuring.
        const side = innerR * Math.SQRT2;
        const pct = (part: number, whole: number) =>
            `${(part / (whole || 1)) * 100}%`;
        return html`<svg
                part="base"
                style=${this.frameStyle}
                class="chart"
                width=${width}
                height=${height}
                viewBox="0 0 ${width} ${height}"
                aria-hidden="true"
            >
                ${arcs}
                ${this.explore(lane.length > 0 ? [lane] : [])}
            </svg>
            <div
                part="center"
                class="center"
                hidden
                style=${styleMap({
                    left: this.overlayX(cx - side / 2),
                    top: pct(cy - side / 2, height),
                    width: this.overlayLength(side),
                    height: pct(side, height),
                })}
            >
                <slot
                    name="center"
                    @slotchange=${(e: Event) => toggleEmpty(e, false)}
                ></slot>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-donut-chart': HmiDonutChart;
    }
}
