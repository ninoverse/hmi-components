import { html, LitElement, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { styles } from './legend.styles.js';

export type LegendAlign = 'start' | 'center' | 'end';

/** One entry of the legend. */
export interface LegendItem {
    /** The series name: plain text, or the fallback of the `label-<index>` slot. */
    label: string;
    /** The series colour: any CSS colour, including a token such as `var(--primary)`. Consumer data, such as a chart's palette entry. */
    color: string;
    /** Draw the swatch as a hollow ring instead of a filled square. @default false */
    inactive?: boolean;
}

/** Detail of `hmi-change`: the entry that was toggled, and whether it is now inactive. */
export interface LegendChangeDetail {
    index: number;
    inactive: boolean;
}

/**
 * Chart legend: a row of colour swatches with series names. The swatch colours
 * are consumer data; everything else is themed.
 *
 * With `toggleable`, each entry is a toggle button, pressed while its series
 * shows: a press flips its `inactive`, replacing `items`, then fires a
 * cancelable `hmi-change`. A chart's own `legend` is one, which shows and
 * hides its series.
 *
 * A `label` is text. For richer content, slot an element named `label-<index>`
 * (the entry's position, from 0), which replaces that text.
 *
 * @tag hmi-legend
 * @slot label-<index> - Rich label for the entry at that position.
 * @csspart base - The list.
 * @csspart item - One entry.
 * @csspart toggle - An entry's button, with `toggleable`.
 * @csspart swatch - An entry's colour swatch. `data-inactive` marks a hollow one.
 * @csspart label - An entry's name.
 * @fires {CustomEvent<LegendChangeDetail>} hmi-change - An entry was toggled with `toggleable`, and `items` already holds it. Cancelable: `preventDefault()` puts the old `items` back. `detail` is `{ index, inactive }`.
 *
 * @example
 * const legend = document.querySelector('hmi-legend');
 * legend.items = [{ label: 'Revenue', color: 'var(--primary)' }, { label: 'Forecast', color: 'var(--secondary)', inactive: true }];
 */
@customElement('hmi-legend')
export class HmiLegend extends LitElement {
    static override styles = [baseStyles, styles];

    /** The entries. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false }) accessor items: LegendItem[] =
        [];

    /** Horizontal alignment of the row. @default 'center' */
    @property({ reflect: true }) accessor align: LegendAlign = 'center';

    /** Make each entry a toggle button, pressed while its series shows. @default false */
    @property({ type: Boolean }) accessor toggleable = false;

    #toggle(index: number): void {
        const before = this.items;
        const inactive = !before[index]?.inactive;
        const next = before.map((item, i) =>
            i === index ? { ...item, inactive } : item,
        );
        this.items = next;
        const proceed = emit<LegendChangeDetail>(
            this,
            'hmi-change',
            { index, inactive },
            { cancelable: true },
        );
        if (!proceed && this.items === next) this.items = before;
    }

    override render() {
        return html`<ul part="base" class="base">
            ${this.items.map((item, index) => {
                const content = html`<span
                        part="swatch"
                        class="swatch"
                        ?data-inactive=${item.inactive}
                        style=${styleMap({ color: item.color })}
                    ></span>
                    <span part="label" class="label"
                        ><slot name=${`label-${index}`}>${item.label}</slot></span
                    >`;
                return html`<li part="item" class="item">
                    ${this.toggleable ? this.#button(index, item, content) : content}
                </li>`;
            })}
        </ul>`;
    }

    #button(index: number, item: LegendItem, content: TemplateResult) {
        return html`<button
            part="toggle"
            class="toggle"
            type="button"
            aria-pressed=${item.inactive ? 'false' : 'true'}
            @click=${() => this.#toggle(index)}
        >
            ${content}
        </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-legend': HmiLegend;
    }
}
