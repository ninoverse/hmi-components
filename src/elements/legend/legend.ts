import { html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FillPattern,
    fillPatternKeyStyles,
} from '../shared/fill-pattern.js';
import { type LineDash, lineDashKeyStyles } from '../shared/line-dash.js';
import {
    type PointShape,
    pointShapeKeyStyles,
    renderShapeKey,
} from '../shared/point-shape.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './legend.styles.js';

export type LegendAlign = 'start' | 'center' | 'end';

/** The shape of an entry's colour key: a square for an area or a bar, a short line for a line, a dot for points. */
export type LegendMarker = 'square' | 'line' | 'circle';

/** One entry of the legend. */
export interface LegendItem {
    /** The series name: plain text, or the fallback of the `label-<index>` slot. */
    label: string;
    /** The series colour: any CSS colour, including a token such as `var(--chart-1)`. Consumer data, such as a chart's palette entry. */
    color: string;
    /** The shape of the colour key, matching what the chart draws for the series. @default 'square' */
    marker?: LegendMarker;
    /** The pattern of a `line` key, matching the chart's line. @default 'solid' */
    dash?: LineDash;
    /** The texture of a `square` key, matching the chart's bars. @default 'solid' */
    pattern?: FillPattern;
    /** The shape of a `circle` key, matching the chart's points: drawn as that shape, the circle too. Unset, a plain dot. */
    shape?: PointShape;
    /** The series is hidden: its key is drawn hollow and its name crossed out. @default false */
    inactive?: boolean;
}

/** Detail of `hmi-change`: the entry that was toggled, and whether it is now inactive. */
export interface LegendChangeDetail {
    index: number;
    inactive: boolean;
}

/**
 * Chart legend: a row of colour keys with series names. The key colours are
 * consumer data; everything else is themed. Each key takes the entry's
 * `marker`, so it matches what the chart draws: a square, a short line or a
 * dot, a line key in its line's `dash` pattern, a square in its bars' `pattern` texture, a dot in its points' `shape`. An `inactive` entry's key is hollow and its name crossed out; without
 * `toggleable`, a screen reader hears `hidden-text` after its name.
 *
 * With `toggleable`, each entry is a toggle button, pressed while its series
 * shows: a press flips its `inactive`, replacing `items`, then fires a
 * cancelable `hmi-change`. The legend is then one Tab stop: the arrow keys
 * move between entries, following the text's direction, Home and End go to
 * the ends, and Space or Enter presses one. A chart's own `legend` is one,
 * which shows and hides its series.
 *
 * A `label` is text. For richer content, slot an element named `label-<index>`
 * (the entry's position, from 0), which replaces that text. Inside a toggle it
 * is part of a button: it must not hold a link or another control.
 *
 * In forced colours each key keeps its series colour, as a chart's drawing
 * does, with an outline in the text colour.
 *
 * @tag hmi-legend
 * @slot label-<index> - Rich label for the entry at that position.
 * @csspart base - The list.
 * @csspart item - One entry. `data-inactive` marks a hidden series.
 * @csspart toggle - An entry's button, with `toggleable`.
 * @csspart swatch - An entry's colour key. `data-marker` names its shape, `data-dash` a line's pattern, `data-pattern` a square's texture, `data-shape` a dot's shape, and `data-inactive` marks a hollow one.
 * @csspart label - An entry's name.
 * @fires {CustomEvent<LegendChangeDetail>} hmi-change - An entry was toggled with `toggleable`, and `items` already holds it. Cancelable: `preventDefault()` puts the old `items` back. `detail` is `{ index, inactive }`.
 *
 * @example
 * const legend = document.querySelector('hmi-legend');
 * legend.items = [{ label: 'Revenue', color: 'var(--chart-1)', marker: 'line' }, { label: 'Forecast', color: 'var(--chart-2)', inactive: true }];
 */
@customElement('hmi-legend')
export class HmiLegend extends LitElement {
    static override styles = [
        baseStyles,
        visuallyHiddenStyles,
        styles,
        lineDashKeyStyles,
        fillPatternKeyStyles,
        pointShapeKeyStyles,
    ];

    /** The entries. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false }) accessor items: LegendItem[] =
        [];

    /** Horizontal alignment of the row. @default 'center' */
    @property({ reflect: true }) accessor align: LegendAlign = 'center';

    /** Make each entry a toggle button, pressed while its series shows. @default false */
    @property({ type: Boolean }) accessor toggleable = false;

    /** The accessible name of the list, in English by default: a page in another language sets its own. @default 'Legend' */
    @property() accessor label = 'Legend';

    /** What a screen reader hears after the name of an `inactive` entry without `toggleable`, where a toggle's pressed state says it instead. In English by default. @default 'hidden' */
    @property({ attribute: 'hidden-text' }) accessor hiddenText = 'hidden';

    /** The entry that holds the legend's one Tab stop with `toggleable`. */
    @state() private accessor current = 0;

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

    #buttons(): HTMLButtonElement[] {
        return Array.from(
            this.renderRoot.querySelectorAll<HTMLButtonElement>('.toggle'),
        );
    }

    #onFocusin = (event: FocusEvent): void => {
        const index = this.#buttons().indexOf(
            event.target as HTMLButtonElement,
        );
        if (index >= 0) this.current = index;
    };

    /* Arrow keys follow the text's direction, so in right to left Arrow Left
       is the next entry, as it is drawn. The row wraps, so Down and Up move
       to the next and previous entry too. */
    #onKeydown = (event: KeyboardEvent): void => {
        const buttons = this.#buttons();
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        const rtl = getComputedStyle(this).direction === 'rtl';
        const next = ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight'];
        const previous = ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'];
        const count = buttons.length;
        let target: number;
        if (next.includes(event.key)) target = (index + 1) % count;
        else if (previous.includes(event.key))
            target = (index - 1 + count) % count;
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = count - 1;
        else return;
        event.preventDefault();
        buttons[target]?.focus();
    };

    override render() {
        const current = Math.min(this.current, this.items.length - 1);
        return html`<ul
            part="base"
            class="base"
            aria-label=${this.label || nothing}
            @focusin=${this.toggleable ? this.#onFocusin : nothing}
            @keydown=${this.toggleable ? this.#onKeydown : nothing}
        >
            ${this.items.map((item, index) => {
                const content = html`<span
                        part="swatch"
                        class="swatch"
                        data-marker=${item.marker ?? 'square'}
                        data-dash=${item.dash ?? 'solid'}
                        data-pattern=${item.pattern ?? 'solid'}
                        data-shape=${ifDefined(item.marker === 'circle' ? item.shape : undefined)}
                        ?data-inactive=${item.inactive}
                        style=${styleMap({ color: item.color })}
                        >${item.marker === 'circle' ? renderShapeKey(item.shape) : nothing}</span
                    >
                    <span part="label" class="label"
                        ><slot name=${`label-${index}`}>${item.label}</slot
                        >${
                            item.inactive && !this.toggleable && this.hiddenText
                                ? html`<span class="visually-hidden"
                                      >, ${this.hiddenText}</span
                                  >`
                                : nothing
                        }</span
                    >`;
                return html`<li
                    part="item"
                    class="item"
                    ?data-inactive=${item.inactive}
                >
                    ${
                        this.toggleable
                            ? this.#button(index, item, content, current)
                            : content
                    }
                </li>`;
            })}
        </ul>`;
    }

    #button(
        index: number,
        item: LegendItem,
        content: TemplateResult,
        current: number,
    ) {
        return html`<button
            part="toggle"
            class="toggle"
            type="button"
            tabindex=${index === current ? 0 : -1}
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
