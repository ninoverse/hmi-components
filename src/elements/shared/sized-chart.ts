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
import { ifDefined } from 'lit/directives/if-defined.js';
import { type StyleMapDirective, styleMap } from 'lit/directives/style-map.js';
import type { HmiChartTooltip } from '../chart-tooltip/chart-tooltip.js';
import '../chart-tooltip/chart-tooltip.js';
import '../legend/legend.js';
import type { LegendChangeDetail, LegendItem } from '../legend/legend.js';
import type { ChartPoint } from './chart.js';
import { chartColours, pointAt } from './chart.js';
import { supportsPopover } from './dom.js';
import { emit } from './events.js';
import { shapePath } from './point-shape.js';
import { type PlacementSide, placement } from './positioning.js';
import { visuallyHiddenStyles } from './visually-hidden.styles.js';

/** A chart's drawn size, in px. */
export interface ChartSize {
    width: number;
    height: number;
}

/**
 * A chart's data as a table, for assistive technology and `show-table`: the
 * column headers, and a row per category, each with its header and its cells,
 * the values already written.
 */
export interface ChartTable {
    /** The column headers, such as the series' names. None for a single column of values. */
    columns: readonly string[];
    /** The rows: a header, such as the category, and a cell per column, empty for a gap. */
    rows: readonly { label: string; cells: readonly string[] }[];
}

/** A chart that is one value on a scale, read as a meter. */
export interface ChartMeter {
    /** The value, inside `min` to `max`. */
    value: number;
    min: number;
    max: number;
    /** The value as it is read, such as “270, target 250”. */
    text: string;
    /** The id of the node that names the meter, in place of `label` and the chart's own name. */
    labelledBy?: string | undefined;
    /** The id of a node that describes the meter, after `description`, such as a caption it shows: a meter's content isn't read out. */
    describedBy?: string | undefined;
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
 * To assistive technology the chart is a figure, named by `label` or by
 * `chartName()`, described by `description`, and holding the table of its
 * data that `dataTable()` gives, while the drawing is hidden from it. A chart
 * that is one value on a scale is a meter instead, from `meter()`.
 *
 * A subclass draws in `renderChart()`: its `<svg part="base">`, styled with
 * `frameStyle` and `aria-hidden`, and any HTML over it, placed against the
 * drawing's box.
 */
export class HmiSizedChart extends LitElement {
    /** The size drawn before the box is measured, and the height when `height` is not a number, unless the chart's {@link fallbackSize} reckons them otherwise. */
    static defaultSize: ChartSize = { width: 520, height: 260 };

    /** The `aspect` a chart has by default, such as 1 for a round chart. */
    static defaultAspect: number | undefined = undefined;

    /** The width in px. Unset, the chart fills the width of its box, and follows it. */
    @property({ type: Number }) accessor width: number | undefined;

    /** The height in px. Ignored with `aspect`, and where `fit-height` takes the page's height. @default 260, or the chart's own: 6 base for `hmi-bullet-chart`'s track, with 2 for its scale, 2 for its band names and 2.25 for a caption above it, 64px at the default 8px, 280 for `hmi-funnel-chart`, taller with many stages, or 25 base when horizontal, 200px at the default 8px, 2.5 base for `hmi-sparkline`, 20px at the default 8px */
    @property({ type: Number }) accessor height: number = (
        this.constructor as typeof HmiSizedChart
    ).defaultSize.height;

    /** The width divided by the height: the height follows the width. Ignored where `fit-height` takes the page's height. @default unset, or the chart's own: 1 for `hmi-donut-chart` and `hmi-radar-chart`, 1.6 for `hmi-gauge` */
    @property({ type: Number }) accessor aspect: number | undefined = (
        this.constructor as typeof HmiSizedChart
    ).defaultAspect;

