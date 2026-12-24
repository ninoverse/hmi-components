import { html, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    ChartFormat,
    counted,
    drawnValues,
    extent,
    isValue,
    lastResult,
    linePath,
    runs,
} from '../shared/chart.js';
import { HmiDataChart, sizedChartStyles } from '../shared/sized-chart.js';
import { styles } from './sparkline.styles.js';

/**
 * Compact, axis-less trend line for inline contexts: a table cell, a card. Pure
 * SVG path math, the same approach the larger Cartesian charts take.
 *
 * `color` is any CSS colour, including a token such as `var(--primary)`. It sets
 * the `color` of the drawing, and the line, the area and the dot all use
 * `currentColor`, because an SVG presentation attribute cannot resolve a CSS
 * custom property. A value that is `null` or `NaN` is a gap in the line, and a
 * gap at the end leaves no dot. With no `data`, nothing is rendered.
 *
 * It sits in the line of text, 120 by 32 px by default: it is as wide as `width`
 * when set, and otherwise as wide as the page makes it, such as `width: 100%`
 * on the host, and 120 px where the page doesn't. The height is `height` in
 * px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fit-height`. Without `label`, it names itself by how many values it has,
 * such as “Sparkline, 12 values”.
 *
 * With more values than it is wide in px, it decimates: it draws about one
 * value a pixel, each pixel's column keeping its lowest and highest value, so
 * the line keeps its shape and every peak and dip, and its table lists the
 * values drawn, each by its place in `data`. `no-decimate` draws every value.
 * Every value still reaches the page, though, and past about 2,000 values that
 * costs: shrink the data where it is, with `aggregateValues()` from
 * `@ninoverse/hmi-components/wc/chart-data`, and pass the sparkline what it
 * returns.
 *
 * To assistive technology it is a figure, named as above and described by
 * `description`, that holds a table of its values, a row each by its place,
 * in place of the drawing, the values written in the page's language, or
 * `locale`, with `value-format`. `show-table` shows the table under it too.
 *
 * @tag hmi-sparkline
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the values, shown under the sparkline with `show-table`.
 * @csspart line - The trend line.
 * @csspart area - The tint under the line, present with `area`.
 * @csspart dot - The dot at the last point, present with `show-dot`.
 *
 * @example
 * const spark = document.querySelector('hmi-sparkline');
 * spark.data = [4, 8, 5, 10, 7, 12, 9, 14];
 */
@customElement('hmi-sparkline')
export class HmiSparkline extends HmiDataChart {
    static override styles = [baseStyles, sizedChartStyles, styles];

    static override defaultSize = { width: 120, height: 32 };

    /** The values to plot, in order. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false }) accessor data: (
        | number
        | null
    )[] = [];

    /** Line and area colour: any CSS colour. @default 'var(--primary)' */
    @property() accessor color = 'var(--primary)';

    /** Line stroke width in px. @default 2 */
    @property({ type: Number, attribute: 'stroke-width' })
    accessor strokeWidth = 2;

    /** Fill the area under the line. @default false */
    @property({ type: Boolean }) accessor area = false;

    /** Show a dot at the last point. @default false */
    @property({ type: Boolean, attribute: 'show-dot' }) accessor showDot =
        false;

    /** The lower bound of the value range. Defaults to the data's minimum. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The upper bound of the value range. Defaults to the data's maximum. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The language the values of its table are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values of its table are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    /** Turn off decimation: draw every value, and list every one in the data table, however many there are. @default false */
    @property({ type: Boolean, attribute: 'no-decimate' })
    accessor noDecimate = false;

    readonly #format = new ChartFormat(this);

    readonly #drawn = lastResult(
        (
            data: readonly (number | null)[],
            width: number,
            decimate: boolean,
            _edits: number,
        ) => drawnValues(data, width, decimate),
    );

    /** Goes up on an update no property asked for, as `requestUpdate()` after `data` was changed in place, so it is read again. */
    #edits = 0;

    /** What the last drawing drew, which the table lists. */
    #lastDrawn: ReturnType<typeof drawnValues> | undefined;

    protected override willUpdate(changed: PropertyValues): void {
        super.willUpdate(changed);
        if (changed.size === 0) this.#edits++;
    }

    protected override chartName(): string {
        return `Sparkline, ${counted(this.data.length, 'value', 'values')}`;
    }

    /** A row per value drawn, headed by its place in `data` from 1. */
    protected override dataTable() {
        const { data, index } = this.#lastDrawn ?? {
            data: this.data,
            index: undefined,
        };
        if (!data.some(isValue)) return undefined;
        return {
            columns: [],
            rows: data.map((v, i) => ({
                label: String((index?.[i] ?? i) + 1),
                cells: [isValue(v) ? this.#format.format(v) : ''],
            })),
        };
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { strokeWidth } = this;
        this.#lastDrawn = undefined;
        if (this.data.length === 0) return nothing;
        const pad = strokeWidth + (this.showDot ? 2 : 0);
        const innerW = width - pad * 2;
        const innerH = height - pad * 2;
        // About one value a pixel: what is drawn, and where each came from.
        const drawn = this.#drawn(
            this.data,
            innerW,
            !this.noDecimate,
            this.#edits,
        );
        this.#lastDrawn = drawn;
        const { data, index } = drawn;
        const count = this.data.length;
        const [dataLo, dataHi] = extent(data);
        const lo = this.min ?? dataLo;
        const hi = this.max ?? dataHi;
        const span = hi - lo || 1;
        // A value that can't be drawn is a gap in the line.
        const points = data.map((value, i) => {
            if (!isValue(value)) return undefined;
            const at = index[i] ?? i;
            const x =
                count === 1
                    ? pad + innerW / 2
                    : pad + (innerW * at) / (count - 1);
            const y = pad + innerH - ((value - lo) / span) * innerH;
            return [x, y] as const;
        });
        const line = linePath(points);
        const areaPath = runs(points)
            .map(({ points: run }) => {
                const first = run[0] as readonly [number, number];
                const last = run[run.length - 1] as readonly [number, number];
                return `${linePath(run)} L${last[0]},${height - pad} L${first[0]},${height - pad} Z`;
            })
            .join(' ');
        if (!line) return nothing;
        // The dot marks the latest value, so a gap at the end has none.
        const last = points[points.length - 1];
        return html`<svg
            part="base"
            class="base"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
            style=${this.frameStyle}
        >
            <g style=${styleMap({ color: this.color })}>
            ${
                this.area
                    ? svg`<path part="area" class="area" d=${areaPath} fill="currentColor" />`
                    : nothing
            }
            <path
                part="line"
                class="line"
                d=${line}
                fill="none"
                stroke="currentColor"
                stroke-width=${strokeWidth}
                stroke-linecap="round"
                stroke-linejoin="round"
            />
            ${
                this.showDot && last
                    ? svg`<circle part="dot" class="dot" cx=${last[0]} cy=${last[1]} r=${strokeWidth + 1} fill="currentColor" />`
                    : nothing
            }
            </g>
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-sparkline': HmiSparkline;
    }
}
