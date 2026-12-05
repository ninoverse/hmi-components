import { css } from 'lit';

/* NumberInput — Input's bordered box around a native number field, with its
   stepper buttons at the end, since the native spinners differ across
   browsers. By default, − and + side by side, each a 32px target around its
   16px icon, pulled into the box's padding as password-input's toggle; with
   steppers="chevrons", a compact column of two stacked chevrons against the
   box's end edge. The label, hint and error around it come from the shared
   form styles. */
export const styles = css`
    .base {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: calc(var(--_base) * 5);
        padding: 0 var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--outline);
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
        font-variant-numeric: tabular-nums;
        -moz-appearance: textfield;
        appearance: textfield;
    }

    .control:focus-visible {
        outline: none;
    }

    /* The element draws its own steppers. */
    .control::-webkit-outer-spin-button,
    .control::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
    }

    .control::placeholder {
        color: var(--ref-neutral-60);
    }

    .control:disabled {
        cursor: not-allowed;
    }

    .step {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        background: transparent;
        border: 0;
        padding: 0;
        color: var(--on-surface-variant);
        cursor: default;
        border-radius: var(--corner-full);
        transition:
            color var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    .step:last-child {
        margin-inline-end: calc(var(--_base) * -1);
    }

    .step + .step {
        margin-inline-start: calc(var(--_base) * -0.5);
    }

    /* Hover is a currentColor layer, as password-input's toggle has it. */
    .step:hover:not(:disabled) {
        color: var(--on-surface);
        background: color-mix(
            in oklab,
            currentColor calc(var(--state-hover-opacity) * 100%),
            transparent
        );
    }

    .step:disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .step svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    /* Chevrons: a column against the box's end edge, clipped to its
       corners, one button above the other. */
    :host([steppers='chevrons']) .base {
        align-items: stretch;
        padding-inline-end: 0;
        overflow: hidden;
    }

    .steppers {
        display: flex;
        flex-direction: column;
        flex: none;
        width: calc(var(--_base) * 3.5);
        margin-inline-start: calc(var(--space-2) * -1);
        border-inline-start: calc(var(--_base) * 0.125) solid
            var(--outline-variant);
    }

    .steppers .step {
        flex: 1;
        width: auto;
        height: auto;
        margin: 0;
        border-radius: 0;
        background: var(--surface-container);
    }

    .steppers .step:first-child {
        border-bottom: calc(var(--_base) * 0.0625) solid var(--outline-variant);
    }

    .steppers .step:hover:not(:disabled) {
        background: var(--surface-container-high);
        color: var(--primary);
    }

    .steppers .step:active:not(:disabled) {
        background: var(--surface-container-highest);
    }

    .steppers .step svg {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* A disabled field dims as a whole: its buttons don't dim again. */
    .disabled .step:disabled {
        opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
        .base,
        .step {
            transition: none;
        }
    }
`;
