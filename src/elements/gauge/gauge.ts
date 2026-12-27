import { html, nothing, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { CHART_PRIMARY, ChartFormat } from '../shared/chart.js';
import { readSlots } from '../shared/dom.js';
import { resolveLevel } from '../shared/meter-level.js';
import {
    type ChartMeter,
    HmiSizedChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './gauge.styles.js';

// The point on a circle centred on `cx`, `cy` at an angle in degrees, measured
// from the +x axis, counter-clockwise (so y is negated for the screen).
const polar = (cx: number, cy: number, r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)] as const;
};

// An arc from `startDeg` down to `endDeg`: clockwise on screen. The dial is a
// half circle, so no arc is ever a large one.
const arcPath = (
    cx: number,
    cy: number,
    r: number,
    startDeg: number,
    endDeg: number,
) => {
    const [x1, y1] = polar(cx, cy, r, startDeg);
    const [x2, y2] = polar(cx, cy, r, endDeg);
    return `M${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2}`;
};

// A dot at `deg`: a path of no length, which a round cap draws as a circle.
const dotPath = (cx: number, cy: number, r: number, deg: number) => {
    const [x, y] = polar(cx, cy, r, deg);
    return `M${x},${y} L${x},${y}`;
};

const finite = (n: unknown): number | undefined =>
    typeof n === 'number' && Number.isFinite(n) ? n : undefined;

const DEFAULT_THICKNESS = 0.22;

/** The value from its attribute: empty, or not a number, is no value. */
const valueConverter = {
    fromAttribute: (value: string | null) =>
        value === null || value.trim() === '' ? null : Number(value),
    toAttribute: (value: number | null) => value,
};

/**
 * Semicircular gauge: a value arc fills a 180° track from the start of the
 * line, the left, or the right on a right-to-left page, with the value written
 * inside the dial and the ends of the scale under the arc's ends. A pure SVG
 * dial, with HTML text over it, and no dependencies.
 *
 * `value` is kept within `min` and `max`; a `max` at or below `min` is read as
 * `min`. A value that isn't a number, `null` or an empty attribute is no
 * value: the dial is empty, the caption is “–”, and it reads “No value”. The
 * arc's rounded ends stop at the value and at the scale's ends, so the arc is
 * as long as the value; a value too small for them shows as a dot at the
 * start.
 *
 * The value is written in the page's language, or `locale`, with
 * `value-format`, such as `{"style":"unit","unit":"celsius"}` for “21°C”,
 * inside the dial on its baseline, in the display font, sized from the dial
 * between 2 and 6 base and kept to one line, ending in “…” where it doesn't
 * fit. The `caption` slot replaces it, such as with a unit `Intl` doesn't
 * have (“4.2 bar”): put the number in it, since it is what the page shows.
 * `hide-value` removes the default, so the gauge is just the dial. `min` and
 * `max` are written under the arc's ends in the same format; `hide-scale`
 * removes them, and gives their room to the dial.
 *
 * `low`, `high` and `optimum` colour the arc by the value's quality, as
 * `hmi-meter` does and by its rule: they split the scale into three bands, up
 * to and including `low`, between, and from `high` up, and the band
 * `optimum` falls in is `--success`, the band next to it `--warning` and the
 * band two away `--error`. `low` and `high` default to `min` and `max`, and
 * `optimum` to `max`. Without any of them the arc is `--primary` (an ink card's `--inverse-chart-1`); `color`
 * always wins. The colour alone tells the quality: say it in words too, in
 * the caption, where it matters.
 *
 * Without `width` it fills the width of its box and follows it, 1.6 times as
 * wide as tall, `aspect` being 1.6; without `aspect` the height is `height`
 * in px, or with `fit-height` the height the page gives it. The dial and its
 * scale are centred in that box, the dial as large as they leave room for.
 *
 * To assistive technology the gauge is a meter, named by `label`, else
 * “Gauge”, and described by `description`: it reads the value, as written,
 * and the scale, in place of the dial. A slotted caption describes it too,
 * since a meter's content isn't read out.
 *
 * In forced colours the track is drawn as a `GrayText` outline, and the arc
 * keeps its colour. The journal structure outlines the track through
 * `--gauge-track-edge`.
 *
 * @tag hmi-gauge
 * @slot caption - The text inside the dial. Defaults to the value.
 * @csspart base - The `<svg>`.
 * @csspart track - The unfilled arc.
 * @csspart track-edge - The line round the track, under it: `--gauge-track-edge`.
 * @csspart value - The filled arc, present once the value is above `min`.
 * @csspart caption - The box inside the dial, present with a caption.
 * @csspart scale - The row under the dial with the ends of the scale, present unless `hide-scale`.
 * @csspart scale-label - Each end of the scale: `min`, then `max`.
 * @cssprop --gauge-track-edge - The colour of a line round the track. `transparent` by default; the journal structure sets `--outline`.
 *
 * @example
 * <hmi-gauge value="72" high="85" optimum="0" label="CPU load"></hmi-gauge>
 */