    /** Take the height from the box the page gives the chart, such as `flex: 1`, a grid row or `height: 100%`. Where the page sets none, the chart keeps the height it would have without it. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'fit-height' })
    accessor fitHeight = false;

    /** The accessible name of the chart, and the caption of its data table. Without it, the chart names itself by its kind, and by what its data covers where it has a table, such as “Line chart, 2 series, Jan to Jun”, in English: a page in another language sets its own. @default '' */
    @property() accessor label = '';

    /** A longer description of the chart for assistive technology, such as what its data shows. @default '' */
    @property() accessor description = '';

    /** The host's content box, as last measured; 0 until then. */
    @state() private accessor measured: ChartSize = { width: 0, height: 0 };

    #observer: ResizeObserver | undefined;

    /** `--_base` on the host, in px, as last read on the page; 8 until then, as on the server. */
    #base = 8;

    #baseRead = false;

    /**
     * The size of the base, `--hmi-base`, in px, once the chart is on the
     * page; 8 before, as on the server. A chart reckons how wide its text is
     * from it.
     */
    protected get base(): number {
        return this.#base;
    }

    /** Reads the base again, and draws again if it changed. */
    #readBase(): void {
        const base = Number.parseFloat(
            getComputedStyle(this).getPropertyValue('--_base'),
        );
        if (!(base > 0) || base === this.#base) return;
        this.#base = base;
        void this.updateComplete.then(() => this.requestUpdate());
    }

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
     * Where `x` across the drawing falls, for the `left` of an HTML box
     * placed over it against the host: in px with `width`, since the drawing
     * then keeps its width in a wider host, from the drawing's left edge,
     * which right to left is the far side of the frame; else as a share of
     * the host, which the drawing spans even before measuring.
     */
    protected overlayX(x: number): string {
        if (isPositive(this.width))
            return `calc(var(--_overlay-start, 0px) + ${x}px)`;
        return this.overlayLength(x);
    }

    /** A length across the drawing, such as an HTML box's width over it: in px with `width`, else as a share of the host. */
    protected overlayLength(length: number): string {
        if (isPositive(this.width)) return `${length}px`;
        return `${(length / (this.drawnSize.width || 1)) * 100}%`;
    }

    /** The name the chart gives itself without `label`, such as “Line chart, 2 series, Jan to Jun”. */
    protected chartName(): string {
        return '';
    }

    /** What describes the chart to assistive technology: `description`, or one the chart writes itself where the page sets none. */
    protected chartDescription(): string {
        return this.description;
    }

    /** The size drawn where `width` or `height` is unset, before the box is measured: the class's `defaultSize`, or one the chart reckons from the base. */
    protected get fallbackSize(): ChartSize {
        return (this.constructor as typeof HmiSizedChart).defaultSize;
    }

    /** The chart's data as a table, or `undefined` for a chart without one. */
    protected dataTable(): ChartTable | undefined {
        return undefined;
    }

    /** Whether the table shows under the chart; else only assistive technology reads it. */
    protected get tableShown(): boolean {
        return false;
    }

    /** The chart's value as a meter, for a chart that is one value on a scale; else `undefined`, and the chart is a figure. */
    protected meter(): ChartMeter | undefined {
        return undefined;
    }

    /** The height the chart's data needs at `width`, for a chart whose height follows from its data; `undefined` for the rest. */
    protected contentHeight(_width: number): number | undefined {
        return undefined;
    }

    /** The chart's drawing: its `<svg part="base">`, or nothing to draw. */
    protected renderChart(): unknown {
        return nothing;
    }

    /** The figure's `tabindex`, once the chart has drawn: a chart a reader can explore is one tab stop. */
    protected figureTabIndex(): number | undefined {
        return undefined;
    }

    /** HTML over the drawing, once the chart has drawn, such as its tooltip. */
    protected renderOverlay(): unknown {
        return nothing;
    }

    /** What follows the drawing in the figure, before the table, such as a legend. */
    protected renderAfterDrawing(): unknown {
        return nothing;
    }

