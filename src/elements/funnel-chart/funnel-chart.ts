import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    ChartFormat,
    type ChartItem,
    type ChartPoint,
    categorySummary,
    chartStyles,
    counted,
    extent,
    inBox,
    isValue,
    itemTable,
    paletteColor,
} from '../shared/chart.js';
import {
    type ChartPointFocusDetail,
    HmiDataChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './funnel-chart.styles.js';

/** One stage of a funnel chart, its name shown in the label column. */
export type FunnelChartItem = ChartItem;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type FunnelChartPointFocusDetail = ChartPointFocusDetail;

/**
 * Funnel chart: centred trapezoid bands stacked from the widest stage down,
 * each narrowing towards the next, so a band's width maps to its value. The
 * stage labels sit in a column on the right, so they stay legible whatever the
 * band's width. A pure SVG, with no dependencies. With no `items`, nothing is
 * rendered.
 *
 * `show-values` adds each stage's value and its share of the largest stage to
 * its label, written in the page's language, or `locale`, with `value-format`.
 * Stages with no `color` take the theme's chart colours, `--chart-1` to
 * `--chart-8`, in turn. Without `width` it fills the width of its box, the
 * label column included, and follows it; the height is `height` in px, `width /
 * aspect` with `aspect`, or the height the page gives it with `fit-height`.
 * Without `label`, the chart names itself by its stages, such as “Funnel
 * chart, 4 stages, Visited to Purchased”.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its stages, each with its value and
 * its share of the largest, in place of the drawing. `show-table` shows the
 * table under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move from stage to stage, Home and End go to the ends, and Escape puts
 * the tooltip away. The pointer shows the point it is on. That point is ringed,
 * its values show in the chart's own tooltip, a key's move is read out, and
 * `hmi-point-focus` fires.
 *
 * @tag hmi-funnel-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the stages, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart band - One stage's trapezoid.
 * @csspart stage-label - One stage's label.
 *
 * @example
 * const funnel = document.querySelector('hmi-funnel-chart');
 * funnel.items = [{ label: 'Visited', value: 1200 }, { label: 'Signed up', value: 820 }];
 */
@customElement('hmi-funnel-chart')
export class HmiFunnelChart extends HmiDataChart {
    static override styles = [
        baseStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    static override defaultSize = { width: 500, height: 280 };

    /** The stages, from the widest at the top down. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor items: FunnelChartItem[] = [];

    /** The vertical gap between the bands in px. @default 4 */
    @property({ type: Number }) accessor gap = 4;

    /** The width reserved for the label column on the right, in px. @default 180 */
    @property({ type: Number, attribute: 'label-width' }) accessor labelWidth =
        180;

    /** Appends each stage's value and its share of the largest stage to its label. */
    @property({ type: Boolean, attribute: 'show-values' }) accessor showValues =
        false;

    /** The language the values are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    protected override chartName(): string {
        const n = this.items.length;
        return `Funnel chart, ${counted(n, 'stage', 'stages')}, ${categorySummary(
            this.items.map((s) => s.label),
            n,
        )}`;
    }

    protected override dataTable() {
        if (this.items.length === 0) return undefined;
        const peak = extent(this.items.map((s) => s.value))[1] || 1;
        return itemTable(this.items, peak, this.#format);
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { gap, items: stages } = this;
        const n = stages.length;
        if (n === 0) return nothing;
        const peak = extent(stages.map((s) => s.value))[1] || 1;
        const funnelW = Math.max(0, width - this.labelWidth);
        const cx = funnelW / 2;
        const bandH = (height - gap * (n - 1)) / n;
        // A stage with no value to draw has no width.
        const wAt = (v: number | null) =>
            (isValue(v) ? Math.max(0, v / peak) : 0) * funnelW;
        // A point per stage with a value, the pointer on it across its row.
        const lane: ChartPoint[] = stages.flatMap((s, i) => {
            if (!isValue(s.value)) return [];
            const topY = i * (bandH + gap);
            const next = stages[i + 1] ?? s;
            const topW = wAt(s.value);
            const bottomW = wAt(next.value);
            return [
                {
                    series: i,
                    index: i,
                    value: s.value,
                    x: cx,
                    y: topY,
                    mark: {
                        path: `M${cx - topW / 2},${topY} L${cx + topW / 2},${topY} L${cx + bottomW / 2},${topY + bandH} L${cx - bottomW / 2},${topY + bandH} Z`,
                    },
                    hit: inBox(0, topY, width, bandH),
                    heading: s.label,
                    rows: [
                        {
                            label: '',
                            value: `${this.#format.format(s.value)} (${this.#format.percent(s.value / peak)})`,
                            color: s.color ?? paletteColor(i),
                        },
                    ],
                },
            ];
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
            ${stages.map((s, i) => {
                const topY = i * (bandH + gap);
                const bottomY = topY + bandH;
                const next = stages[i + 1] ?? s;
                const topW = wAt(s.value);
                const bottomW = wAt(next.value);
                const points = [
                    `${cx - topW / 2},${topY}`,
                    `${cx + topW / 2},${topY}`,
                    `${cx + bottomW / 2},${bottomY}`,
                    `${cx - bottomW / 2},${bottomY}`,
                ].join(' ');
                const values = isValue(s.value)
                    ? ` · ${this.#format.format(s.value)} (${this.#format.percent(s.value / peak)})`
                    : '';
                return svg`<polygon
                        part="band"
                        class="band"
                        points=${points}
                        style=${styleMap({ fill: s.color ?? paletteColor(i) })}
                    />
                    <text
                        part="stage-label"
                        class="stage-label"
                        x=${funnelW + 12}
                        y=${topY + bandH / 2}
                        text-anchor="start"
                        dominant-baseline="middle"
                    >${this.showValues ? `${s.label}${values}` : s.label}</text>`;
            })}
            ${this.explore([lane])}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-funnel-chart': HmiFunnelChart;
    }
}
