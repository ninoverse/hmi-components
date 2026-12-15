import { css } from 'lit';

/* Checkbox — a boxed toggle with a check glyph that scales in on check, or a
   dash while mixed. The shell, the clipped input and the disabled state come
   from the shared checkable styles. The box sits on the label's first line,
   and the hint or error starts under the label's text. Inside a panel, such
   as an ink card, the filled box and the error edge read the panel's
   colours. */
export const styles = css`
    :host {
        --_box: calc(var(--_base) * 2.5);
        --_fill: var(--on-panel-fill, var(--primary));
        --_on-fill: var(--on-panel-on-fill, var(--on-primary));
    }

    .base {
        align-items: flex-start;
    }

    .box {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--_box);
        height: var(--_box);
        flex: none;
        /* Centred on the label's first line, whose height is 1.4em. */
        margin-block: calc((1.4em - var(--_box)) / 2);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.25) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-extra-small);
        border-start-end-radius: var(--corner-extra-small);
        border-end-end-radius: var(--corner-extra-small);
        border-end-start-radius: var(--corner-extra-small);
        transition:
            background var(--duration-short-3) var(--easing-standard),
            border-color var(--duration-short-3) var(--easing-standard);
    }

    /* The pointer target reaches 24px around the 20px box, WCAG 2.5.8. */
    .box::before {
        content: '';
        position: absolute;
        inset: calc(var(--_base) * -0.5);
    }

    .box svg {
        position: absolute;
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
        color: var(--_on-fill);
        opacity: 0;
        transform: scale(0.6);
        transition:
            opacity var(--duration-short-3) var(--easing-spring),
            transform var(--duration-short-3) var(--easing-spring);
    }

    .base:hover .box {
        border-color: var(--primary);
    }

    .input:checked ~ .box,
    :host([indeterminate]) .box {
        background: var(--_fill);
        border-color: var(--_fill);
    }

    .input:checked ~ .box .check,
    :host([indeterminate]) .box .dash {
        opacity: 1;
        transform: scale(1);
    }

    :host([indeterminate]) .box .check {
        opacity: 0;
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

    /* Forced colours: the box in the system's colours, filled with
       Highlight while checked or mixed; a disabled box in GrayText, at full
       strength, since the system colour already says it. */
    @media (forced-colors: active) {
        .box,
        .input[aria-invalid='true'] ~ .box,
        .base:hover .box {
            forced-color-adjust: none;
            background: Canvas;
            border-color: CanvasText;
        }

        .input:checked ~ .box,
        :host([indeterminate]) .box {
            background: Highlight;
            border-color: Highlight;
        }

        .box svg {
            color: HighlightText;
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
            background: Canvas;
            border-color: GrayText;
        }

        .base.disabled .box svg {
            color: GrayText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .box,
        .box svg {
            transition: none;
        }
    }
`;
