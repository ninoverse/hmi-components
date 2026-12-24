import { html, nothing, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { ChartFormat, chartStyles } from '../shared/chart.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { HmiSizedChart, sizedChartStyles } from '../shared/sized-chart.js';
import { styles } from './bullet-chart.styles.js';

// Range band shades, light to dark, applied behind the measure bar.
const BAND_SHADES = [
    'var(--surface-container-high)',
    'var(--surface-container-highest)',
    'var(--outline-variant)',
];

// The width of the caption's column, left of the track, in px.
const CAPTION_W = 96;

/**
 * Bullet chart (bullet graph): a compact horizontal KPI gauge. Qualitative
 * range bands sit behind a measure bar, with a target tick for comparison. A
 * pure SVG, with no dependencies.
 *
 * `ranges` are the ascending thresholds between the bands: `[40, 75]` makes
 * three bands, from `min` to 40, 40 to 75 and 75 to `max`, shaded from light to
 * dark; a threshold outside `min` to `max` is ignored. `max` defaults to the
 * largest of `value`, `target`, `ranges` and 1. The measure bar and the target
 * tick stop at the ends of the scale. The `caption` slot is visible text to
 * the left of the track, such as the metric's name, in a column of its own.
 * Without `width` it fills the width of its box and follows it; the height is
 * `height` in px, `width / aspect` with `aspect`, or the height the page gives
 * it with `fit-height`. Without `label`, the chart names itself by its value,
 * target and scale, such as “Bullet chart, 270, target 250, from 0 to 300”,
 * the numbers written in the page's language, or `locale`.
 *
 * @tag hmi-bullet-chart
 * @slot caption - The text left of the track, such as the metric's name.
 * @csspart base - The `<svg>`.
 * @csspart caption - The box left of the track, present with something in `caption`.
 * @csspart band - One qualitative range band.
 * @csspart measure - The bar for `value`.
 * @csspart target - The tick for `target`, present with `target`.
 *
 * @example
 * <hmi-bullet-chart value="68" target="80"><span slot="caption">Revenue</span></hmi-bullet-chart>
 * <script>document.querySelector('hmi-bullet-chart').ranges = [50, 75];</script>
 */
@customElement('hmi-bullet-chart')
export class HmiBulletChart extends HmiSizedChart {
    static override styles = [
        baseStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    static override defaultSize = { width: 360, height: 48 };

    /** The measured value, drawn as the bar. @default 0 */
    @property({ type: Number }) accessor value = 0;

    /** The target or comparison value, drawn as a tick. Absent without it. */
    @property({ type: Number }) accessor target: number | undefined;

    /** The lower end of the scale. @default 0 */
    @property({ type: Number }) accessor min = 0;

    /** The upper end of the scale. Defaults to the largest of `value`, `target`, `ranges` and 1. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The ascending thresholds between the qualitative bands. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false }) accessor ranges: number[] = [];

    /** The measure bar's colour: any CSS colour, including a token. @default 'var(--primary)' */
    @property() accessor color = 'var(--primary)';

    /** The language the numbers of its name are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the numbers of its name are written: `Intl.NumberFormat` options, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    @state() private accessor hasCaption = false;

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { min, value, target } = this;
        const ranges = this.ranges;
        const captionW = this.hasCaption ? CAPTION_W : 0;
        const padX = 4;
        const trackLeft = captionW + padX;
        const trackW = width - trackLeft - padX;
        const hi =
            this.max ??
            Math.max(value, target ?? Number.NEGATIVE_INFINITY, ...ranges, 1);
        const span = hi - min || 1;
        const xAt = (v: number) =>
            trackLeft +
            ((Math.max(min, Math.min(v, hi)) - min) / span) * trackW;
        const trackTop = height * 0.18;
        const trackH = height * 0.64;
        const barTop = height * 0.32;
        const barH = height * 0.36;
        // The band boundaries: min, the thresholds inside the scale, then the top.
        const bounds = [min, ...ranges.filter((r) => r > min && r < hi), hi];
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            role="img"
            aria-label=${this.label || this.#name(hi)}
            aria-describedby=${ifDefined(this.describedBy)}
        >
            ${this.renderDescription()}
            ${bounds.slice(0, -1).map((start, i) => {
                const end = bounds[i + 1] ?? hi;
                return svg`<rect
                    part="band"
                    class="band"
                    x=${xAt(start)}
                    y=${trackTop}
                    width=${Math.max(0, xAt(end) - xAt(start))}
                    height=${trackH}
                    style=${styleMap({ fill: BAND_SHADES[i % BAND_SHADES.length] })}
                />`;
            })}
            <rect
                part="measure"
                class="measure"
                x=${trackLeft}
                y=${barTop}
                width=${Math.max(0, xAt(value) - trackLeft)}
                height=${barH}
                rx="2"
                style=${styleMap({ fill: this.color })}
            />
            ${
                target == null
                    ? nothing
                    : svg`<line
                          part="target"
                          class="target"
                          x1=${xAt(target)}
                          y1=${trackTop - 2}
                          x2=${xAt(target)}
                          y2=${trackTop + trackH + 2}
                      />`
            }
        </svg>
        <div
            part="caption"
            class="caption"
            hidden
            style=${styleMap({ width: `${CAPTION_W}px` })}
        >
            <slot
                name="caption"
                @slotchange=${(e: Event) => {
                    this.hasCaption =
                        (e.target as HTMLSlotElement).assignedNodes().length >
                        0;
                    toggleEmpty(e, false);
                }}
            ></slot>
        </div>`;
    }

    /** The name without `label`: the value, the target and the scale. */
    #name(hi: number): string {
        const f = (v: number) => this.#format.format(v);
        const target = this.target == null ? '' : `, target ${f(this.target)}`;
        return `Bullet chart, ${f(this.value)}${target}, from ${f(this.min)} to ${f(hi)}`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-bullet-chart': HmiBulletChart;
    }
}
