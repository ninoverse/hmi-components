import { html, isServer, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    axisCharWidth,
    type CategoryData,
    type CategorySeries,
    type CategoryValue,
    CHART_PRIMARY,
    ChartFormat,
    type ChartPoint,
    categoryData,
    categorySummary,
    chartStyles,
    counted,
    everyValue,
    extent,
    fittingLabels,
    inBox,
    isValue,
    LABEL_GAP,
    wrapLabel,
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

/** Detail of `hmi-point-focus`: the point the reader moved to. */
export type HeatmapPointFocusDetail = ChartPointFocusDetail;

/** Where the colour key goes: under the grid, or upright beside it. */
export type HeatmapLegendOrientation = 'horizontal' | 'vertical';

const CELL = 40;
const GAP = 4;
const COLOR = CHART_PRIMARY;
const COLOR_BELOW = 'var(--on-panel-chart-2, var(--chart-2, var(--tertiary)))';

/** The share of the colour in the faintest shade, in percent: faint, but there. */
const FLOOR = 18;

/** The room under the cells for the column names, and a row name's line, in units of the base. */
const COLUMN_ROOM = 3;
const LINE = 2;

/** An upright key: its gap from the grid, its strip's width and the gap to its numbers, its strip's least height, and the line “No data” takes under it, in units of the base. */
const KEY_GAP = 2;
const KEY_STRIP = 1.5;
const KEY_LABEL_GAP = 0.75;
const KEY_MIN = 8;
const KEY_NO_DATA = 2.5;

type Rgb = readonly [number, number, number];

const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number) =>
    255 *
    (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);

/** An sRGB colour in OKLab. */
function oklab([r, g, b]: Rgb): Rgb {
    const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
    const l = Math.cbrt(
        0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb,
    );
    const m = Math.cbrt(
        0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb,
    );
    const s = Math.cbrt(
        0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb,
    );
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

/** An OKLab colour in sRGB. */
function srgb([L, A, B]: Rgb): Rgb {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [
        fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    ];
}

/** `color` at `share` percent over `under`, as `color-mix(in oklab, …)` draws it. */
function mix(color: Rgb, share: number, under: Rgb): Rgb {
    const [a, b] = [oklab(color), oklab(under)];
    const t = share / 100;
    const at = (i: 0 | 1 | 2) => a[i] * t + b[i] * (1 - t);
    return srgb([at(0), at(1), at(2)]);
}

const luminance = (rgb: Rgb) => {
    const [r, g, b] = rgb;
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

/** The contrast of two colours, from 1 to 21. */
const contrast = (a: Rgb, b: Rgb) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
        number,
        number,
    ];
    return (hi + 0.05) / (lo + 0.05);
};

let paint: CanvasRenderingContext2D | null | undefined;

/** A CSS colour as the page computes it, in sRGB, through a canvas that writes any colour the browser knows as pixels. */
function readRgb(computed: string): Rgb | undefined {
    if (!computed) return undefined;
    if (paint === undefined) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        paint = canvas.getContext('2d', { willReadFrequently: true });
    }
    if (!paint) return undefined;
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = '#000';
    paint.fillStyle = computed;
    paint.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = paint.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
}

/** What a cell draws with: its colour's CSS and where it sits on the scale, from 0 at the faintest to 1. */
interface Shade {
    color: string;
    t: number;
    /** The pivot itself, drawn in the surface colour. */
    pivot: boolean;
}

/** The layout of the grid at a width, and a height with `fit-height`. */
interface Layout {
    /** The room the row names take, at the start of the line. */
    left: number;
    /** The room under the cells for the column names. */
    bottom: number;
    cell: number;
    gap: number;
    height: number;
    /** The characters a row name has. */
    chars: number;
}

