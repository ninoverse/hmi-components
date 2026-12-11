import { html, isServer, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import '../badge/badge.js';
import type { BadgeVariant } from '../badge/badge.js';
import '../link/link.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogAction,
    renderDialogActions,
} from '../shared/dialog-actions.js';
import { emit } from '../shared/events.js';
import { applyTemplate } from '../shared/format.js';
import { styles } from './table.styles.js';

/** One row: the values its columns read by `key`. */
export type TableRow = Record<string, unknown>;

/** The direction a column is sorted in. */
export type TableSortDir = 'asc' | 'desc';

/** Where a column's header and cells sit: the start and end follow the reading direction. */
export type TableAlign = 'start' | 'center' | 'end';

/** How the table looks: on its own framed surface, or plain, in the colours of the panel it sits in. */
export type TableVariant = 'framed' | 'plain';

/** How a cell shows its value. */
export type TableCellKind = 'text' | 'format' | 'badge' | 'link' | 'actions';

/** What a column's `render` returns: text, a Lit template or a DOM node. */
export type TableCellContent = string | TemplateResult | Node;

/** A function that names the row, for `rowKey`. */
export type TableRowKeyFn = (row: TableRow, index: number) => string | number;

/** A `kind: 'badge'` cell's variant: one for the column, one per value, or computed. */
export type TableBadgeVariant =
    | BadgeVariant
    | Readonly<Record<string, BadgeVariant>>
    | ((value: unknown, row: TableRow) => BadgeVariant);

/** One column of a table. */
export interface TableColumn {
    /** The row property this column reads: the cell's value, and what the column sorts by. */
    key: string;
    /** The header text, or the fallback of the `header-<key>` slot. */
    label: string;
    /** Whether clicking the header sorts by this column; `false` opts out. Ignored when the table has `no-sort`. @default true */
    sortable?: boolean;
    /** Whether this column's cells name their rows, as row headers. With no column set, the first column does; `false` on it opts out. @default true for the first column */
    rowHeader?: boolean;
    /** Where the header and cells sit; `end` also lines figures up. Mirrors in right-to-left text. @default 'start' */
    align?: TableAlign;
    /** How the cell shows its value. @default 'format' when `format` is set, else 'text' */
    kind?: TableCellKind;
    /** A `{token}` template resolved against the row, with `{value}` for this column's value. The text of `format`, `badge` and `link` cells. */
    format?: string;
    /** For `kind: 'badge'`: the variant, a map from value to variant, or a function of the value and the row. @default 'default' */
    badgeVariant?: TableBadgeVariant;
    /** For `kind: 'badge'`: show the badge's leading dot. @default false */
    badgeDot?: boolean;
    /** For `kind: 'link'`: a `{token}` template for the destination. Only `http:`, `https:`, `mailto:`, `tel:` and relative destinations link; any other leaves the text. */
    href?: string;
    /** For `kind: 'actions'`: a button each; activating one fires `hmi-action`. */
    actions?: readonly DialogAction[];
    /** Tier 3: the cell's content, called on every render. Wins over `kind`. Not for JSX: use a cell slot. */
    render?: (row: TableRow) => TableCellContent;
    /** Styles for the header and every cell of the column, as camelCase or dashed names to strings with units: `{ width: '160px' }`. */
    style?: Readonly<Record<string, string>>;
}

/** Detail of `hmi-sort`. */
export interface TableSortDetail {
    /** The column key the table is now sorted by, or `null` for the order of `rows`. */
    key: string | null;
    /** The direction. */
    dir: TableSortDir;
}

