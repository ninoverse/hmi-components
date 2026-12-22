import { css, isServer, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';

/** A chart's drawn size, in px. */
export interface ChartSize {
    width: number;
    height: number;
}

const isPositive = (value: number | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0;

/**
 * The base of the charts drawn at a size in px: SVG coordinates need real
 * numbers, not percentages.
 *
 * Without `width`, the chart fills the width of its box and follows it, through
 * a `ResizeObserver` on the host. Its height is `height`, or `width / aspect`
 * with `aspect`, or, with `fit-height`, the height the page gives the host,
 * such as `flex: 1`, a grid row or `height: 100%`, where it gives one. A
 * `width`, `height` or `aspect` that is not a usable number counts as unset.
 *
 * Before it has measured, as on the server, it draws at its class's
 * `defaultSize`, never wider than its box. While hidden it keeps the last size
 * it measured.
 */
export class HmiSizedChart extends LitElement {
    /** The size drawn before the box is measured, and the height when `height` is not a number. */
    static defaultSize: ChartSize = { width: 520, height: 260 };

    /** The width in px. Unset, the chart fills the width of its box, and follows it. */
    @property({ type: Number }) accessor width: number | undefined;

    /** The height in px. Ignored with `aspect`, and where `fit-height` takes the page's height. @default 260, or the chart's own: 48 for `hmi-bullet-chart`, 280 for `hmi-funnel-chart`, 0 for `hmi-cartesian-grid` */
    @property({ type: Number }) accessor height: number = (
        this.constructor as typeof HmiSizedChart
    ).defaultSize.height;

    /** The width divided by the height: the height follows the width. Ignored where `fit-height` takes the page's height. */
    @property({ type: Number }) accessor aspect: number | undefined;

    /** Take the height from the box the page gives the chart, such as `flex: 1`, a grid row or `height: 100%`. Where the page sets none, the chart keeps the height it would have without it. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'fit-height' })
    accessor fitHeight = false;

    /** The host's content box, as last measured; 0 until then. */
    @state() private accessor measured: ChartSize = { width: 0, height: 0 };

    #observer: ResizeObserver | undefined;

    /** The size to draw at, from the properties and the measured box. */
    protected get drawnSize(): ChartSize {
        const size = this.#unfittedSize();
        if (this.fitHeight && this.measured.height > 0) {
            size.height = this.measured.height;
        }
        return size;
    }

    /** The size without `fit-height`. */
    #unfittedSize(): ChartSize {
        const { defaultSize } = this.constructor as typeof HmiSizedChart;
        const width = isPositive(this.width)
            ? this.width
            : this.measured.width || defaultSize.width;
        let height: number;
        if (isPositive(this.aspect)) {
            height = width / this.aspect;
        } else if (Number.isFinite(this.height) && this.height >= 0) {
            height = this.height;
        } else {
            height = defaultSize.height;
        }
        return { width, height };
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
        // With fit-height the host's content doesn't size it: where the page
        // sets no height, it is as tall as it would be without fit-height.
        if (this.fitHeight) {
            const { height } = this.#unfittedSize();
            this.style.setProperty('--_fit-fallback', `${height}px`);
        } else if (changed.has('fitHeight')) {
            this.style.removeProperty('--_fit-fallback');
        }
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
        }
    }
}

/**
 * The layout of a sized chart: a block whose `<svg>` never widens it, so a flex
 * or grid track can shrink past the drawn width. With `fit-height` its content
 * doesn't size it: the page's layout sets the height, and where it sets none,
 * the chart is as tall as it would be without `fit-height`.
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
        contain: size;
        contain-intrinsic-block-size: var(--_fit-fallback, none);
    }
`;
