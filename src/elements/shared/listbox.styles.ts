import { css } from 'lit';
import {
    row,
    rowDimmed,
    rowGlyph,
    rowHighlight,
    rowHighlightForced,
    rowLabel,
    rowParts,
    rowRing,
} from './row.styles.js';

/* The rows of a listbox, from shared/listbox.ts, for hmi-select,
   hmi-combobox and hmi-command-palette: hmi-menu-item's look, from
   shared/row.styles.ts, with the first and last row's corners concentric with
   the panel's, which sets --_panel-padding. Focus stays on the element's field,
   so the highlighted row is a class: .active, and .ring when the keyboard moved
   it. The leading column holds the check mark. A row may have a description
   line under its label. */
export const listboxStyles = css`
    .listbox {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.125);
    }

    .listbox[hidden] {
        display: none;
    }

    /* A row of the list. */
    .option {
        ${row}
        scroll-margin-block: var(--_panel-padding, 0px);
        border-start-start-radius: var(--corner-extra-small);
        border-start-end-radius: var(--corner-extra-small);
        border-end-end-radius: var(--corner-extra-small);
        border-end-start-radius: var(--corner-extra-small);
    }

    .option:first-child {
        border-start-start-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-tl) - var(--_panel-padding, 0px))
        );
        border-start-end-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-tr) - var(--_panel-padding, 0px))
        );
    }

    .option:last-child {
        border-end-end-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-br) - var(--_panel-padding, 0px))
        );
        border-end-start-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-bl) - var(--_panel-padding, 0px))
        );
    }

    .option.active {
        ${rowHighlight}
    }

    .option.ring {
        ${rowRing}
    }

    .option[aria-disabled='true'] {
        cursor: not-allowed;
    }

    .option[aria-disabled='true'] :is(.check, .icon, .text, .shortcut) {
        ${rowDimmed}
    }

    ${rowParts}

    ::slotted(svg[slot^='icon-']) {
        ${rowGlyph}
    }

    .text {
        ${rowLabel}
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.25);
    }

    .description {
        font-size: calc(var(--_base) * 1.5);
        color: var(--on-surface-variant);
    }

    .description[hidden] {
        display: none;
    }

    @media (forced-colors: active) {
        .option.active:not([aria-disabled='true']) {
            ${rowHighlightForced}
        }

        .option.active:not([aria-disabled='true'])
            :is(.check, .icon, .description, .shortcut) {
            color: HighlightText;
        }

        .option[aria-disabled='true'] {
            color: GrayText;
        }

        .option[aria-disabled='true'] :is(.check, .icon, .text, .shortcut) {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .option {
            transition-duration: 0ms;
        }
    }
`;
