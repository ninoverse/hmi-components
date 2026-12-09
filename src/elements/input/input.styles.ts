import { css } from 'lit';

/* Input — the bordered field: a flex row with optional left and right icon
   slots around the native input, and an error state. The label, hint and error
   around it come from the shared form styles. An unused icon slot has no box,
   so it adds no gap. The native input is as wide as the box allows and no
   wider, so a narrow grid cell or card can hold the field. Ported from
   src/components/styled/input.styled.css. */
export const styles = css`
    .base {
        display: flex;
        align-items: center;
        gap: var(--space-4);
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
            outline-color var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    .base:hover:not(.disabled, .readonly) {
        border-color: var(--on-surface);
    }

    /* The focused field is the native input, but the box shows it: the
       library's ring, drawn as an outline, so forced colours keep it. */
    .base:has(> .control:focus-visible) {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid,
    .invalid:hover:not(.disabled, .readonly) {
        border-color: var(--error);
    }

    .invalid:has(> .control:focus-visible) {
        border-color: var(--error);
        outline-color: color-mix(in oklab, var(--error) 50%, transparent);
    }

    /* Read-only: muted, and no hover, so it doesn't invite an edit. */
    .readonly {
        background: var(--surface-container);
    }

    ::slotted([slot='left-icon']),
    ::slotted([slot='right-icon']) {
        display: flex;
        color: var(--on-surface-variant);
    }

    ::slotted(svg[slot='left-icon']),
    ::slotted(svg[slot='right-icon']) {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    .control {
        flex: 1;
        min-width: 0;
        width: 100%;
        border: 0;
        background: transparent;
        font: inherit;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        color: var(--on-background);
        height: 100%;
        padding: 0 var(--space-2);
        outline: none;
    }

    .control:focus-visible {
        outline: none;
    }

    .control::placeholder {
        color: var(--ref-neutral-60);
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .control:disabled {
        cursor: not-allowed;
    }

    @media (prefers-reduced-motion: reduce) {
        .base {
            transition: none;
        }
    }
`;
