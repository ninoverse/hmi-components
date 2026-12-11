import { css } from 'lit';

/* What the dialog group (modal, drawer) draws alike in the header `HmiDialog`
   renders: the title and description beside the close button, which sits on
   the title's first line with its glyph aligned with the panel's padding. Each
   element adds its own spacing and type. */
export const dialogHeaderStyles = css`
    .header {
        display: flex;
        align-items: flex-start;
        gap: var(--space-4);
        flex: none;
    }

    .heading {
        flex: 1;
        min-width: 0;
    }

    .title,
    .description {
        overflow-wrap: anywhere;
    }

    .close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin-block: calc(var(--_base) * -0.5);
        margin-inline-end: calc(var(--_base) * -1);
        padding: 0;
        background: transparent;
        color: var(--on-surface-variant);
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .close:hover {
        background: color-mix(in oklab, currentColor 12%, transparent);
    }

    .close svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    /* The body's content, a box its scroll can be measured by. */
    .body > slot {
        display: block;
    }

    .header[hidden],
    .title[hidden],
    .description[hidden],
    .footer[hidden] {
        display: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .close {
            transition: none;
        }
    }
`;
