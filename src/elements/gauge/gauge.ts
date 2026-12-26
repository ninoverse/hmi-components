import { html, nothing, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { ChartFormat } from '../shared/chart.js';
import { readSlots } from '../shared/dom.js';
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

// The room under the dial for the caption, in px.
const CAPTION_ROOM = 36;

/**
 * Semicircular gauge: a value arc fills a 180° track from left to right, with
 * a caption under the dial. A pure SVG, with no dependencies.
 *
 * `value` is clamped to `min` and `max`. The caption is the `caption` slot, and
 * with nothing slotted it is the value itself; `hide-value` removes that default,
 * so the gauge is just the dial. The value is written in the page's language,
 * or `locale`, with `value-format`. The caption is real text, set in the display
 * font under the dial.
 *
 * Without `width` it fills the width of its box and follows it. The dial's
 * box is twice as wide as it is tall by default, `aspect` being 2, and the
 * caption's room is added under it; without `aspect` the height is `height`
 * in px, the caption included, or with `fit-height` the height the page gives
 * it. The dial and its caption are centred in that box, the dial as large as
 * they leave room for.
 *
 * To assistive technology the gauge is a meter, named by `label`, else
 * “Gauge”, and described by `description`: it reads the value, as written,
 * and the scale, in place of the dial and the caption.
 *
 * @tag hmi-gauge
 * @slot caption - The text under the dial. Defaults to the value.
 * @csspart base - The `<svg>`.
 * @csspart track - The unfilled arc.
 * @csspart value - The filled arc, present once the value is above `min`.
 * @csspart caption - The box under the dial, present with a caption.
 *
 * @example
 * <hmi-gauge value="72"><span slot="caption">72%</span></hmi-gauge>
 */
@customElement('hmi-gauge')
export class HmiGauge extends HmiSizedChart {
    static override styles = [baseStyles, sizedChartStyles, styles];

    static override defaultSize = { width: 200, height: 100 };

    static override defaultAspect = 2;

    /** The current value, clamped to `min` and `max`. @default 0 */
    @property({ type: Number }) accessor value = 0;

    /** The lower end of the scale. @default 0 */
    @property({ type: Number }) accessor min = 0;

    /** The upper end of the scale. @default 100 */
    @property({ type: Number }) accessor max = 100;

    /** The value arc's colour: any CSS colour, including a token. @default 'var(--primary)' */
    @property() accessor color = 'var(--primary)';

    /** The track's colour: any CSS colour, including a token. @default 'var(--surface-container-highest)' */
    @property({ attribute: 'track-color' }) accessor trackColor =
        'var(--surface-container-highest)';

    /** The arc's thickness, as a fraction of the radius (0 to 1). @default 0.22 */
    @property({ type: Number }) accessor thickness = 0.22;

    /** Removes the value as the default caption: with no slotted caption, the gauge is just the dial. */
    @property({ type: Boolean, attribute: 'hide-value' }) accessor hideValue =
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

    /** The room the caption takes under the dial, when there is one. */
    get #room(): number {
        return this.hasCaption || !this.hideValue ? CAPTION_ROOM : 0;
    }

    /** With `aspect`, the dial's box, and the caption's room under it. */
    protected override contentHeight(width: number): number | undefined {
        const { aspect } = this;
        if (
            typeof aspect !== 'number' ||
            !Number.isFinite(aspect) ||
            aspect <= 0
        )
            return undefined;
        return width / aspect + this.#room;
    }

    protected override chartName(): string {
        return 'Gauge';
    }

    protected override meter(): ChartMeter {
        const { min, max, value } = this;
        return {
            value: Math.max(min, Math.min(value, max)),
            min,
            max,
            text: this.#format.format(value),
        };
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { min, max, value, thickness } = this;
        const frac = Math.max(0, Math.min((value - min) / (max - min || 1), 1));
        const room = this.#room;
        const showCaption = room > 0;
        // The dial is as large as the width, and the height less the caption's
        // room, leave it: a margin of 4 above its top and below its baseline,
        // where the arc's thick ends reach half a stroke down.
        const r = Math.max(
            0,
            Math.min(width / 2 - 4, (height - 8 - room) / (1 + thickness / 2)),
        );
        const stroke = r * thickness;
        const innerR = r - stroke / 2;
        const block = r + stroke / 2 + 8 + room;
        const cx = width / 2;
        const cy = (height - block) / 2 + 4 + r;
        return html`<svg
                part="base"
                style=${this.frameStyle}
                class="chart"
                width=${width}
                height=${height}
                viewBox="0 0 ${width} ${height}"
                aria-hidden="true"
            >
                <path
                    part="track"
                    class="track"
                    d=${arcPath(cx, cy, innerR, 180, 0)}
                    stroke-width=${stroke}
                    style=${styleMap({ stroke: this.trackColor })}
                />
                ${
                    frac > 0
                        ? svg`<path
                              part="value"
                              class="arc"
                              d=${arcPath(cx, cy, innerR, 180, 180 - frac * 180)}
                              stroke-width=${stroke}
                              style=${styleMap({ stroke: this.color })}
                          />`
                        : nothing
                }
            </svg>
            <div
                part="caption"
                class="caption"
                ?hidden=${!showCaption}
                style=${styleMap({
                    top: `${(cy / (height || 1)) * 100}%`,
                    left: this.overlayX(0),
                    width: this.overlayLength(width),
                })}
            >
                <slot
                    name="caption"
                    @slotchange=${(e: Event) => {
                        this.hasCaption =
                            (e.target as HTMLSlotElement).assignedNodes()
                                .length > 0;
                    }}
                    >${this.hideValue ? nothing : this.#format.format(value)}</slot
                >
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-gauge': HmiGauge;
    }
}
