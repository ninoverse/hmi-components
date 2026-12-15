import { css } from 'lit';

/* ValueScaleSelector — a row of icon positions that wraps when it doesn't
   fit. Each position stacks an empty icon, hollow, and a filled one clipped
   from its inline start to its share of the value (--_part, 0 to 1), so the
   fill mirrors in right-to-left text. Over them sit the radios' labels, one
   per position or two halves, the targets for a pointer. The label, hint and
   error around it come from the shared form styles. */
export const styles = css`
    .icon-source {
        display: none;
    }

    .base {
        --_empty: var(--on-panel-outline, var(--outline));
        --_filled: var(--on-panel-fill, var(--primary));
        --_stroke: calc(var(--_base) * 0.1875);
        display: flex;
        flex-wrap: wrap;
        align-self: flex-start;
        max-width: 100%;
        gap: var(--space-1);
        line-height: 0;
    }

    .size-small {
        --_icon: calc(var(--_base) * 2);
    }

    .size-medium {
        --_icon: calc(var(--_base) * 3);
    }

    .size-large {
        --_icon: calc(var(--_base) * 4);
    }

    /* At least a 24px target, whatever the icon's size. */
    .item {
        position: relative;
        display: inline-grid;
        flex-shrink: 0;
        place-items: center;
        min-width: max(var(--_icon), calc(var(--_base) * 3));
        min-height: max(var(--_icon), calc(var(--_base) * 3));
        border-radius: var(--corner-extra-small);
    }

    .glyph {
        grid-area: 1 / 1;
        display: inline-flex;
        width: var(--_icon);
        height: var(--_icon);
    }

    .glyph > *,
    .fill-icon > * {
        width: var(--_icon);
        height: var(--_icon);
        flex-shrink: 0;
    }

    .empty {
        color: var(--_empty);
    }

    .fill {
        color: var(--_filled);
        pointer-events: none;
    }

    /* The clip grows from the inline start, the icon stays pinned there. */
    .fill-icon {
        display: inline-flex;
        width: calc(var(--_part) * var(--_icon));
        height: var(--_icon);
        overflow: hidden;
    }

    /* An icon without a fill of its own is solid when filled, an outline when
       empty; a line icon, fill="none", keeps its own. */
    .glyph svg:not([fill]) {
        fill: currentColor;
        stroke: currentColor;
        stroke-width: var(--_stroke);
        stroke-linejoin: round;
        overflow: visible;
    }

    .empty svg:not([fill]) {
        fill: transparent;
    }

    .target {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        width: 100%;
        cursor: pointer;
    }

    .target.half {
        width: 50%;
    }

    .target.half + .target.half {
        inset-inline-start: 50%;
    }

    /* The library's ring, round the position that holds the focused radio. */
    .item:has(:focus-visible) {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.125);
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
    }

    .disabled .target {
        cursor: not-allowed;
    }

    @media (forced-colors: active) {
        .glyph {
            forced-color-adjust: none;
        }

        .empty {
            color: CanvasText;
        }

        .fill {
            color: Highlight;
        }

        .disabled {
            opacity: 1;
        }

        .disabled .empty,
        .disabled .fill {
            color: GrayText;
        }

        .item:has(:focus-visible) {
            outline-color: CanvasText;
        }
    }
`;
