import {
    html,
    isServer,
    LitElement,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { styleMap } from 'lit/directives/style-map.js';
import '../badge/badge.js';
import type { BadgeVariant } from '../badge/badge.js';
import '../button/button.js';
import type { HmiButton } from '../button/button.js';
import '../checkbox/checkbox.js';
import '../drawer/drawer.js';
import '../link/link.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogAction,
    renderDialogActions,
} from '../shared/dialog-actions.js';
import { readSlots, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { applyTemplate } from '../shared/format.js';
import { PositionController } from '../shared/positioning.js';
import { statusIcon } from '../shared/status-icon.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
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
    /** In an `editable` table, whether the user can edit this column's cells. Only `text` and `format` cells without `render` can be edited. @default false */
    editable?: boolean;
    /** The editor of an editable cell: `number` keeps a number, `text` a string. @default 'number' when the cell's value is a number, else 'text' */
    editor?: TableEditor;
    /** An edited value must not be empty. @default false */
    required?: boolean;
    /** For `editor: 'number'`: the smallest value. */
    min?: number;
    /** For `editor: 'number'`: the largest value. */
    max?: number;
    /** For `editor: 'number'`: the steps a value takes from `min`, or from 0. @default 'any' */
    step?: number;
    /** For `editor: 'text'`: a pattern the whole value matches, as an `<input>`'s `pattern`. */
    pattern?: string;
    /** Checks a value after the constraints above: return a message to refuse it, or nothing to accept it. Called for an edit, and for each value in `rows`. */
    validate?: (value: unknown, row: TableRow) => string | null | undefined;
}

/** The editor of an editable cell. */
export type TableEditor = 'text' | 'number';

/** One cell, by its row's key and its column's key. */
export interface TableCellRef {
    /** The row's key, as `selected` holds it. */
    row: string;
    /** The column's key. */
    key: string;
}

/** Detail of `hmi-cell-change`. */
export interface TableCellChangeDetail {
    /** The column's key. */
    key: string;
    /** The row's key, as `selected` holds it. */
    rowKey: string;
    /** The new value: a number for a number editor, `null` for an empty one, else a string. */
    value: unknown;
    /** The value before the edit. */
    previous: unknown;
    /** The row with the new value: a copy, now in `rows`. */
    row: TableRow;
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

/** Detail of `hmi-selection-change`. */
export interface TableSelectionChangeDetail {
    /** The keys of the selected rows, as `selected` now holds them. */
    selected: string[];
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

/** What an editor holds, as its column stores it: a number, `null` for an empty number, or the text. */
const editorValue = (input: HTMLInputElement, number: boolean): unknown =>
    number ? (input.value === '' ? null : input.valueAsNumber) : input.value;

/* A press anywhere in the editor's card or sheet but its field leaves focus
   in the field, so its blur doesn't save the value first. */
const keepFocus = (event: Event) => {
    if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
};

/** Below this width, a phone's, the editor is a bottom sheet rather than a card. */
const SHEET_QUERY = '(max-width: 599.98px)';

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
 * `selectable` adds a first column of checkboxes: one per row, named after
 * its row header ("Select Ada Lovelace"), and one in the header that selects
 * every row, or clears them once all are selected, and shows a dash while
 * only some are. Shift with a click, or with Space, selects or clears every
 * row from the one picked last to this one, in the order shown. `selected`
 * holds the keys of the selected rows: each a row's `row-key` value, or its
 * position in `rows` without one, as a string. Give a `row-key` so the
 * selection stays with its rows when `rows` changes. Each change the user
 * makes fires the cancelable `hmi-selection-change`; cancel it, or set
 * `selected` back from the listener, to keep the old selection. A key in
 * `selected` with no row in `rows` stays there, so a page can keep a selection
 * across pages of data, and isn't counted. While a row is selected, a bar
 * above the table shows the count, `selection-label`, beside the page's
 * buttons in the `bulk-actions` slot, and a screen reader hears the count as
 * it changes.
 *
 * `editable` makes the table a grid with one Tab stop: the arrow keys move
 * between its cells, headers included, Home and End to the ends of a row, and
 * Ctrl with Home or End to the first and last cells. A cell that holds a sort
 * button, a checkbox or a link focuses it; Enter in a cell of `actions` moves
 * into its buttons, the arrow keys between them, and Escape back out. Shift
 * with Space selects the row of a `selectable` table. The cells of a column
 * with `editable: true` open an editor on Enter, F2, a double click, a touch
 * on the cell that has focus, or a typed character. A faint pencil in
 * their corner says so, and the one under the pointer or with focus is tinted,
 * with the pencil on a solid tab; a cell that can't be edited takes focus with
 * a grey frame. The editor is a card under its cell, pointing at it, or a bottom
 * sheet, an `hmi-drawer`, on a screen narrower than 600px. Either is titled
 * with the row's name and holds a field named after the column, with the
 * text around `{value}` in the column's `format`, such as its unit, on either
 * side, and a cancel and a save button, the save one dimmed until the value
 * is new and passes its checks. Enter or the save button saves the value, and
 * in the card Tab also saves and moves on, and so does leaving the field;
 * Escape or the cancel button cancels, as the sheet's close button and its
 * scrim do. A value is checked against the column's `required`, `min`, `max`,
 * `step` and `pattern`, then its `validate`: one that fails is refused, the
 * editor stays open with the message under its field, and a value in `rows`
 * that fails is marked. An accepted value goes into a copy of its row, which replaces it in
 * a copy of `rows`, so the page's own objects never change, and fires the
 * cancelable `hmi-cell-change`; cancel it, or set `rows` from the listener,
 * to keep the old value. Each edited cell is marked as changed until
 * `clearChanges()`, and `changes` lists them.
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
 * @slot bulk-actions - Buttons for the selected rows, in the bar a `selectable` table shows while a row is selected.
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
 * @csspart select - A cell of the checkbox column, in the header and in each row.
 * @csspart select-box - A checkbox of the checkbox column.
 * @csspart bulk - The bar above a `selectable` table, shown while a row is selected.
 * @csspart bulk-count - The count in the bar.
 * @csspart edit-card - The editor's card under its cell, floating above the page, wider than a phone.
 * @csspart edit-sheet - The editor's bottom sheet, an `hmi-drawer`, on a phone.
 * @csspart edit-field - The box around the editor's input and the text either side of it.
 * @csspart editor - The editor's input.
 * @csspart edit-button - The cancel and the save button in the editor.
 * @csspart edit-cancel - The cancel button.
 * @csspart edit-save - The save button: `aria-disabled` until the value is new and passes its checks.
 * @csspart edit-error - The message under the field whose value was refused.
 * @fires {CustomEvent<TableSortDetail>} hmi-sort - The user sorted a column, or put back the order of `rows`, and `sortKey` and `sortDir` already hold it. Cancelable: `preventDefault()` puts the old sort back. `detail` is `{ key, dir }`, `key` `null` for the order of `rows`. Not fired when `sort-key` or `sort-dir` is set from code.
 * @fires {CustomEvent<TableActionDetail>} hmi-action - The user activated an `actions` button. `detail` is `{ value, row }`.
 * @fires {CustomEvent<TableCellChangeDetail>} hmi-cell-change - The user edited a cell, and `rows` already holds the new value, in a copy of its row. Cancelable: `preventDefault()` puts the old `rows` back. `detail` is `{ key, rowKey, value, previous, row }`. Not fired when `rows` is set from code, or for a value that didn't change.
 * @fires {CustomEvent<TableSelectionChangeDetail>} hmi-selection-change - The user selected or cleared rows, and `selected` already holds them. Cancelable: `preventDefault()` puts the old selection back. `detail` is `{ selected }`. Not fired when `selected` is set from code.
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
    static override styles = [baseStyles, visuallyHiddenStyles, styles];

