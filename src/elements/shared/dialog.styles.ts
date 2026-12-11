import { css } from 'lit';

/* What the dialog group (modal, drawer) draws alike in what `HmiDialog`
   renders: the title and description beside the close button, which sits on
   the title's first line with its glyph aligned with the panel's padding; a
   body that scrolls between the header and the footer; and a footer that keeps
   its buttons on one row. Each element adds its own spacing, type and widths. */
export const dialogStyles = css`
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

    /* The body scrolls between the header and the footer. */
    /* Positioned, so content placed absolutely inside it, such as a
       checkbox's clipped input, scrolls and clips with it. */
    .body {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
    }

    /* The body's content, a box its scroll can be measured by. */
    .body > slot {
        display: block;
    }

    /* A body that scrolls takes focus: its ring sits inside, where the panel
       does not clip it. */
    .body:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
        border-radius: 0;
    }

    .footer {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-4);
        justify-content: flex-end;
        flex: none;
    }

    /* The buttons stay on one row: where they don't fit, they shrink, down to
       their longest word, and their labels wrap inside them. Each grows back
       to its label's width, no further. On a phone, only buttons that don't
       fit even then go to a second row. */
    .footer ::slotted(*),
    .footer hmi-button {
        flex: 1 1 min-content;
        max-width: max-content;
    }

    /* Wider than a phone, the row never breaks, and each element sizes its
       footer so labels stay on one line. The header and the body are left out
       of the panel's measure, so their content never widens it. */
    @media (min-width: 600px) {
        .header,
        .body {
            contain: inline-size;
        }

        .footer {
            box-sizing: border-box;
            flex-wrap: nowrap;
        }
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
