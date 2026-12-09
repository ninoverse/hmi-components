import { css } from 'lit';

/* MultiInput — one text field, transparent over a row of single-character
   cells drawn from its value, with an optional separator between groups.
   The cells run left to right on any page, as codes are typed. The label,
   hint and error around them come from the shared form styles. */
export const styles = css`
    .base {
        position: relative;
        display: flex;
        max-width: 100%;
        align-self: flex-start;
        direction: ltr;
    }

    .control {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: transparent;
        caret-color: transparent;
        font-size: 16px;
        letter-spacing: -0.5em;
        outline: none;
        cursor: text;
        z-index: 1;
        /* Forced colours would paint the transparent text. */
        forced-color-adjust: none;
    }

    .control::selection {
        background: transparent;
    }

    .control:disabled {
        cursor: not-allowed;
    }

    .cells {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-3);
        min-width: 0;
    }

    .group {
        display: flex;
        align-items: center;
        gap: var(--space-3);
        min-width: 0;
    }

    .separator {
        color: var(--on-surface-variant);
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 2.5);
        font-weight: 600;
        user-select: none;
    }

    .cell {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 1 auto;
        width: calc(var(--_base) * 5);
        min-width: calc(var(--_base) * 3.5);
        height: calc(var(--_base) * 6);
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 2.75);
        font-weight: 600;
        color: var(--on-background);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        font-variant-numeric: tabular-nums;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            outline-color var(--duration-short-3) var(--easing-standard);
    }

    .base:hover:not(.disabled, .readonly) .cell {
        border-color: var(--on-surface);
    }

    /* The focused field shows as the library's ring on the cell that takes
       the next character, as an outline, so forced colours keep it. */
    .base:has(> .control:focus-visible) .active {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid .cell,
    .invalid:hover:not(.disabled, .readonly) .cell {
        border-color: var(--error);
    }

    .invalid:has(> .control:focus-visible) .active {
        border-color: var(--error);
        outline-color: color-mix(in oklab, var(--error) 50%, transparent);
    }

    .selected {
        background: color-mix(in oklab, var(--primary) 20%, var(--surface-container-lowest));
    }

    /* Read-only: muted, and no hover, so it doesn't invite an edit. */
    .readonly .cell {
        background: var(--surface-container);
    }

    .disabled .cell {
        opacity: var(--state-disabled-opacity);
    }

    .caret {
        width: calc(var(--_base) * 0.25);
        height: calc(var(--_base) * 3);
        background: currentColor;
        animation: blink 1s steps(1) infinite;
    }

    @keyframes blink {
        50% {
            opacity: 0;
        }
    }

    @media (forced-colors: active) {
        .caret {
            background: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .cell {
            transition: none;
        }

        .caret {
            animation: none;
        }
    }
`;
