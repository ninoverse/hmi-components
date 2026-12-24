import { html, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type CategoryData,
    type CategorySeries,
    type CategoryValue,
    ChartFormat,
    type ChartPoint,
    categoryData,
    categorySummary,
    chartStyles,
    counted,
    everyValue,
    extent,
    inBox,
    isValue,
} from '../shared/chart.js';
import {
    type ChartPointFocusDetail,
    type ChartTable,
    HmiDataChart,
    sizedChartStyles,
} from '../shared/sized-chart.js';
import { styles } from './heatmap.styles.js';

/** One row of a heatmap. */
export type HeatmapSeries = CategorySeries;

/** A value of a heatmap with its column. */
export type HeatmapValue = CategoryValue;

// Room for the row labels on the left, and for the column labels below, in px.
const Y_AXIS = 64;
const X_AXIS = 24;

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type HeatmapPointFocusDetail = ChartPointFocusDetail;

/**
 * Matrix heatmap: a grid of cells whose intensity maps to each value, with
 * optional row and column labels. A pure SVG, with no dependencies. With no
 * `series`, or only empty ones, nothing is rendered.
 *
 * Each row is a series, named by its `label`, and the columns are `labels`. A
 * row's `data` is one value per column, in the order of `labels`, or a list of
 * `{ label, value }`, each placed in its column: the columns are then `labels`
 * followed by any the values name that `labels` doesn't.
 *
 * The intensity is the cell colour's opacity, from faint at the lowest value to
 * solid at the highest; `min` and `max` fix the ends of that scale, which is
 * otherwise the data's extent, and a value past them is as faint or as solid as
 * the end it passes. A value that is `null`, `NaN` or missing leaves its cell
 * empty. `show-values` writes the values in the page's language, or `locale`,
 * with `value-format`. `color` is any CSS colour, including a token such
 * as `var(--primary)`, and a row's own `color` takes its place for that row.
 *
 * Without `width` it fills the width of its box and follows it: the cells
 * shrink to fit the columns in, up to `cell-size`, and the height follows from
 * the cells, so `height` and `aspect` don't apply. With `fit-height` the cells
 * also fit the rows into the height the page gives it. Without `label`, the
 * chart names itself by its rows and columns, such as “Heatmap, 3 rows, Mon to
 * Fri”.
 *
 * The chart draws every cell, since leaving one out would change what the
 * grid shows, and an SVG does it comfortably up to about 2,000 cells: past
 * that, merge rows or columns where the data is, such as days into weeks with
 * `aggregate()` from `@ninoverse/hmi-components/wc/chart-data` and its `sum` or
 * `mean` method, and pass the chart what it returns.
 *
 * To assistive technology the chart is a figure, named as above and described
 * by `description`, that holds a table of its data, laid out as the cells
 * are, in place of the drawing. `show-table` shows the table under the chart
 * too.
 *
 * A reader explores the chart a point at a time. It is one tab stop: the arrow
 * keys move along a row and from one row to the next, Home and End go to the
 * ends, and Escape puts the tooltip away. The pointer shows the point it is on.
 * That point is ringed, its values show in the chart's own tooltip, a key's
 * move is read out, and `hmi-point-focus` fires.
 *
 * @tag hmi-heatmap
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart axis-label - A row or column label.
 * @csspart cell - One cell.
 * @csspart value - One cell's value, present with `show-values`.
 *
 * @example
 * const map = document.querySelector('hmi-heatmap');
 * map.labels = ['Mon', 'Tue'];
 * map.series = [{ label: 'Morning', data: [4, 8] }, { label: 'Evening', data: [14, 18] }];
 */
@customElement('hmi-heatmap')
export class HmiHeatmap extends HmiDataChart {
    static override styles = [
        baseStyles,
        chartStyles,
        sizedChartStyles,
        styles,
    ];

    /** The rows, from the top down. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor series: HeatmapSeries[] = [];

    /** The columns, in order. A property only: there is no attribute. Optional where the values carry their own. @default [] */
    @property({ type: Array, attribute: false }) accessor labels: string[] = [];

    /** The cell colour: any CSS colour, including a token. Its opacity carries the intensity. @default 'var(--primary)' */
    @property() accessor color = 'var(--primary)';

    /** The value at the faintest cell. Defaults to the smallest value. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The value at the solid cell. Defaults to the largest value. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The largest edge of a cell in px: a narrower box makes the cells smaller. @default 40 */
    @property({ type: Number, attribute: 'cell-size' }) accessor cellSize = 40;

    /** The gap between cells in px. @default 4 */
    @property({ type: Number }) accessor gap = 4;

    /** Prints each cell's value at its centre. */
    @property({ type: Boolean, attribute: 'show-values' }) accessor showValues =
        false;