@customElement('hmi-gauge')
export class HmiGauge extends HmiSizedChart {
    static override styles = [baseStyles, sizedChartStyles, styles];

    static override defaultSize = { width: 200, height: 125 };

    static override defaultAspect = 1.6;

    /** The current value, kept within `min` and `max`; one that isn't a number, `null` or an empty attribute is no value. @default 0 */
    @property({ converter: valueConverter }) accessor value:
        | number
        | null
        | undefined = 0;

    /** The lower end of the scale. @default 0 */
    @property({ type: Number }) accessor min = 0;

    /** The upper end of the scale; one at or below `min` is read as `min`. @default 100 */
    @property({ type: Number }) accessor max = 100;

    /** Up to and including this the value is in the low band. Defaults to `min` once `high` or `optimum` is set. */
    @property({ type: Number }) accessor low: number | undefined;

    /** From this up the value is in the high band. Defaults to `max` once `low` or `optimum` is set. */
    @property({ type: Number }) accessor high: number | undefined;

    /** Where the ideal value sits; its band is `--success`. Defaults to `max` once `low` or `high` is set. */
    @property({ type: Number }) accessor optimum: number | undefined;

    /** The value arc's colour: any CSS colour, including a token. Empty for `--primary`, or the value's band's with `low`, `high` or `optimum`. @default '' */
    @property() accessor color = '';

    /** The track's colour: any CSS colour, including a token. The default is `--surface-container-highest`, or an ink card's track. @default 'var(--on-panel-track, var(--surface-container-highest))' */
    @property({ attribute: 'track-color' }) accessor trackColor =
        'var(--on-panel-track, var(--surface-container-highest))';

    /** The arc's thickness, as a fraction of the radius, from 0.05 to 0.5; one that isn't a number above 0 takes the default. @default 0.22 */
    @property({ type: Number }) accessor thickness = DEFAULT_THICKNESS;

    /** Removes the value as the default caption: with no slotted caption, the gauge is just the dial. */
    @property({ type: Boolean, attribute: 'hide-value' }) accessor hideValue =
        false;

    /** Removes the ends of the scale under the dial, and gives their room to the dial. */
    @property({ type: Boolean, attribute: 'hide-scale' }) accessor hideScale =
        false;

