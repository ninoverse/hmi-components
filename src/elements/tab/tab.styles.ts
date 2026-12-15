import { css } from 'lit';

/* A tab: its icon, label and badge, on one line, in a button or a link. The
   tabs draw the track, the baseline and the sliding indicator around it; the
   tab draws its text and a hover layer. Colours read the panel tokens first,
   so a tab reads in an ink card: --on-panel for the chosen tab, or
   --on-panel-on-fill on the ink card's filled pill, --on-panel-variant for
   the others. The focus ring is the shared outline from baseStyles, drawn
   inside the tab so the tabs' scrolling strip doesn't clip it. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }

    .control {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-3);
        box-sizing: border-box;
        width: 100%;
        height: calc(var(--_base) * 4);
        margin: 0;
        padding: 0 var(--space-7);
        border: 0;
        border-radius: var(--corner-extra-small);
        background: transparent;
        color: var(--on-panel-variant, var(--on-surface-variant));
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 600;
        line-height: 1;
        white-space: nowrap;
        text-decoration: none;
        cursor: pointer;
        transition:
            color var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    .control:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
    }

    /* The chosen pill is filled: in an ink card with --on-panel-fill, so the
       ring there takes the colour drawn on that fill. */
    :host(:state(selected)) .control[data-variant='pill']:focus-visible {
        outline-color: var(--on-panel-on-fill, var(--_focus-ring));
    }

    /* At an end of the strip the indicator takes the strip's outer corners,
       a padding in, and so does the tab, so its ring and hover layer stay
       inside the pill. */
    .control[data-variant='pill'][data-edge='start']:not([data-vertical]),
    .control[data-variant='pill'][data-edge='both'] {
        border-start-start-radius: var(--_tabs-corner-tl);
        border-end-start-radius: var(--_tabs-corner-bl);
    }

    .control[data-variant='pill'][data-edge='end']:not([data-vertical]),
    .control[data-variant='pill'][data-edge='both'] {
        border-start-end-radius: var(--_tabs-corner-tr);
        border-end-end-radius: var(--_tabs-corner-br);
    }

    .control[data-variant='pill'][data-edge='start'][data-vertical] {
        border-start-start-radius: var(--_tabs-corner-tl);
        border-start-end-radius: var(--_tabs-corner-tr);
    }

    .control[data-variant='pill'][data-edge='end'][data-vertical] {
        border-end-start-radius: var(--_tabs-corner-bl);
        border-end-end-radius: var(--_tabs-corner-br);
    }

    .control[data-variant='underline'] {
        height: calc(var(--_base) * 5);
        padding: 0 var(--space-6);
    }

    .control[data-vertical] {
        justify-content: flex-start;
    }

    /* A hover layer on a tab the user can choose; the text keeps its colour,
       so a hovered tab doesn't read as the chosen one. */
    .control:not(:disabled):not([aria-disabled='true']):not(
            [aria-selected='true']
        ):not([aria-current]):hover {
        background: color-mix(in srgb, currentColor 8%, transparent);
    }

    :host(:state(selected)) .control {
        color: var(--on-panel, var(--on-surface));
    }

    :host(:state(selected)) .control[data-variant='pill'] {
        color: var(--on-panel-on-fill, var(--on-panel, var(--on-surface)));
    }

    .control:disabled,
    .control[aria-disabled='true'] {
        cursor: default;
        opacity: var(--state-disabled-opacity);
    }

    .icon {
        display: inline-flex;
        color: inherit;
    }

    .icon[hidden] {
        display: none;
    }

    .icon ::slotted(svg) {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .label {
        min-width: 0;
    }

    hmi-badge[hidden] {
        display: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .control {
            transition: none;
        }
    }

    @media (forced-colors: active) {
        .control:disabled,
        .control[aria-disabled='true'] {
            color: GrayText;
            opacity: 1;
        }
    }
`;
