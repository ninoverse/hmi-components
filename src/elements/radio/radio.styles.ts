import { css } from 'lit';

/* Radio — a circular box with a dot that scales in on select. The shell, the
   clipped input and the disabled state come from the shared checkable styles.
   The box sits on the label's first line, and the hint or error starts under
   the label's text. */
export const styles = css`
    :host {
        --_box: calc(var(--_base) * 2.5);
    }

    .base {
        align-items: flex-start;
    }

    .box {
        position: relative;
        width: var(--_box);
        height: var(--_box);
        flex: none;
        /* Centred on the label's first line, whose height is 1.4em. */
        margin-block: calc((1.4em - var(--_box)) / 2);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.25) solid var(--on-panel-outline, var(--outline));
        border-radius: 50%;
        transition: border-color var(--duration-short-3) var(--easing-standard);
    }

    /* The pointer target reaches 24px around the 20px box, WCAG 2.5.8. */
    .box::before {
        content: '';
        position: absolute;
        inset: calc(var(--_base) * -0.25);
    }

    .box::after {
        content: '';
        position: absolute;
        inset: calc(var(--_base) * 0.5);
        border-radius: 50%;
        background: var(--primary);
        transform: scale(0);
        transition: transform var(--duration-short-3) var(--easing-spring);
    }

    .base:hover .box {
        border-color: var(--primary);
    }

    .input:checked ~ .box {
        border-color: var(--primary);
    }

    .input:checked ~ .box::after {
        transform: scale(1);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .input:focus-visible ~ .box {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .input[aria-invalid='true'] ~ .box {
        border-color: var(--error);
    }

    .disabled:hover .box {
        border-color: var(--on-panel-outline, var(--outline));
    }

    .message {
        padding-inline-start: calc(var(--_box) + var(--space-5));
    }

    /* Forced colours: the box in the system's colours, its edge and dot
       Highlight while checked; a disabled radio in GrayText, at full
       strength, since the system colour already says it. */
    @media (forced-colors: active) {
        .box,
        .input[aria-invalid='true'] ~ .box,
        .base:hover .box {
            forced-color-adjust: none;
            background: Canvas;
            border-color: CanvasText;
        }

        .box::after {
            forced-color-adjust: none;
            background: Highlight;
        }

        .input:checked ~ .box {
            border-color: Highlight;
        }

        .input:focus-visible ~ .box {
            outline-color: CanvasText;
        }

        .base.disabled,
        .base.disabled .label {
            opacity: 1;
            color: GrayText;
        }

        .base.disabled .input ~ .box {
            border-color: GrayText;
        }

        .base.disabled .box::after {
            background: GrayText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .box,
        .box::after {
            transition: none;
        }
    }
`;