/** Detail of `hmi-action`. */
export interface TableActionDetail {
    /** The `value` of the activated action. */
    value: string;
    /** The row of the cell the action sits in. */
    row: TableRow;
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/** The destination, or `undefined` for one that would run script (`javascript:`, `data:`). */
function safeHref(href: string): string | undefined {
    try {
        const { protocol } = new URL(href, 'http://localhost');
        return SAFE_PROTOCOLS.has(protocol) ? href : undefined;
    } catch {
        return undefined;
    }
}

/** A value with nothing to show, which sorts last in either direction. */
const missing = (value: unknown) => value == null || value === '';

/* Numbers and dates by their value, booleans false first, and anything else
   as text in the page's language, with the digits in it read as numbers, so
   "Item 2" comes before "Item 10". */
function compare(a: unknown, b: unknown, collator: Intl.Collator): number {
    if (a === b) return 0;
    if (a instanceof Date && b instanceof Date)
        return a.getTime() - b.getTime();
    if (
        (typeof a === 'number' || typeof a === 'boolean') &&
        (typeof b === 'number' || typeof b === 'boolean')
    ) {
        return Number(a) - Number(b);
    }
    return collator.compare(String(a), String(b));
}

/* An arrow up for ascending, which turns to point down for descending, and a
   two-way arrow on a column that can be sorted but isn't. */
const sortedIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M8 13V3M5 6l3-3 3 3" />
</svg>`;

const sortableIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M5 6l3-3 3 3M5 10l3 3 3-3" />
</svg>`;

/**
 * Data table with click-to-sort headers. `columns` and `rows` are properties.
 * A cell shows `row[column.key]` as text, and can show it as a `format`ted
 * template, a `badge`, a `link` or a row of `actions` buttons with the column's
 * `kind`. For anything else there are two ways, in this order of precedence:
 * a slotted element named `cell-<rowKey>-<columnKey>`, and the column's `render`
 * function, which returns a string, a Lit template or a DOM node. A header's
 * label can likewise be replaced by an element slotted as `header-<columnKey>`.
 *
 * `row-key` names the row property that identifies a row (or, as a property, a
 * function of the row), and is the `<rowKey>` of the slot names, so give it a
 * unique field when you slot cells: the slot then stays with its row when the
 * table is sorted. Without it a row is named by its position in `rows`.
 *
 * Sorting is the table's own: a click on a header sorts by its column
 * ascending, a second descending, and a third puts back the order of `rows`.
 * Each fires the cancelable `hmi-sort`; cancel it, or set `sort-key` and
 * `sort-dir` back from the listener, to keep the old sort. `sort-key` and
 * `sort-dir` set it from outside. `rows` is never reordered, only shown sorted.
 * Numbers and dates sort by value, text in the page's language with its digits
 * read as numbers, and empty values go last either way. `no-sort` turns
 * sorting off for every column.
 *
 * The first column names its rows: its cells are row headers, which a screen
 * reader reads as it moves to another row, and which describe the row's
 * `actions` buttons ("Edit, Ada Lovelace"). `rowHeader` on another column
 * moves that role, and `rowHeader: false` on the first drops it. A column's
 * `align` puts its header and cells at the `start`, `center` or `end`.
 *
 * Name the table with `label`, a `caption` slot, or `aria-label` or
 * `aria-labelledby` on the host. A table with no rows shows the `empty` slot,
 * whose fallback is `empty-label`. A table wider than its frame scrolls, and
 * the frame takes focus so the keyboard can scroll it. `variant="plain"` drops
 * the frame and the surface, for a table inside a card, and takes the card's
 * colours.
 *
 * @tag hmi-table
 * @slot caption - A visible caption above the table, which names it.
 * @slot header-<columnKey> - Rich header content for that column, replacing its `label`.
 * @slot cell-<rowKey>-<columnKey> - The cell of that row and column, replacing what its column renders.
 * @slot empty - What a table with no rows shows, replacing `empty-label`.
 * @csspart base - The scrolling frame around the table.
 * @csspart table - The `<table>`.
 * @csspart caption - The caption.
 * @csspart header - A column header cell.
 * @csspart sort - The sort button in a sortable header.
 * @csspart sort-icon - The arrow in the sort button.
 * @csspart row - A body row.
 * @csspart cell - A body cell, row headers included.
 * @csspart row-header - A body cell that names its row.
 * @csspart empty - The cell that holds the `empty` slot.
 * @csspart action - A button of an `actions` cell.
 * @fires {CustomEvent<TableSortDetail>} hmi-sort - The user sorted a column, or put back the order of `rows`, and `sortKey` and `sortDir` already hold it. Cancelable: `preventDefault()` puts the old sort back. `detail` is `{ key, dir }`, `key` `null` for the order of `rows`. Not fired when `sort-key` or `sort-dir` is set from code.
 * @fires {CustomEvent<TableActionDetail>} hmi-action - The user activated an `actions` button. `detail` is `{ value, row }`.
 *
 * @example
 * const table = document.querySelector('hmi-table');
 * table.columns = [
 *   { key: 'name', label: 'Name' },
 *   { key: 'status', label: 'Status', kind: 'badge', badgeVariant: { active: 'success' } },
 * ];
 * table.rows = [{ id: 1, name: 'Ada', status: 'active' }];
 */
@customElement('hmi-table')
export class HmiTable extends LitElement {
    static override styles = [baseStyles, styles];

