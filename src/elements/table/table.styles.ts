import { css } from 'lit';
import { bubbleStyles } from '../shared/bubble.styles.js';

/* Table — wrapped in a surface card with asymmetric leaf corners, or plain
   inside a panel. Sortable headers hold a <button>, so the keyboard works
   natively, and the whole header cell is its target; the sorted column's
   arrow is primary, pointing up for ascending and down for descending.
   Ported from src/components/styled/table.styled.css. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        --_rule: var(--outline-variant);
        --_hover: var(--surface-container);
        --_arrow: var(--primary);
        --_selected: color-mix(in srgb, var(--primary) 10%, transparent);
        overflow-x: auto;
        /* A column is never narrower than its longest word, whatever a panel
           around the table sets, such as a card's overflow-wrap: anywhere:
           the frame scrolls instead. */
        overflow-wrap: break-word;
        background: var(--surface-container-high);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
    }

    .table {
        width: 100%;
        border-collapse: collapse;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        color: var(--on-background);
    }

    .caption {
        caption-side: top;
        text-align: start;
        padding: var(--space-6) var(--space-8) 0;
        font-size: calc(var(--_base) * 1.75);
        font-weight: 700;
    }

    .header,
    .cell,
    .select,
    .empty {
        text-align: start;
        padding: var(--space-6) var(--space-8);
        border-bottom: calc(var(--_base) * 0.125) solid var(--_rule);
    }

    /* Lines between the columns too. */
    :host([column-lines]) :is(.header, .cell, .select):not(:first-child) {
        border-inline-start: calc(var(--_base) * 0.125) solid var(--_rule);
    }

    .row-header {
        font-weight: inherit;
    }

    [data-align='center'] {
        text-align: center;
    }

    [data-align='end'] {
        text-align: end;
        font-variant-numeric: tabular-nums;
    }

    .header {
        position: relative;
        font-size: calc(var(--_base) * 1.5);
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--on-surface-variant);
        background: var(--surface-container);
    }

    .label {
        line-height: 1.2;
    }

    .sort {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        padding: 0;
        margin: 0;
        background: transparent;
        border: 0;
        color: inherit;
        font: inherit;
        text-align: inherit;
        text-transform: inherit;
        letter-spacing: inherit;
        cursor: default;
        border-radius: var(--corner-extra-small);
        transition:
            color var(--duration-short-3) var(--easing-standard),
            box-shadow var(--duration-short-3) var(--easing-standard);
    }

    /* The whole header cell is the button's target. */
    .sort::after {
        content: '';
        position: absolute;
        inset: 0;
        transition: background var(--duration-short-3) var(--easing-standard);
    }

    .sort:hover {
        color: var(--on-background);
    }

    .sort:hover::after {
        background: color-mix(in srgb, currentColor 6%, transparent);
    }

    .sort-icon {
        display: inline-flex;
        color: inherit;
        transition:
            color var(--duration-short-3) var(--easing-standard),
            transform var(--duration-short-3) var(--easing-spring);
    }

    .sort-icon svg {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
    }

    .header[data-sort='asc'] .sort-icon,
    .header[data-sort='desc'] .sort-icon {
        color: var(--_arrow);
    }

    .header[data-sort='desc'] .sort-icon {
        transform: rotate(180deg);
    }

    .row {
        transition: background var(--duration-short-3) var(--easing-standard);
    }

    .row[data-selected] {
        background: var(--_selected);
    }

    /* Only under a pointer that hovers: a touch would leave its row tinted. */
    @media (hover: hover) {
        .row:hover {
            background: var(--_hover);
        }

        .row[data-selected]:hover {
            background: color-mix(in srgb, var(--_selected), var(--_hover));
        }
    }

    /* The checkbox column: as narrow as its box, which sits in the middle
       of its row, as the other cells' content does. */
    .select {
        width: 0;
        padding-inline-end: 0;
        vertical-align: middle;
    }

    :host([column-lines]) .select {
        padding-inline-end: var(--space-8);
    }

    .row:last-child .select {
        border-bottom: 0;
    }

    /* The bar of a selectable table, over it while a row is selected. */
    .bulk {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-2) var(--space-4);
        margin-bottom: var(--space-4);
        padding: var(--space-4) var(--space-6);
        background: var(--secondary-container);
        color: var(--on-secondary-container);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
    }

    .bulk[hidden] {
        display: none;
    }

    .bulk-count {
        flex: 1 1 auto;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }

    .row:last-child .cell,
    .empty {
        border-bottom: 0;
    }

    /* An editable table is a grid: its focused cell draws a frame inside its
       edges, where the table's own can't clip it: grey, or in the focus
       ring's colour on a cell that opens an editor. */
    .table[role='grid'] :is(.cell, .header, .select):focus,
    .cell[data-editing] {
        outline: calc(var(--_base) * 0.25) solid
            var(--on-panel-outline, var(--outline));
        outline-offset: calc(var(--_base) * -0.25);
        border-radius: 0;
    }

    /* A cell that opens an editor: a faint pencil in its corner, and, under
       the pointer, with focus or while its editor is open, a tint, with the
       pencil cut out of a solid tab. Both are as wide as the cell's padding,
       so they never cover the value. */
    .cell[data-editable] {
        position: relative;
    }

    .cell[data-editable]::before {
        content: '';
        position: absolute;
        inset-block-start: 0;
        inset-inline-start: 0;
        inline-size: var(--space-8);
        block-size: var(--space-8);
        border-end-end-radius: var(--corner-extra-small);
        background: currentColor;
        opacity: 0.35;
        mask: var(--_pencil) center / 68% no-repeat;
        pointer-events: none;
    }

    @media (hover: hover) {
        .cell[data-editable]:hover {
            background: color-mix(in srgb, var(--_focus-ring) 8%, transparent);
            box-shadow: inset 0 0 0 calc(var(--_base) * 0.125)
                var(--on-panel-outline, var(--outline));
            cursor: text;
        }

        .cell[data-editable]:hover::before {
            background: var(--on-panel-outline, var(--outline));
            mask: var(--_tab);
            opacity: 1;
        }
    }

    .table[role='grid'] .cell[data-editable]:is(:focus, [data-editing]) {
        background: color-mix(in srgb, var(--_focus-ring) 8%, transparent);
        outline-color: var(--_focus-ring);
    }

    .cell[data-editable]:is(:focus, [data-editing])::before {
        background: var(--_focus-ring);
        mask: var(--_tab);
        opacity: 1;
    }

    .base {
        --_pencil: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20h4L19 9l-4-4L4 16z'/%3E%3Cpath d='M13.5 6.5l4 4'/%3E%3C/svg%3E");
        --_tab:
            var(--_pencil) center / 68% no-repeat exclude,
            linear-gradient(#000 0 0);
    }

    /* A cell edited and not yet saved, and one whose value fails its checks:
       a corner at the cell's top end, and the failing value in the error
       colour. */
    .cell:is([data-changed], [data-invalid]):not([data-editing])::after {
        content: '';
        position: absolute;
        inset-block-start: 0;
        inset-inline-end: 0;
        inline-size: calc(var(--_base) * 1.25);
        block-size: calc(var(--_base) * 1.25);
        background: var(--_mark);
        clip-path: polygon(0 0, 100% 0, 100% 100%);
        pointer-events: none;
    }

    .cell:dir(rtl):is([data-changed], [data-invalid])::after {
        clip-path: polygon(0 0, 100% 0, 0 100%);
    }

    .cell[data-changed] {
        --_mark: var(--warning);
    }

    .cell[data-invalid] {
        --_mark: var(--error);
        color: var(--error);
        font-weight: 600;
    }

    /* The editor's card: under its cell, or above when there is no room
       below, with the shared bubble's arrow at the cell's middle. */
    .edit-card {
        --_arrow: calc(var(--_base) * 1.5);
        position: fixed;
        inset: auto;
        margin: 0;
        overflow: visible;
        box-sizing: border-box;
        display: grid;
        gap: var(--space-6);
        width: min(calc(var(--_base) * 40), calc(100vw - 16px));
        padding: var(--space-8);
        border: 0;
        border-radius: var(--corner-medium);
        background: var(--surface-container-lowest);
        color: var(--on-surface);
        box-shadow: var(--elevation-3);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 400;
        line-height: 1.4;
        text-align: start;
        white-space: normal;
    }

    .edit-card[data-hidden] {
        visibility: hidden;
    }

    @supports not selector(:popover-open) {
        .edit-card {
            z-index: 1000;
        }
    }

    .edit-title {
        font-weight: 600;
    }

    .edit-body {
        display: grid;
        gap: var(--space-4);
    }

    .edit-label {
        color: var(--on-surface-variant);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 600;
    }

    /* The field: its input, and the text around the value, such as a unit,
       either side of it. */
    .edit-field {
        display: flex;
        align-items: center;
        gap: var(--space-4);
        min-height: calc(var(--_base) * 6);
        box-sizing: border-box;
        padding-inline: var(--space-8);
        border: calc(var(--_base) * 0.125) solid var(--outline);
        border-radius: var(--corner-extra-small);
        background: var(--surface-container-lowest);
        color: var(--on-surface);
        font-size: calc(var(--_base) * 2.25);
    }

    .edit-field:focus-within {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.125) solid var(--primary);
    }

    .edit-field[data-invalid] {
        border-color: var(--error);
        outline-color: var(--error);
    }

    .edit-affix {
        flex: none;
        color: var(--on-surface-variant);
    }

    .editor {
        flex: 1;
        min-width: 0;
        margin: 0;
        padding: var(--space-4) 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        outline: none;
        appearance: textfield;
    }

    .editor::-webkit-inner-spin-button,
    .editor::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }

    .edit-error {
        display: flex;
        align-items: flex-start;
        gap: var(--space-4);
        color: var(--error);
        font-size: calc(var(--_base) * 1.625);
        line-height: 1.35;
    }

    .edit-error > svg {
        flex: none;
        inline-size: calc(var(--_base) * 2.25);
        block-size: calc(var(--_base) * 2.25);
    }

    .edit-actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-4);
    }

    /* Save waits, dimmed, until the value is new and passes its checks. */
    .edit-save[aria-disabled='true'] {
        opacity: 0.38;
    }

    @media (forced-colors: active) {
        .cell[data-invalid] {
            outline: calc(var(--_base) * 0.25) dashed CanvasText;
            outline-offset: calc(var(--_base) * -0.25);
        }

        .cell:is([data-changed], [data-invalid]):not([data-editing])::after,
        .cell[data-editable]::before,
        .cell[data-editable]:is(:hover, :focus, [data-editing])::before {
            forced-color-adjust: none;
            background: CanvasText;
            opacity: 1;
        }

        .edit-field:focus-within {
            outline-color: Highlight;
        }

        .edit-field[data-invalid] {
            outline-style: dashed;
        }

        .cell[data-editable]:not([data-editing], :focus):hover {
            outline: calc(var(--_base) * 0.125) solid CanvasText;
            outline-offset: calc(var(--_base) * -0.125);
        }

        .edit-save[aria-disabled='true'] {
            opacity: 1;
        }

        .edit-save[aria-disabled='true']::part(base) {
            color: GrayText;
            border-color: GrayText;
        }
    }

    .empty {
        color: var(--on-surface-variant);
    }

    .actions {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
    }

    /* Plain: no frame or surface, rules in the panel's text colour, and the
       first and last columns flush with the panel's content. */
    :host([variant='plain']) .base {
        --_rule: color-mix(
            in srgb,
            var(--on-panel, var(--on-background)) 20%,
            transparent
        );
        --_hover: color-mix(
            in srgb,
            var(--on-panel, var(--on-background)) 6%,
            transparent
        );
        --_arrow: var(--on-panel-link, var(--primary));
        --_selected: color-mix(
            in srgb,
            var(--on-panel-link, var(--primary)) 14%,
            transparent
        );
        background: transparent;
        border: 0;
        border-radius: 0;
    }

    :host([variant='plain']) .table {
        color: var(--on-panel, var(--on-background));
    }

    :host([variant='plain']) .header,
    :host([variant='plain']) .empty {
        color: var(--on-panel-variant, var(--on-surface-variant));
        background: transparent;
    }

    :host([variant='plain']) .sort:hover {
        color: var(--on-panel, var(--on-background));
    }

    :host([variant='plain']) .caption,
    :host([variant='plain']) :is(.header, .cell, .select):first-child {
        padding-inline-start: 0;
    }

    /* No padding before the value: the pencil's tab takes the opposite
       corner, clear of the changed and failing marks. */
    :host([variant='plain']) .cell[data-editable]:first-child::before {
        inset-block: auto 0;
        inset-inline: auto 0;
        border-radius: 0;
        border-start-start-radius: var(--corner-extra-small);
    }

    :host([variant='plain']) :is(.header, .cell):last-child {
        padding-inline-end: 0;
    }

    @media (prefers-reduced-motion: reduce) {
        .sort,
        .sort::after,
        .sort-icon,
        .row {
            transition: none;
        }
    }

    ${bubbleStyles(css`.edit-card`)}
`;
