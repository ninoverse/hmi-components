import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Combobox — the bordered field matches Input's shape and chrome, so a row of
   mixed fields lines up; the list is a manual popover in the top layer, placed
   under the field by PositionController, as wide as it and no taller than the
   room it measures (--_max-height). The panel is the select's, hmi-popover's,
   and its rows the shared listbox's. The label, hint and error around them come
   from the shared form styles. Ported from
   src/components/styled/combobox.styled.css: the portal and its inline width are
   the popover, and the list's surface and blur come from tokens (R4). */
export const styles = css`
    .base {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: calc(var(--_base) * 5);
        padding: 0 var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            box-shadow var(--duration-short-3) var(--easing-standard);
    }

    .base:hover {
        border-color: var(--on-surface);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .base:focus-within {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid {
        border-color: var(--error);
    }

    .invalid:focus-within {
        border-color: var(--error);
        outline-color: var(--on-panel-error, var(--error));
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* With multiple, the field grows a line at a time as chips wrap, and is
       as tall as a single field while they fit on one. The text takes what
       is left of the last line, and a line of its own when too little is. */
    :host([multiple]:not([chip-position='outside'])) .base {
        height: auto;
        min-height: calc(var(--_base) * 5);
        padding-block: calc(var(--_base) * 0.625);
    }

    .chips {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-2);
        min-width: 0;
    }

    /* Outside, the chips sit in a row of their own under the field, which
       stays one line. */
    .chips.outside {
        margin-top: var(--space-3);
    }

    .chips .input {
        flex: 1 0 calc(var(--_base) * 8);
        height: calc(var(--_base) * 3.5);
    }

    /* A chip: hmi-chip's pill, edge and type, a size smaller, so a line of
       chips keeps the field's height. */
    .chip {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        min-width: 0;
        max-width: 100%;
        height: calc(var(--_base) * 3.5);
        padding-inline: var(--space-5);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-radius: var(--corner-full);
        background: var(--surface-container-low);
        color: var(--on-background);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 500;
    }

    .chip-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* The button past max-chips: text in the primary colour, a chip tall. */
    .chips-toggle {
        flex: none;
        height: calc(var(--_base) * 3.5);
        padding-inline: var(--space-3);
        background: transparent;
        border: 0;
        border-radius: var(--corner-full);
        color: var(--primary);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 500;
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    /* Inside the field, the button takes a line of its own, under the chips
       and the text. */
    .chips-more {
        flex-basis: 100%;
        display: flex;
    }

    .chips-toggle:hover {
        background: var(--surface-container-high);
    }

    /* The cross: a 20px circle, its pointer target reaching 24px. */
    .chip-remove {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
        margin-inline-end: calc(var(--space-3) * -1);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: var(--corner-full);
        color: var(--on-surface-variant);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .chip-remove::before {
        content: '';
        position: absolute;
        inset: calc(var(--_base) * -0.25);
    }

    .chip-remove:hover {
        background: var(--surface-container-high);
        color: var(--on-surface);
    }

    .chip-remove:focus-visible {
        border-radius: var(--corner-full);
    }

    .chip-remove svg {
        width: calc(var(--_base) * 1);
        height: calc(var(--_base) * 1);
    }

    .input {
        flex: 1;
        min-width: 0;
        height: 100%;
        padding: 0;
        border: 0;
        background: transparent;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        color: var(--on-background);
        outline: none;
    }

    .input:focus-visible {
        outline: none;
    }

    .input::placeholder {
        color: var(--ref-neutral-60);
    }

    .clear {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: calc(var(--_base) * 2.75);
        height: calc(var(--_base) * 2.75);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        color: var(--on-surface-variant);
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .clear:hover {
        background: var(--surface-container-high);
        color: var(--on-surface);
    }

    .clear svg {
        flex-shrink: 0;
        width: calc(var(--_base) * 1);
        height: calc(var(--_base) * 1);
    }

    /* The arrow opens and closes the list. It turns while the list is open. */
    .chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        color: var(--on-surface-variant);
        cursor: default;
        transition: transform var(--duration-short-3) var(--easing-standard);
    }

    .chevron svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .expanded > .chevron {
        transform: rotate(180deg);
    }

    .disabled .chevron {
        cursor: not-allowed;
    }

    /* The select's panel: hmi-popover's surface, edge, corners and motion. */
    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        position: fixed;
        box-sizing: border-box;
        inset: auto;
        margin: 0;
        width: var(--_anchor-width, auto);
        max-height: min(calc(var(--_base) * 28), var(--_max-height, 100vh));
        padding: 0;
        /* What the rows inset their corners by: the list's padding. */
        --_panel-padding: var(--space-4);
        overflow: hidden;
        background: var(--panel-bg);
        color: var(--on-background);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        font-family: var(--font-default);
        text-align: start;
        outline: none;
        transform-origin: var(--_origin, top);
        opacity: 0;
        transform: scale(0.94);
        transition:
            opacity var(--duration-short-2) var(--easing-standard-accelerate),
            transform var(--duration-short-2)
                var(--easing-standard-accelerate),
            overlay var(--duration-short-2) allow-discrete,
            display var(--duration-short-2) allow-discrete;
    }

    .panel:popover-open {
        opacity: 1;
        transform: none;
        transition-duration: var(--duration-short-4);
        transition-timing-function: var(--easing-spring);
    }

    @starting-style {
        .panel:popover-open {
            opacity: 0;
            transform: scale(0.94);
        }
    }

    .panel:popover-open {
        display: flex;
        flex-direction: column;
    }

    /* The list scrolls inside the panel, not the panel: a combobox's list is
       scrolled through the field's active descendant. */
    .listbox {
        flex: 1 1 auto;
        min-height: 0;
        padding: var(--_panel-padding);
        overflow: auto;
        overscroll-behavior: contain;
    }

    /* Without the Popover API the panel is a plain fixed element: the element
       shows it while it is open. */
    @supports not selector(:popover-open) {
        .panel {
            display: none;
            z-index: 1000;
            opacity: 1;
            transform: none;
        }

        :host([open]) .panel {
            display: flex;
            flex-direction: column;
        }
    }

    /* With multiple, each row's leading column is a box, as a checkbox's,
       ticked while its option is chosen. The row that adds the typed text has
       a plus there instead. */
    .multiple .check {
        box-sizing: border-box;
        align-items: center;
        width: calc(var(--_base) * 2);
        min-inline-size: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
        border: calc(var(--_base) * 0.25) solid var(--outline);
        border-start-start-radius: var(--corner-extra-small);
        border-start-end-radius: var(--corner-extra-small);
        border-end-end-radius: var(--corner-extra-small);
        border-end-start-radius: var(--corner-extra-small);
        color: var(--on-primary);
    }

    .multiple .check svg {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
    }

    .multiple .option[aria-selected='true'] .check {
        background: var(--primary);
        border-color: var(--primary);
    }

    .multiple .create .check {
        border: 0;
        color: var(--primary);
    }

    @media (forced-colors: active) {
        .multiple .check {
            forced-color-adjust: none;
            background: Canvas;
            border-color: CanvasText;
            color: HighlightText;
        }

        .multiple .option[aria-selected='true'] .check {
            background: Highlight;
            border-color: Highlight;
        }

        /* On the highlighted row, which is Highlight, the box takes its text. */
        .multiple .option.active .check {
            background: transparent;
            border-color: HighlightText;
        }

        .multiple .option[aria-disabled='true'] .check {
            border-color: GrayText;
        }

        .multiple .option.active[aria-selected='true'] .check {
            background: HighlightText;
            color: Highlight;
        }

        .multiple .create .check {
            background: transparent;
            color: CanvasText;
        }

        .multiple .create.active .check {
            color: HighlightText;
        }

        .chip {
            border-color: CanvasText;
        }

        .chips-toggle {
            color: LinkText;
        }
    }

    /* What the list says when no option matches, or while it loads: beside the
       list, not in it, and read out as it changes. */
    .empty {
        padding: var(--space-5);
        color: var(--on-surface-variant);
        font-size: calc(var(--_base) * 1.625);
        text-align: center;
    }

    .empty.idle {
        padding: 0;
    }

    @media (prefers-reduced-motion: reduce) {
        .base,
        .clear,
        .chip-remove,
        .chips-toggle,
        .chevron,
        .panel,
        .panel:popover-open {
            transition-duration: 0ms;
        }
    }
`;
