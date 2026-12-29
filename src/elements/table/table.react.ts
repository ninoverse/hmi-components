import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiTable,
    type TableActionDetail,
    type TableCellChangeDetail,
    type TableSelectionChangeDetail,
    type TableSortDetail,
} from './table.js';

export type {
    TableActionDetail,
    TableAlign,
    TableBadgeVariant,
    TableCellChangeDetail,
    TableCellContent,
    TableCellKind,
    TableCellRef,
    TableColumn,
    TableEditor,
    TableRow,
    TableRowKeyFn,
    TableSelectionChangeDetail,
    TableSortDetail,
    TableSortDir,
    TableVariant,
} from './table.js';

/**
 * React wrapper for `<hmi-table>`.
 *
 * `rowKey` is v5's `getRowKey`: a field name, or a function of the row and its
 * position. `noSort` is v5's `sortable={false}`. A column's `render` returns a
 * string, a Lit template or a DOM node, never JSX: for a React element in a
 * cell, pass it as a child with `slot="cell-<rowKey>-<columnKey>"`, and for the
 * header `slot="header-<columnKey>"`, for the caption `slot="caption"` and for
 * a table with no rows `slot="empty"`. `onSort` and `onAction` receive the
 * event, so read `event.detail`, whose `key` is `null` once a third click puts
 * back the order of `rows`; `event.preventDefault()` in `onSort` keeps the old
 * sort. `onSelectionChange` reads `event.detail.selected`, the keys of the
 * selected rows as strings; `event.preventDefault()` keeps the old selection.
 * Buttons for the selected rows go in as children with `slot="bulk-actions"`.
 * `onCellChange` reads `event.detail` (`{ key, rowKey, value, previous, row }`)
 * once `rows` holds the edit, and `event.preventDefault()` puts the old rows
 * back. A component that keeps `rows` in state sets it from
 * `event.target.rows`, or `event.detail.row`, so the next render keeps the
 * edit.
 *
 * @example
 * <Table
 *   label="People"
 *   columns={[{ key: 'name', label: 'Name' }]}
 *   rows={rows}
 *   rowKey="id"
 *   onSort={(e) => console.log(e.detail.key, e.detail.dir)}
 * />
 */
export const Table = createComponent({
    tagName: 'hmi-table',
    elementClass: HmiTable,
    react: React,
    displayName: 'Table',
    events: {
        onSort: 'hmi-sort' as EventName<CustomEvent<TableSortDetail>>,
        onAction: 'hmi-action' as EventName<CustomEvent<TableActionDetail>>,
        onCellChange: 'hmi-cell-change' as EventName<
            CustomEvent<TableCellChangeDetail>
        >,
        onSelectionChange: 'hmi-selection-change' as EventName<
            CustomEvent<TableSelectionChangeDetail>
        >,
    },
});
