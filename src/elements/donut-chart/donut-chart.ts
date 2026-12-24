import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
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
    type ChartHiddenSeriesChangeDetail,
    type ChartPointFocusDetail,
    HmiSeriesChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './donut-chart.styles.js';

/** One segment of a donut chart: its share of the total sets the arc size. */
export type DonutChartItem = ChartItem;

// The point on a circle centred on `cx`, `cy` at an angle in degrees, 0 at 12
// o'clock, clockwise.
const polar = (cx: number, cy: number, r: number, deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)] as const;
};
// The widest sweep an arc is drawn with: a full 360° arc starts and ends on the
// same point, and an SVG arc between identical points draws nothing.
const MAX_SWEEP = 359.99;

// What an item counts for: a negative value, `null` or `NaN` counts as nothing.
const amount = (s: DonutChartItem) =>
    isValue(s.value) ? Math.max(0, s.value) : 0;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type DonutChartPointFocusDetail = ChartPointFocusDetail;

/** Detail of `hmi-hidden-series-change`: the segments now hidden, by index. */
export type DonutChartHiddenSeriesChangeDetail = ChartHiddenSeriesChangeDetail;

/**
 * Donut (ring) chart: each segment is an arc sized by its share of the total,
 * with a hole in the middle for a summary. A pure SVG, with no dependencies.
 * With no `items`, or a total of zero, nothing is rendered. An item whose
 * value is negative, `null` or `NaN` counts as nothing.
 *
 * Items with no `color` take the theme's chart colours, `--chart-1` to
 * `--chart-8`, in turn, so a legend beside the chart has to list the same
 * colours. The slotted `center` fills the hole, typically a total, and is real
 * text: unlike v5, it is read by assistive technology. Without `width` it
 * fills the width of its box and follows it, drawn square by default, `aspect`
 * being 1; the height is `height` in px without `aspect`, or the height the
 * page gives it with `fit-height`, the ring centred in its box. Without
 * `label`, the chart names itself by its segments, such as “Donut chart, 4
 * segments”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds the centre, then a table of its segments, each
 * with its value and its share of the total, in place of the drawing, the
 * values written in the page's language, or `locale`, with `value-format`.
 * `show-table` shows the table under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move from segment to segment, Home and End go to the ends, and Escape
 * puts the tooltip away. The pointer shows the point it is on. That point is
 * ringed, its values show in the chart's own tooltip, a key's move is read out,
 * and `hmi-point-focus` fires. With `legend`, a legend under the chart names
 * each segment, and a press on an entry hides or shows it: `hiddenSeries` holds
 * the hidden segments, which stay in the table, and `hmi-hidden-series-change`
 * fires.
 *
 * @tag hmi-donut-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @fires hmi-hidden-series-change - A press on the legend hid or showed a segment: `{ hiddenSeries }`. Cancelable: `preventDefault()` puts it back.
 * @slot center - The content of the hole.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the segments, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart legend - The `hmi-legend`, present with `legend`.
 * @csspart segment - One arc.
 * @csspart center - The box over the hole, present with something in `center`.
 *
 * @example
 * const donut = document.querySelector('hmi-donut-chart');
 * donut.items = [{ label: 'Direct', value: 45 }, { label: 'Search', value: 30 }];
 */
@customElement('hmi-donut-chart')
export class HmiDonutChart extends HmiSeriesChart {
    static override styles = [baseStyles, sizedChartStyles, styles];

    static override defaultSize = { width: 220, height: 220 };

    static override defaultAspect = 1;

    /** The segments around the ring, clockwise from 12 o'clock. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor items: DonutChartItem[] = [];

    /** The ring's thickness, as a fraction of the radius (0 to 1). @default 0.32 */
    @property({ type: Number }) accessor thickness = 0.32;

    /** The gap between segments, in degrees. @default 2 */
    @property({ type: Number }) accessor gap = 2;

    /** The language the values of its table are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values of its table are written: `Intl.NumberFormat` options, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    protected override chartName(): string {
        return `Donut chart, ${counted(this.items.length, 'segment', 'segments')}`;
    }

    protected override dataTable() {
        const total = this.#total();
        if (this.items.length === 0 || total <= 0) return undefined;
        return itemTable(this.items, total, this.#format);
    }

    /** The sum of the items that count: a negative or missing value counts as nothing. */
    #total(): number {
        return this.items.reduce((sum, s) => sum + amount(s), 0);
    }

    protected override legendItems() {
        return this.items.map((s, i) => ({
            label: s.label,
            color: s.color ?? paletteColor(i),
        }));
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { thickness, gap, items } = this;
        // A hidden segment leaves the ring to the ones shown.
        const counts = (s: DonutChartItem, i: number) =>
            this.shown(i) ? amount(s) : 0;
        const total = items.reduce((sum, s, i) => sum + counts(s, i), 0);
        if (items.length === 0 || total <= 0) return nothing;
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.max(0, Math.min(width, height) / 2 - 2);
        const innerR = r * (1 - thickness);
        let cursor = 0;
        const lane: ChartPoint[] = [];
        const arcs = items.map((s, i) => {
            const sweep = (counts(s, i) / total) * 360;
            const from = cursor;
            const start = cursor + gap / 2;
            const end = Math.min(cursor + sweep - gap / 2, start + MAX_SWEEP);
            cursor += sweep;
            const large = end - start > 180 ? 1 : 0;
            const [ox1, oy1] = polar(cx, cy, r, start);
            const [ox2, oy2] = polar(cx, cy, r, end);
            const [ix2, iy2] = polar(cx, cy, innerR, end);
            const [ix1, iy1] = polar(cx, cy, innerR, start);
            const d = [
                `M${ox1},${oy1}`,
                `A${r},${r} 0 ${large} 1 ${ox2},${oy2}`,
                `L${ix2},${iy2}`,
                `A${innerR},${innerR} 0 ${large} 0 ${ix1},${iy1}`,
                'Z',
            ].join(' ');
            const color = s.color ?? paletteColor(i);
            if (sweep > 0) {
                const [x, y] = polar(
                    cx,
                    cy,
                    (r + innerR) / 2,
                    from + sweep / 2,
                );
                lane.push({
                    series: i,
                    index: i,
                    value: amount(s),
                    x,
                    y,
                    mark: { path: d },
                    // On the ring, within the segment's sweep.
                    hit: (px, py) => {
                        const dist = Math.hypot(px - cx, py - cy);
                        if (dist < innerR || dist > r) return false;
                        const deg =
                            ((Math.atan2(px - cx, cy - py) * 180) / Math.PI +
                                360) %
                            360;
                        return deg >= from && deg < from + sweep;
                    },
                    heading: s.label,
                    rows: [
                        {
                            label: '',
                            value: `${this.#format.format(amount(s))} (${this.#format.percent(amount(s) / total)})`,
                            color,
                        },
                    ],
                });
            }
            return { d, color, shown: this.shown(i) };
        });
        // The hole's box, its height a share of the frame's, so it stays over
        // the hole while the drawing is stretched to its box before measuring.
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
                ${arcs.map((a) =>
                    !a.shown
                        ? nothing
                        : svg`<path
                            part="segment"
                            class="segment"
                            d=${a.d}
                            style=${styleMap({ fill: a.color })}
                        />`,
                )}
                ${this.explore([lane])}
            </svg>
            <div
                part="center"
                class="center"
                hidden
                style=${styleMap({
                    left: this.overlayX(cx - innerR),
                    top: pct(cy - innerR, height),
                    width: this.overlayX(innerR * 2),
                    height: pct(innerR * 2, height),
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