    override render() {
        const meter = this.meter();
        const labelledBy = meter?.labelledBy;
        const name = labelledBy ? undefined : this.label || this.chartName();
        const description = this.chartDescription();
        const described =
            [description ? 'description' : '', meter?.describedBy ?? '']
                .filter(Boolean)
                .join(' ') || undefined;
        // Drawn first: what the chart drew decides what goes around it.
        const drawing = this.renderChart();
        // With fit-height the drawing doesn't size the host: where the page
        // sets no height, this is as tall as the chart would be without it.
        return html`<div
            class="figure"
            tabindex=${ifDefined(this.figureTabIndex())}
            role=${meter ? 'meter' : 'figure'}
            aria-label=${ifDefined(name || undefined)}
            aria-labelledby=${ifDefined(labelledBy)}
            aria-describedby=${ifDefined(described)}
            aria-valuenow=${ifDefined(meter?.value)}
            aria-valuemin=${ifDefined(meter?.min)}
            aria-valuemax=${ifDefined(meter?.max)}
            aria-valuetext=${ifDefined(meter?.text)}
        >
            <div
                class="frame"
                style=${styleMap(isPositive(this.width) ? { '--_drawn-width': `${this.width}px` } : {})}
            >${drawing}${this.renderOverlay()}${
                this.fitHeight
                    ? html`<div
                          class="fit-height"
                          style=${styleMap({
                              height: `${this.#unfittedSize().height}px`,
                          })}
                      ></div>`
                    : nothing
            }</div>${this.renderAfterDrawing()}${
                description
                    ? html`<p id="description" hidden>${description}</p>`
                    : nothing
            }${meter ? nothing : this.#renderTable(name ?? '')}
        </div>`;
    }

    /** The data table, under the chart with `tableShown`, else hidden from sight. */
    #renderTable(caption: string): unknown {
        const table = this.dataTable();
        if (!table) return nothing;
        return html`<div class=${this.tableShown ? 'data' : 'visually-hidden'}>
            <table part="table">
                <caption>${caption}</caption>
                ${
                    table.columns.length > 0
                        ? html`<thead>
                              <tr>
                                  <td></td>
                                  ${table.columns.map((c) => html`<th scope="col">${c}</th>`)}
                              </tr>
                          </thead>`
                        : nothing
                }
                <tbody>
                    ${table.rows.map(
                        (row) =>
                            html`<tr>
                                <th scope="row">${row.label}</th>
                                ${row.cells.map((c) => html`<td>${c}</td>`)}
                            </tr>`,
                    )}
                </tbody>
            </table>
        </div>`;
    }

    /** The size without `fit-height`, and whether `aspect` set its height. */
    #unfittedSize(): ChartSize & { byAspect: boolean } {
        const defaultSize = this.fallbackSize;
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
        // Once on the page, the base is read: the server can't.
        if (!this.#baseRead) {
            this.#baseRead = true;
            this.#readBase();
        }
        // The first update renders the frame to observe.
        this.#observe();
    }

    /**
     * Observe the drawing's frame while the width or the height comes from the
     * host's box: it is as wide as the host's content, and with `fit-height`
     * as tall as the host leaves it, less a table shown under it. A frame the
     * server rendered is there before the first update.
     */
    #observe(): void {
        const frame = this.renderRoot?.querySelector?.('.frame');
        const needed =
            this.isConnected &&
            frame != null &&
            (!isPositive(this.width) || this.fitHeight);
        if (needed && !this.#observer) {
            this.#observer = new ResizeObserver(([entry]) => {
                if (entry) this.#measure(entry.contentRect);
            });
            this.#observer.observe(frame);
        } else if (!needed && this.#observer) {
            this.#observer.disconnect();
            this.#observer = undefined;
        }
    }

    #measure({ width, height }: DOMRectReadOnly): void {
        if (this.hasUpdated) this.#readBase();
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

/** Detail of `hmi-point-focus`: the point the reader is now at. */
export interface ChartPointFocusDetail {
    /** The series, or the item, as an index. */
    series: number;
    /** The point's place in its series: its category, or its place in the data. */
    index: number;
    value: number;
}