/**
 * Matrix heatmap: a grid of cells, each shaded by its value, with its row and
 * column names and a colour key under it. A pure SVG, with no dependencies.
 *
 * Each row is a series, named by its `label`, and the columns are `labels`. A
 * row's `data` is one value per column, in the order of `labels`, or a list of
 * `{ label, value }`, each placed in its column: the columns are then `labels`
 * followed by any the values name that `labels` doesn't.
 *
 * A cell's shade is solid: `color` mixed into the page's `--surface`, or the
 * surface of an ink or accent card around it, from a
 * faint tint at the lowest value to the full colour at the highest, in even
 * steps in OKLab, so it is the same over any background. `min` and `max` fix
 * the ends of the scale, which is otherwise the data's extent, the two swapped
 * where `min` is the larger, and a value past them is as faint or as full as
 * the end it passes. When every value is the same, every cell takes the middle
 * shade. `color` is any CSS colour, including a token such as
 * `var(--primary)`, and a row's own `color` takes its place for that row.
 *
 * With `pivot`, such as `pivot="0"` for gains and losses, the scale diverges:
 * values above it shade towards `color`, values below towards `color-below`,
 * the farther the stronger, and the pivot itself is the plain surface, ringed.
 * Without `min` and `max`, the two sides reach as far from the pivot as the
 * data does on its farther side, so equal distances shade alike.
 *
 * A value that is `null`, `NaN` or missing leaves its cell empty, a dashed
 * outline, so it can't be taken for a low value. `show-values` writes each
 * value in its cell, in the page's language, or `locale`, with
 * `value-format`; a long one in the language's compact form, such as “3.4B”,
 * and one that still doesn't fit its cell is left to the tooltip and the
 * table. Each number takes the text colour or the surface's, `--on-surface`
 * or `--surface`, or a card's, whichever reads better on its own cell: the chart reads its
 * colours once it is on the page, and again when the page's theme or colour
 * scheme changes on `<html>`; on the server, it goes by the shade's strength.
 *
 * Under the grid, a colour key shows the scale from its lowest shade to its
 * highest, its ends numbered as the cells are, the pivot too, with “No data”
 * when a cell is empty; assistive technology reads it as “Scale: 4 to 24”.
 * `legend-orientation="vertical"` stands it upright beside the last column,
 * its highest end at the top, the cells shrinking to leave it room, and
 * `no-legend` hides it.
 *
 * Without `width` it fills the width of its box and follows it: the cells
 * shrink to fit the columns in, up to `cell-size`, and the height follows from
 * the cells, so `height` and `aspect` don't apply. With `fit-height` the cells
 * also fit the rows into the height the page gives it. The gap is at most half
 * a cell. The row names take what the longest needs, up to a third of the
 * width, a longer one cut with “…”, and the column names show only where they
 * fit, the first kept: every name is in the tooltip and the table. Right to
 * left, the grid mirrors: the row names on the right, the first column next
 * to them, and the arrow keys follow the drawing. Without `label`, the chart
 * names itself by its rows and columns, such as “Heatmap, 3 rows, Mon to
 * Fri”, counting the rows with a value, or “Heatmap, no data”; with nothing
 * to draw it keeps the room of its rows, at least one.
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
 * keys move along a row and from one row to the next, keeping to the column,
 * Home and End go to the ends, and Escape puts the tooltip away. The pointer
 * shows the point it is on. That point is ringed, its values show in the
 * chart's own tooltip, a key's move is read out, and `hmi-point-focus` fires.
 *
 * @tag hmi-heatmap
 * @fires hmi-point-focus - The reader moved to a point, by keyboard or pointer: `{ series, index, value }`.
 * @csspart base - The `<svg>`.
 * @csspart table - The table of the data, shown under the chart with `show-table`.
 * @csspart tooltip - The `hmi-chart-tooltip` of the point the reader is at.
 * @csspart axis-label - A row or column name.
 * @csspart cell - One cell with a value.
 * @csspart empty - The outline of a cell with no value.
 * @csspart value - One cell's value, present with `show-values`.
 * @csspart legend - The colour key under the grid.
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

    /** The colour of the strongest cell: any CSS colour, including a token. An empty one is the default, `--primary`, or an ink card's first chart colour. @default 'var(--on-panel-chart-1, var(--primary))' */
    @property() accessor color = COLOR;

    /** With `pivot`, the colour of the values below it, `--chart-2` by default, or an ink card's second chart colour. @default 'var(--on-panel-chart-2, var(--chart-2, var(--tertiary)))' */
    @property({ attribute: 'color-below' }) accessor colorBelow = COLOR_BELOW;

    /** The value at the faintest cell. Defaults to the smallest value. */
    @property({ type: Number }) accessor min: number | undefined;

    /** The value at the strongest cell. Defaults to the largest value. */
    @property({ type: Number }) accessor max: number | undefined;

    /** The middle of a diverging scale, such as 0: values above it shade towards `color`, those below towards `color-below`. Unset, the scale runs one way. */
    @property({ type: Number }) accessor pivot: number | undefined;

    /** The largest edge of a cell in px: a narrower box makes the cells smaller. One that isn't a positive number is the default. @default 40 */
    @property({ type: Number, attribute: 'cell-size' }) accessor cellSize =
        CELL;

    /** The gap between cells in px, at most half a cell. One that isn't a number, or is negative, is the default. @default 4 */
    @property({ type: Number }) accessor gap = GAP;

    /** Prints each cell's value in it, where it fits. */
    @property({ type: Boolean, attribute: 'show-values' }) accessor showValues =
        false;

    /** Hides the colour key. */
    @property({ type: Boolean, attribute: 'no-legend' }) accessor noLegend =
        false;

    /** Where the colour key goes: `horizontal`, under the grid, or `vertical`, upright beside it, its highest end at the top. Any other value is `horizontal`. @default 'horizontal' */
    @property({ attribute: 'legend-orientation' })
    accessor legendOrientation: HeatmapLegendOrientation = 'horizontal';

    /** The language the values are written in: a BCP 47 tag. Empty for the nearest `lang` on the page, else the browser's. @default '' */
    @property() accessor locale = '';

    /** How the values are written: `Intl.NumberFormat` options, such as `{ style: 'percent' }`, and JSON in the attribute. */
    @property({ type: Object, attribute: 'value-format' })
    accessor valueFormat: Intl.NumberFormatOptions | undefined;

    readonly #format = new ChartFormat(this);

    /** The colours as the page computes them, by their CSS, once read. */
    #colours = new Map<string, Rgb | undefined>();

    #theme: AbortController | undefined;
    #observer: MutationObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        // A theme or a colour scheme switched on the page changes the colours.
        this.#theme = new AbortController();
        const changed = () => {
            this.#colours.clear();
            this.requestUpdate();
        };
        matchMedia('(prefers-color-scheme: dark)').addEventListener(
            'change',
            changed,
            { signal: this.#theme.signal },
        );
        this.#observer = new MutationObserver(changed);
        this.#observer.observe(document.documentElement, { attributes: true });
    }

    override disconnectedCallback(): void {
        this.#theme?.abort();
        this.#observer?.disconnect();
        super.disconnectedCallback();
    }

    protected override firstUpdated(changed: PropertyValues): void {
        super.firstUpdated(changed);
        // Right to left, and the numbers' colours, are known once on the page.
        void this.updateComplete.then(() => this.requestUpdate());
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        if (this.#read()) this.requestUpdate();
    }

    /** Reads the colours not read yet; whether any was. */
    #read(): boolean {
        if (isServer || !this.hasUpdated || !this.showValues) return false;
        const wanted = [
            'var(--_chart-surface)',
            'var(--_chart-text)',
            this.#color,
            this.#colorBelow,
            ...this.series.map((s) => s.color ?? ''),
        ].filter((c) => c && !this.#colours.has(c));
        if (wanted.length === 0) return false;
        const probe = document.createElement('span');
        this.renderRoot.append(probe);
        for (const css of wanted) {
            probe.style.color = '';
            probe.style.color = css;
            this.#colours.set(css, readRgb(getComputedStyle(probe).color));
        }
        probe.remove();
        return true;
    }

    get #color(): string {
        return this.color || COLOR;
    }

    get #colorBelow(): string {
        return this.colorBelow || COLOR_BELOW;
    }

    get #cellSize(): number {
        const c = this.cellSize;
        return Number.isFinite(c) && c > 0 ? c : CELL;
    }

    get #gap(): number {
        const g = this.gap;
        return Number.isFinite(g) && g >= 0 ? g : GAP;
    }

    get #pivot(): number | undefined {
        const p = this.pivot;
        return p !== undefined && p !== null && Number.isFinite(p)
            ? p
            : undefined;
    }

    /** Whether the grid runs right to left, once the first update is done: the server can't tell. */
    get #rtl(): boolean {
        return (
            !isServer &&
            this.hasUpdated &&
            this.isConnected &&
            this.matches(':dir(rtl)')
        );
    }

    protected override get runsLeft(): boolean {
        return this.#rtl;
    }

    /** Whether any cell has a value. */
    #drawable(data: CategoryData): boolean {
        return data.values.some((row) => row.some(isValue));
    }

    /** The room the names take, the cell and the gap, at `width`, and in `height` with `fit-height`. */
    #layout(data: CategoryData, width: number, height?: number): Layout {
        const rows = Math.max(1, this.series.length);
        const cols = Math.max(1, data.count);
        const charWidth = axisCharWidth(this.base);
        let longest = 0;
        for (const s of this.series)
            longest = Math.max(longest, s.label?.length ?? 0);
        const left =
            longest > 0
                ? Math.min(
                      width / 3,
                      Math.ceil(longest * charWidth) + LABEL_GAP,
                  )
                : 0;
        const bottom = data.labels.some(Boolean) ? this.base * COLUMN_ROOM : 0;
        const most = this.#cellSize;
        const room = width - left - this.#keyRoom(data);
        const cellFor = (gap: number) => {
            let cell = Math.min(most, (room + gap) / cols - gap);
            if (height !== undefined)
                cell = Math.min(cell, (height - bottom + gap) / rows - gap);
            return Math.max(0, cell);
        };
        let gap = this.#gap;
        let cell = cellFor(gap);
        // The gap is at most half a cell.
        if (gap > cell / 2) {
            gap = cell / 2;
            cell = cellFor(gap);
            gap = Math.min(gap, cell / 2);
        }
        return {
            left,
            bottom,
            cell,
            gap,
            height: Math.max(0, rows * (cell + gap) - gap) + bottom,
            chars: Math.floor((left - LABEL_GAP) / charWidth),
        };
    }

    protected override contentHeight(width: number): number {
        const data = categoryData(this.series, this.labels);
        const { height } = this.#layout(data, width);
        return this.#upright(data)
            ? Math.max(height, this.#keyHeight(data))
            : height;
    }

    /** The least height of an upright key. */
    #keyHeight(data: CategoryData): number {
        const { missing } = this.#key(data);
        return (KEY_MIN + (missing ? KEY_NO_DATA : 0)) * this.base;
    }

    /** Whether the key stands upright beside the grid. */
    #upright(data: CategoryData): boolean {
        return (
            this.legendOrientation === 'vertical' &&
            !this.noLegend &&
            this.#drawable(data)
        );
    }

    /** What the key says: its numbers, low to high, and whether a cell is empty. */
    #key(data: CategoryData): {
        ends: string[];
        said: string;
        missing: boolean;
    } {
        const { lo, hi } = this.#scale(data);
        const pivot = this.#pivot;
        const write = (v: number) => this.#format.format(v);
        const missing = data.values.some((row) =>
            Array.from({ length: data.count }, (_, c) => row[c]).some(
                (v) => !isValue(v),
            ),
        );
        // Every value the same: one number, by the one shade.
        const ends =
            pivot !== undefined
                ? [write(lo), write(pivot), write(hi)]
                : lo === hi
                  ? [write(lo)]
                  : [write(lo), write(hi)];
        const said =
            pivot === undefined
                ? `Scale: ${write(lo)} to ${write(hi)}`
                : `Scale: ${write(lo)} to ${write(hi)}, ${write(pivot)} in the middle`;
        return {
            ends,
            said: missing ? `${said}, an empty cell has no data` : said,
            missing,
        };
    }

    /** The room an upright key takes beside the grid, its gap included: none for a key under it. */
    #keyRoom(data: CategoryData): number {
        if (!this.#upright(data)) return 0;
        const base = this.base;
        const charWidth = axisCharWidth(base);
        const { ends, missing } = this.#key(data);
        let widest = 0;
        for (const end of ends)
            widest = Math.max(widest, end.length * charWidth);
        const numbers = (KEY_STRIP + KEY_LABEL_GAP) * base + widest;
        const noData = missing
            ? (KEY_STRIP + KEY_LABEL_GAP) * base + 'No data'.length * charWidth
            : 0;
        return KEY_GAP * base + Math.ceil(Math.max(numbers, noData));
    }

    protected override chartName(): string {
        const data = categoryData(this.series, this.labels);
        if (!this.#drawable(data)) return 'Heatmap, no data';
        const valued = data.values.filter((row) => row.some(isValue)).length;
        const columns = data.labels.some(Boolean)
            ? categorySummary(data.labels, data.count)
            : counted(data.count, 'column', 'columns');
        return `Heatmap, ${counted(valued, 'row', 'rows')}, ${columns}`;
    }

    /** The table is laid out as the heatmap is: a row per series and a column per category. */
    protected override dataTable(): ChartTable | undefined {
        const data = categoryData(this.series, this.labels);
        if (!this.#drawable(data)) return undefined;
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

    /** The ends of the scale, `min` and `max` where set, swapped where `min` is the larger. */
    #scale(data: CategoryData): { lo: number; hi: number } {
        const [dataLo, dataHi] = extent(everyValue(data.values));
        const set = (v: number | undefined) =>
            v !== undefined && v !== null && Number.isFinite(v) ? v : undefined;
        const pivot = this.#pivot;
        let lo = set(this.min);
        let hi = set(this.max);
        if (pivot !== undefined && lo === undefined && hi === undefined) {
            // Each side reaches as far as the data does on its farther side.
            const reach = Math.max(
                Math.abs(dataHi - pivot),
                Math.abs(pivot - dataLo),
            );
            return { lo: pivot - reach, hi: pivot + reach };
        }
        lo ??= dataLo;
        hi ??= dataHi;
        return lo > hi ? { lo: hi, hi: lo } : { lo, hi };
    }

    /** The shade of `v` on the scale, in `color`, or `color-below` under the pivot. */
    #shade(v: number, color: string, lo: number, hi: number): Shade {
        const pivot = this.#pivot;
        const clamp = (t: number) => Math.min(1, Math.max(0, t));
        if (pivot === undefined) {
            const t = hi === lo ? 0.5 : clamp((v - lo) / (hi - lo));
            return { color, t, pivot: false };
        }
        if (v === pivot) return { color, t: 0, pivot: true };
        if (v > pivot)
            return {
                color,
                t: hi > pivot ? clamp((v - pivot) / (hi - pivot)) : 1,
                pivot: false,
            };
        return {
            color: this.#colorBelow,
            t: lo < pivot ? clamp((pivot - v) / (pivot - lo)) : 1,
            pivot: false,
        };
    }

    /** The share of the colour in a shade, in percent: from the floor, or from nothing either side of a pivot. */
    #share(t: number): number {
        const floor = this.#pivot === undefined ? FLOOR : 0;
        return Math.round((floor + (100 - floor) * t) * 10) / 10;
    }

    #fill({ color, t, pivot }: Shade): string {
        if (pivot) return 'var(--_chart-surface)';
        const share = this.#share(t);
        return share >= 100
            ? color
            : `color-mix(in oklab, ${color} ${share}%, var(--_chart-surface))`;
    }

    /**
     * The text colour that reads best on a shade, and the other one as a
     * ring round the numbers where neither reaches 4.5:1 on it, with a
     * margin: worked out
     * from the page's colours, or by the shade's strength before they are
     * read.
     */
    #ink(shade: Shade): { fill: string; ring?: string } {
        const dark = 'var(--_chart-text)';
        const light = 'var(--_chart-surface)';
        const surface = this.#colours.get(light);
        const on = this.#colours.get(dark);
        const own = this.#colours.get(shade.color);
        if (!surface || !on || !own)
            return { fill: shade.t >= 0.5 && !shade.pivot ? light : dark };
        const cell = shade.pivot
            ? surface
            : mix(own, this.#share(shade.t), surface);
        const [onDark, onLight] = [contrast(on, cell), contrast(surface, cell)];
        const fill = onDark >= onLight ? dark : light;
        // A little over 4.5:1, for the browser's mix to round either way.
        return Math.max(onDark, onLight) >= 4.6
            ? { fill }
            : { fill, ring: fill === dark ? light : dark };
    }

    /** `v` written to fit `room` px: as the chart writes it, else in the compact form, else not at all. */
    #fitted(v: number, room: number): string {
        const charWidth = axisCharWidth(this.base) * 1.1;
        const fits = (text: string) => text.length * charWidth <= room;
        const full = this.#format.format(v);
        if (fits(full)) return full;
        const own = this.valueFormat ?? {};
        if (own.notation === undefined) {
            const compact = this.#format.format(v, undefined, undefined, {
                ...own,
                notation: 'compact',
                maximumSignificantDigits: 2,
            });
            if (fits(compact)) return compact;
        }
        return '';
    }

    protected override renderChart() {
        const { width, height } = this.drawnSize;
        const data = categoryData(this.series, this.labels);
        const drawable = this.#drawable(data);
        const frame = (content: unknown) => html`<svg
            part="base"
            style=${this.frameStyle}
            class="chart"
            width=${width}
            height=${height}
            viewBox="0 0 ${width} ${height}"
            aria-hidden="true"
        >
            ${content}
        </svg>`;
        if (this.series.length === 0) {
            this.explore([]);
            return frame(nothing);
        }
        const layout = this.#layout(
            data,
            width,
            this.fitHeight ? height : undefined,
        );
        const { left, cell, gap, chars } = layout;
        const step = cell + gap;
        const rows = this.series.length;
        const rtl = this.#rtl;
        // Across the drawing: from the left, or from the right, right to left.
        const across = (x: number, w = 0) => (rtl ? width - x - w : x);
        const { lo, hi } = this.#scale(data);
        const base = this.base;
        const charWidth = axisCharWidth(base);
        const valueRoom = cell - base / 2;

        // The names of the rows and the columns that fit side by side, the
        // first and the last kept, as an axis keeps its labels.
        // Down the side, each name is a line tall: as one character a line
        // wide, so a line and a gap between the names kept.
        const rowNames =
            left > 0 && chars >= 1
                ? fittingLabels(
                      this.series.flatMap((s, r) =>
                          s.label
                              ? [{ x: r * step, text: '-', name: s.label }]
                              : [],
                      ),
                      LINE * base - LABEL_GAP,
                  ).map(
                      ({ x: y, name }) => svg`<text
                          part="axis-label"
                          class="axis-label axis-tick"
                          x=${rtl ? width - left + LABEL_GAP : left - LABEL_GAP}
                          y=${y + cell / 2}
                          text-anchor=${rtl ? 'start' : 'end'}
                          dominant-baseline="middle"
                      >${wrapLabel(name, chars, 1)[0]}</text>`,
                  )
                : nothing;
        const gridWidth = Math.max(0, data.count * step - gap);
        const colChars = Math.max(1, Math.floor(gridWidth / charWidth));
        const colNames = fittingLabels(
            data.labels.flatMap((t, c) =>
                t
                    ? [
                          {
                              x: left + c * step + cell / 2,
                              text: wrapLabel(t, colChars, 1)[0] ?? '',
                          },
                      ]
                    : [],
            ),
            charWidth,
        ).map(({ x: centre, text }) => {
            // Inside the drawing, however long the name at either end.
            const half = (text.length * charWidth) / 2;
            const x = Math.max(
                half,
                Math.min(width - this.#keyRoom(data) - half, centre),
            );
            return svg`<text
                part="axis-label"
                class="axis-label axis-tick"
                x=${across(x)}
                y=${rows * step - gap + 2 * base}
                text-anchor="middle"
            >${text}</text>`;
        });

        // A lane per row, a point per cell with a value.
        const lanes: ChartPoint[][] = [];
        const cells: unknown[] = [];
        const empties: unknown[] = [];
        data.values.forEach((row, r) => {
            const s = this.series[r];
            const color = s?.color || this.#color;
            const lane: ChartPoint[] = [];
            for (let c = 0; c < data.count; c++) {
                const v = row[c];
                const x = across(left + c * step, cell);
                const y = r * step;
                if (!isValue(v)) {
                    empties.push(
                        svg`<rect part="empty" class="empty" x=${x + 0.5} y=${y + 0.5} width=${Math.max(0, cell - 1)} height=${Math.max(0, cell - 1)} />`,
                    );
                    continue;
                }
                const shade = this.#shade(v, color, lo, hi);
                const fill = this.#fill(shade);
                const written = this.showValues
                    ? this.#fitted(v, valueRoom)
                    : '';
                const ink = written ? this.#ink(shade) : undefined;
                cells.push(
                    svg`<rect
                        part="cell"
                        class=${shade.pivot ? 'cell pivot' : 'cell'}
                        x=${x}
                        y=${y}
                        width=${cell}
                        height=${cell}
                        style=${styleMap({ fill })}
                    />${
                        written
                            ? svg`<text
                                  part="value"
                                  class=${ink?.ring ? 'value ringed' : 'value'}
                                  x=${x + cell / 2}
                                  y=${y + cell / 2}
                                  text-anchor="middle"
                                  dominant-baseline="central"
                                  style=${styleMap({ fill: ink?.fill, stroke: ink?.ring })}
                              >${written}</text>`
                            : nothing
                    }`,
                );
                lane.push({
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
                            color: fill,
                        },
                    ],
                });
            }
            lanes.push(lane);
        });
        return frame(svg`
            <g style=${styleMap({ '--_cell-round': `${cell / 4}px` })}>
                ${empties}${cells}
            </g>
            ${rowNames}${colNames}
            ${this.explore(drawable ? lanes : [])}
        `);
    }

    protected override renderAfterDrawing(): unknown {
        const data = categoryData(this.series, this.labels);
        if (this.noLegend || !this.#drawable(data)) return nothing;
        const pivot = this.#pivot;
        const color = this.#color;
        const { lo, hi } = this.#scale(data);
        const shade = (t: number) => this.#fill({ color, t, pivot: false });
        const strip =
            pivot !== undefined
                ? `linear-gradient(to var(--_to), ${this.#colorBelow}, var(--_chart-surface), ${color})`
                : lo === hi
                  ? `linear-gradient(${shade(0.5)}, ${shade(0.5)})`
                  : `linear-gradient(to var(--_to), ${shade(0)}, ${color})`;
        const { ends, said, missing } = this.#key(data);
        const { width, height } = this.drawnSize;
        const { left, cell, gap } = this.#layout(
            data,
            width,
            this.fitHeight ? height : undefined,
        );
        const upright = this.#upright(data);
        const base = this.base;
        const grid = (n: number) => Math.max(0, n * (cell + gap) - gap);
        // Beside the grid, as tall as its rows, or under it, from its first column.
        const place = upright
            ? {
                  insetInlineStart: `${left + grid(data.count) + KEY_GAP * base}px`,
                  blockSize: `${Math.max(grid(this.series.length), this.#keyHeight(data))}px`,
              }
            : { marginInlineStart: `${left}px` };
        return html`<div
            part="legend"
            class=${upright ? 'legend key upright' : 'legend key'}
            style=${styleMap(place)}
        >
            <span class="scale" aria-hidden="true">
                <span class="strip" style=${styleMap({ backgroundImage: strip })}></span>
                <span class="ends">${ends.map((end) => html`<span>${end}</span>`)}</span>
            </span>
            ${
                missing
                    ? html`<span class="no-data" aria-hidden="true"><span class="swatch"></span><span class="no-data-label">No data</span></span>`
                    : nothing
            }
            <span class="visually-hidden">${said}</span>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-heatmap': HmiHeatmap;
    }
}