    readonly #aria = new HostAriaController(this, () =>
        this.renderRoot?.querySelector('table'),
    );

    /** The table's name. The host's `aria-label` or `aria-labelledby`, or a `caption`, name it too. @default undefined */
    @property() accessor label: string | undefined;

    /** What a table with no rows shows, the fallback of the `empty` slot. @default 'No data' */
    @property({ attribute: 'empty-label' }) accessor emptyLabel = 'No data';

    /** `framed`, on its own surface, or `plain`, with no frame or surface, in the colours of the panel it sits in. @default 'framed' */
    @property({ reflect: true }) accessor variant: TableVariant = 'framed';

    /** Draw lines between the columns, as well as between the rows. @default false */
    @property({ type: Boolean, attribute: 'column-lines', reflect: true })
    accessor columnLines = false;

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

    /** Add a checkbox column to select rows, and a bar for bulk actions. @default false */
    @property({ type: Boolean, reflect: true }) accessor selectable = false;

    /** The keys of the selected rows: each a row's `row-key` value, or its position in `rows`, as a string. Updated when the user selects. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor selected: readonly string[] = [];

    /** The count in the bar, a template with `{count}`, the selected rows, and `{total}`, all the rows. @default '{count} of {total} selected' */
    @property({ attribute: 'selection-label' })
    accessor selectionLabel = '{count} of {total} selected';

    /** The name of the header's checkbox. @default 'Select all rows' */
    @property({ attribute: 'select-all-label' })
    accessor selectAllLabel = 'Select all rows';

    /** The name of a row's checkbox, a template with `{row}`: the text of the row's header, or its position from 1 when it has none. @default 'Select {row}' */
    @property({ attribute: 'select-row-label' })
    accessor selectRowLabel = 'Select {row}';

    /** The name of the editor's cancel button. @default 'Cancel' */
    @property({ attribute: 'cancel-edit-label' })
    accessor cancelEditLabel = 'Cancel';

    /** The name of the editor's save button. @default 'Save' */
    @property({ attribute: 'save-edit-label' })
    accessor saveEditLabel = 'Save';

    /** Make the table a grid with one Tab stop, the arrow keys between its cells, and an editor in the cells of each column with `editable: true`. @default false */
    @property({ type: Boolean, reflect: true }) accessor editable = false;

    /** The cells the user has edited since the last `clearChanges()`. */
    get changes(): TableCellRef[] {
        return [...this.changed].map((ref) => {
            const [row = '', key = ''] = ref.split('\n');
            return { row, key };
        });
    }

    /** Forget the edited cells, such as once the page has saved them, and drop their changed marks. */
    clearChanges(): void {
        this.changed = new Set();
    }

    /** Whether the table is wider than its frame, which then scrolls. */
    @state() private accessor scrolls = false;

    @state() private accessor captionSlotted = false;