/** Detail of `hmi-hidden-series-change`: the series now hidden, by index. */
export interface ChartHiddenSeriesChangeDetail {
    hiddenSeries: number[];
}

/** The point a reader is at, by its series and its place. */
interface At {
    series: number;
    index: number;
}

/**
 * A chart drawn from data, such as a line chart or a donut: with `show-table`
 * the table of its data, which assistive technology reads in any case, shows
 * under the drawing too.
 *
 * A chart whose `renderChart()` calls `explore()` with its points can be
 * explored. It is one tab stop: the arrow keys move along a series and from one
 * series to the next, Home and End to a series' ends, and Escape puts the
 * tooltip away. The pointer is at the point it is on, and a finger dragged
 * sideways along the drawing goes from point to point, while up and down
 * still scroll the page. The point a reader is at is ringed, its values show
 * in the chart's own `hmi-chart-tooltip`, a key's move is read out, and
 * `hmi-point-focus` fires. The tooltip is a manual popover, in the top layer,
 * so no box around the chart cuts it off: above the ringed mark, or below the
 * whole mark when there is more room there, inside the window.
 */
export class HmiDataChart extends HmiSizedChart {
    /** Show the table of the chart's data under the drawing, for anyone who prefers the numbers. Without it, only assistive technology reads the table. @default false */
    @property({ type: Boolean, attribute: 'show-table' }) accessor showTable =
        false;

    /** The point the reader is at, by keyboard or pointer. */
    @state() private accessor at: At | undefined;

    /** The series, or the item, of the point the reader is at, by keyboard or pointer, as an index; `undefined` where they are at none. */
    protected get readerSeries(): number | undefined {
        return this.at?.series;
    }

    /** What a key's move to a point reads out. */
    @state() private accessor said = '';

    /** The points the last drawing gave `explore()`, a lane per series. */
    #lanes: ChartPoint[][] = [];

    /** Where the keyboard last was, to start from on the next focus. */
    #last: At | undefined;

    /** The place Up and Down keep to: where the reader last moved along a series, so a series without a point there doesn't lose it. */
    #column: number | undefined;

    #document: AbortController | undefined;

