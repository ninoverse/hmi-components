import { html, isServer, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    AXIS_FONT,
    axisCharWidth,
    ChartFormat,
    type ChartItem,
    type ChartPoint,
    categorySummary,
    chartStyles,
    counted,
    inBox,
    isValue,
    paletteColor,
    wrapLabel,
} from '../shared/chart.js';
import type { PlacementSide } from '../shared/positioning.js';
import {
    type ChartPointFocusDetail,
    type ChartSize,
    type ChartTable,
    HmiDataChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './funnel-chart.styles.js';

/** One stage of a funnel chart, its name shown in the label column. */
export type FunnelChartItem = ChartItem;

/** How a funnel draws its stages: a bar each, or a trapezoid each, from its own width to the next stage's. */
export type FunnelChartShape = 'bars' | 'trapezoids';

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type FunnelChartPointFocusDetail = ChartPointFocusDetail;

/** The least height of a band, in units of the base: a label's line with room around it. */
const BAND = 3;

/** The height of a label's line, in units of the base. */
const LINE = AXIS_FONT * 1.2;

/** The room between the funnel and its labels, in px. */
const LABEL_GAP = 12;

/** A stage as the chart reads it: its value where it has one, and its shares. */
interface Stage {
    label: string;
    /** Its value, or `undefined` for `null` or `NaN`. */
    value: number | undefined;
    color: string;
    /** Its share of the first stage, written; empty for the first stage, or where it has none. */
    ofFirst: string;
    /** Its share of the stage before, written; empty where it has none. */
    ofBefore: string;
}

/**
 * Funnel chart: a centred bar per stage, from the first down, each as wide as
 * its value against the largest, so the drop from one stage to the next shows
 * in a lighter connector between their bars. The stage names sit in a column
 * at the end of the line, so they stay legible whatever a bar's width: as wide
 * as the longest name, up to a third of the chart, a longer name cut with an
 * ellipsis, and the values after it, the column at most half the chart.
 * Right to left, the column is on the left. A pure SVG, with no dependencies.
 * `shape="trapezoids"` draws the stages as one cone instead, each from its own
 * width down to the next stage's.
 *
 * Every stage takes the first chart colour, `--chart-1`: the stages are one
 * measure falling off, and each is named beside its bar. An item's `color`
 * picks one out. A stage with `null` or `NaN` for its value, or zero, or a
 * negative value, draws no bar, and leaves its row empty; a stage above zero
 * is at least 1px wide, so it can be seen.
 *
 * `show-values` adds each stage's value to its label, and its share of the
 * first stage, written in the page's language, or `locale`, with
 * `value-format`. The tooltip, the readout and the table add the share of the
 * stage before, such as “540 (45% of Visited, 66% of Signed up)”.
 *
 * Without `width` it fills the width of its box, the label column included,
 * and follows it. Its height is `height` in px, `width / aspect` with `aspect`,
 * or the height the page gives it with `fit-height`; without any, it is 280px
 * at the default base, taller where its stages need it, each bar at least 3
 * base. Where the bars are thinner than a line, the labels thin out, and the
 * tooltip and the table name every stage. Without `label`, the chart names
 * itself by its stages, such as “Funnel chart, 4 stages, Visited to
 * Purchased”, or “Funnel chart, no data” with no stage above zero, and keeps
 * its height.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its stages, each with its value,
 * its share of the first stage and of the stage before, in place of the
 * drawing. `show-table` shows the table under the chart too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move from stage to stage, Home and End go to the ends, and Escape puts
 * the tooltip away. The pointer shows the stage whose row it is on. That
 * stage is ringed, its values show in the chart's own tooltip, beside its
 * bar, a key's move is read out, and `hmi-point-focus` fires.
 *
 * @tag hmi-funnel-chart
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`, `series` and `index` both the stage's place.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the stages, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart band - One stage's bar, or its trapezoid with `shape="trapezoids"`.
 * @csspart connector - The shape between two neighbouring bars, from one's width to the next's; none with `shape="trapezoids"`.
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

    /** Its height is unset by default, so that {@link fallbackSize} reckons it from its stages. */
    static override defaultSize = { width: 500, height: Number.NaN };

    /** The stages, from the first down. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor items: FunnelChartItem[] = [];

    /**
     * How the stages are drawn. `bars`, the default, draws a bar per stage at
     * its own width, with a connector between neighbours. `trapezoids` draws
     * each stage from its own width down to the next stage's, as one cone, with
     * no connectors; the last stage, and one before a stage with no bar, is a
     * rectangle. Any other value draws bars. @default 'bars'
     */
    @property() accessor shape: FunnelChartShape = 'bars';

    /** The room between neighbouring stages in px, where the connector shows the drop with bars: at most half a stage. Unset, negative or not a number, 1.5 base with bars, 12px at the default 8px, and half a base with trapezoids. */
    @property({ type: Number }) accessor gap: number | undefined;

    /** The width of the label column in px, at most half the chart; under a character's width, no labels show. Unset, the longest label's, up to a third of the chart. */
    @property({ type: Number, attribute: 'label-width' }) accessor labelWidth:
        | number
        | undefined;

    /** Appends each stage's value to its label, and its share of the first stage. */
    @property({ type: Boolean, attribute: 'show-values' }) accessor showValues =
        false;

    /** The language the values are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormatOptions`, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** Whether the stages are drawn as trapezoids rather than bars. */
    get #trapezoids(): boolean {
        return this.shape === 'trapezoids';
    }

    /** The gap in px: where it is unset, negative or not a number, 1.5 base with bars and half a base with trapezoids. */
    get #gap(): number {
        const g = this.gap;
        if (g !== undefined && Number.isFinite(g) && g >= 0) return g;
        return this.base * (this.#trapezoids ? 0.5 : 1.5);
    }

    /** Whether the chart is laid out right to left. */
    get #rtl(): boolean {
        return !isServer && this.isConnected && this.matches(':dir(rtl)');
    }

    /** Whether any stage is above zero, so there is something to draw. */
    get #drawable(): boolean {
        return this.items.some((s) => isValue(s.value) && s.value > 0);
    }

    protected override get fallbackSize(): ChartSize {
        const n = this.items.length;
        const own = n * BAND * this.base + Math.max(0, n - 1) * this.#gap;
        return { width: 500, height: Math.max(this.base * 35, own) };
    }

    protected override get tooltipSide(): PlacementSide {
        return this.#rtl ? 'left' : 'right';
    }

    protected override chartName(): string {
        if (!this.#drawable) return 'Funnel chart, no data';
        const valued = this.items.filter((s) => isValue(s.value));
        return `Funnel chart, ${counted(valued.length, 'stage', 'stages')}, ${categorySummary(
            valued.map((s) => s.label),
            valued.length,
        )}`;
    }

    /** The stages with their values and shares, written. */
    #stages(): Stage[] {
        const { items } = this;
        const first = items.find((s) => isValue(s.value) && s.value > 0);
        return items.map((s, i) => {
            const value = isValue(s.value) ? s.value : undefined;
            const before = items[i - 1]?.value;
            const share = (whole: number | null | undefined) =>
                value !== undefined && value >= 0 && isValue(whole) && whole > 0
                    ? this.#format.share(value / whole)
                    : '';
            return {
                label: s.label,
                value,
                color: s.color ?? paletteColor(0),
                ofFirst: first && s !== first ? share(first.value) : '',
                ofBefore: i > 0 ? share(before) : '',
            };
        });
    }

    /** A stage's shares, as its tooltip and readout give them: “45% of Visited, 66% of Signed up”. */
    #shares(stages: Stage[], i: number): string {
        const stage = stages[i] as Stage;
        const firstLabel = this.items.find(
            (s) => isValue(s.value) && s.value > 0,
        )?.label;
        const parts: string[] = [];
        if (stage.ofFirst) parts.push(`${stage.ofFirst} of ${firstLabel}`);
        if (stage.ofBefore && (i > 1 || !stage.ofFirst))
            parts.push(`${stage.ofBefore} of ${stages[i - 1]?.label}`);
        return parts.join(', ');
    }

    protected override dataTable(): ChartTable | undefined {
        if (!this.#drawable) return undefined;
        const stages = this.#stages();
        const first = this.items.find((s) => isValue(s.value) && s.value > 0);
        return {
            columns: [
                'Value',
                `Share of ${first?.label}`,
                'Share of the stage before',
            ],
            rows: stages.map((s) => ({
                label: s.label,
                cells: [
                    s.value === undefined ? '' : this.#format.format(s.value),
                    s.ofFirst,
                    s.ofBefore,
                ],
            })),
        };
    }

    /** A stage's label: its name, cut to `chars` characters, and with `show-values`, its value and share of the first. */
    #labelText(stage: Stage, chars: number): string {
        const values =
            this.showValues && stage.value !== undefined
                ? ` · ${this.#format.format(stage.value)}${stage.ofFirst ? ` (${stage.ofFirst})` : ''}`
                : '';
        if (!stage.label) return values;
        const room = Math.max(1, chars - values.length);
        return `${wrapLabel(stage.label, room, 1)[0] ?? ''}${values}`;
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const stages = this.#stages();
        const n = stages.length;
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
        if (!this.#drawable) {
            this.explore([]);
            return frame(nothing);
        }
        const charWidth = axisCharWidth(this.base);
        // The names take up to a third of the width, the values whole after
        // them, and the column at most half.
        const longest = (texts: string[]) =>
            Math.max(0, ...texts.map((t) => t.length)) * charWidth;
        const names = longest(stages.map((s) => s.label));
        const values = longest(
            stages.map((s) => this.#labelText({ ...s, label: '' }, Infinity)),
        );
        const set = this.labelWidth;
        const labelW = Math.min(
            width / 2,
            set !== undefined && Number.isFinite(set) && set >= 0
                ? set
                : Math.min(width / 3, names + LABEL_GAP) + values,
        );
        const funnelW = Math.max(0, width - labelW);
        const rtl = this.#rtl;
        const funnelX = rtl ? labelW : 0;
        const cx = funnelX + funnelW / 2;
        const labelX = rtl ? labelW - LABEL_GAP : funnelW + LABEL_GAP;
        const chars = (labelW - LABEL_GAP) / charWidth;
        // The gap is at most half a bar.
        const gap = Math.min(this.#gap, height / Math.max(1, 3 * n - 1));
        const bandH = Math.max(0, (height - gap * (n - 1)) / n);
        const every = Math.max(
            1,
            Math.ceil((LINE * this.base) / (bandH + gap || 1)),
        );
        const peak = Math.max(
            ...stages.map((s) => (s.value !== undefined ? s.value : 0)),
        );
        // A stage above zero is at least 1px wide, so it can be seen.
        const wOf = (v: number | undefined) =>
            v !== undefined && v > 0 ? Math.max(1, (v / peak) * funnelW) : 0;
        const top = (i: number) => i * (bandH + gap);
        const trapezoids = this.#trapezoids;
        // A trapezoid runs down to the next stage's width; the last stage, or
        // one before a stage with no bar, is a rectangle.
        const bottomOf = (i: number) => {
            const w = wOf(stages[i]?.value);
            const next = trapezoids ? wOf(stages[i + 1]?.value) : 0;
            return next > 0 ? next : w;
        };
        const outline = (i: number) => {
            const w = wOf(stages[i]?.value);
            const b = bottomOf(i);
            const y = top(i);
            return [
                `${cx - w / 2},${y}`,
                `${cx + w / 2},${y}`,
                `${cx + b / 2},${y + bandH}`,
                `${cx - b / 2},${y + bandH}`,
            ];
        };
        const lane: ChartPoint[] = stages.flatMap((s, i) => {
            if (s.value === undefined) return [];
            const w = wOf(s.value);
            const shares = this.#shares(stages, i);
            return [
                {
                    series: i,
                    index: i,
                    value: s.value,
                    x: cx,
                    y: top(i) + bandH / 2,
                    mark: trapezoids
                        ? { path: `M${outline(i).join(' L')} Z` }
                        : { rect: [cx - w / 2, top(i), w, bandH] as const },
                    hit: inBox(0, top(i), width, bandH),
                    heading: s.label,
                    rows: [
                        {
                            label: '',
                            value: `${this.#format.format(s.value)}${shares ? ` (${shares})` : ''}`,
                            color: s.color,
                        },
                    ],
                },
            ];
        });
        return frame(
            svg`${stages.map((s, i) => {
                const w = wOf(s.value);
                const y = top(i);
                const next = stages[i + 1];
                const nextW = next ? wOf(next.value) : 0;
                const connector =
                    !trapezoids && w > 0 && nextW > 0 && gap > 0
                        ? svg`<polygon
                            part="connector"
                            class="connector"
                            points=${[
                                `${cx - w / 2},${y + bandH}`,
                                `${cx + w / 2},${y + bandH}`,
                                `${cx + nextW / 2},${y + bandH + gap}`,
                                `${cx - nextW / 2},${y + bandH + gap}`,
                            ].join(' ')}
                        />`
                        : nothing;
                const bar =
                    w > 0 && trapezoids
                        ? svg`<polygon
                            part="band"
                            class="band"
                            points=${outline(i).join(' ')}
                            style=${styleMap({ fill: s.color })}
                        />`
                        : w > 0
                          ? svg`<rect
                            part="band"
                            class="band"
                            x=${cx - w / 2}
                            y=${y}
                            width=${w}
                            height=${bandH}
                            style=${styleMap({ fill: s.color })}
                        />`
                          : nothing;
                const label =
                    chars >= 1 && i % every === 0
                        ? svg`<text
                            part="stage-label"
                            class="stage-label"
                            x=${labelX}
                            y=${y + bandH / 2}
                            text-anchor="start"
                            dominant-baseline="middle"
                        >${this.#labelText(s, chars)}</text>`
                        : nothing;
                return svg`${bar}${connector}${label}`;
            })}${this.explore([lane])}`,
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-funnel-chart': HmiFunnelChart;
    }
}
