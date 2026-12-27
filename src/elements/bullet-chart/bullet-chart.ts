import { html, nothing, svg } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    ChartFormat,
    chartStyles,
    fittingLabels,
    labelWidth,
    niceTicks,
    paletteColor,
} from '../shared/chart.js';
import { readSlots } from '../shared/dom.js';
import {
    type ChartMeter,
    type ChartSize,
    HmiSizedChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './bullet-chart.styles.js';

const finite = (n: unknown): n is number =>
    typeof n === 'number' && Number.isFinite(n);

/** The value from its attribute: empty, or not a number, is no value. */
const valueConverter = {
    fromAttribute: (value: string | null) =>
        value === null || value.trim() === '' ? null : Number(value),
    toAttribute: (value: number | null) => value,
};

/** A list from its attribute, as JSON: one that doesn't parse, or isn't a list, is none. */
const listConverter = {
    fromAttribute: (value: string | null): unknown[] => {
        if (value === null) return [];
        try {
            const list: unknown = JSON.parse(value);
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    },
};

/** The ticks the scale's range is rounded to: a fixed count, so the server and the page draw the same range at any width. */
const TICKS = 4;

/** The track's room in base units, with the default height. */
const TRACK = 6;

/** A row under the track, for the scale or the band names, in base units: half a base apart, then a line of 1.25 base text. */
const ROW = 2;

/** The caption's room above the track, below `NARROW` base wide, in base units. */
const CAPTION_ROW = 2.25;

/** The caption column's default width, in base units. */
const CAPTION = 12;

/** Under this many base units wide, the caption goes above the track. */
const NARROW = 40;

/** The caption's font size, in base units, and its line height. */
const CAPTION_FONT = 1.5;
const CAPTION_LINE = 1.2;

/** The scale's and the band names' font size, in base units. */
const SCALE_FONT = 1.25;

/** The strengths of the theme's text colour the bands are mixed at, from the start of the scale to its end, in %. */
const SHADE_FROM = 10;
const SHADE_TO = 38;

/** A band's shade, for band `i` of `n`: evenly spread from the lightest to the darkest. */
const shade = (i: number, n: number) => {
    const p =
        n > 1
            ? SHADE_FROM + ((SHADE_TO - SHADE_FROM) * i) / (n - 1)
            : SHADE_FROM;
    return `color-mix(in srgb, var(--_chart-text) ${Math.round(p)}%, transparent)`;
};

/** The scale: its ends and ticks, and the band thresholds inside it. */
interface BulletScale {
    lo: number;
    hi: number;
    step: number;
    ticks: number[];
    thresholds: number[];
    /** The value, or `undefined` for no value. */
    value: number | undefined;
    target: number | undefined;
}

/**
 * Bullet chart (bullet graph): a compact horizontal KPI gauge, after Stephen
 * Few's design. Qualitative range bands sit behind a measure bar, with a
 * target tick for comparison and a scale under them. A pure SVG, with HTML
 * text over it, and no dependencies.
 *
 * `ranges` are the thresholds between the bands, in any order: `[50, 75]`
 * makes three bands, from the start of the scale to 50, 50 to 75 and 75 to
 * its end, shaded from light to dark, with a line at each threshold. A
 * threshold that isn't a number, or is outside the scale, is ignored. Two to
 * five bands read best. `range-labels` names the bands from the start of the
 * scale, such as `["Poor", "Fair", "Good"]`: the names show under the scale,
 * each where it fits its band, and the readout says the value's band. Both
 * take JSON in their attribute.
 *
 * The scale runs from zero to the largest and smallest of `value`, `target`
 * and `ranges`, widened to round numbers; `min` and `max` set its ends. A
 * `min` not below `max` is ignored. The bar runs from zero, or from the end
 * of the scale nearest zero, to the value: left of zero for a negative value.
 * A value other than zero draws at least 1px. A value past an end of the
 * scale ends in an arrow at that end, and a target past it is a wedge pointing
 * out of it. A value that isn't a number, `null` or an empty attribute is no
 * value: the bands and the target show without a bar, and it reads “No value”.
 * A target that isn't a number is left out.
 *
 * The scale's numbers are written under the track in the page's language, or
 * `locale`, with `value-format`, as many as fit; `hide-scale` removes them,
 * such as on all but the last of a stack of bullets that share a scale.
 *
 * The `caption` slot is visible text at the start of the line, such as the
 * metric's name, in a column `caption-width` px wide, 12 base by default, so a
 * stack of bullets lines up. It wraps to two lines, then ends in “…”. Below 40
 * base wide it goes above the track, on one line. Right to left the bullet
 * mirrors, as `hmi-meter` does: the caption on the right, the bar growing
 * leftwards.
 *
 * Without `width` it fills the width of its box and follows it. Its height is
 * 6 base for the track, and 2 base for each row under it, the scale and the
 * band names; `height`, `aspect` or `fit-height` give the whole drawing a
 * height, and the track what the rows leave.
 *
 * To assistive technology the chart is a meter, named by `label`, else by its
 * caption, else “Bullet chart”, and described by `description`: it reads the
 * value on its scale with the target and the value's band, such as “78 of
 * 100, target 85, Good”, the numbers written in the page's language, or
 * `locale`, in place of the drawing.
 *
 * In forced colours the threshold lines and the scale's ticks are
 * `CanvasText`; the bands and the bar keep their colours.
 *
 * @tag hmi-bullet-chart
 * @slot caption - The text at the start of the line, such as the metric's name.
 * @csspart base - The `<svg>`.
 * @csspart caption - The box at the start of the line, or above the track, present with something in `caption`.
 * @csspart band - One qualitative range band.
 * @csspart threshold - The line between two bands.
 * @csspart measure - The bar for `value`, and its arrow past an end of the scale.
 * @csspart target - The tick for `target`, or its wedge past an end of the scale, present with `target`.
 * @csspart tick - A tick of the scale, under the track.
 * @csspart scale - The row under the track with the scale's numbers, present unless `hide-scale`.
 * @csspart scale-label - One number of the scale.
 * @csspart range-label - One band's name, under the scale.
 *
 * @example
 * <hmi-bullet-chart value="68" target="80" ranges="[50, 75]" range-labels='["Poor", "Fair", "Good"]'>
 *   <span slot="caption">Revenue</span>
 * </hmi-bullet-chart>
 */
@customElement('hmi-bullet-chart')
export class HmiBulletChart extends HmiSizedChart {
    static override styles = [
        baseStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** Its height is unset by default, so that {@link fallbackSize} reckons it from the base and the rows it shows. */
    static override defaultSize = { width: 360, height: Number.NaN };

    /** The measured value, drawn as the bar; one that isn't a number, `null` or an empty attribute is no value. @default 0 */
    @property({ converter: valueConverter }) accessor value:
        | number
        | null
        | undefined = 0;

    /** The target or comparison value, drawn as a tick. Absent without it, or when it isn't a number. */
    @property({ type: Number }) accessor target: number | undefined;

    /** The start of the scale. Unset, zero or the smallest of the data, widened to a round number. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The end of the scale. Unset, zero or the largest of the data, widened to a round number. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The thresholds between the qualitative bands, in any order, and JSON in the attribute, such as `[50, 75]`. @default [] */
    @property({ converter: listConverter }) accessor ranges: number[] = [];

    /** The bands' names, from the start of the scale, and JSON in the attribute, such as `["Poor", "Fair", "Good"]`. @default [] */
    @property({ attribute: 'range-labels', converter: listConverter })
    accessor rangeLabels: string[] = [];

    /** The measure bar's colour: any CSS colour, including a token. The default is `--chart-1`, or an ink card's first chart colour. @default 'var(--on-panel-chart-1, var(--chart-1, var(--primary)))' */
    @property() accessor color = paletteColor(0);

    /** The caption column's width in px, at most a third of the chart. Unset, or not a number above 0, 12 base: 96px at the default 8px. */
    @property({ type: Number, attribute: 'caption-width' })
    accessor captionWidth: number | undefined;

    /** Removes the scale's numbers under the track, and gives their room to the track. */
    @property({ type: Boolean, attribute: 'hide-scale' }) accessor hideScale =
        false;

    /** The language the value, the target and the scale are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the value, the target and the scale are written: `Intl.NumberFormat` options, such as `{ style: 'currency', currency: 'EUR' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    @state() private accessor hasCaption = false;

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    /** The bands' names, as given: strings only. */
    get #names(): string[] {
        const names = Array.isArray(this.rangeLabels) ? this.rangeLabels : [];
        return names.map((n) => (typeof n === 'string' ? n : String(n ?? '')));
    }

    /** The rows under the track, in px: the scale's, then the band names'. */
    get #rows() {
        const row = ROW * this.base;
        return {
            scale: this.hideScale ? 0 : row,
            names: this.#names.length > 0 ? row : 0,
        };
    }

    /** Whether the caption goes above the track, at `width`. */
    #above(width: number): boolean {
        return this.hasCaption && width < NARROW * this.base;
    }

    /** The height its rows take at `width`: the caption's above the track where it is narrow, the track's, the scale's and the band names'. */
    #ownHeight(width: number): number {
        const { scale, names } = this.#rows;
        const above = this.#above(width) ? CAPTION_ROW * this.base : 0;
        return above + TRACK * this.base + scale + names;
    }

    protected override get fallbackSize(): ChartSize {
        const width = 360;
        return { width, height: this.#ownHeight(width) };
    }

    /** Its rows' height at the width it draws at, unless `height` or `aspect` sets one. */
    protected override contentHeight(width: number): number | undefined {
        if (
            (Number.isFinite(this.height) && this.height >= 0) ||
            (this.aspect ?? 0) > 0
        ) {
            return undefined;
        }
        return this.#ownHeight(width);
    }

    /** The scale, the thresholds inside it, and the value and target, or `undefined` where they aren't numbers. */
    get #scale(): BulletScale {
        const value = finite(this.value) ? this.value : undefined;
        const target = finite(this.target) ? this.target : undefined;
        const ranges = (Array.isArray(this.ranges) ? this.ranges : []).filter(
            finite,
        );
        let min = finite(this.min) ? this.min : undefined;
        let max = finite(this.max) ? this.max : undefined;
        if (min !== undefined && max !== undefined && min >= max) {
            min = undefined;
            max = undefined;
        }
        const data = [0, ...ranges];
        if (value !== undefined) data.push(value);
        if (target !== undefined) data.push(target);
        let lo = Math.min(...data);
        let hi = Math.max(...data);
        // A set end past the data: the other end of the data still bounds it.
        if (min !== undefined && min > hi) hi = min;
        if (max !== undefined && max < lo) lo = max;
        const ticks = niceTicks(lo, hi, TICKS, min, max);
        const thresholds = [...new Set(ranges)]
            .filter((r) => r > ticks.lo && r < ticks.hi)
            .sort((a, b) => a - b);
        return {
            lo: ticks.lo,
            hi: ticks.hi,
            step: ticks.step,
            ticks: ticks.values,
            thresholds,
            value,
            target,
        };
    }

    /** The band `v` falls in, counted from the start of the scale. */
    #bandOf(v: number, thresholds: number[]): number {
        let band = 0;
        for (const t of thresholds) if (v >= t) band++;
        return band;
    }

    /**
     * A length across the drawing, from its inline start, for HTML over it:
     * a share of the drawn width, which is `width` where set, and never more
     * than the frame, where `max-width` shrinks the drawing.
     */
    #at(x: number): string {
        const share = x / (this.drawnSize.width || 1);
        return `calc(min(var(--_drawn-width, 100%), 100%) * ${share})`;
    }

    #write(v: number, step?: number, top?: number): string {
        return this.#format.format(v, step, top);
    }

    protected override chartName(): string {
        return 'Bullet chart';
    }

    /** The value on its scale, read with the target and its band; named by the caption, without `label`. */
    protected override meter(): ChartMeter {
        const { lo, hi, thresholds, value, target } = this.#scale;
        const f = (v: number) => this.#write(v);
        const past = (v: number) =>
            v > hi ? ', above the scale' : v < lo ? ', below the scale' : '';
        const parts: string[] = [];
        if (value === undefined) {
            parts.push('No value');
        } else {
            const on = lo === 0 ? `of ${f(hi)}` : `on ${f(lo)} to ${f(hi)}`;
            parts.push(`${f(value)} ${on}${past(value)}`);
        }
        if (target !== undefined)
            parts.push(`target ${f(target)}${past(target)}`);
        if (value !== undefined) {
            const name = this.#names[this.#bandOf(value, thresholds)];
            if (name) parts.push(name);
        }
        return {
            value: value === undefined ? lo : Math.max(lo, Math.min(value, hi)),
            min: lo,
            max: hi,
            text: parts.join(', '),
            labelledBy: !this.label && this.hasCaption ? 'caption' : undefined,
        };
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const b = this.base;
        const scale = this.#scale;
        const { lo, hi, thresholds, value, target } = scale;
        const above = this.#above(width);
        const captionRow = above ? CAPTION_ROW * b : 0;
        // The rows under the track, while they leave it 3 base: the band
        // names go first, then the scale.
        const rows = { ...this.#rows };
        const room = (r: typeof rows) =>
            height - captionRow - r.scale - r.names;
        if (room(rows) < 3 * b) rows.names = 0;
        if (room(rows) < 3 * b) rows.scale = 0;
        const given = finite(this.captionWidth) && this.captionWidth > 0;
        const captionW =
            this.hasCaption && !above
                ? Math.min(
                      given ? (this.captionWidth as number) : CAPTION * b,
                      width / 3,
                  )
                : 0;
        const pad = b / 2;
        const trackLeft = captionW + pad;
        const trackW = Math.max(0, width - trackLeft - pad);
        const trackTop = captionRow;
        const trackH = Math.max(
            0,
            height - captionRow - rows.scale - rows.names,
        );
        const span = hi - lo || 1;
        const xAt = (v: number) =>
            trackLeft + ((Math.max(lo, Math.min(v, hi)) - lo) / span) * trackW;
        const bandTop = trackTop + trackH * 0.18;
        const bandH = trackH * 0.64;
        const bandBottom = bandTop + bandH;
        const barTop = trackTop + trackH * 0.32;
        const barH = trackH * 0.36;
        const tickStroke = b * 0.375;
        const reach = b / 4;
        const hair = b / 8;
        // The bands: the start, the thresholds inside the scale, then the end.
        const bounds = [lo, ...thresholds, hi];
        const bands = bounds.slice(0, -1).map((start, i) => ({
            start,
            end: bounds[i + 1] ?? hi,
            i,
        }));
        // The bar, from zero or the end nearest it, to the value.
        let bar: unknown = nothing;
        if (value !== undefined) {
            const zero = xAt(0);
            const end = xAt(value);
            let x = Math.min(zero, end);
            let w = Math.abs(end - zero);
            if (value !== 0 && w < 1) {
                w = 1;
                if (value < 0) x = zero - 1;
            }
            const over = value > hi;
            const under = value < lo;
            const bottom = barTop + barH;
            const mid = barTop + barH / 2;
            if (over || under) {
                // Past an end, the bar ends in an arrow at that end.
                const head = barH / 2;
                const tip = over ? xAt(hi) : xAt(lo);
                const neck = over ? tip - head : tip + head;
                const from = over ? Math.min(x, neck) : Math.max(x + w, neck);
                bar = svg`<polygon
                    part="measure"
                    class="measure overflow"
                    stroke-width=${b / 4}
                    points="${from},${barTop} ${neck},${barTop} ${tip},${mid} ${neck},${bottom} ${from},${bottom}"
                />`;
            } else {
                bar = svg`<rect
                    part="measure"
                    class="measure"
                    x=${x}
                    y=${barTop}
                    width=${w}
                    height=${barH}
                    rx=${b / 4}
                    stroke-width=${b / 4}
                />`;
            }
        }
        // The target: a tick with a gap round it, or a wedge past an end.
        let mark: unknown = nothing;
        if (target !== undefined) {
            if (target > hi || target < lo) {
                const tip = target > hi ? xAt(hi) + pad : xAt(lo) - pad;
                const back = target > hi ? tip - b : tip + b;
                mark = svg`<polygon
                    part="target"
                    class="target wedge"
                    points="${back},${bandTop - reach} ${tip},${bandTop + bandH / 2} ${back},${bandBottom + reach}"
                    stroke-width=${hair * 2}
                />`;
            } else {
                const x = xAt(target);
                mark = svg`<line
                        class="knockout"
                        x1=${x}
                        y1=${bandTop - reach - hair * 2}
                        x2=${x}
                        y2=${bandBottom + reach + hair * 2}
                        stroke-width=${tickStroke + b / 4}
                    /><line
                        part="target"
                        class="target"
                        x1=${x}
                        y1=${bandTop - reach}
                        x2=${x}
                        y2=${bandBottom + reach}
                        stroke-width=${tickStroke}
                    />`;
            }
        }
        const charWidth = b * SCALE_FONT * 0.62;
        const top = Math.max(Math.abs(lo), Math.abs(hi));
        // The scale's numbers that fit, each kept inside the drawing.
        const labels = !rows.scale
            ? []
            : fittingLabels(
                  scale.ticks.map((v) => {
                      const text = this.#write(v, scale.step, top);
                      const half = labelWidth(text, charWidth) / 2;
                      return {
                          x: Math.max(half, Math.min(xAt(v), width - half)),
                          text,
                      };
                  }),
                  charWidth,
              );
        const scaleTop = trackTop + trackH;
        // The band names that fit their band, at its middle.
        const names = this.#names;
        const named = bands
            .map(({ start, end, i }) => {
                const text = names[i] ?? '';
                const x0 = xAt(start);
                const x1 = xAt(end);
                const fits =
                    text !== '' && labelWidth(text, charWidth) + b <= x1 - x0;
                return { text, x: (x0 + x1) / 2, fits };
            })
            .filter((n) => n.fits);
        const lines = Math.max(
            1,
            Math.min(2, Math.floor(trackH / (b * CAPTION_FONT * CAPTION_LINE))),
        );
        const y = (v: number) => `${(v / (height || 1)) * 100}%`;
        return html`<svg
                part="base"
                style=${this.frameStyle}
                class="chart"
                width=${width}
                height=${height}
                viewBox="0 0 ${width} ${height}"
                aria-hidden="true"
            >
                <g class="drawing">
                    ${bands.map(
                        ({ start, end, i }) => svg`<rect
                            part="band"
                            class="band"
                            x=${xAt(start)}
                            y=${bandTop}
                            width=${Math.max(0, xAt(end) - xAt(start))}
                            height=${bandH}
                            style=${styleMap({ fill: shade(i, bands.length) })}
                        />`,
                    )}
                    ${thresholds.map(
                        (t) => svg`<line
                            part="threshold"
                            class="threshold"
                            x1=${xAt(t)}
                            y1=${bandTop}
                            x2=${xAt(t)}
                            y2=${bandBottom}
                            stroke-width=${hair}
                        />`,
                    )}
                    ${
                        !rows.scale
                            ? nothing
                            : scale.ticks.map(
                                  (v) => svg`<line
                                      part="tick"
                                      class="tick"
                                      x1=${xAt(v)}
                                      y1=${bandBottom}
                                      x2=${xAt(v)}
                                      y2=${bandBottom + reach}
                                      stroke-width=${hair}
                                  />`,
                              )
                    }
                    <g style=${styleMap({ fill: this.color || paletteColor(0) })}>${bar}</g>
                    ${mark}
                </g>
            </svg>
            <div
                part="caption"
                class=${above ? 'caption above' : 'caption'}
                id="caption"
                ?hidden=${!this.hasCaption}
                style=${styleMap(
                    above
                        ? {
                              top: '0',
                              height: y(captionRow),
                              width: this.#at(width),
                          }
                        : {
                              top: y(trackTop),
                              height: y(trackH),
                              width: this.#at(captionW),
                              '--_lines': String(lines),
                          },
                )}
            >
                <span class="caption-text"
                    ><slot
                        name="caption"
                        @slotchange=${(e: Event) => {
                            this.hasCaption =
                                (e.target as HTMLSlotElement).assignedNodes()
                                    .length > 0;
                        }}
                    ></slot
                ></span>
            </div>
            ${
                labels.length > 0
                    ? html`<div
                          part="scale"
                          class="scale"
                          aria-hidden="true"
                          style=${styleMap({ top: y(scaleTop) })}
                      >
                          ${labels.map(
                              ({ x, text }) =>
                                  html`<span
                                      part="scale-label"
                                      class="scale-label"
                                      style=${styleMap({
                                          'inset-inline-start': this.#at(x),
                                      })}
                                      >${text}</span
                                  >`,
                          )}
                      </div>`
                    : nothing
            }${
                rows.names && named.length > 0
                    ? html`<div
                          class="scale names"
                          aria-hidden="true"
                          style=${styleMap({
                              top: y(scaleTop + rows.scale),
                          })}
                      >
                          ${named.map(
                              ({ x, text }) =>
                                  html`<span
                                      part="range-label"
                                      class="scale-label"
                                      style=${styleMap({
                                          'inset-inline-start': this.#at(x),
                                      })}
                                      >${text}</span
                                  >`,
                          )}
                      </div>`
                    : nothing
            }`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-bullet-chart': HmiBulletChart;
    }
}