    /** The language the values are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** The room the labels take, and the edge of a cell, at `width`, and in `height` with `fit-height`. */
    #layout(data: CategoryData, width: number, height?: number) {
        const { gap } = this;
        const rows = this.series.length;
        const cols = Math.max(1, data.count);
        const left = this.series.some((s) => s.label) ? Y_AXIS : 0;
        const bottom = data.labels.some(Boolean) ? X_AXIS : 0;
        let cell = Math.min(this.cellSize, (width - left + gap) / cols - gap);
        if (height !== undefined && rows > 0) {
            cell = Math.min(cell, (height - bottom + gap) / rows - gap);
        }
        cell = Math.max(0, cell);
        return {
            left,
            bottom,
            cell,
            height: Math.max(0, rows * (cell + gap) - gap) + bottom,
        };
    }

    protected override contentHeight(width: number): number {
        return this.#layout(categoryData(this.series, this.labels), width)
            .height;
    }

    protected override chartName(): string {
        const data = categoryData(this.series, this.labels);
        const columns = data.labels.some(Boolean)
            ? categorySummary(data.labels, data.count)
            : counted(data.count, 'column', 'columns');
        return `Heatmap, ${counted(this.series.length, 'row', 'rows')}, ${columns}`;
    }

    /** The table is laid out as the heatmap is: a row per series and a column per category. */
    protected override dataTable(): ChartTable | undefined {
        const data = categoryData(this.series, this.labels);
        if (data.empty) return undefined;
        const columns = Array.from(
            { length: data.count },
            (_, c) => data.labels[c] || String(c + 1),
        );
        return {
            columns,
            rows: this.series.map((s, r) => ({
                label: s.label || String(r + 1),
                cells: columns.map((_, c) => {
                    const v = data.values[r]?.[c];
                    return isValue(v) ? this.#format.format(v) : '';
                }),
            })),
        };
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const { gap } = this;
        const data = categoryData(this.series, this.labels);
        const rows = this.series.length;
        if (data.empty) return nothing;
        const { left, cell } = this.#layout(
            data,
            width,
            this.fitHeight ? height : undefined,
        );
        const [dataLo, dataHi] = extent(everyValue(data.values));
        const lo = this.min ?? dataLo;
        const hi = this.max ?? dataHi;
        const span = hi - lo || 1;
        const step = cell + gap;
        // A lane per row, a point per cell with a value.
        const lanes: ChartPoint[][] = data.values.map((row, r) => {
            const s = this.series[r];
            return row.flatMap((v, c) => {
                if (!isValue(v)) return [];
                const x = left + c * step;
                const y = r * step;
                return [
                    {
                        series: r,
                        index: c,
                        value: v,
                        x: x + cell / 2,
                        y,
                        mark: { rect: [x, y, cell, cell] as const },
                        hit: inBox(x, y, cell, cell),
                        heading: data.labels[c] || String(c + 1),
                        rows: [
                            {
                                label: s?.label || String(r + 1),
                                value: this.#format.format(v),
                                color: s?.color ?? this.color,
                            },
                        ],
                    },
                ];
            });
        });
        return html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            ${
                left > 0
                    ? this.series.map(
                          (s, r) =>
                              svg`<text
                                  part="axis-label"
                                  class="axis-label"
                                  x=${left - 8}
                                  y=${r * step + cell / 2}
                                  text-anchor="end"
                                  dominant-baseline="middle"
                              >${s.label}</text>`,
                      )
                    : nothing
            }
            ${data.labels.map(
                (text, c) =>
                    svg`<text
                        part="axis-label"
                        class="axis-label"
                        x=${left + c * step + cell / 2}
                        y=${rows * step - gap + 16}
                        text-anchor="middle"
                    >${text}</text>`,
            )}
            ${data.values.map((row, r) => {
                const color = this.series[r]?.color ?? this.color;
                return row.map((v, c) =>
                    !isValue(v)
                        ? nothing
                        : svg`<rect
                            part="cell"
                            class="cell"
                            x=${left + c * step}
                            y=${r * step}
                            width=${cell}
                            height=${cell}
                            rx="4"
                            fill-opacity=${0.12 + 0.88 * Math.min(1, Math.max(0, (v - lo) / span))}
                            style=${styleMap({ fill: color })}
                        />
                        ${
                            this.showValues
                                ? svg`<text
                                      part="value"
                                      class="value"
                                      x=${left + c * step + cell / 2}
                                      y=${r * step + cell / 2}
                                      text-anchor="middle"
                                      dominant-baseline="middle"
                                  >${this.#format.format(v)}</text>`
                                : nothing
                        }`,
                );
            })}
            ${this.explore(lanes)}
        </svg>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-heatmap': HmiHeatmap;
    }
}