    readonly #aria = new HostAriaController(this, () =>
        this.renderRoot?.querySelector('table'),
    );

    /** The table's name. The host's `aria-label` or `aria-labelledby`, or a `caption`, name it too. @default undefined */
    @property() accessor label: string | undefined;

    /** What a table with no rows shows, the fallback of the `empty` slot. @default 'No data' */
    @property({ attribute: 'empty-label' }) accessor emptyLabel = 'No data';

    /** `framed`, on its own surface, or `plain`, with no frame or surface, in the colours of the panel it sits in. @default 'framed' */
    @property({ reflect: true }) accessor variant: TableVariant = 'framed';

    /** The columns, left to right. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor columns: readonly TableColumn[] = [];

    /** The rows. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor rows: readonly TableRow[] = [];

    /** The row property that names a row in the slot names, or, set as a property, a function of the row and its position. Defaults to the row's position in `rows`. */
    @property({ attribute: 'row-key' })
    accessor rowKey: string | TableRowKeyFn | undefined;

    /** Turn sorting off for every column. @default false */
    @property({ type: Boolean, attribute: 'no-sort' }) accessor noSort = false;

    /** The key of the column the rows are sorted by; `null` for the order of `rows`. Updated when the user sorts. @default null */
    @property({ attribute: 'sort-key' }) accessor sortKey: string | null = null;

    /** The direction of the sort. Updated when the user sorts. @default 'asc' */
    @property({ attribute: 'sort-dir' }) accessor sortDir: TableSortDir = 'asc';

    /** Whether the table is wider than its frame, which then scrolls. */
    @state() private accessor scrolls = false;

    @state() private accessor captionSlotted = false;