    constructor() {
        super();
        if (isServer) return;
        this.addEventListener('keydown', this.#onKey);
        this.addEventListener('focusin', this.#onFocus);
        this.addEventListener('focusout', this.#onBlur);
        this.addEventListener('pointermove', this.#onPointer);
        this.addEventListener('pointerdown', this.#onPointer);
        this.addEventListener('pointerleave', this.#onLeave);
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#document = new AbortController();
        // A press outside puts away what a touch showed.
        document.addEventListener(
            'pointerdown',
            (e) => {
                if (!e.composedPath().includes(this)) this.at = undefined;
            },
            { signal: this.#document.signal },
        );
        // The tooltip is fixed in the top layer: it follows its mark.
        const follow = () => {
            if (this.at) void this.#placeTooltip();
        };
        window.addEventListener('scroll', follow, {
            capture: true,
            passive: true,
            signal: this.#document.signal,
        });
        window.addEventListener('resize', follow, {
            signal: this.#document.signal,
        });
    }

    override disconnectedCallback(): void {
        this.#document?.abort();
        this.#document = undefined;
        super.disconnectedCallback();
    }

    protected override get tableShown(): boolean {
        return this.showTable;
    }

    override render() {
        // A drawing that doesn't call explore() has nothing to explore.
        this.#lanes = [];
        return super.render();
    }

    /**
     * Records the points a reader can explore, a lane per series, each in the
     * order the arrow keys move along it, and gives the ring for the point the
     * reader is at, to draw last in the `<svg>`.
     */
    protected explore(lanes: ChartPoint[][]): unknown {
        this.#lanes = lanes.filter((lane) => lane.length > 0);
        const point = this.#point(this.at);
        if (!point) return nothing;
        const { mark } = point;
        if ('circle' in mark) {
            return svg`<g class="active" aria-hidden="true">
                ${
                    mark.shape && mark.shape !== 'circle'
                        ? svg`<path class="active-dot" d=${shapePath(mark.shape, point.x, point.y, mark.circle)} style=${styleMap({ fill: mark.color })} />`
                        : svg`<circle class="active-dot" cx=${point.x} cy=${point.y} r=${mark.circle} style=${styleMap({ fill: mark.color })} />`
                }
                <circle class="active-ring" cx=${point.x} cy=${point.y} r=${mark.circle + 4} />
            </g>`;
        }
        const shape =
            'rect' in mark
                ? svg`<rect x=${mark.rect[0] - 2} y=${mark.rect[1] - 2} width=${mark.rect[2] + 4} height=${mark.rect[3] + 4} rx="3" />`
                : svg`<path d=${mark.path} />`;
        return svg`<g class="active" aria-hidden="true">
            <g class="active-halo">${shape}</g>
            <g class="active-ring">${shape}</g>
        </g>`;
    }

    protected override figureTabIndex(): number | undefined {
        return this.#lanes.length > 0 ? 0 : undefined;
    }

    protected override renderOverlay(): unknown {
        const point = this.#point(this.at);
        return html`${
            point
                ? html`<hmi-chart-tooltip
                      part="tooltip"
                      class="tooltip"
                      popover="manual"
                      aria-hidden="true"
                      .heading=${point.heading}
                      .items=${point.rows}
                  ></hmi-chart-tooltip>`
                : nothing
        }<div class="visually-hidden" aria-live="polite">${this.said}</div>`;
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        void this.#placeTooltip();
    }

    /** The side of the ringed mark its tooltip goes on, the opposite one where it has more room: above by default. */
    protected get tooltipSide(): PlacementSide {
        return 'top';
    }

    /**
     * Shows the tooltip in the top layer and places it against the ring round
     * the mark the reader is on: the dot, or the whole bar, cell or slice.
     * On its `tooltipSide`, centred, or the opposite side when there is more
     * room there, and slid along to stay inside the window, so it never covers
     * the mark it describes.
     */
    async #placeTooltip(): Promise<void> {
        const tip = this.renderRoot.querySelector<HmiChartTooltip>('.tooltip');
        if (!tip) return;
        if (supportsPopover() && !tip.matches(':popover-open'))
            tip.showPopover();
        await tip.updateComplete;
        const ring = this.renderRoot.querySelector('.active');
        if (!tip.isConnected || !ring) return;
        const base =
            Number.parseFloat(
                getComputedStyle(this).getPropertyValue('--_base'),
            ) || 8;
        const root = document.documentElement;
        const at = placement({
            anchor: ring.getBoundingClientRect(),
            panel: { width: tip.offsetWidth, height: tip.offsetHeight },
            viewport: { width: root.clientWidth, height: root.clientHeight },
            side: this.tooltipSide,
            align: 'center',
            offset: base,
        });
        tip.style.top = at.top;
        tip.style.right = at.right;
        tip.style.bottom = at.bottom;
        tip.style.left = at.left;
    }

    #point(at: At | undefined): ChartPoint | undefined {
        if (!at) return undefined;
        for (const lane of this.#lanes) {
            for (const point of lane) {
                if (point.series === at.series && point.index === at.index)
                    return point;
            }
        }
        return undefined;
    }

    /** The lane and the place in it of the point at `at`. */
    #place(at: At | undefined): [number, number] | undefined {
        if (!at) return undefined;
        for (const [l, lane] of this.#lanes.entries()) {
            const i = lane.findIndex(
                (p) => p.series === at.series && p.index === at.index,
            );
            if (i >= 0) return [l, i];
        }
        return undefined;
    }

    /** Moves the reader to `point`: rings it, shows its tooltip, reads it out after a key, and says so. A move across series keeps the place Up and Down keep to. */
    #go(point: ChartPoint, byKey: boolean, across = false): void {
        const same =
            this.at?.series === point.series && this.at?.index === point.index;
        const at = { series: point.series, index: point.index };
        this.at = at;
        if (!across) this.#column = point.index;
        if (byKey) {
            this.#last = at;
            // The series the reader is on first, so a move across series
            // reads something new.
            const [own, ...others] = point.rows;
            const rest = (rows: typeof others) =>
                rows.map((r) => (r.label ? `${r.label} ${r.value}` : r.value));
            this.said =
                own?.current && own.label
                    ? [
                          `${own.label}, ${point.heading}: ${own.value}`,
                          ...rest(others),
                      ].join(', ')
                    : `${point.heading}: ${rest(point.rows).join(', ')}`;
        }
        if (same) return;
        emit<ChartPointFocusDetail>(this, 'hmi-point-focus', {
            series: point.series,
            index: point.index,
            value: point.value,
        });
    }

    #fromFigure(e: Event): boolean {
        return (
            (e.composedPath()[0] as Element | undefined)?.classList?.contains(
                'figure',
            ) === true
        );
    }

    #onFocus = (e: FocusEvent): void => {
        if (!this.#fromFigure(e) || this.#lanes.length === 0) return;
        const point =
            this.#point(this.at) ??
            this.#point(this.#last) ??
            this.#lanes[0]?.[0];
        if (point) this.#go(point, true);
    };

    #onBlur = (e: FocusEvent): void => {
        if (!this.#fromFigure(e)) return;
        this.at = undefined;
        // Read out afresh on the next focus.
        this.said = '';
    };

    /**
     * Whether the categories run down the drawing, as in a horizontal bar
     * chart: Up and Down then move along a series, and Left and Right across
     * the series, following the drawing.
     */
    protected get categoriesDown(): boolean {
        return false;
    }

    /** Whether the points run from right to left: Left then moves on along a series, and Right back, following the drawing. */
    protected get runsLeft(): boolean {
        return false;
    }

    /** The arrow keys mirrored, for a chart whose points run from right to left. */
    static readonly #mirrored: Record<string, string> = {
        ArrowRight: 'ArrowLeft',
        ArrowLeft: 'ArrowRight',
    };

    /** The arrow keys turned a quarter, for a chart whose categories run down. */
    static readonly #turned: Record<string, string> = {
        ArrowDown: 'ArrowRight',
        ArrowUp: 'ArrowLeft',
        ArrowRight: 'ArrowDown',
        ArrowLeft: 'ArrowUp',
    };

