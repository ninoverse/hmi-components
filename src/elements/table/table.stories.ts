import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import '../card/card.js';
import './table.js';
import type {
    HmiTable,
    TableActionDetail,
    TableColumn,
    TableRow,
} from './table.js';

type Args = Pick<
    HmiTable,
    | 'columns'
    | 'rows'
    | 'rowKey'
    | 'columnLines'
    | 'noSort'
    | 'sortKey'
    | 'sortDir'
    | 'label'
    | 'emptyLabel'
    | 'variant'
    | 'selectable'
    | 'selected'
    | 'editable'
>;

const ROWS: TableRow[] = [
    {
        id: 'ada',
        name: 'Ada Lovelace',
        role: 'Analyst',
        commits: 142,
        status: 'active',
    },
    {
        id: 'alan',
        name: 'Alan Turing',
        role: 'Theoretician',
        commits: 87,
        status: 'pending',
    },
    {
        id: 'grace',
        name: 'Grace Hopper',
        role: 'Compiler',
        commits: 231,
        status: 'active',
    },
    {
        id: 'linus',
        name: 'Linus Torvalds',
        role: 'Maintainer',
        commits: 64,
        status: 'idle',
    },
];

const COLUMNS: TableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'role', label: 'Role' },
    { key: 'commits', label: 'Commits', align: 'end' },
];

const meta = {
    title: 'Components/Data display/Table',
    component: 'hmi-table',
    tags: ['autodocs'],
    args: {
        columns: COLUMNS,
        rows: ROWS,
        rowKey: 'id',
        columnLines: false,
        noSort: false,
        sortKey: null,
        sortDir: 'asc',
        label: 'Contributors',
        emptyLabel: 'No data',
        variant: 'framed',
        selectable: false,
        selected: [],
        editable: false,
    },
    argTypes: {
        columns: { control: 'object' },
        rows: { control: 'object' },
        rowKey: { control: 'text' },
        columnLines: { control: 'boolean' },
        noSort: { control: 'boolean' },
        sortKey: { control: 'text' },
        sortDir: { control: 'inline-radio', options: ['asc', 'desc'] },
        label: { control: 'text' },
        emptyLabel: { control: 'text' },
        variant: { control: 'inline-radio', options: ['framed', 'plain'] },
        selectable: { control: 'boolean' },
        selected: { control: 'object' },
        editable: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-table
            .columns=${args.columns}
            .rows=${args.rows}
            .rowKey=${args.rowKey}
            ?no-sort=${args.noSort}
            .sortKey=${args.sortKey}
            .sortDir=${args.sortDir}
            label=${ifDefined(args.label)}
            empty-label=${args.emptyLabel}
            variant=${args.variant}
            ?column-lines=${args.columnLines}
            ?selectable=${args.selectable}
            .selected=${args.selected}
            ?editable=${args.editable}
        ></hmi-table>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Table } from \'@ninoverse/hmi-components/react/table\'` — `<Table columns={columns} rows={rows} rowKey="id" onSort={(e) => …} />`. `rowKey` is v5\'s `getRowKey` and `noSort` is `sortable={false}`. A column\'s `render` returns a string, a Lit template or a DOM node, never JSX: put a React element in a cell as a child with `slot="cell-<rowKey>-<columnKey>"`. `onSelectionChange` reads `event.detail.selected`, and `onCellChange` `event.detail` once `rows` holds the edit.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** Headers sort on click: ascending, descending, then the order of `rows` again. The first column names its rows, as row headers. `label` names the table. */
export const Default: Story = {};

/** `sort-key` and `sort-dir` set the sort from outside; a click on a header updates them. */
export const Sorted: Story = { args: { sortKey: 'commits', sortDir: 'desc' } };

/** `no-sort` turns sorting off for every column. */
export const NoSort: Story = { args: { noSort: true } };

/** `sortable: false` opts one column out. */
export const ColumnNotSortable: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name' },
            { key: 'role', label: 'Role', sortable: false },
            { key: 'commits', label: 'Commits', align: 'end' },
        ],
    },
};

