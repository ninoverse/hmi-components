import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    ChartFormat,
    type ChartItem,
    counted,
    isValue,
    itemTable,
    paletteColor,
} from '../shared/chart.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { HmiDataChart, sizedChartStyles } from '../shared/sized-chart.js';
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
 * @tag hmi-donut-chart
 * @slot center - The content of the hole.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the segments, shown under the chart with `show-table`.
 * @csspart segment - One arc.
 * @csspart center - The box over the hole, present with something in `center`.
 *
 * @example
 * const donut = document.querySelector('hmi-donut-chart');
 * donut.items = [{ label: 'Direct', value: 45 }, { label: 'Search', value: 30 }];
 */
@customElement('hmi-donut-chart')
export class HmiDonutChart extends HmiDataChart {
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

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { thickness, gap, items } = this;
        const total = this.#total();
        if (items.length === 0 || total <= 0) return nothing;
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.max(0, Math.min(width, height) / 2 - 2);
        const innerR = r * (1 - thickness);
        let cursor = 0;
        const arcs = items.map((s, i) => {
            const sweep = (amount(s) / total) * 360;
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
            return { d, color: s.color ?? paletteColor(i) };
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
                ${arcs.map(
                    (a) =>
                        svg`<path
                            part="segment"
                            class="segment"
                            d=${a.d}
                            style=${styleMap({ fill: a.color })}
                        />`,
                )}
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