    #onKey = (e: KeyboardEvent): void => {
        if (!this.#fromFigure(e) || this.#lanes.length === 0) return;
        const lanes = this.#lanes;
        const [l, i] = this.#place(this.at ?? this.#last) ?? [0, 0];
        const lane = lanes[l] ?? [];
        const single = lanes.length === 1;
        let target: ChartPoint | undefined;
        let across = false;
        const keys = this.categoriesDown
            ? HmiDataChart.#turned
            : this.runsLeft
              ? HmiDataChart.#mirrored
              : {};
        const key = keys[e.key] ?? e.key;
        switch (key) {
            case 'ArrowRight':
                target = lane[Math.min(i + 1, lane.length - 1)];
                break;
            case 'ArrowLeft':
                target = lane[Math.max(i - 1, 0)];
                break;
            case 'ArrowDown':
                across = !single;
                target = single
                    ? lane[Math.min(i + 1, lane.length - 1)]
                    : this.#across(
                          lane[i],
                          lanes[Math.min(l + 1, lanes.length - 1)],
                      );
                break;
            case 'ArrowUp':
                across = !single;
                target = single
                    ? lane[Math.max(i - 1, 0)]
                    : this.#across(lane[i], lanes[Math.max(l - 1, 0)]);
                break;
            case 'Home':
                target = lane[0];
                break;
            case 'End':
                target = lane[lane.length - 1];
                break;
            case 'Escape':
                if (!this.at) return;
                this.at = undefined;
                e.preventDefault();
                return;
            default:
                return;
        }
        e.preventDefault();
        if (target) this.#go(target, true, across);
    };

    /**
     * Whether a point's `index` is its place across the series, as a
     * category is: Up and Down then go to the same place in the next series.
     * Where it isn't, as in a scatter plot, they go to the nearest point.
     */
    protected get placesAcross(): boolean {
        return true;
    }

    /** The point of `lane` across from `from`: at the place Up and Down keep to, else the nearest across, or the nearest on screen where places don't line up. */
    #across(
        from: ChartPoint | undefined,
        lane: ChartPoint[] | undefined,
    ): ChartPoint | undefined {
        if (!from || !lane) return from;
        if (!this.placesAcross) {
            let nearest = lane[0];
            let distance = Number.POSITIVE_INFINITY;
            for (const p of lane) {
                const d = Math.hypot(p.x - from.x, p.y - from.y);
                if (d < distance) {
                    nearest = p;
                    distance = d;
                }
            }
            return nearest;
        }
        const place = this.#column ?? from.index;
        const same = lane.find((p) => p.index === place);
        if (same) return same;
        // The nearest to where that place is drawn in any series, else to
        // where `from` is.
        const x =
            this.#lanes.flat().find((p) => p.index === place)?.x ?? from.x;
        let best = lane[0];
        for (const p of lane) {
            if (Math.abs(p.x - x) < Math.abs((best?.x ?? 0) - x)) best = p;
        }
        return best;
    }

    #onPointer = (e: PointerEvent): void => {
        const svgEl =
            this.renderRoot.querySelector<SVGSVGElement>('svg[part~="base"]');
        const matrix = svgEl?.getScreenCTM();
        if (!svgEl || !matrix || !e.composedPath().includes(svgEl)) {
            if (e.type === 'pointermove' && e.pointerType !== 'touch')
                this.#leave();
            return;
        }
        const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            matrix.inverse(),
        );
        const point = pointAt(this.#lanes, x, y);
        if (point) this.#go(point, false);
        else if (e.pointerType !== 'touch') this.#leave();
    };

    #onLeave = (e: PointerEvent): void => {
        if (e.pointerType !== 'touch') this.#leave();
    };

    /** The pointer left: what it showed goes, unless the keyboard is on the chart. */
    #leave(): void {
        const focused = this.renderRoot.querySelector('.figure:focus');
        this.at = focused ? this.#last : undefined;
    }
}