/** `format` is a `{token}` template over the row, with `{value}` for the column's own value. */
export const FormattedCells: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name' },
            { key: 'role', label: 'Role', format: '{value} ({name})' },
            { key: 'commits', label: 'Commits', format: '{value} commits' },
        ],
    },
};

/** `kind: 'badge'` shows the value in a badge; `badgeVariant` maps values to variants. */
export const Badges: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name' },
            {
                key: 'status',
                label: 'Status',
                sortable: false,
                kind: 'badge',
                badgeDot: true,
                badgeVariant: { active: 'success', pending: 'warning' },
            },
        ],
    },
};

/** `kind: 'link'` shows a link whose `href` is a `{token}` template over the row. */
export const Links: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name', kind: 'link', href: '/people/{id}' },
            { key: 'role', label: 'Role' },
        ],
    },
};

/** `kind: 'actions'` shows a button per action, and activating one fires `hmi-action` with `{ value, row }`. */
export const Actions: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name' },
            {
                key: 'id',
                label: 'Actions',
                sortable: false,
                kind: 'actions',
                actions: [
                    { label: 'Edit', value: 'edit' },
                    { label: 'Delete', value: 'delete', variant: 'danger' },
                ],
            },
        ],
    },
    render: (args) =>
        html`<hmi-table
            .columns=${args.columns}
            .rows=${args.rows}
            row-key="id"
            @hmi-action=${(e: CustomEvent<TableActionDetail>) =>
                console.log('hmi-action', e.detail)}
        ></hmi-table>`,
};

/** `render` returns a string, a Lit template or a DOM node; it wins over `kind`. */
export const RenderFunction: Story = {
    args: {
        columns: [
            { key: 'name', label: 'Name' },
            {
                key: 'status',
                label: 'Status',
                sortable: false,
                render: (row) =>
                    html`<span
                        style="display: inline-flex; align-items: center; gap: 0.5em"
                        ><svg
                            viewBox="0 0 16 16"
                            width="16"
                            height="16"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.7"
                            stroke-linecap="round"
                            aria-hidden="true"
                        >
                            ${
                                row.status === 'active'
                                    ? html`<path d="M3 8.5l3 3 7-7" />`
                                    : html`<circle cx="8" cy="8" r="5" />`
                            }</svg
                        >${String(row.status)}</span
                    >`,
            },
        ],
    },
};

/** A slotted element named `cell-<rowKey>-<columnKey>` replaces that cell; `header-<columnKey>` replaces a header's label. */
export const Slots: Story = {
    render: (args) =>
        html`<hmi-table
            .columns=${args.columns}
            .rows=${args.rows}
            row-key="id"
            sort-key="commits"
            ><b slot="header-name">Who</b
            ><em slot="cell-grace-role">Grace's custom role</em></hmi-table
        >`,
};

/** A `caption` slot is a visible caption, which names the table. */
export const Caption: Story = {
    args: { label: undefined },
    render: (args) =>
        html`<hmi-table .columns=${args.columns} .rows=${args.rows} row-key="id"
            ><span slot="caption">Contributors this quarter</span></hmi-table
        >`,
};

/** With no rows the table shows `empty-label`, or what the `empty` slot holds. */
export const Empty: Story = {
    args: { rows: [], emptyLabel: 'No contributors yet' },
};

/** `column-lines` draws lines between the columns too. */
export const ColumnLines: Story = { args: { columnLines: true } };

/** `variant="plain"` drops the frame and the surface, for a table inside a card, and takes the card's colours. */
export const PlainInACard: Story = {
    args: { variant: 'plain' },
    render: (args) =>
        html`<div style="display: grid; gap: 16px; max-width: 560px">
            <hmi-card
                ><hmi-table
                    variant="plain"
                    label="Contributors"
                    .columns=${args.columns}
                    .rows=${args.rows}
                    row-key="id"
                ></hmi-table
            ></hmi-card>
            <hmi-card variant="ink"
                ><hmi-table
                    variant="plain"
                    label="Contributors"
                    sort-key="commits"
                    sort-dir="desc"
                    .columns=${args.columns}
                    .rows=${args.rows}
                    row-key="id"
                ></hmi-table
            ></hmi-card>
        </div>`,
};

