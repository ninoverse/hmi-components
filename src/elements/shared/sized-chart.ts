import {
    css,
    html,
    isServer,
    LitElement,
    nothing,
    type PropertyValues,
    svg,
} from 'lit';
import { property, state } from 'lit/decorators.js';
import type { DirectiveResult } from 'lit/directive.js';
import { type StyleMapDirective, styleMap } from 'lit/directives/style-map.js';

/** A chart's drawn size, in px. */
export interface ChartSize {
    width: number;
    height: number;
}

const isPositive = (value: number | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0;

/**
 * The base of every chart: its name, its description and its size. A chart is
 * drawn at a size in px, since SVG coordinates need real numbers, not
 * percentages.
 *
 * Without `width`, the chart fills the width of its box and follows it, through
 * a `ResizeObserver` on the host. Its height is `height`, or `width / aspect`
 * with `aspect`, or, with `fit-height`, the height the page gives the host,
 * such as `flex: 1`, a grid row or `height: 100%`, where it gives one. A
 * `width`, `height` or `aspect` that is not a usable number counts as unset. A
 * chart whose height follows from its data, such as the heatmap, sets
 * `contentHeight()`, and `height` and `aspect` don't apply to it.
 *
 * Before it has measured, as on the server, it draws at its class's
 * `defaultSize`, stretched to the box it will have: the full width without
 * `width`, and its height, so the page doesn't move when it measures. It draws
 * again at the measured size after its first update, which, for a chart the
 * server rendered, is the one hydration takes over. While hidden it keeps the
 * last size it measured.
 *
 * A subclass draws in `renderChart()`: its `<svg part="base">`, styled with
 * `frameStyle`, named with `aria-label` from `label` or a name of its own,
 * and described with `describedBy` and `renderDescription()`.
 */
export class HmiSizedChart extends LitElement {
    /** The size drawn before the box is measured, and the height when `height` is not a number. */
    static defaultSize: ChartSize = { width: 520, height: 260 };

    /** The `aspect` a chart has by default, such as 1 for a round chart. */
    static defaultAspect: number | undefined = undefined;

    /** The width in px. Unset, the chart fills the width of its box, and follows it. */
    @property({ type: Number }) accessor width: number | undefined;

    /** The height in px. Ignored with `aspect`, and where `fit-height` takes the page's height. @default 260, or the chart's own: 48 for `hmi-bullet-chart`, 280 for `hmi-funnel-chart`, 32 for `hmi-sparkline` */
    @property({ type: Number }) accessor height: number = (
        this.constructor as typeof HmiSizedChart
    ).defaultSize.height;

    /** The width divided by the height: the height follows the width. Ignored where `fit-height` takes the page's height. @default unset, or the chart's own: 1 for `hmi-donut-chart` and `hmi-radar-chart`, 2 for `hmi-gauge` */
    @property({ type: Number }) accessor aspect: number | undefined = (
        this.constructor as typeof HmiSizedChart
    ).defaultAspect;

    /** Take the height from the box the page gives the chart, such as `flex: 1`, a grid row or `height: 100%`. Where the page sets none, the chart keeps the height it would have without it. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'fit-height' })
    accessor fitHeight = false;

    /** The accessible name of the chart. Without it, the chart names itself by its kind and what its data covers, such as “Line chart, 2 series, Jan to Jun”, in English: a page in another language sets its own. @default '' */
    @property() accessor label = '';

    /** A longer description of the chart for assistive technology, such as what its data shows. @default '' */
    @property() accessor description = '';

    /** The host's content box, as last measured; 0 until then. */
    @state() private accessor measured: ChartSize = { width: 0, height: 0 };

    #observer: ResizeObserver | undefined;

    /**
     * The box as measured, once the first update is done. The first update
     * draws what the server drew, since hydration takes over the server's
     * nodes without writing its own values into them: a size measured before
     * it would be recorded, never drawn.
     */
    get #box(): ChartSize {
        return this.hasUpdated ? this.measured : { width: 0, height: 0 };
    }

    /** The size to draw at, from the properties and the measured box. */
    protected get drawnSize(): ChartSize {
        const { width, height } = this.#unfittedSize();
        const size = { width, height };
        if (this.fitHeight && this.#box.height > 0) {
            size.height = this.#box.height;
        }
        return size;
    }

    /**
     * The `<svg part="base">`'s style. Without `width` it spans its box and
     * keeps the height it will have, so a frame drawn before measuring, as on
     * the server, takes the room the measured one will.
     */
    protected get frameStyle(): DirectiveResult<typeof StyleMapDirective> {
        if (this.fitHeight || isPositive(this.width)) return styleMap({});
        const size = this.#unfittedSize();
        const height = size.byAspect ? 'auto' : `${size.height}px`;
        return styleMap({ width: '100%', height });
    }

    /**
     * Where `x` across the drawing falls, for an HTML box placed over it
     * against the host: in px with `width`, since the drawing then keeps its
     * width in a wider host; else as a share of the host, which the drawing
     * spans even before measuring.
     */
    protected overlayX(x: number): string {
        if (isPositive(this.width)) return `${x}px`;
        return `${(x / (this.drawnSize.width || 1)) * 100}%`;
    }

    /** The `aria-describedby` of the `<svg>`: its description, when it has one. */
    protected get describedBy(): string | undefined {
        return this.description ? 'description' : undefined;
    }

    /** The `<desc>` to put in the `<svg>`, which `describedBy` points to. */
    protected renderDescription(): unknown {
        return this.description
            ? svg`<desc id="description">${this.description}</desc>`
            : nothing;
    }

    /** The height the chart's data needs at `width`, for a chart whose height follows from its data; `undefined` for the rest. */
    protected contentHeight(_width: number): number | undefined {
        return undefined;
    }

    /** The chart's drawing: its `<svg part="base">`, or nothing to draw. */
    protected renderChart(): unknown {
        return nothing;
    }

    override render() {
        // With fit-height the drawing doesn't size the host: where the page
        // sets no height, this is as tall as the chart would be without it.
        return html`${this.renderChart()}${
            this.fitHeight
                ? html`<div
                      class="fit-height"
                      style=${styleMap({
                          height: `${this.#unfittedSize().height}px`,
                      })}
                  ></div>`
                : nothing
        }`;
    }

    /** The size without `fit-height`, and whether `aspect` set its height. */
    #unfittedSize(): ChartSize & { byAspect: boolean } {
        const { defaultSize } = this.constructor as typeof HmiSizedChart;
        const width = isPositive(this.width)
            ? this.width
            : this.#box.width || defaultSize.width;
        let height: number;
        const own = this.contentHeight(width);
        if (own !== undefined) {
            height = own;
        } else if (isPositive(this.aspect)) {
            return { width, height: width / this.aspect, byAspect: true };
        } else if (Number.isFinite(this.height) && this.height >= 0) {
            height = this.height;
        } else {
            height = defaultSize.height;
        }
        return { width, height, byAspect: false };
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#observe();
    }

    override disconnectedCallback(): void {
        this.#observer?.disconnect();
        this.#observer = undefined;
        super.disconnectedCallback();
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        if (changed.has('width') || changed.has('fitHeight')) this.#observe();
    }

    /** Observe the host while the width or the height comes from its box. */
    #observe(): void {
        const needed =
            this.isConnected && (!isPositive(this.width) || this.fitHeight);
        if (needed && !this.#observer) {
            this.#observer = new ResizeObserver(([entry]) => {
                if (entry) this.#measure(entry.contentRect);
            });
            this.#observer.observe(this);
        } else if (!needed && this.#observer) {
            this.#observer.disconnect();
            this.#observer = undefined;
        }
    }

    #measure({ width, height }: DOMRectReadOnly): void {
        // A hidden box measures 0: keep the last size, so it shows as it left.
        const next = {
            width: width > 0 ? width : this.measured.width,
            height:
                this.fitHeight && height > 0 ? height : this.measured.height,
        };
        if (
            next.width !== this.measured.width ||
            next.height !== this.measured.height
        ) {
            this.measured = next;
            // Measured before the first update, which draws the unmeasured
            // frame: draw again once it is done.
            if (!this.hasUpdated) {
                void this.updateComplete.then(() => this.requestUpdate());
            }
        }
    }
}

/**
 * The layout of a sized chart: a block whose `<svg>` never widens it, so a flex
 * or grid track can shrink past the drawn width. With `fit-height` the drawing
 * covers the host and doesn't size it: the page's layout sets the height, and
 * where it sets none, a spacer as tall as the chart would be without
 * `fit-height` does.
 */
export const sizedChartStyles = css`
    :host {
        display: block;
    }

    svg[part~='base'] {
        display: block;
        max-width: 100%;
        height: auto;
    }

    :host([fit-height]) {
        position: relative;
        min-block-size: 0;
    }

    :host([fit-height]) svg[part~='base'] {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
    }

    .fit-height {
        display: block;
    }
`;