/**
 * A chart of several series or items, such as a line chart or a donut, which
 * can show a legend: with `legend`, an `hmi-legend` under the drawing names
 * each, and a press on an entry hides or shows it.
 */
export class HmiSeriesChart extends HmiDataChart {
    /** Show a legend under the drawing, whose entries hide and show the series. @default false */
    @property({ type: Boolean }) accessor legend = false;

    /** The series, or the items, hidden from the drawing, by index: the legend sets it, and a hidden one stays in the data table. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor hiddenSeries: number[] = [];

    /** The legend's entries: a label, a colour and the key's shape per series or item, a square unless the chart draws a line or dots. An entry's `series` is the index it hides and shows, its place in the list where it has none. */
    protected legendItems(): (Omit<LegendItem, 'inactive'> & {
        series?: number;
    })[] {
        return [];
    }

    /** Whether the series or item at `index` is drawn. */
    protected shown(index: number): boolean {
        return !this.hiddenSeries.includes(index);
    }

    protected override renderAfterDrawing(): unknown {
        if (!this.legend) return nothing;
        // With `width`, the legend centres under the drawing, not the host.
        const width = isPositive(this.width) ? this.width : undefined;
        return html`<hmi-legend
            part="legend"
            class="legend"
            style=${styleMap(width ? { inlineSize: `${width}px`, maxInlineSize: '100%' } : {})}
            toggleable
            .items=${this.legendItems().map(({ series, ...item }, i) => ({
                ...item,
                inactive: !this.shown(series ?? i),
            }))}
            @hmi-change=${this.#onLegend}
        ></hmi-legend>`;
    }

