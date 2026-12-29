import { css } from 'lit';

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

    .row:hover {
        background: var(--_hover);
    }

    .row[data-selected] {
        background: var(--_selected);
    }

    .row[data-selected]:hover {
        background: color-mix(in srgb, var(--_selected), var(--_hover));
    }

    /* The checkbox column: as narrow as its box, which sits on the text's
       first line. */
    .select {
        width: 0;
        padding-inline-end: 0;
        vertical-align: top;
    }

    .header.select {
        vertical-align: middle;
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

    /* An editable table is a grid: its focused cell draws the ring inside
       its edges, where the frame can't clip it. */
    .table[role='grid'] :is(.cell, .header, .select):focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
        border-radius: 0;
    }

    /* A cell edited and not yet saved, and one whose value fails its checks. */
    .cell[data-changed] {
        background: color-mix(in srgb, var(--warning) 18%, transparent);
    }

    .cell[data-invalid] {
        background: var(--error-container);
        color: var(--on-error-container);
    }

    /* The cell being edited: its input fills it, its edge in the primary
       colour, or the error colour once a value was refused. */
    .cell[data-editing] {
        padding: 0;
        background: var(--surface-container-lowest);
        outline: calc(var(--_base) * 0.25) solid var(--primary);
        outline-offset: calc(var(--_base) * -0.25);
    }

    .cell[data-editing]:has(.editor[aria-invalid]) {
        outline-color: var(--error);
    }

    .editor {
        display: block;
        width: 100%;
        min-width: calc(var(--_base) * 8);
        margin: 0;
        padding: var(--space-6) var(--space-8);
        border: 0;
        background: none;
        color: var(--on-surface);
        font: inherit;
        text-align: inherit;
        appearance: textfield;
    }

    .editor:focus-visible {
        outline: none;
    }

    .editor::-webkit-inner-spin-button,
    .editor::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }

    .edit-error {
        display: block;
        padding: 0 var(--space-8) var(--space-4);
        color: var(--error);
        font-size: calc(var(--_base) * 1.5);
        text-align: start;
    }

    @media (forced-colors: active) {
        .cell[data-invalid] {
            outline: calc(var(--_base) * 0.25) dashed CanvasText;
            outline-offset: calc(var(--_base) * -0.25);
        }

        .cell[data-changed] {
            text-decoration: underline dotted;
        }

        .cell[data-editing] {
            outline-color: Highlight;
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
`;
