import { css } from 'lit';
import {
    menuLine,
    menuLineForced,
} from '../menu-separator/menu-separator.styles.js';
import {
    groupHeading,
    groupHeadingLine,
    groupHeadingLineAfter,
} from '../shared/group.styles.js';
import { resetPanelColours } from '../shared/panel.styles.js';

/* CommandPalette — a search field over a scrolling list of commands, in a modal
   dialog near the top of the screen. The page behind is inert (`showModal()`) and
   the element stops it scrolling; Escape and a press outside ask to close it.
   The scrim `div` of v5 is `::backdrop`, the box is the `<dialog>`, pinned 12% of
   the visible screen from the top with an auto margin, in `dvh` so a phone's
   keyboard doesn't cover its end, and the blur comes from a token (R4). The
   surface is --palette-bg, which is the lowest surface under the solid material
   and the material's strong surface under glass and liquid. The rows are the
   select's and combobox's, from listboxStyles, without the check column. The
   group headings are the menu group's, from shared/group.styles.ts, and so
   are its dividers: one above a group when anything comes before it, and one
   below when commands without a group follow it. With heading-line, a line
   after each heading takes the place of the divider above. It fades in and
   out. */
export const styles = css`
    :host {
        display: contents;
    }

    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        box-sizing: border-box;
        width: min(calc(var(--_base) * 72), 92vw);
        max-width: none;
        max-height: 76vh;
        max-height: 76dvh;
        margin: 12vh auto auto;
        margin: 12dvh auto auto;
        padding: 0;
        border: 0;
        overflow: hidden;
        background: var(--palette-bg);
        color: var(--on-background);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-4);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        font-family: var(--font-default);
        outline: none;
        /* Closing fades out, the dialog kept in the top layer until it has. */
        opacity: 0;
        transition:
            opacity var(--duration-short-4) var(--easing-standard),
            overlay var(--duration-short-4) allow-discrete,
            display var(--duration-short-4) allow-discrete;
    }

    /* A closed dialog has display: none; only an open one is a column. */
    .panel[open] {
        display: flex;
        flex-direction: column;
        opacity: 1;
        animation: palette-pop var(--duration-medium-3) var(--easing-spring) both;
    }

    .panel::backdrop {
        background: var(--scrim);
        opacity: 0;
        transition:
            opacity var(--duration-short-4) var(--easing-standard),
            overlay var(--duration-short-4) allow-discrete,
            display var(--duration-short-4) allow-discrete;
    }

    .panel[open]::backdrop {
        opacity: 1;
        animation: palette-scrim-fade var(--duration-medium-2)
            var(--easing-standard) both;
    }

    .searchbox {
        display: flex;
        flex: none;
        align-items: center;
        gap: var(--space-4);
        height: calc(var(--_base) * 5.5);
        padding: 0 var(--space-6);
        border-bottom: calc(var(--_base) * 0.125) solid var(--outline-variant);
    }

    .search-icon {
        display: inline-flex;
        flex: none;
        color: var(--on-surface-variant);
    }

    .search-icon svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    .input {
        flex: 1;
        min-width: 0;
        height: 100%;
        border: 0;
        background: transparent;
        color: var(--on-background);
        font-family: inherit;
        font-size: calc(var(--_base) * 2);
        outline: none;
    }

    .input::placeholder {
        color: var(--ref-neutral-60);
    }

    .list {
        --_panel-padding: var(--space-3);
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: var(--_panel-padding);
    }

    .group-box {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.125);
    }

    .group {
        ${groupHeading}
    }

    .group-box:not(:first-child)::before,
    .group-box:has(+ .option)::after {
        content: '';
        display: block;
        ${menuLine}
    }

    :host([heading-line]) .group-box:not(:first-child)::before {
        display: none;
    }

    :host([heading-line]) .group {
        ${groupHeadingLine}
    }

    :host([heading-line]) .group::after {
        ${groupHeadingLineAfter}
    }

    .match {
        background: none;
        color: inherit;
        font-weight: 700;
        text-decoration: underline;
        text-decoration-thickness: calc(var(--_base) * 0.125);
        text-underline-offset: calc(var(--_base) * 0.25);
    }

    .empty {
        padding: var(--space-10) var(--space-6);
        color: var(--on-surface-variant);
        font-size: calc(var(--_base) * 1.625);
        text-align: center;
    }

    .empty.idle {
        padding: 0;
    }

    @keyframes palette-scrim-fade {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }

    @keyframes palette-pop {
        from {
            opacity: 0;
            transform: translateY(calc(var(--_base) * -0.75)) scale(0.97);
        }
        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    @media (forced-colors: active) {
        /* The panel's edge, which the system drops with its shadow and fill. */
        .panel {
            border: calc(var(--_base) * 0.125) solid CanvasText;
        }

        .match {
            text-decoration-color: currentColor;
        }

        .group-box:not(:first-child)::before,
        .group-box:has(+ .option)::after,
        :host([heading-line]) .group::after {
            ${menuLineForced}
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel::backdrop {
            transition-duration: 0ms;
        }

        .panel[open],
        .panel[open]::backdrop {
            animation-duration: 1ms;
        }
    }
`;
