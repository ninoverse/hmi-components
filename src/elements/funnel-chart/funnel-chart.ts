import { html, isServer, nothing, type PropertyValues, svg } from 'lit';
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

/** Which way a funnel's stages run: down the drawing, or along the line. */
export type FunnelChartOrientation = 'vertical' | 'horizontal';

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type FunnelChartPointFocusDetail = ChartPointFocusDetail;

/** The least height of a band, in units of the base: a label's line with room around it. */
const BAND = 3;

/** The height of a label's line, in units of the base. */
const LINE = AXIS_FONT * 1.2;

/** The height of a horizontal funnel, in units of the base. */
const STRIP = 25;

/** The least characters a label under a column has room for, where its name is as long. */
const NAME = 6;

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

/** Where the labels leave the funnel to go across its stages, and each stage's label. */
interface Labels {
    /** Where the funnel starts, and its room, in px: from the left, or from the top with a horizontal one. */
    start: number;
    room: number;
    label: (i: number) => unknown;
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
 * `orientation="horizontal"` runs the stages along the line instead, for a
 * wide and short space: a column each, as tall as its value, from the right
 * where the page is right to left. Each label is under its column, the name on
 * up to two lines, then cut with an ellipsis, and the values whole under it.
 * Where the columns are too narrow for their labels, the labels thin out, and
 * where the chart is too short, the values go, then the names.
 *
 * Every stage takes the first chart colour, `--chart-1`: the stages are one
 * measure falling off, and each is named beside its bar. An item's `color`
 * picks one out. A stage with `null` or `NaN` for its value, or zero, or a
 * negative value, draws no bar, and leaves its row empty; a stage above zero
 * is at least 1px across, so it can be seen.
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
 * base, and 200px, 25 base, with a horizontal one. Where the bars are thinner than a line, the labels thin out, and the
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
 * the tooltip away. The pointer shows the stage whose row or column it is on.
 * That stage is ringed, its values show in the chart's own tooltip, beside its
 * bar or above its column, a key's move is read out, and `hmi-point-focus` fires.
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

    /** Which way the stages run: `vertical`, down the chart, or `horizontal`, along the line, with the labels under the stages. Any other value runs them down. @default 'vertical' */
    @property() accessor orientation: FunnelChartOrientation = 'vertical';

    /** The room between neighbouring stages in px, where the connector shows the drop with bars: at most half a stage. Unset, negative or not a number, 1.5 base with bars, 12px at the default 8px, and half a base with trapezoids. */
    @property({ type: Number }) accessor gap: number | undefined;

    /** The width of the label column in px, at most half the chart; under a character's width, no labels show. Unset, the longest label's, up to a third of the chart. Ignored with a horizontal funnel, whose labels are under it. */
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

