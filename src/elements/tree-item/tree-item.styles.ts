import { css } from 'lit';

/* A tree node: its row, then the group of its child nodes, which are slotted
   tree items. Each level indents by the depth it inherits: a group sets
   --_tree-indent for the items slotted into it from the one its own item
   inherited, so the server's output indents too. The row reads the panel
   tokens first, so it reads in an ink card. The selected row is tinted with
   its own text colour, which shows on any surface, a card's included, and
   has a bar at its start in the link colour, as the sidebar marks its
   current page; the bar is a border, so forced colours keep it. The focus ring is the shared
   outline, drawn inside the row, since rows touch. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
        --_own-indent: var(--_tree-indent, 0px);
    }

    .row {
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: var(--space-4);
        padding-block: calc(var(--_base) * 0.875);
        padding-inline-start: calc(
            var(--_own-indent) + var(--_base) * 0.75
        );
        padding-inline-end: var(--space-5);
        border-radius: var(--corner-extra-small);
        color: var(--on-panel, var(--on-background));
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        line-height: 1.2;
        text-decoration: none;
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
    }

    a.row {
        cursor: pointer;
    }

    .row:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
    }

    .row:not([aria-disabled='true']):not([aria-selected='true']):not(
            [aria-current]
        ):hover {
        background: color-mix(in srgb, currentColor 6%, transparent);
    }

    .row[aria-selected='true'],
    .row[aria-current] {
        background: color-mix(in srgb, currentColor 16%, transparent);
    }

    .row[aria-selected='true']::before,
    .row[aria-current]::before {
        content: '';
        position: absolute;
        inset-inline: 0 auto;
        inset-block: var(--space-2);
        border-inline-start: calc(var(--_base) * 0.375) solid
            var(--on-panel-link, var(--primary));
        border-radius: var(--corner-full);
    }

    .row[aria-disabled='true'] {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* The arrow, the icon and the spinner sit on the label's first line. */
    .chevron,
    .icon,
    hmi-spinner {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        height: 1lh;
    }

    .chevron {
        width: calc(var(--_base) * 1.75);
        color: var(--on-panel-variant, var(--on-surface-variant));
        transform: rotate(-90deg);
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    :host(:dir(rtl)) .chevron {
        transform: rotate(90deg);
    }

    .chevron[data-open] {
        transform: none;
    }

    :host(:dir(rtl)) .chevron[data-open] {
        transform: none;
    }

    .chevron svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .icon {
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    .icon[hidden] {
        display: none;
    }

    .icon ::slotted(svg) {
        width: calc(var(--_base) * 1.875);
        height: calc(var(--_base) * 1.875);
    }

    .label {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .end {
        display: inline-flex;
        flex: none;
        align-items: center;
        min-height: 1lh;
    }

    hmi-badge[hidden] {
        display: none;
    }

    .group {
        --_tree-indent: calc(var(--_own-indent) + var(--_base) * 2.25);
    }

    .group[hidden] {
        display: none;
    }

    @media (forced-colors: active) {
        /* Drawn by the row, or the text's backplate would hide the label. */
        .row[aria-selected='true'],
        .row[aria-current] {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }

        .row[aria-selected='true'] .end,
        .row[aria-current] .end {
            forced-color-adjust: auto;
        }

        .row[aria-selected='true']::before,
        .row[aria-current]::before {
            border-color: HighlightText;
        }

        .row[aria-disabled='true'] {
            color: GrayText;
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .row,
        .chevron {
            transition: none;
        }
    }
`;