    /** The cell being edited: its row, its column, what the editor holds, whether it can be saved as a new value, why a value was refused, and whether the editor is a sheet. */
    @state() private accessor editing:
        | {
              row: string;
              key: string;
              draft: string;
              ready: boolean;
              error: string;
              sheet: boolean;
          }
        | undefined;

    /** The cells edited since the last `clearChanges()`, as `<row>\n<key>`. */
    @state() private accessor changed: ReadonlySet<string> = new Set();

    /** The message of each value in `rows` that fails its column's checks, by `<row>\n<key>`. */
    @state() private accessor invalid: ReadonlyMap<string, string> = new Map();

    /** The grid's Tab stop: a row's key, or `null` for the header row, and a cell's index in it. */
    #active: { row: string | null; col: number } = { row: null, col: 0 };

    /** Whether the cells and widgets carry the grid's tab stops. */
    #grid = false;

    /** Checks the values in `rows`, as an editor checks a typed one. */
    #probe: HTMLInputElement | undefined;

    #observer: ResizeObserver | undefined;

    /** Keeps the editor's card against its cell, in the top layer: under it, or above when there is no room below. */
    readonly #cardPosition = new PositionController(this, {
        anchor: () =>
            this.renderRoot.querySelector<HTMLElement>('[data-editing]'),
        panel: () => this.renderRoot.querySelector<HTMLElement>('.edit-card'),
        align: () => {
            const key = this.editing?.key;
            const align = this.columns.find((c) => c.key === key)?.align;
            return align === 'end' ? 'end' : 'start';
        },
        offset: 8,
        onAnchorHidden: (hidden) => {
            this.renderRoot
                .querySelector('.edit-card')
                ?.toggleAttribute('data-hidden', hidden);
        },
    });

    /** Whether the card is placed and followed. */
    #cardShown = false;

    /** The keys of the rows, in the order last shown. */
    #shown: string[] = [];

    /** The row picked last, where a Shift range starts. */
    #anchor: string | undefined;

    /** Whether Shift was held for the click that toggles a row's box. */
    #shift = false;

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
        // A root hydrated from server output fires no slotchange for the
        // caption the server already filled.
        readSlots(this.renderRoot);
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (
            changed.has('rows') ||
            changed.has('columns') ||
            changed.has('editable') ||
            changed.has('rowKey')
        ) {
            this.#checkRows();
        }
        this.#tabStops();
        this.#placeCard();
    }

    /* The editor's card floats in the top layer, so the frame doesn't clip
       it, against its cell. */
    #placeCard(): void {
        const card = this.renderRoot.querySelector<HTMLElement>('.edit-card');
        if (!card) {
            if (this.#cardShown) this.#cardPosition.stop();
            this.#cardShown = false;
            return;
        }
        // A table taken out of the page before its update lands shows nothing.
        if (!card.isConnected) return;
        if (supportsPopover() && !card.matches(':popover-open')) {
            card.showPopover();
        }
        if (!this.#cardShown) this.#cardPosition.start();
        else this.#cardPosition.update();
        this.#cardShown = true;
    }

    /* Each value in `rows` that an editor would refuse is marked. In the
       browser only, after the first render, so hydration sees what the
       server sent. */
    #checkRows(): void {
        const invalid = new Map<string, string>();
        if (this.editable) {
            this.rows.forEach((row, index) => {
                const name = this.#rowName(row, index);
                for (const column of this.columns) {
                    if (!this.#canEdit(column)) continue;
                    const message = this.#check(column, row, row[column.key]);
                    if (message) invalid.set(`${name}\n${column.key}`, message);
                }
            });
        }
        const same =
            invalid.size === this.invalid.size &&
            [...invalid].every(([k, v]) => this.invalid.get(k) === v);
        if (!same) this.invalid = invalid;
    }

    #canEdit(column: TableColumn): boolean {
        const kind =
            column.kind ?? (column.format !== undefined ? 'format' : 'text');
        return (
            this.editable &&
            column.editable === true &&
            column.render === undefined &&
            (kind === 'text' || kind === 'format')
        );
    }

    #isNumber(column: TableColumn, row: TableRow): boolean {
        return (
            column.editor === 'number' ||
            (column.editor === undefined && typeof row[column.key] === 'number')
        );
    }

    /** Sets an input's constraints from its column. */
    #constrain(input: HTMLInputElement, column: TableColumn, number: boolean) {
        input.type = number ? 'number' : 'text';
        input.required = column.required === true;
        for (const name of ['min', 'max', 'pattern'] as const) {
            const value = column[name];
            if (value === undefined || (name === 'pattern') === number) {
                input.removeAttribute(name);
            } else {
                input.setAttribute(name, String(value));
            }
        }
        if (number) input.step = String(column.step ?? 'any');
    }

    /** Why a value of `rows` fails its column's checks, or `''`. */
    #check(column: TableColumn, row: TableRow, value: unknown): string {
        if (isServer) return '';
        this.#probe ??= document.createElement('input');
        const probe = this.#probe;
        const number = this.#isNumber(column, row);
        this.#constrain(probe, column, number);
        probe.value = value == null ? '' : String(value);
        if (!probe.checkValidity()) return probe.validationMessage;
        return column.validate?.(value, row) || '';
    }

    /* The grid has one Tab stop: the active cell, or the sort button,
       checkbox or link it holds. Every other cell and widget takes -1, and
       the buttons of an actions cell are reached with Enter. */
    #tabStops(): void {
        const table = this.renderRoot.querySelector('table');
        if (!table || (!this.editable && !this.#grid)) return;
        const grid = this.editable;
        this.#grid = grid;
        const rows = this.#gridRows();
        const active = this.#activeCell(rows);
        for (const tr of rows) {
            for (const cell of Array.from(tr.cells)) {
                const target = this.#target(cell);
                for (const widget of cell.querySelectorAll<HTMLElement>(
                    ':scope > hmi-checkbox, :scope > .sort, :scope > slot > hmi-link',
                )) {
                    if (grid) widget.tabIndex = -1;
                    else widget.removeAttribute('tabindex');
                }
                for (const button of cell.querySelectorAll<HmiButton>(
                    '[part~="action"]',
                )) {
                    button.tabStop = grid ? false : undefined;
                }
                if (grid) {
                    if (target !== cell) cell.removeAttribute('tabindex');
                    target.tabIndex = cell === active ? 0 : -1;
                } else {
                    cell.removeAttribute('tabindex');
                }
            }
        }
    }

    /** The rows the grid moves through: the header row, then each body row. */
    #gridRows(): HTMLTableRowElement[] {
        const table = this.renderRoot.querySelector('table');
        if (!table) return [];
        return Array.from(table.rows).filter(
            (tr) =>
                tr.closest('thead') !== null || tr.dataset.key !== undefined,
        );
    }

    /** The active cell, kept inside the grid when rows or columns go. */
    #activeCell(rows = this.#gridRows()): HTMLTableCellElement | undefined {
        const tr =
            rows.find((r) =>
                this.#active.row === null
                    ? r.closest('thead') !== null
                    : r.dataset.key === this.#active.row,
            ) ?? rows[0];
        if (!tr) return undefined;
        const col = Math.min(this.#active.col, tr.cells.length - 1);
        return tr.cells[Math.max(col, 0)];
    }

    /** What takes focus in a cell: its sort button, checkbox or link, or the cell. */
    #target(cell: HTMLTableCellElement): HTMLElement {
        const widget = cell.querySelector<HTMLElement>(
            ':scope > hmi-checkbox, :scope > .sort',
        );
        if (widget) return widget;
        const slot = cell.querySelector<HTMLSlotElement>(':scope > slot');
        const link = slot?.querySelector<HTMLElement>(':scope > hmi-link');
        if (link && slot && slot.assignedNodes().length === 0) return link;
        return cell;
    }

    #cellOf(event: Event): HTMLTableCellElement | undefined {
        for (const node of event.composedPath()) {
            if (node === this) return undefined;
            if (
                node instanceof HTMLTableCellElement &&
                node.getRootNode() === this.renderRoot
            ) {
                return node;
            }
        }
        return undefined;
    }

    #coords(cell: HTMLTableCellElement): { row: string | null; col: number } {
        const tr = cell.parentElement as HTMLTableRowElement;
        return {
            row: tr.closest('thead') ? null : (tr.dataset.key ?? null),
            col: cell.cellIndex,
        };
    }

    #focusActive(): void {
        const cell = this.#activeCell();
        if (!cell) return;
        this.#tabStops();
        this.#target(cell).focus();
    }

    #moveTo(row: string | null, col: number): void {
        this.#active = { row, col };
        this.#focusActive();
    }

    /* The cell after or before the active one, in reading order. */
    #step(by: 1 | -1): { row: string | null; col: number } | undefined {
        const rows = this.#gridRows();
        const cell = this.#activeCell(rows);
        if (!cell) return undefined;
        const tr = cell.parentElement as HTMLTableRowElement;
        let r = rows.indexOf(tr);
        let c = cell.cellIndex + by;
        if (c < 0 || c >= tr.cells.length) {
            r += by;
            const next = rows[r];
            if (!next) return undefined;
            c = by === 1 ? 0 : next.cells.length - 1;
        }
        const next = rows[r] as HTMLTableRowElement;
        return {
            row: next.closest('thead') ? null : (next.dataset.key ?? null),
            col: c,
        };
    }

    #onFocusin(event: FocusEvent): void {
        if (!this.editable) return;
        const cell = this.#cellOf(event);
        if (!cell?.closest('tr')) return;
        const tr = cell.parentElement as HTMLTableRowElement;
        if (!tr.closest('thead') && tr.dataset.key === undefined) return;
        this.#active = this.#coords(cell);
        this.#tabStops();
    }

    #onKeydown(event: KeyboardEvent): void {
        // The editor's own keys, which may just have closed it, are not the
        // grid's.
        const path = event.composedPath();
        const from = path[0];
        if (
            !this.editable ||
            this.editing ||
            (from instanceof HTMLElement && from.classList.contains('editor'))
        ) {
            return;
        }
        const cell = this.#cellOf(event);
        if (!cell) return;
        const tr = cell.parentElement as HTMLTableRowElement;
        if (!tr.closest('thead') && tr.dataset.key === undefined) return;
        const action = path.find(
            (node): node is HmiButton =>
                node instanceof HTMLElement && node.matches('[part~="action"]'),
        );
        if (action) {
            this.#onActionKey(event, cell, action);
            return;
        }
        const rows = this.#gridRows();
        const r = rows.indexOf(tr);
        const c = cell.cellIndex;
        const rtl = getComputedStyle(this).direction === 'rtl';
        const at = (row: number, col: number) => {
            const target = rows[Math.max(0, Math.min(row, rows.length - 1))];
            if (!target) return;
            const coords = this.#coords(
                target.cells[0] as HTMLTableCellElement,
            );
            this.#moveTo(
                coords.row,
                Math.max(0, Math.min(col, target.cells.length - 1)),
            );
        };
        const ctrl = event.ctrlKey || event.metaKey;
        let handled = true;
        switch (event.key) {
            case 'ArrowRight':
                at(r, c + (rtl ? -1 : 1));
                break;
            case 'ArrowLeft':
                at(r, c + (rtl ? 1 : -1));
                break;
            case 'ArrowDown':
                at(r + 1, c);
                break;
            case 'ArrowUp':
                at(r - 1, c);
                break;
            case 'Home':
                at(ctrl ? 0 : r, 0);
                break;
            case 'End':
                at(ctrl ? rows.length - 1 : r, Number.MAX_SAFE_INTEGER);
                break;
            default:
                handled = this.#onCellKey(event, cell, tr);
        }
        if (handled) event.preventDefault();
    }

    /* Inside an actions cell: the arrow keys between its buttons, Escape back
       to the cell. */
    #onActionKey(
        event: KeyboardEvent,
        cell: HTMLTableCellElement,
        action: HmiButton,
    ): void {
        const buttons = Array.from(
            cell.querySelectorAll<HmiButton>('[part~="action"]'),
        );
        const i = buttons.indexOf(action);
        const rtl = getComputedStyle(this).direction === 'rtl';
        let next: HmiButton | undefined;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            cell.focus();
            return;
        }
        if (event.key === 'ArrowRight') next = buttons[i + (rtl ? -1 : 1)];
        else if (event.key === 'ArrowLeft') next = buttons[i + (rtl ? 1 : -1)];
        else return;
        event.preventDefault();
        next?.focus();
    }

    /** Enter, F2, Space and typing in a cell; whether the key was the grid's. */
    #onCellKey(
        event: KeyboardEvent,
        cell: HTMLTableCellElement,
        tr: HTMLTableRowElement,
    ): boolean {
        const key = tr.dataset.key;
        if (key === undefined) return false;
        const column = this.#columnOf(cell);
        const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
        if (event.key === ' ' && event.shiftKey && this.selectable) {
            if (cell.classList.contains('select')) return false;
            this.#shift = false;
            this.#selectRow(key, !this.selected.includes(key));
            return true;
        }
        if (event.key === 'Enter' || event.key === 'F2') {
            if (column && this.#canEdit(column)) {
                this.#startEdit(key, column);
                return true;
            }
            const first = cell.querySelector<HmiButton>('[part~="action"]');
            if (first && event.key === 'Enter') {
                first.focus();
                return true;
            }
            return false;
        }
        if (
            column &&
            this.#canEdit(column) &&
            plain &&
            event.key.length === 1
        ) {
            this.#startEdit(key, column, event.key);
            return true;
        }
        return false;
    }

    /** The column a body cell shows, or `undefined` for the checkbox column. */
    #columnOf(cell: HTMLTableCellElement): TableColumn | undefined {
        const index = cell.cellIndex - (this.selectable ? 1 : 0);
        return index < 0 ? undefined : this.columns[index];
    }

    #entry(name: string): { row: TableRow; index: number } | undefined {
        const index = this.rows.findIndex(
            (row, i) => this.#rowName(row, i) === name,
        );
        const row = this.rows[index];
        return row === undefined ? undefined : { row, index };
    }

    /* Opens the editor: with the cell's value, selected, or with the
       character typed. */
    #startEdit(name: string, column: TableColumn, typed?: string): void {
        const entry = this.#entry(name);
        if (!entry) return;
        const value = entry.row[column.key];
        this.editing = {
            row: name,
            key: column.key,
            draft: typed ?? (value == null ? '' : String(value)),
            ready: false,
            error: '',
            sheet: !isServer && matchMedia(SHEET_QUERY).matches,
        };
        this.updateComplete.then(() => {
            const input = this.#editor();
            if (!input) return;
            input.focus();
            if (typed === undefined) input.select();
            else this.#onEditorInput(input);
        });
    }

    #editor(): HTMLInputElement | null {
        return this.renderRoot.querySelector<HTMLInputElement>('.editor');
    }

    #cancelEdit(): void {
        this.editing = undefined;
        this.updateComplete.then(() => this.#focusActive());
    }

    /* Checks the editor's value and saves it into a copy of its row; false
       when it was refused, and the editor stays open with the message. */
    #commitEdit(): boolean {
        const edit = this.editing;
        if (!edit) return true;
        const input = this.#editor();
        const column = this.columns.find((c) => c.key === edit.key);
        const entry = this.#entry(edit.row);
        if (!input || !column || !entry) {
            this.editing = undefined;
            return true;
        }
        const number = this.#isNumber(column, entry.row);
        const refuse = (error: string) => {
            this.editing = { ...edit, draft: input.value, error };
            input.focus();
            return false;
        };
        if (!input.checkValidity()) return refuse(input.validationMessage);
        const value = editorValue(input, number);
        const message = column.validate?.(value, entry.row);
        if (message) return refuse(message);
        this.editing = undefined;
        const previous = entry.row[column.key];
        if (
            Object.is(previous, value) ||
            (missing(previous) && missing(value))
        ) {
            return true;
        }
        const row = { ...entry.row, [column.key]: value };
        const before = this.rows;
        const next = [...before];
        next[entry.index] = row;
        const ref = `${edit.row}\n${column.key}`;
        const marked = this.changed;
        this.rows = next;
        this.changed = new Set(marked).add(ref);
        const proceed = emit<TableCellChangeDetail>(
            this,
            'hmi-cell-change',
            { key: column.key, rowKey: edit.row, value, previous, row },
            { cancelable: true },
        );
        // A listener that cancels puts the old rows back, unless it has set
        // rows itself.
        if (!proceed && this.rows === next) {
            this.rows = before;
            this.changed = marked;
        }
        return true;
    }

    #onEditorKeydown(event: KeyboardEvent): void {
        if (event.key === 'Enter') {
            event.preventDefault();
            if (this.#commitEdit()) {
                this.updateComplete.then(() => this.#focusActive());
            }
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.#cancelEdit();
        } else if (event.key === 'Tab') {
            if (!this.#commitEdit()) {
                event.preventDefault();
                return;
            }
            const next = this.#step(event.shiftKey ? -1 : 1);
            if (next) {
                event.preventDefault();
                this.#active = next;
            }
            this.updateComplete.then(() => {
                if (next) this.#focusActive();
                else this.#tabStops();
            });
        }
    }

    /* What the editor holds: whether it is a new value that passes its
       checks, which lights the save button. Its message is shown only once
       a save is refused. */
    #onEditorInput(input: HTMLInputElement): void {
        const edit = this.editing;
        if (!edit) return;
        const column = this.columns.find((c) => c.key === edit.key);
        const entry = this.#entry(edit.row);
        let ready = false;
        if (column && entry) {
            const number = this.#isNumber(column, entry.row);
            const value = editorValue(input, number);
            const previous = entry.row[column.key];
            const same =
                Object.is(previous, value) ||
                (missing(previous) && missing(value));
            ready =
                !same &&
                input.checkValidity() &&
                !column.validate?.(value, entry.row);
        }
        this.editing = { ...edit, draft: input.value, ready, error: '' };
    }

    /* The save button does what Enter does. */
    #onSave(): void {
        if (this.#commitEdit()) {
            this.updateComplete.then(() => this.#focusActive());
        }
    }

    /* Leaving the card's field saves its value; one that is refused keeps it
       open. The sheet saves only on Enter or its save button: a press on its
       scrim cancels. */
    #onEditorBlur(): void {
        if (this.editing && !this.editing.sheet) this.#commitEdit();
    }

    /* The sheet's close button, its scrim and Escape cancel the edit. The
       sheet goes with the edit, so it isn't closed first. */
    #onSheetClose(event: Event): void {
        event.preventDefault();
        this.#cancelEdit();
    }

    /** The text either side of `{value}` in the column's `format`, such as a unit. */
    #affixes(column: TableColumn, row: TableRow): [string, string] {
        const parts = column.format?.split('{value}');
        if (parts?.length !== 2) return ['', ''];
        const tokens = this.#tokens(row, row[column.key]);
        return [
            applyTemplate(parts[0] ?? '', tokens).trim(),
            applyTemplate(parts[1] ?? '', tokens).trim(),
        ];
    }

    /* The editor: the row's name, the field with the column's name and the
       text around its value, a refused value's message under it, and the
       cancel and save buttons; in a card against its cell or in a bottom
       sheet. */
    #renderEditor() {
        const edit = this.editing;
        const column = edit && this.columns.find((c) => c.key === edit.key);
        const entry = edit && this.#entry(edit.row);
        if (!edit || !column || !entry) return nothing;
        const { row } = entry;
        const number = this.#isNumber(column, row);
        const [prefix, suffix] = this.#affixes(column, row);
        const title = this.#rowText(
            row,
            this.#rowHeaderIndex(),
            Math.max(0, this.#shown.indexOf(edit.row)),
        );
        const described = [
            prefix ? 'edit-prefix' : '',
            suffix ? 'edit-suffix' : '',
            edit.error ? 'edit-error' : '',
        ]
            .filter(Boolean)
            .join(' ');
        const body = html`<span class="edit-label" aria-hidden="true"
                >${column.label}</span
            ><span
                part="edit-field"
                class="edit-field"
                ?data-invalid=${edit.error !== ''}
                >${
                    prefix
                        ? html`<span class="edit-affix" id="edit-prefix"
                              >${prefix}</span
                          >`
                        : nothing
                }<input
                    part="editor"
                    class="editor"
                    type=${number ? 'number' : 'text'}
                    inputmode=${number ? 'decimal' : nothing}
                    enterkeyhint="done"
                    autofocus
                    .value=${live(edit.draft)}
                    ?required=${column.required === true}
                    min=${ifDefined(number ? column.min : undefined)}
                    max=${ifDefined(number ? column.max : undefined)}
                    step=${ifDefined(number ? String(column.step ?? 'any') : undefined)}
                    pattern=${ifDefined(number ? undefined : column.pattern)}
                    aria-label=${column.label}
                    aria-invalid=${edit.error ? 'true' : nothing}
                    aria-describedby=${described || nothing}
                    @input=${(event: Event) =>
                        this.#onEditorInput(event.target as HTMLInputElement)}
                    @keydown=${(event: KeyboardEvent) => this.#onEditorKeydown(event)}
                    @blur=${() => this.#onEditorBlur()}
                />${
                    suffix
                        ? html`<span class="edit-affix" id="edit-suffix"
                              >${suffix}</span
                          >`
                        : nothing
                }</span
            >${
                edit.error
                    ? html`<span
                          part="edit-error"
                          class="edit-error"
                          id="edit-error"
                          role="alert"
                          >${statusIcon('danger')}<span>${edit.error}</span></span
                      >`
                    : nothing
            }`;
        const cancel = html`<hmi-button
            part="edit-button edit-cancel"
            class="edit-button edit-cancel"
            slot=${edit.sheet ? 'actions' : nothing}
            variant="ghost"
            .tabStop=${false}
            @click=${() => this.#cancelEdit()}
            >${this.cancelEditLabel}</hmi-button
        >`;
        const save = html`<hmi-button
            part="edit-button edit-save"
            class="edit-button edit-save"
            slot=${edit.sheet ? 'actions' : nothing}
            variant="primary"
            .tabStop=${false}
            aria-disabled=${edit.ready ? nothing : 'true'}
            @click=${() => this.#onSave()}
            >${this.saveEditLabel}</hmi-button
        >`;
        if (edit.sheet) {
            return html`<hmi-drawer
                part="edit-sheet"
                class="edit-sheet"
                side="bottom"
                open
                heading=${title}
                @pointerdown=${keepFocus}
                @hmi-close=${(event: Event) => this.#onSheetClose(event)}
                ><span class="edit-body">${body}</span>${cancel}${save}</hmi-drawer
            >`;
        }
        return html`<div
            part="edit-card"
            class="edit-card"
            popover="manual"
            role="group"
            aria-label=${title}
            @pointerdown=${keepFocus}
        >
            <span class="edit-title" aria-hidden="true">${title}</span>
            <span class="edit-body">${body}</span>
            <span class="edit-actions">${cancel}${save}</span>
        </div>`;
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

    /* A box in a row: with Shift, every row from the one picked last to this
       one, in the order shown, takes the box's new state. */
    #selectRow(name: string, checked: boolean): void {
        const from =
            this.#anchor === undefined ? -1 : this.#shown.indexOf(this.#anchor);
        const to = this.#shown.indexOf(name);
        const names =
            this.#shift && from !== -1 && to !== -1
                ? this.#shown.slice(Math.min(from, to), Math.max(from, to) + 1)
                : [name];
        this.#shift = false;
        this.#anchor = name;
        this.#select(names, checked);
    }

    /* The header's box selects every row, or clears them once all are. */
    #selectAll(): void {
        const current = new Set(this.selected);
        const all =
            this.#shown.length > 0 && this.#shown.every((k) => current.has(k));
        this.#anchor = undefined;
        this.#select(this.#shown, !all);
    }

    #select(names: readonly string[], checked: boolean): void {
        const previous = this.selected;
        const current = new Set(previous);
        const change = new Set(names);
        const next = checked
            ? [...previous, ...names.filter((k) => !current.has(k))]
            : previous.filter((k) => !change.has(k));
        if (next.length === previous.length) {
            // Nothing changed, so nothing fires; the box shows the old state.
            this.requestUpdate();
            return;
        }
        this.selected = next;
        const proceed = emit<TableSelectionChangeDetail>(
            this,
            'hmi-selection-change',
            { selected: [...next] },
            { cancelable: true },
        );
        // A listener that cancels puts the old selection back, unless it has
        // set one itself.
        if (!proceed && this.selected === next) this.selected = previous;
    }

    /** The text that names a row: its row header's, as a box's name reads it. */
    #rowText(row: TableRow, headerIndex: number, position: number): string {
        const column = this.columns[headerIndex];
        if (column === undefined || missing(row[column.key])) {
            return String(position + 1);
        }
        if (column.render) {
            const content = column.render(row);
            return typeof content === 'string'
                ? content
                : content instanceof Node
                  ? (content.textContent ?? '').trim()
                  : this.#text(column, row);
        }
        return this.#text(column, row);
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
        const entries = this.#sortedRows();
        this.#shown = entries.map(({ row, index }) =>
            this.#rowName(row, index),
        );
        const picked = new Set(this.selected);
        const count = this.#shown.filter((k) => picked.has(k)).length;
        const span = this.columns.length + (this.selectable ? 1 : 0);
        return html`${this.selectable ? this.#bulk(count) : nothing}<div
            part="base"
            class="base"
            role=${this.scrolls && (name !== nothing || this.captionSlotted) ? 'region' : nothing}
            tabindex=${this.scrolls && !this.editable ? '0' : nothing}
            aria-label=${this.scrolls ? name : nothing}
            aria-labelledby=${this.scrolls && name === nothing && this.captionSlotted ? 'caption' : nothing}
        >
            <table
                part="table"
                class="table"
                role=${this.editable ? 'grid' : nothing}
                aria-label=${name}
                @keydown=${(event: KeyboardEvent) => this.#onKeydown(event)}
                @focusin=${(event: FocusEvent) => this.#onFocusin(event)}
                @dblclick=${(event: MouseEvent) => this.#onDblclick(event)}
                @pointerdown=${(event: PointerEvent) => this.#onPointerdown(event)}
                @click=${(event: MouseEvent) => this.#onClick(event)}
            >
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
                        ${this.selectable ? this.#selectHeader(count) : nothing}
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
                                      colspan=${span}
                                  >
                                      <slot name="empty">${this.emptyLabel}</slot>
                                  </td>
                              </tr>`
                            : entries.map(({ row, index }, position) =>
                                  this.#row(
                                      row,
                                      index,
                                      position,
                                      headerIndex,
                                      picked,
                                  ),
                              )
                    }
                </tbody>
            </table>
        </div>${this.#renderEditor()}`;
    }

    /* A phone gives no reliable double click, so a touch or a pen opens the
       editor of the cell that already had focus as it went down: the first
       tap moves focus, the second edits. */
    #tapped: HTMLTableCellElement | undefined;

    #onPointerdown(event: PointerEvent): void {
        const cell = this.#cellOf(event);
        this.#tapped =
            event.pointerType !== 'mouse' &&
            cell !== undefined &&
            this.shadowRoot?.activeElement === cell
                ? cell
                : undefined;
    }

    #onClick(event: MouseEvent): void {
        const tapped = this.#tapped;
        this.#tapped = undefined;
        if (tapped !== undefined && this.#cellOf(event) === tapped) {
            this.#onDblclick(event);
        }
    }

    #onDblclick(event: MouseEvent): void {
        if (!this.editable || this.editing) return;
        const cell = this.#cellOf(event);
        const key = (cell?.parentElement as HTMLTableRowElement | null)?.dataset
            .key;
        const column = cell && this.#columnOf(cell);
        if (key !== undefined && column && this.#canEdit(column)) {
            this.#startEdit(key, column);
        }
    }

    /* The count, read out by a screen reader as it changes, and shown in a bar
       with the page's buttons while a row is selected. */
    #bulk(count: number) {
        const text = applyTemplate(this.selectionLabel, {
            count,
            total: this.#shown.length,
        });
        return html`<div part="bulk" class="bulk" ?hidden=${count === 0}>
                <span part="bulk-count" class="bulk-count" aria-hidden="true"
                    >${text}</span
                >
                <slot name="bulk-actions"></slot>
            </div>
            <span class="visually-hidden" role="status">${text}</span>`;
    }

    #selectHeader(count: number) {
        const total = this.#shown.length;
        return html`<th part="header select" class="header select" scope="col">
            <hmi-checkbox
                part="select-box"
                aria-label=${this.selectAllLabel}
                ?disabled=${total === 0}
                .checked=${live(total > 0 && count === total)}
                .indeterminate=${live(count > 0 && count < total)}
                @hmi-change=${(event: Event) => {
                    event.stopPropagation();
                    this.#selectAll();
                }}
            ></hmi-checkbox>
        </th>`;
    }

    #selectCell(name: string, label: string, checked: boolean) {
        return html`<td
            part="select"
            class="select"
            @click=${(event: MouseEvent) => {
                this.#shift = event.shiftKey;
            }}
        >
            <hmi-checkbox
                part="select-box"
                aria-label=${applyTemplate(this.selectRowLabel, { row: label })}
                .checked=${live(checked)}
                @hmi-change=${(event: CustomEvent<{ checked: boolean }>) => {
                    event.stopPropagation();
                    this.#selectRow(name, event.detail.checked);
                }}
            ></hmi-checkbox>
        </td>`;
    }

    #row(
        row: TableRow,
        index: number,
        position: number,
        headerIndex: number,
        picked: ReadonlySet<string>,
    ) {
        const name = this.#rowName(row, index);
        const selected = this.selectable && picked.has(name);
        /* A row whose naming value is missing has no row header: an empty
           header cell would name nothing. */
        const header = this.columns[headerIndex];
        const named =
            header !== undefined &&
            (header.render !== undefined || !missing(row[header.key]));
        const headerId = named ? `row-${position}` : undefined;
        return html`<tr
            part="row"
            class="row"
            data-key=${name}
            ?data-selected=${selected}
        >
            ${
                this.selectable
                    ? this.#selectCell(
                          name,
                          this.#rowText(row, headerIndex, position),
                          selected,
                      )
                    : nothing
            }
            ${this.columns.map((column, i) => {
                const ref = `${name}\n${column.key}`;
                const edited =
                    this.editing?.row === name &&
                    this.editing.key === column.key;
                const grid = this.editable;
                const content = html`<slot name=${`cell-${name}-${column.key}`}
                    >${this.#cell(column, row, headerId)}</slot
                >`;
                const invalid = grid ? this.invalid.get(ref) : undefined;
                const changed = grid && this.changed.has(ref);
                const editable = grid && this.#canEdit(column);
                const readonly = grid && !editable ? 'true' : nothing;
                return named && i === headerIndex
                    ? html`<th
                          part="cell row-header"
                          class="cell row-header"
                          scope="row"
                          id=${ifDefined(headerId)}
                          data-align=${column.align ?? 'start'}
                          style=${styleMap(column.style ?? {})}
                          ?data-editable=${editable}
                          ?data-editing=${edited}
                          ?data-changed=${changed}
                          ?data-invalid=${invalid !== undefined}
                          aria-invalid=${invalid !== undefined ? 'true' : nothing}
                          aria-description=${invalid ?? nothing}
                          aria-readonly=${readonly}
                      >
                          ${content}
                      </th>`
                    : html`<td
                          part="cell"
                          class="cell"
                          data-align=${column.align ?? 'start'}
                          style=${styleMap(column.style ?? {})}
                          ?data-editable=${editable}
                          ?data-editing=${edited}
                          ?data-changed=${changed}
                          ?data-invalid=${invalid !== undefined}
                          aria-invalid=${invalid !== undefined ? 'true' : nothing}
                          aria-description=${invalid ?? nothing}
                          aria-readonly=${readonly}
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