    /** Whether the stages run along the line rather than down. */
    get #horizontal(): boolean {
        return this.orientation === 'horizontal';
    }

    /** The gap in px: where it is unset, negative or not a number, 1.5 base with bars and half a base with trapezoids. */
    get #gap(): number {
        const g = this.gap;
        if (g !== undefined && Number.isFinite(g) && g >= 0) return g;
        return this.base * (this.#trapezoids ? 0.5 : 1.5);
    }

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

    /** Whether any stage is above zero, so there is something to draw. */
    get #drawable(): boolean {
        return this.items.some((s) => isValue(s.value) && s.value > 0);
    }

    protected override get fallbackSize(): ChartSize {
        if (this.#horizontal) return { width: 500, height: this.base * STRIP };
        const n = this.items.length;
        const own = n * BAND * this.base + Math.max(0, n - 1) * this.#gap;
        return { width: 500, height: Math.max(this.base * 35, own) };
    }

    protected override get tooltipSide(): PlacementSide {
        if (this.#horizontal) return 'top';
        return this.#rtl ? 'left' : 'right';
    }

    protected override get runsLeft(): boolean {
        return this.#horizontal && this.#rtl;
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

    /** A stage's value and its share of the first, as its label gives them; none without `show-values`, or a value. */
    #values(stage: Stage): string[] {
        if (!this.showValues || stage.value === undefined) return [];
        const value = this.#format.format(stage.value);
        return stage.ofFirst ? [value, `(${stage.ofFirst})`] : [value];
    }

    /** A stage's label on a line: its name, cut to `chars` characters, and its values. */
    #labelText(stage: Stage, chars: number): string {
        const own = this.#values(stage).join(' ');
        const values = own && ` · ${own}`;
        if (!stage.label) return values;
        const room = Math.max(1, chars - values.length);
        return `${wrapLabel(stage.label, room, 1)[0] ?? ''}${values}`;
    }

    /** The labels of a vertical funnel, in a column at the end of the line. */
    #beside(
        stages: Stage[],
        { width }: ChartSize,
        band: number,
        gap: number,
    ): Labels {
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
        const room = Math.max(0, width - labelW);
        const rtl = this.#rtl;
        const x = rtl ? labelW - LABEL_GAP : room + LABEL_GAP;
        const chars = (labelW - LABEL_GAP) / charWidth;
        const every = Math.max(
            1,
            Math.ceil((LINE * this.base) / (band + gap || 1)),
        );
        return {
            start: rtl ? labelW : 0,
            room,
            label: (i) =>
                chars >= 1 && i % every === 0
                    ? svg`<text
                        part="stage-label"
                        class="stage-label"
                        x=${x}
                        y=${i * (band + gap) + band / 2}
                        text-anchor="start"
                        dominant-baseline="middle"
                    >${this.#labelText(stages[i] as Stage, chars)}</text>`
                    : nothing,
        };
    }

    /** The labels of a horizontal funnel, each under its column: the name, then the values. */
    #under(
        stages: Stage[],
        { width, height }: ChartSize,
        band: number,
        gap: number,
    ): Labels {
        const charWidth = axisCharWidth(this.base);
        const line = LINE * this.base;
        const step = band + gap;
        const longest = (texts: string[]) =>
            Math.max(0, ...texts.map((t) => t.length));
        // The lines the lower half has room for, under a base's gap.
        const fit = Math.floor((height / 2 - this.base) / line);
        const all = stages.map((s) => this.#values(s));
        const values = fit > Math.max(...all.map((v) => v.length)) ? all : [];
        const least = Math.max(
            Math.min(NAME, longest(stages.map((s) => s.label))),
            longest(values.flat()),
        );
        // The characters a label has with one stage in `k` labelled: a
        // character short of the next one, which the first and the last, moved
        // to stay inside the chart, come closer to.
        const room = (k: number) =>
            Math.floor(
                Math.min(
                    width,
                    k * step - charWidth,
                    (k * step + band / 2 - charWidth) / 1.5,
                ) / charWidth,
            );
        let every = 1;
        while (every < stages.length && room(every) < least) every++;
        const chars =
            every < stages.length ? room(every) : Math.floor(width / charWidth);
        if (fit < 1 || chars < least)
            return { start: 0, room: height, label: () => nothing };
        // A value and its share on a line, or a line each where one is too long.
        const joined = values.map((v) => [v.join(' ')].filter(Boolean));
        const under = longest(joined.flat()) <= chars ? joined : values;
        // The lines the labels shown take, not those thinned out.
        const most = (labels: string[][]) =>
            Math.max(
                0,
                ...labels.map((l, i) => (i % every === 0 ? l.length : 0)),
            );
        const underLines = most(under);
        const names = stages.map((s) =>
            wrapLabel(s.label, chars, Math.min(2, fit - underLines)),
        );
        const nameLines = most(names);
        const top = height - (nameLines + underLines) * line;
        const rtl = this.#rtl;
        return {
            start: 0,
            room: top - this.base,
            label: (i) => {
                if (i % every !== 0) return nothing;
                const name = names[i] as string[];
                const own = under[i] ?? [];
                const half = (longest([...name, ...own]) * charWidth) / 2;
                const centre = i * step + band / 2;
                const along = Math.max(half, Math.min(width - half, centre));
                const x = rtl ? width - along : along;
                // The values line up under the longest name.
                const row = (text: string, k: number) =>
                    svg`<tspan x=${x} y=${top + (k + 0.5) * line}>${text}</tspan>`;
                return svg`<text
                    part="stage-label"
                    class="stage-label"
                    text-anchor="middle"
                    dominant-baseline="middle"
                >${name.map(row)}${own.map((t, k) => row(t, nameLines + k))}</text>`;
            },
        };
    }

    protected override renderChart() {
        const size = this.drawnSize;
        const { width, height } = size;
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
        const horizontal = this.#horizontal;
        // Along the stages, a band each; across them, each one's own size.
        const length = horizontal ? width : height;
        // The gap is at most half a band.
        const gap = Math.min(this.#gap, length / Math.max(1, 3 * n - 1));
        const band = Math.max(0, (length - gap * (n - 1)) / n);
        const { start, room, label } = horizontal
            ? this.#under(stages, size, band, gap)
            : this.#beside(stages, size, band, gap);
        const centre = start + room / 2;
        const from = (i: number) => i * (band + gap);
        const peak = Math.max(...stages.map((s) => s.value ?? 0));
        // A stage above zero is at least 1px across, so it can be seen.
        const across = (i: number) => {
            const v = stages[i]?.value ?? 0;
            return v > 0 ? Math.max(1, (v / peak) * room) : 0;
        };
        const mirrored = this.runsLeft;
        const point = (along: number, at: number) =>
            horizontal
                ? `${mirrored ? width - along : along},${at}`
                : `${at},${along}`;
        /** The corners of a shape `a` across at `x`, and `b` across at `y`. */
        const corners = (x: number, a: number, y: number, b: number) => [
            point(x, centre - a / 2),
            point(x, centre + a / 2),
            point(y, centre + b / 2),
            point(y, centre - b / 2),
        ];
        const rect = (i: number): [number, number, number, number] => {
            const a = across(i);
            if (!horizontal) return [centre - a / 2, from(i), a, band];
            const x = mirrored ? width - from(i) - band : from(i);
            return [x, centre - a / 2, band, a];
        };
        const trapezoids = this.#trapezoids;
        // A trapezoid runs down to the next stage's size; the last stage, or
        // one before a stage with no bar, is a rectangle.
        const trapezoid = (i: number) =>
            corners(
                from(i),
                across(i),
                from(i) + band,
                across(i + 1) || across(i),
            );
        const lane: ChartPoint[] = stages.flatMap((s, i) => {
            if (s.value === undefined) return [];
            const shares = this.#shares(stages, i);
            const box = rect(i);
            const [x, y, w, h] = box;
            return [
                {
                    series: i,
                    index: i,
                    value: s.value,
                    x: x + w / 2,
                    y: y + h / 2,
                    mark: trapezoids
                        ? { path: `M${trapezoid(i).join(' L')} Z` }
                        : { rect: box },
                    // Its whole row, or column.
                    hit: horizontal
                        ? inBox(x, 0, w, height)
                        : inBox(0, y, width, h),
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
        const bar = (i: number, color: string) => {
            if (across(i) === 0) return nothing;
            const style = styleMap({ fill: color });
            if (trapezoids)
                return svg`<polygon
                    part="band"
                    class="band"
                    points=${trapezoid(i).join(' ')}
                    style=${style}
                />`;
            const [x, y, w, h] = rect(i);
            return svg`<rect
                part="band"
                class="band"
                x=${x}
                y=${y}
                width=${w}
                height=${h}
                style=${style}
            />`;
        };
        const connector = (i: number) =>
            !trapezoids && gap > 0 && across(i) > 0 && across(i + 1) > 0
                ? svg`<polygon
                    part="connector"
                    class="connector"
                    points=${corners(from(i) + band, across(i), from(i + 1), across(i + 1)).join(' ')}
                />`
                : nothing;
        return frame(
            svg`${stages.map(
                (s, i) => svg`${bar(i, s.color)}${connector(i)}${label(i)}`,
            )}${this.explore([lane])}`,
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-funnel-chart': HmiFunnelChart;
    }
}
