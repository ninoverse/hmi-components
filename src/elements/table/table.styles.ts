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

    /* A cell that opens an editor: its value underlined with dots, and a
       pencil at its start under the pointer or with focus. */
    .cell[data-editable] {
        position: relative;
        text-decoration: underline dotted
            color-mix(in srgb, currentColor 55%, transparent);
        text-decoration-thickness: calc(var(--_base) * 0.1875);
        text-underline-offset: 0.3em;
    }

    .cell[data-editable]:not([data-editing]):focus-visible::before {
        content: '';
        float: inline-start;
        inline-size: calc(var(--_base) * 1.75);
        block-size: calc(var(--_base) * 1.75);
        margin-block-start: 0.15em;
        margin-inline-end: var(--space-4);
        background: currentColor;
        opacity: 0.7;
        mask: var(--_pencil) center / contain no-repeat;
    }

    @media (hover: hover) {
        .cell[data-editable]:not([data-editing]):hover {
            background: color-mix(in srgb, var(--primary) 8%, transparent);
            box-shadow: inset 0 0 0 calc(var(--_base) * 0.125) var(--outline);
            cursor: text;
        }

        .cell[data-editable]:not([data-editing]):hover::before {
            content: '';
            float: inline-start;
            inline-size: calc(var(--_base) * 1.75);
            block-size: calc(var(--_base) * 1.75);
            margin-block-start: 0.15em;
            margin-inline-end: var(--space-4);
            background: currentColor;
            opacity: 0.7;
            mask: var(--_pencil) center / contain no-repeat;
        }
    }

    .base {
        --_pencil: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20h4L19 9l-4-4L4 16z'/%3E%3Cpath d='M13.5 6.5l4 4'/%3E%3C/svg%3E");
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

    /* The cell being edited holds a field: the value, a cancel and a save
       button, its edge in the primary colour, or the error colour once a
       value was refused. */
    .cell[data-editing] {
        padding: calc(var(--_base) * 0.5);
        text-decoration: none;
    }

    .editor {
        display: block;
        /* The field takes the cell's width, and widens only a column too
           narrow for a value and its two buttons. */
        width: 0;
        min-width: max(100%, calc(var(--_base) * 16));
        margin: 0;
        padding: calc(var(--space-6) - var(--_base) * 0.625)
            calc(var(--space-8) - var(--_base) * 0.625);
        padding-inline-end: calc(var(--_base) * 9);
        border: calc(var(--_base) * 0.125) solid var(--outline);
        border-radius: var(--corner-extra-small);
        background: var(--surface-container-lowest);
        color: var(--on-surface);
        font: inherit;
        text-align: inherit;
        outline: calc(var(--_base) * 0.25) solid var(--primary);
        outline-offset: calc(var(--_base) * -0.125);
        appearance: textfield;
    }

    .editor[aria-invalid] {
        border-color: var(--error);
        outline-color: var(--error);
    }

    .editor::-webkit-inner-spin-button,
    .editor::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }

    .edit-tools {
        position: absolute;
        inset-block: calc(var(--_base) * 0.5);
        inset-inline-end: calc(var(--_base) * 0.5);
        display: flex;
        align-items: center;
        gap: calc(var(--_base) * 0.25);
        padding-inline: calc(var(--_base) * 0.5);
    }

    .edit-button {
        display: grid;
        place-items: center;
        inline-size: calc(var(--_base) * 3.5);
        block-size: calc(var(--_base) * 3.5);
        padding: 0;
        border: 0;
        border-radius: var(--corner-full);
        background: none;
        color: var(--on-surface-variant);
        cursor: pointer;
    }

    .edit-button:hover {
        background: color-mix(in srgb, var(--on-surface) 8%, transparent);
    }

    .edit-save {
        background: var(--primary);
        color: var(--on-primary);
    }

    .edit-save:hover {
        background: color-mix(in srgb, var(--on-primary) 12%, var(--primary));
    }

    .edit-save[aria-disabled='true'] {
        background: none;
        color: var(--on-surface-variant);
        opacity: 0.38;
    }

    .edit-icon {
        inline-size: calc(var(--_base) * 2);
        block-size: calc(var(--_base) * 2);
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    /* A refused value's message, floating under its field in the top layer,
       so it covers the row under it rather than moving it: at least as wide
       as the field, its start lined up with the field's, and an arrow at the
       field's middle. Above the field when there is no room below. */
    .edit-error {
        --_arrow: calc(var(--_base) * 1.25);
        position: fixed;
        inset: auto;
        margin: 0;
        overflow: visible;
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: var(--space-4);
        width: max-content;
        min-width: var(--_anchor-width, 0px);
        max-width: min(
            max(var(--_anchor-width, 0px), calc(var(--_base) * 30)),
            calc(100vw - 16px)
        );
        padding: var(--space-4) var(--space-6);
        border: 0;
        border-radius: var(--corner-extra-small);
        background: var(--error-container);
        color: var(--on-error-container);
        box-shadow: var(--elevation-2);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 400;
        line-height: 1.35;
        text-align: start;
        text-decoration: none;
    }

    .edit-error > svg {
        flex: none;
        inline-size: calc(var(--_base) * 2.25);
        block-size: calc(var(--_base) * 2.25);
        color: var(--error);
    }

    .edit-error::after {
        content: '';
        position: absolute;
        left: clamp(
            var(--_arrow) * 0.5,
            var(--_anchor-middle, 50%) - var(--_arrow) * 0.5,
            100% - var(--_arrow) * 1.5
        );
        width: var(--_arrow);
        height: var(--_arrow);
        background: inherit;
        transform: rotate(45deg);
    }

    .edit-error:not([data-side='top'])::after {
        top: calc(var(--_arrow) * -0.375);
    }

    .edit-error[data-side='top']::after {
        bottom: calc(var(--_arrow) * -0.375);
    }

    .edit-error[data-hidden] {
        visibility: hidden;
    }

    @supports not selector(:popover-open) {
        .edit-error {
            z-index: 1000;
        }
    }

    @media (forced-colors: active) {
        .cell[data-invalid] {
            outline: calc(var(--_base) * 0.25) dashed CanvasText;
            outline-offset: calc(var(--_base) * -0.25);
        }

        .cell:is([data-changed], [data-invalid]):not([data-editing])::after,
        .cell[data-editable]:not([data-editing]):is(:hover, :focus-visible)::before {
            forced-color-adjust: none;
            background: CanvasText;
        }

        .editor {
            outline-color: Highlight;
        }

        .cell[data-editable]:not([data-editing]):hover {
            outline: calc(var(--_base) * 0.125) solid CanvasText;
            outline-offset: calc(var(--_base) * -0.125);
        }

        .edit-save[aria-disabled='true'] {
            color: GrayText;
            opacity: 1;
        }

        .edit-error {
            border: calc(var(--_base) * 0.125) solid CanvasText;
        }

        .edit-error::after {
            display: none;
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