    #observer: ResizeObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#observer = new ResizeObserver(() => this.#measure());
        if (this.hasUpdated) this.#observe();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#observer = undefined;
    }

    protected override firstUpdated(): void {
        this.#observe();
        this.#measure();
    }

    /* The frame resizes with the page and the table with its rows: either can
       make the frame start or stop scrolling. */
    #observe(): void {
        const base = this.renderRoot.querySelector('.base');
        const table = this.renderRoot.querySelector('table');
        if (!this.#observer || !base || !table) return;
        this.#observer.observe(base);
        this.#observer.observe(table);
    }

    /* A frame that scrolls is a tab stop, so a keyboard can scroll it when the
       table holds nothing that takes focus. */
    #measure(): void {
        const base = this.renderRoot.querySelector('.base');
        if (base) this.scrolls = base.scrollWidth > base.clientWidth + 1;
    }

    /** The page's language, for sorting text and showing dates. */
    get #lang(): string | undefined {
        if (isServer) return undefined;
        const lang = (this.closest('[lang]') as HTMLElement | null)?.lang;
        return lang || globalThis.navigator?.language || undefined;
    }

    #display(value: unknown): string {
        if (value == null) return '';
        if (value instanceof Date) {
            return Number.isNaN(value.getTime())
                ? ''
                : value.toLocaleDateString(this.#lang);
        }
        return String(value);
    }

    /** The column whose cells name their rows, or -1. */
    #rowHeaderIndex(): number {
        const chosen = this.columns.findIndex((c) => c.rowHeader === true);
        if (chosen !== -1) return chosen;
        return this.columns.length > 0 && this.columns[0]?.rowHeader !== false
            ? 0
            : -1;
    }

    #rowName(row: TableRow, index: number): string {
        const key = this.rowKey;
        if (typeof key === 'function') return String(key(row, index));
        if (key) return String(row[key] ?? index);
        return String(index);
    }

    /** The rows paired with their position in `rows`, sorted when a sort is set. */
    #sortedRows(): { row: TableRow; index: number }[] {
        const entries = this.rows.map((row, index) => ({ row, index }));
        const key = this.sortKey;
        if (key === null) return entries;
        const sign = this.sortDir === 'desc' ? -1 : 1;
        const collator = new Intl.Collator(this.#lang, { numeric: true });
        return entries.sort((a, b) => {
            const x = a.row[key];
            const y = b.row[key];
            if (missing(x) || missing(y)) {
                return Number(missing(x)) - Number(missing(y));
            }
            return sign * compare(x, y, collator);
        });
    }

    /* Ascending, descending, then the order of `rows` again. */
    #sortBy(column: TableColumn) {
        const current = this.sortKey === column.key;
        const key = current && this.sortDir === 'desc' ? null : column.key;
        const dir: TableSortDir =
            current && this.sortDir !== 'desc' ? 'desc' : 'asc';
        const previous = { key: this.sortKey, dir: this.sortDir };
        this.sortKey = key;
        this.sortDir = dir;
        const proceed = emit<TableSortDetail>(
            this,
            'hmi-sort',
            { key, dir },
            { cancelable: true },
        );
        // A listener that cancels puts the old sort back, unless it has set
        // one itself.
        if (!proceed && this.sortKey === key && this.sortDir === dir) {
            this.sortKey = previous.key;
            this.sortDir = previous.dir;
        }
    }

    /** The row's values for a `{token}` template, dates shown as the cells show them. */
    #tokens(row: TableRow, value: unknown): Record<string, unknown> {
        const tokens: Record<string, unknown> = {};
        for (const [k, v] of Object.entries({ ...row, value })) {
            tokens[k] = v instanceof Date ? this.#display(v) : v;
        }
        return tokens;
    }

    #text(column: TableColumn, row: TableRow): string {
        const value = row[column.key];
        return column.format !== undefined && column.kind !== 'text'
            ? applyTemplate(column.format, this.#tokens(row, value))
            : this.#display(value);
    }

    #badgeVariant(column: TableColumn, row: TableRow): BadgeVariant {
        const variant = column.badgeVariant;
        const value = row[column.key];
        if (typeof variant === 'function') return variant(value, row);
        if (typeof variant === 'string') return variant;
        return variant?.[value == null ? '' : String(value)] ?? 'default';
    }

    #cell(column: TableColumn, row: TableRow, header: string | undefined) {
        if (column.render) return column.render(row);
        const kind =
            column.kind ?? (column.format !== undefined ? 'format' : 'text');
        if (kind === 'badge') {
            return html`<hmi-badge
                variant=${this.#badgeVariant(column, row)}
                ?dot=${column.badgeDot}
                >${this.#text(column, row)}</hmi-badge
            >`;
        }
        if (kind === 'link') {
            const text = this.#text(column, row);
            const href =
                column.href === undefined
                    ? undefined
                    : safeHref(
                          applyTemplate(column.href, {
                              ...row,
                              value: row[column.key],
                          }),
                      );
            return href === undefined
                ? text
                : html`<hmi-link href=${href}>${text}</hmi-link>`;
        }
        if (kind === 'actions') {
            return html`<span class="actions"
                >${renderDialogActions(
                    column.actions ?? [],
                    (value) =>
                        emit<TableActionDetail>(this, 'hmi-action', {
                            value,
                            row,
                        }),
                    'small',
                    header,
                )}</span
            >`;
        }
        return this.#text(column, row);
    }

    #header(column: TableColumn) {
        const sortable = !this.noSort && column.sortable !== false;
        const active = this.sortKey === column.key;
        const dir = this.sortDir === 'desc' ? 'desc' : 'asc';
        const label = html`<span class="label"
            ><slot name=${`header-${column.key}`}>${column.label}</slot></span
        >`;
        return html`<th
            part="header"
            class="header"
            scope="col"
            data-align=${column.align ?? 'start'}
            style=${styleMap(column.style ?? {})}
            data-sort=${ifDefined(active ? dir : sortable ? 'idle' : undefined)}
            aria-sort=${ifDefined(
                active
                    ? dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                    : undefined,
            )}
        >
            ${
                sortable
                    ? html`<button
                          type="button"
                          part="sort"
                          class="sort"
                          @click=${() => this.#sortBy(column)}
                      >
                          ${label}
                          <span part="sort-icon" class="sort-icon"
                              >${active ? sortedIcon : sortableIcon}</span
                          >
                      </button>`
                    : label
            }
        </th>`;
    }

    #onCaptionChange(event: Event): void {
        const slot = event.currentTarget as HTMLSlotElement;
        this.captionSlotted = slot
            .assignedNodes({ flatten: true })
            .some(
                (node) =>
                    node.nodeType === Node.ELEMENT_NODE ||
                    (node.textContent ?? '').trim() !== '',
            );
    }

    override render() {
        const headerIndex = this.#rowHeaderIndex();
        const name = this.label ?? this.#aria.aria('aria-label');
        return html`<div
            part="base"
            class="base"
            role=${this.scrolls && (name !== nothing || this.captionSlotted) ? 'region' : nothing}
            tabindex=${this.scrolls ? '0' : nothing}
            aria-label=${this.scrolls ? name : nothing}
            aria-labelledby=${this.scrolls && name === nothing && this.captionSlotted ? 'caption' : nothing}
        >
            <table part="table" class="table" aria-label=${name}>
                <caption
                    part="caption"
                    class="caption"
                    id="caption"
                    ?hidden=${!this.captionSlotted}
                >
                    <slot
                        name="caption"
                        @slotchange=${(e: Event) => this.#onCaptionChange(e)}
                    ></slot>
                </caption>
                <thead>
                    <tr>
                        ${this.columns.map((column) => this.#header(column))}
                    </tr>
                </thead>
                <tbody>
                    ${
                        this.rows.length === 0 && this.columns.length > 0
                            ? html`<tr>
                                  <td
                                      part="empty"
                                      class="empty"
                                      colspan=${this.columns.length}
                                  >
                                      <slot name="empty">${this.emptyLabel}</slot>
                                  </td>
                              </tr>`
                            : this.#sortedRows().map(
                                  ({ row, index }, position) =>
                                      this.#row(
                                          row,
                                          index,
                                          position,
                                          headerIndex,
                                      ),
                              )
                    }
                </tbody>
            </table>
        </div>`;
    }

    #row(row: TableRow, index: number, position: number, headerIndex: number) {
        const name = this.#rowName(row, index);
        /* A row whose naming value is missing has no row header: an empty
           header cell would name nothing. */
        const header = this.columns[headerIndex];
        const named =
            header !== undefined &&
            (header.render !== undefined || !missing(row[header.key]));
        const headerId = named ? `row-${position}` : undefined;
        return html`<tr part="row" class="row">
            ${this.columns.map((column, i) => {
                const content = html`<slot name=${`cell-${name}-${column.key}`}
                    >${this.#cell(column, row, headerId)}</slot
                >`;
                return named && i === headerIndex
                    ? html`<th
                          part="cell row-header"
                          class="cell row-header"
                          scope="row"
                          id=${ifDefined(headerId)}
                          data-align=${column.align ?? 'start'}
                          style=${styleMap(column.style ?? {})}
                      >
                          ${content}
                      </th>`
                    : html`<td
                          part="cell"
                          class="cell"
                          data-align=${column.align ?? 'start'}
                          style=${styleMap(column.style ?? {})}
                      >
                          ${content}
                      </td>`;
            })}
        </tr>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-table': HmiTable;
    }
}
