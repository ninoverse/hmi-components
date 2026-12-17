import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* DatePicker — the bordered field matches Input's shape and chrome, so a row of
   mixed fields lines up. It holds the typed segments, day, month and year, and
   a button that opens the calendar: a manual popover in the top layer, placed
   under the field by PositionController and no taller than the room it measures
   (--_max-height). The panel is the combobox's. The label, hint and error
   around them come from the shared form styles. Ported from
   src/components/styled/datePicker.styled.css. Differences from it: the days
   are cells of a grid that take real focus, ringed with the library's outline;
   a range is one band with rounded ends; the calendar is as wide as --_base
   makes it, capped to the screen; and forced colours draw the chosen days in
   Highlight. */
export const styles = css`
    .base {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: calc(var(--_base) * 5);
        padding-block: 0;
        padding-inline: var(--space-6) var(--space-2);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        color: var(--on-background);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        text-align: start;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            box-shadow var(--duration-short-3) var(--easing-standard);
    }

    .base:hover {
        border-color: var(--on-surface);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .base:focus-within,
    :host([open]) .base {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid {
        border-color: var(--error);
    }

    .invalid:focus-within,
    :host([open]) .invalid {
        border-color: var(--error);
        outline-color: var(--on-panel-error, var(--error));
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .disabled:hover {
        border-color: var(--on-panel-outline, var(--outline));
    }

    /* The typed dates: one group, or two with a dash between them. */
    .dates {
        display: flex;
        flex: 1;
        align-items: center;
        gap: var(--space-2);
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
    }

    .date {
        display: inline-flex;
        align-items: center;
    }

    .separator {
        color: var(--on-surface-variant);
    }

    .segment {
        display: inline-block;
        padding-block: 0;
        padding-inline: calc(var(--_base) * 0.25);
        border-radius: var(--corner-extra-small);
        caret-color: transparent;
        font-variant-numeric: tabular-nums;
        text-align: center;
        cursor: text;
    }

    .segment[data-placeholder] {
        color: var(--ref-neutral-60);
    }

    /* The segment being typed in is highlighted, as a native date field does. */
    .segment:focus,
    .segment:focus-visible {
        outline: none;
        background: var(--primary-container);
        color: var(--on-primary-container);
    }

    .disabled .segment {
        cursor: not-allowed;
    }

    .trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 3.5);
        height: calc(var(--_base) * 3.5);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: 50%;
        color: var(--on-surface-variant);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .trigger:hover:not(:disabled),
    .trigger[aria-expanded='true'] {
        background: var(--surface-container-high);
        color: var(--primary);
    }

    .trigger:focus-visible {
        border-radius: 50%;
        outline-offset: 0;
    }

    .trigger:disabled {
        cursor: not-allowed;
    }

    .icon {
        display: inline-flex;
    }

    .icon svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    /* The combobox's panel: hmi-popover's surface, edge, corners and motion. */
    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        /* The host worked its ring out from the card's colours: the calendar's
           is the page's. */
        --_focus-ring: var(--focus-ring);
        position: fixed;
        box-sizing: border-box;
        inset: auto;
        margin: 0;
        /* As wide as the field, as the combobox's list is, but never so narrow
           that a day is hard to hit, nor wider than the screen. */
        width: min(
            max(var(--_anchor-width, 0px), calc(var(--_base) * 35)),
            calc(100vw - var(--_base) * 2)
        );
        max-height: var(--_max-height, 100vh);
        padding: 0;
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--panel-bg);
        color: var(--on-surface);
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
        display: block;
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
            display: block;
        }
    }

    .calendar {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
        padding: var(--space-4);
    }

    .header {
        display: flex;
        align-items: center;
        gap: var(--space-2);
    }

    .title {
        display: inline-flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        gap: var(--space-2);
        min-height: calc(var(--_base) * 3.5);
        padding-block: 0;
        padding-inline: var(--space-2);
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-surface);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.875);
        font-weight: 600;
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .title:hover {
        background: var(--surface-container-high);
    }

    .title svg {
        flex: none;
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
        color: var(--on-surface-variant);
        transition: transform var(--duration-short-3) var(--easing-standard);
    }

    .title[aria-expanded='true'] svg {
        transform: rotate(180deg);
    }

    .nav {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 3.5);
        height: calc(var(--_base) * 3.5);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-surface-variant);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .nav:hover:not(:disabled) {
        background: var(--surface-container-high);
        color: var(--primary);
    }

    .nav svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    /* The chevron points to the inline start: the next button turns it round,
       and right to left swaps the two. */
    .next svg,
    :host(:dir(rtl)) .prev svg {
        transform: scaleX(-1);
    }

    :host(:dir(rtl)) .next svg {
        transform: none;
    }

    .nav:disabled,
    .action:disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .grid {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
    }

    /* The days touch side to side, so a range is one band. */
    .row {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
    }

    .months .row,
    .years .row {
        grid-template-columns: repeat(4, 1fr);
        gap: var(--space-2);
    }

    /* Each month by its whole name, three to a row. */
    .months .row {
        grid-template-columns: repeat(3, 1fr);
    }

    .years {
        max-height: calc(var(--_base) * 30);
        overflow-y: auto;
        overscroll-behavior: contain;
        /* Room for the focused year's ring inside the scroller. */
        padding: calc(var(--_base) * 0.5);
    }

    /* v5 spaced the weekday headings from the days by the calendar's gap, not the
       grid's. */
    .head {
        margin-bottom: calc(var(--space-4) - var(--space-1));
    }

    .weekday {
        padding: var(--space-2) 0;
        color: var(--on-surface-variant);
        font-size: calc(var(--_base) * 1.375);
        font-weight: 600;
        text-align: center;
    }

    .day,
    .cell {
        position: relative;
        isolation: isolate;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--on-surface);
        font-size: calc(var(--_base) * 1.625);
        cursor: pointer;
        user-select: none;
    }

    /* A fixed height, so a wide field gives wider days, not a taller
       calendar. */
    .day {
        height: calc(var(--_base) * 5);
    }

    .cell {
        height: calc(var(--_base) * 5);
    }

    /* The fill sits behind the digits, so a chosen end can be round on the
       band. */
    .day::before,
    .cell::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        border-radius: var(--corner-extra-small);
        transition: background var(--duration-short-1) var(--easing-standard);
    }

    /* A day's fill stays square, centred in a wide day; the band runs on
       between. */
    .day::before {
        inset-inline: max(0px, calc((100% - var(--_base) * 5) / 2));
    }

    .day:hover:not([data-selected], [data-disabled])::before,
    .cell:hover:not([data-selected], [data-disabled])::before {
        background: var(--surface-container-high);
    }

    .day[data-outside] {
        color: var(--ref-neutral-60);
    }

    .day[data-today] {
        color: var(--primary);
        font-weight: 700;
    }

    .day[data-in-range] {
        background: var(--primary-container);
        color: var(--on-primary-container);
    }

    .day[data-in-range]:hover::before {
        background: transparent;
    }

    /* The band runs from the middle of each end. */
    .day[data-range-start] {
        background: linear-gradient(to right, transparent 50%, var(--primary-container) 50%);
    }

    .day[data-range-end] {
        background: linear-gradient(to left, transparent 50%, var(--primary-container) 50%);
    }

    :host(:dir(rtl)) .day[data-range-start] {
        background: linear-gradient(to left, transparent 50%, var(--primary-container) 50%);
    }

    :host(:dir(rtl)) .day[data-range-end] {
        background: linear-gradient(to right, transparent 50%, var(--primary-container) 50%);
    }

    .day[data-selected],
    .cell[data-selected] {
        color: var(--on-primary);
        font-weight: 600;
    }

    .day[data-selected]::before,
    .cell[data-selected]::before {
        background: var(--primary);
    }

    .day[data-disabled],
    .cell[data-disabled] {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* The ring stays above the neighbouring days on the band. */
    .day:focus-visible,
    .cell:focus-visible {
        z-index: 1;
        outline-offset: 0;
    }

    .footer {
        display: flex;
        justify-content: space-between;
        gap: var(--space-2);
        padding-top: var(--space-3);
        border-top: calc(var(--_base) * 0.0625) solid var(--outline-variant);
    }

    .action {
        flex: 1;
        height: calc(var(--_base) * 3);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-surface-variant);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .action:hover:not(:disabled) {
        background: var(--surface-container-high);
        color: var(--primary);
    }

    /* Forced colours drop the fills: the segment being typed in and the chosen
       days take the system's Highlight, and the band is lined with it. */
    @media (forced-colors: active) {
        .segment:focus,
        .day[data-selected],
        .cell[data-selected] {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }

        .day[data-selected]::before,
        .cell[data-selected]::before {
            background: Highlight;
        }

        .day[data-selected] {
            background: Canvas;
        }

        .day[data-in-range]:not([data-selected])::before {
            border-block: calc(var(--_base) * 0.125) solid Highlight;
            border-radius: 0;
        }

        .day:focus-visible,
        .cell:focus-visible {
            outline-color: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .base,
        .trigger,
        .panel,
        .panel:popover-open,
        .title,
        .title svg,
        .nav,
        .day::before,
        .cell::before,
        .action {
            transition-duration: 0ms;
        }
    }
`;