    /** The language the value is written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the value is written: `Intl.NumberFormat` options, such as `{ style: 'unit', unit: 'celsius' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    @state() private accessor hasCaption = false;

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    /** The scale, with a `max` at or below `min` read as `min`, and the value within it, or `undefined` for no value. */
    get #scale() {
        const min = finite(this.min) ?? 0;
        const max = Math.max(min, finite(this.max) ?? min);
        const raw = finite(this.value);
        const value =
            raw === undefined ? undefined : Math.max(min, Math.min(raw, max));
        return { min, max, raw, value };
    }

    /** The arc's colour: `color`, else the value's band's once a threshold is set, else `--primary`. */
    #arcColor(min: number, max: number, value: number): string {
        if (this.color) return this.color;
        const low = finite(this.low);
        const high = finite(this.high);
        const optimum = finite(this.optimum);
        if (low === undefined && high === undefined && optimum === undefined)
            return CHART_PRIMARY;
        const level = resolveLevel(
            value,
            low ?? min,
            high ?? max,
            optimum ?? max,
        );
        return {
            optimal: 'var(--on-panel-success, var(--success))',
            suboptimal: 'var(--on-panel-warning, var(--warning))',
            poor: 'var(--on-panel-error, var(--error))',
        }[level];
    }

    protected override chartName(): string {
        return 'Gauge';
    }

    protected override meter(): ChartMeter {
        const { min, max, raw, value } = this.#scale;
        return {
            value: value ?? min,
            min,
            max,
            text: raw === undefined ? 'No value' : this.#format.format(raw),
            describedBy: this.hasCaption ? 'caption' : undefined,
        };
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { min, max, raw, value } = this.#scale;
        const given = finite(this.thickness);
        const thickness =
            given === undefined || given <= 0
                ? DEFAULT_THICKNESS
                : Math.max(0.05, Math.min(given, 0.5));
        const base = this.base;
        const margin = base / 2;
        const scaleShown = !this.hideScale;
        // The scale's row under the dial: half a base apart, then a line of
        // 1.25 base text at a line height of 1.2.
        const room = scaleShown ? base * 2 : 0;
        // The dial is as large as the width, and the height less the margins
        // and the scale's row, leave it. Its rounded ends stop at its
        // baseline, so nothing hangs under it.
        const r = Math.max(
            0,
            Math.min(width / 2 - margin, height - 2 * margin - room),
        );
        const stroke = r * thickness;
        const mid = r - stroke / 2;
        const hollow = r - stroke;
        const block = 2 * margin + r + room;
        const cx = width / 2;
        const cy = (height - block) / 2 + margin + r;
        // How far round a rounded end reaches past its point, in degrees: each
        // arc stops that far short, so its end's tip is where it ends.
        const cap = mid > 0 ? ((stroke / 2 / mid) * 180) / Math.PI : 0;
        const frac =
            value === undefined || max <= min ? 0 : (value - min) / (max - min);
        const end = 180 - frac * 180 + cap;
        const start = 180 - cap;
        const edge = base * 0.125;
        const caption = this.hasCaption || !this.hideValue || raw === undefined;
        const size = Math.max(base * 2, Math.min(hollow * 0.42, base * 6));
        // The caption's box spans the hollow at its top, so it stays inside.
        const reach = size * 0.75;
        const captionWidth =
            hollow > reach ? 2 * Math.sqrt(hollow ** 2 - reach ** 2) : hollow;
        const top = (y: number) => `${(y / (height || 1)) * 100}%`;
        return html`<svg
                part="base"
                style=${this.frameStyle}
                class="chart"
                width=${width}
                height=${height}
                viewBox="0 0 ${width} ${height}"
                aria-hidden="true"
            >
                <g
                    class="dial"
                    style=${styleMap({
                        '--_track': this.trackColor,
                        '--_value':
                            value === undefined
                                ? null
                                : this.#arcColor(min, max, value),
                    })}
                >
                    <path
                        part="track-edge"
                        class="track-edge"
                        d=${arcPath(cx, cy, mid, start, cap)}
                        stroke-width=${stroke + 2 * edge}
                    />
                    <path
                        part="track"
                        class="track"
                        d=${arcPath(cx, cy, mid, start, cap)}
                        stroke-width=${stroke}
                    />
                    ${
                        frac > 0
                            ? svg`<path
                                  part="value"
                                  class="arc"
                                  d=${end < start ? arcPath(cx, cy, mid, start, end) : dotPath(cx, cy, mid, start)}
                                  stroke-width=${stroke}
                              />`
                            : nothing
                    }
                </g>
            </svg>
            <div
                part="caption"
                class="caption"
                id="caption"
                ?hidden=${!caption}
                style=${styleMap({
                    top: top(cy),
                    left: this.overlayX(cx - captionWidth / 2),
                    width: this.overlayLength(captionWidth),
                    'font-size': `${size}px`,
                })}
            >
                <slot
                    name="caption"
                    @slotchange=${(e: Event) => {
                        this.hasCaption =
                            (e.target as HTMLSlotElement).assignedNodes()
                                .length > 0;
                    }}
                    >${
                        raw === undefined
                            ? '–'
                            : this.hideValue
                              ? nothing
                              : this.#format.format(raw)
                    }</slot
                >
            </div>
            ${
                scaleShown
                    ? html`<div
                          part="scale"
                          class="scale"
                          aria-hidden="true"
                          style=${styleMap({
                              top: top(cy + margin),
                              left: this.overlayX(cx - r),
                              width: this.overlayLength(2 * r),
                          })}
                      >
                          <span part="scale-label" class="scale-label"
                              >${this.#format.format(min)}</span
                          ><span part="scale-label" class="scale-label"
                              >${this.#format.format(max)}</span
                          >
                      </div>`
                    : nothing
            }`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-gauge': HmiGauge;
    }
}