    #onLegend = (e: CustomEvent<LegendChangeDetail>): void => {
        // The chart's own event says it: the legend's goes no further.
        e.stopPropagation();
        const { inactive } = e.detail;
        const index =
            this.legendItems()[e.detail.index]?.series ?? e.detail.index;
        const before = this.hiddenSeries;
        const next = inactive
            ? [...before.filter((i) => i !== index), index].sort(
                  (a, b) => a - b,
              )
            : before.filter((i) => i !== index);
        this.hiddenSeries = next;
        const proceed = emit<ChartHiddenSeriesChangeDetail>(
            this,
            'hmi-hidden-series-change',
            { hiddenSeries: next },
            { cancelable: true },
        );
        if (!proceed) {
            if (this.hiddenSeries === next) this.hiddenSeries = before;
            e.preventDefault();
        }
    };
}

/**
 * The layout of a sized chart: a block whose `<svg>` never widens it, so a flex
 * or grid track can shrink past the drawn width. The drawing sits in a frame,
 * which places any HTML over it, with a table shown under it. With
 * `fit-height` the drawing covers its frame and doesn't size it: the page's
 * layout sets the height, which the frame takes less the table's, and where
 * it sets none, a spacer as tall as the chart would be without `fit-height`
 * does.
 */
export const sizedChartStyles = css`
    ${chartColours}

    ${visuallyHiddenStyles}

    :host {
        display: block;
    }

    .figure,
    .frame {
        display: block;
    }

    .frame {
        position: relative;
    }

    /* Right to left, a drawing narrower than its frame sits at the frame's
       right: what is placed over it starts there. */
    .frame:dir(rtl) {
        --_overlay-start: calc(100% - var(--_drawn-width, 100%));
    }

    svg[part~='base'] {
        display: block;
        max-width: 100%;
        height: auto;
    }

    /* On a chart a reader explores, a finger dragged sideways moves from
       point to point: up and down still scroll the page, and two fingers
       still zoom it. */
    .figure[tabindex] svg[part~='base'] {
        touch-action: pan-y pinch-zoom;
    }

    :host([fit-height]) {
        min-block-size: 0;
    }

    :host([fit-height]) .figure {
        display: flex;
        flex-direction: column;
        block-size: 100%;
    }

    :host([fit-height]) .frame {
        flex: 1 1 auto;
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

    /* A manual popover: the browser's own popover box goes, and the chart
       writes its fixed insets. */
    .tooltip {
        position: fixed;
        inset: auto;
        width: max-content;
        max-width: min(calc(var(--_base) * 40), calc(100vw - 16px));
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        overflow: visible;
    }

    .active {
        pointer-events: none;
    }

    .active-dot {
        stroke: var(--_chart-surface);
        stroke-width: 2;
    }

    .active-halo {
        fill: none;
        stroke: var(--_chart-surface);
        stroke-width: 6;
    }

    .active-ring {
        fill: none;
        stroke: var(--_chart-text);
        stroke-width: 2;
    }

    .figure:focus-visible {
        outline-offset: calc(var(--_base) * 0.5);
    }

    .legend {
        margin-block-start: calc(var(--_base) * 1.5);
    }

    :host([fit-height]) .legend {
        flex: none;
    }

    .data {
        display: block;
        margin-block-start: calc(var(--_base) * 1);
    }

    table[part~='table'] {
        border-collapse: collapse;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        line-height: 1.4;
        color: var(--_chart-text);
    }

    caption {
        padding-block-end: calc(var(--_base) * 0.5);
        text-align: start;
        font-weight: 600;
    }

    th,
    td {
        padding-block: calc(var(--_base) * 0.5);
        padding-inline: calc(var(--_base) * 1);
        border-block-end: 1px solid var(--_chart-grid);
        text-align: end;
        font-variant-numeric: tabular-nums;
    }

    th {
        font-weight: 600;
        color: var(--_chart-text-muted);
    }

    th[scope='row'] {
        text-align: start;
        font-weight: 400;
        color: var(--_chart-text);
    }
`;
