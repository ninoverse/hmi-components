import { css } from 'lit';

/* PasswordInput — the eye toggle that swaps the field's type, drawn in the
   trailing position of Input's box. The box, label and message around it are
   Input's. The button is a 32px target around its 16px icon, pulled into the
   box's padding so the icon sits where an end icon would; it takes the
   library's focus ring, inset. */
export const styles = css`
    .toggle {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin-inline: calc(var(--_base) * -1);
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

    /* Hover is a currentColor layer, as chip's remove button has it. */
    .toggle:hover:not(:disabled) {
        color: var(--on-surface);
        background: color-mix(
            in oklab,
            currentColor calc(var(--state-hover-opacity) * 100%),
            transparent
        );
    }

    /* The library's ring, inset, so it stays inside the field's edge. */
    .toggle:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
        border-radius: var(--corner-full);
    }

    .toggle:disabled {
        cursor: not-allowed;
    }

    .toggle svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    @media (prefers-reduced-motion: reduce) {
        .toggle {
            transition: none;
        }
    }
`;
