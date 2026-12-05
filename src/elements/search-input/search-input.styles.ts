import { css } from 'lit';

/* SearchInput — the built-in search icon, drawn as the fallback of Input's
   left-icon slot, and the clear button at the end of the box. The icon takes
   the slot's colour, so ::part(icon) reaches it as it reaches a slotted icon.
   The browser's own clear button is hidden: it exists only in Chromium and
   Safari, draws in the browser's colours, and is a 10px target. The box,
   label and message are Input's. */
export const styles = css`
    slot[name='left-icon'] {
        color: var(--on-surface-variant);
    }

    .search-icon {
        display: flex;
    }

    .search-icon svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    .control::-webkit-search-cancel-button,
    .control::-webkit-search-decoration {
        appearance: none;
    }

    /* A 32px target around its 16px icon, pulled into the box's padding, as
       password-input's toggle is. */
    .clear {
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

    .clear:hover {
        color: var(--on-surface);
        background: color-mix(
            in oklab,
            currentColor calc(var(--state-hover-opacity) * 100%),
            transparent
        );
    }

    .clear svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    @media (prefers-reduced-motion: reduce) {
        .clear {
            transition: none;
        }
    }
`;
