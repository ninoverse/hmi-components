import { html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import type { LegendMarker } from '../legend/legend.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import {
    type FillPattern,
    fillPatternKeyStyles,
} from '../shared/fill-pattern.js';
import { type LineDash, lineDashKeyStyles } from '../shared/line-dash.js';
import { renderLiquidFilter } from '../shared/panel.js';
import {
    type PointShape,
    pointShapeKeyStyles,
    renderShapeKey,
} from '../shared/point-shape.js';
import { styles } from './chart-tooltip.styles.js';

/** One row of the tooltip. */
export interface ChartTooltipItem {
    /** The row label, such as the series name: plain text, or the fallback of the `label-<index>` slot. */
    label: string;
    /** The value at the hovered point: plain text, or the fallback of the `value-<index>` slot. */
    value: string;
    /** The series colour: any CSS colour, including a token such as `var(--chart-1)`. Without it, no swatch is drawn. */
    color?: string;
    /** The swatch's shape, as the chart's legend draws it: a square, a short line or a dot. @default 'square' */
    marker?: LegendMarker;
    /** The pattern of a `line` swatch, as the chart draws the line. @default 'solid' */
    dash?: LineDash;
    /** The texture of a `square` swatch, as the chart fills its bars. @default 'solid' */
    pattern?: FillPattern;
    /** The shape of a `circle` swatch, as the chart draws its points: drawn as that shape, the circle too. Unset, a plain dot. */
    shape?: PointShape;
    /** The row of the series the reader is on: its name is bold. @default false */
    current?: boolean;
}

/**
 * Presentational tooltip card for charts: a heading and one row per series, each
 * with a colour swatch, a label and a right-aligned value. A panel-like element,
 * on the panel surface, so the chart colours keep the contrast they have on the
 * page. A long label wraps; the value stays on one line, in the body font with
 * digits of one width. With no heading and no rows, nothing is drawn.
 * A row marked `current`, the series the reader is on, has its label in bold.
 * A `line` key draws the row's `dash` pattern, a square its `pattern` texture, a dot its `shape`.
 *
 * It only renders the content. Positioning it on hover is the consumer's job: it
 * ignores the pointer, so it never gets in the way of what it points at. The
 * charts show their own, in the top layer, against the mark the reader is on.
 *
 * A `heading`, a row's `label` and a row's `value` are text. For richer content,
 * slot an element named `heading`, `label-<index>` or `value-<index>` (the row's
 * position, from 0), which replaces that text.
 *
 * @tag hmi-chart-tooltip
 * @slot heading - Rich heading, replacing the `heading` text.
 * @slot label-<index> - Rich label for the row at that position.
 * @slot value-<index> - Rich value for the row at that position.
 * @csspart base - The card.
 * @csspart panel - The card, under its panel-group name.
 * @csspart heading - The heading.
 * @csspart list - The list of rows.
 * @csspart row - One row. `data-current` marks the series the reader is on.
 * @csspart swatch - A row's colour swatch. `data-marker` names its shape, `data-dash` a line's pattern, `data-pattern` a square's texture, `data-shape` a dot's shape.
 * @csspart label - A row's label.
 * @csspart value - A row's value.
 *
 * @example
 * const tip = document.querySelector('hmi-chart-tooltip');
 * tip.heading = 'Jan 2026';
 * tip.items = [{ label: 'Revenue', value: '$48.2k', color: 'var(--chart-1)', marker: 'line' }];
 */
@customElement('hmi-chart-tooltip')
export class HmiChartTooltip extends LitElement {
    static override styles = [
        baseStyles,
        styles,
        lineDashKeyStyles,
        fillPatternKeyStyles,
        pointShapeKeyStyles,
    ];

    /** The heading, such as the hovered category: plain text, or the fallback of the `heading` slot. */
    @property() accessor heading: string | undefined;

    /** The rows, one per series at the hovered point. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor items: ChartTooltipItem[] = [];

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        return html`<div part="base panel" class="panel" role="tooltip">
            ${renderLiquidFilter()}
            <div part="heading" class="heading" ?hidden=${!this.heading}
                ><slot
                    name="heading"
                    @slotchange=${(e: Event) => toggleEmpty(e, !!this.heading)}
                    >${this.heading}</slot
                ></div
            >
            <ul part="list" class="list">
                ${this.items.map(
                    (item, index) => html`<li
                        part="row"
                        class="row"
                        ?data-current=${item.current}
                    >
                        ${
                            item.color != null
                                ? html`<span
                                      part="swatch"
                                      class="swatch"
                                      data-marker=${item.marker ?? 'square'}
                                      data-dash=${item.dash ?? 'solid'}
                                      data-pattern=${item.pattern ?? 'solid'}
                                      data-shape=${ifDefined(item.marker === 'circle' ? item.shape : undefined)}
                                      style=${styleMap({ color: item.color })}
                                      >${item.marker === 'circle' ? renderShapeKey(item.shape) : nothing}</span
                                  >`
                                : nothing
                        }
                        <span part="label" class="label"
                            ><slot name=${`label-${index}`}>${item.label}</slot></span
                        >
                        <span part="value" class="value"
                            ><slot name=${`value-${index}`}>${item.value}</slot></span
                        >
                    </li>`,
                )}
            </ul>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-chart-tooltip': HmiChartTooltip;
    }
}
