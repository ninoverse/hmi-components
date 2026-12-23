import { html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { cartesianGridStyles, renderCartesianGrid } from '../shared/chart.js';
import { HmiSizedChart, sizedChartStyles } from '../shared/sized-chart.js';
import { styles } from './cartesian-grid.styles.js';

/**
 * Evenly spaced grid lines for a chart's plot area, in an SVG of its own. Layer
 * it over or under other content; the charts draw the same grid inside their own
 * SVG, so they do not need it. Without `width` it fills the width of its box;
 * it draws nothing while its height is 0, so set `height`, `aspect` or
 * `fit-height`.
 *
 * It is decorative: the SVG is hidden from assistive technology.
 *
 * @tag hmi-cartesian-grid
 * @csspart base - The `<svg>`.
 * @csspart grid-line - One grid line.
 *
 * @example
 * <hmi-cartesian-grid height="200" rows="4" cols="6" padding="16"></hmi-cartesian-grid>
 */
@customElement('hmi-cartesian-grid')
export class HmiCartesianGrid extends HmiSizedChart {
    static override styles = [
        baseStyles,
        sizedChartStyles,
        cartesianGridStyles,
        styles,
    ];

    static override defaultSize = { width: 0, height: 0 };

    /** The number of bands between horizontal lines. @default 4 */
    @property({ type: Number }) accessor rows = 4;

    /** The number of bands between vertical lines. @default 4 */
    @property({ type: Number }) accessor cols = 4;

    /** Inset from each edge, in px. @default 0 */
    @property({ type: Number }) accessor padding = 0;

    /** Leave out the horizontal lines. @default false */
    @property({ type: Boolean, attribute: 'hide-horizontal' })
    accessor hideHorizontal = false;

    /** Leave out the vertical lines. @default false */
    @property({ type: Boolean, attribute: 'hide-vertical' })
    accessor hideVertical = false;

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="base"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            ${renderCartesianGrid({
                width,
                height,
                rows: this.rows,
                cols: this.cols,
                padding: this.padding,
                horizontal: !this.hideHorizontal,
                vertical: !this.hideVertical,
            })}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-cartesian-grid': HmiCartesianGrid;
    }
}