/** A column's `align` puts its header and cells at the `start`, `center` or `end`, and mirrors right to left; `rowHeader` moves the row headers to another column. */
export const AlignmentAndRowHeader: Story = {
    args: {
        columns: [
            { key: 'commits', label: 'Commits', align: 'end' },
            { key: 'name', label: 'Name', rowHeader: true },
            { key: 'status', label: 'Status', align: 'center' },
        ],
    },
    render: (args) =>
        html`<div style="display: grid; gap: 16px">
            <hmi-table .columns=${args.columns} .rows=${args.rows} label="Left to right"></hmi-table>
            <hmi-table dir="rtl" .columns=${args.columns} .rows=${args.rows} label="Right to left"></hmi-table>
        </div>`,
};

/** `selectable` adds a box per row and one in the header, which shows a dash while only some rows are selected; Shift with a click or Space selects a range. `selected` holds the row keys. While a row is selected, a bar shows the count and the buttons in the `bulk-actions` slot. */
export const Selectable: Story = {
    args: { selectable: true, selected: ['ada', 'grace'] },
    render: (args) =>
        html`<div style="display: grid; gap: 16px">
            <hmi-table
                selectable
                label="Contributors"
                row-key="id"
                .columns=${args.columns}
                .rows=${args.rows}
                .selected=${args.selected}
                @hmi-selection-change=${(e: CustomEvent) =>
                    console.log('hmi-selection-change', e.detail)}
                ><hmi-button slot="bulk-actions" size="small" variant="secondary"
                    >Export</hmi-button
                ><hmi-button slot="bulk-actions" size="small" variant="danger"
                    >Remove</hmi-button
                ></hmi-table
            >
            <hmi-card
                ><hmi-table
                    selectable
                    variant="plain"
                    label="Contributors in a card"
                    row-key="id"
                    .columns=${args.columns}
                    .rows=${args.rows}
                    .selected=${args.selected}
                ></hmi-table
            ></hmi-card>
        </div>`,
};

const RECIPES: TableRow[] = [
    { id: 'a', recipe: 'Base A', temp: 72, time: 45, note: 'House blend' },
    { id: 'b', recipe: 'Base B', temp: 78, time: 40, note: '' },
    { id: 'g', recipe: 'Glaze', temp: 65, time: 30, note: 'Thin' },
    { id: 'f', recipe: 'Filling', temp: 55, time: -5, note: '' },
];

/** `editable` makes a grid with one Tab stop and the arrow keys. A column with `editable: true` edits on Enter, F2, a double click, a touch on the focused cell or typing, in a card under the cell, or a bottom sheet on a phone; Enter or Tab saves, Escape cancels. `min`, `max`, `step`, `required`, `pattern` and `validate` check a value: one that fails is refused, and one in `rows` that fails is marked, as the filling's time is. An edited cell stays marked until `clearChanges()`. */
export const Editable: Story = {
    args: { editable: true, columns: [], rows: RECIPES },
    render: (args) =>
        html`<hmi-table
            editable
            selectable
            label="Recipes"
            row-key="id"
            .columns=${[
                { key: 'recipe', label: 'Recipe' },
                {
                    key: 'temp',
                    label: 'Temp °C',
                    editable: true,
                    min: 1,
                    max: 120,
                    align: 'end',
                },
                {
                    key: 'time',
                    label: 'Time min',
                    editable: true,
                    min: 1,
                    align: 'end',
                },
                {
                    key: 'note',
                    label: 'Note',
                    editable: true,
                    sortable: false,
                    validate: (value: unknown) =>
                        String(value ?? '').length > 20
                            ? 'At most 20 characters'
                            : null,
                },
            ]}
            .rows=${args.rows}
            @hmi-cell-change=${(e: CustomEvent) =>
                console.log('hmi-cell-change', e.detail)}
        ></hmi-table>`,
};
