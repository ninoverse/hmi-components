import { css } from 'lit';

/* The rows of a listbox, from shared/listbox.ts, for hmi-select,
   hmi-combobox and hmi-command-palette: drawn as hmi-menu-item's, with the same padding, type,
   highlight and ring inside the row, the leading column that holds the check
   mark, and the first and last row's corners concentric with the panel's,
   which sets --_panel-padding. Focus stays on the element's field, so the
   highlighted row is a class: .active, and .ring when the keyboard moved it.
   A row may have a description line under its label. */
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
        /* The ring sits on the row's highlight, which keeps the page's
           colours in an ink card too, so it keeps the page's ring. */
        --_focus-ring: var(--focus-ring);
        display: flex;
        align-items: center;
        gap: var(--space-5);
        padding: var(--space-4) var(--space-5);
        scroll-margin-block: var(--_panel-padding, 0px);
        border-start-start-radius: var(--corner-extra-small);
        border-start-end-radius: var(--corner-extra-small);
        border-end-end-radius: var(--corner-extra-small);
        border-end-start-radius: var(--corner-extra-small);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        color: var(--on-background);
        text-align: start;
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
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
        background: var(--surface-container-highest);
    }

    /* The library's ring, inside the row: rows sit 1px apart. */
    .option.ring {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * -0.25);
    }

    .option[aria-disabled='true'] {
        cursor: not-allowed;
    }

    .option[aria-disabled='true'] :is(.check, .icon, .text, .shortcut) {
        opacity: var(--state-disabled-opacity);
    }

    /* The leading column: the chosen option's check mark. */
    .check,
    .icon {
        display: inline-flex;
        flex: none;
        justify-content: center;
        min-inline-size: calc(var(--_base) * 1.75);
    }

    .check {
        color: var(--primary);
    }

    .check svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .icon {
        color: var(--on-surface-variant);
    }

    .icon[hidden] {
        display: none;
    }

    ::slotted(svg[slot^='icon-']) {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .text {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: calc(var(--_base) * 0.25);
        min-width: 0;
        line-height: 1.2;
        overflow-wrap: anywhere;
    }

    .description {
        font-size: calc(var(--_base) * 1.5);
        color: var(--on-surface-variant);
    }

    .description[hidden] {
        display: none;
    }

    /* A trailing hint, such as a shortcut, as hmi-menu-item's: it reads left
       to right in right-to-left text too, as ⌘N. */
    .shortcut {
        flex: none;
        margin-inline-start: auto;
        line-height: 1.2;
        color: var(--on-surface-variant);
        white-space: nowrap;
        direction: ltr;
        unicode-bidi: isolate;
    }

    .shortcut[hidden] {
        display: none;
    }

    @media (forced-colors: active) {
        /* Drawn by the row, as native lists draw it, or the text's backplate
           would hide the highlight. */
        .option.active:not([aria-disabled='true']) {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
            outline-color: HighlightText;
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
