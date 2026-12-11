import { css } from 'lit';

/* Modal — a centred panel over a scrim, in the top layer. The page behind is
   inert (`showModal()`) and the element stops it scrolling. Ported from
   src/components/styled/modal.styled.css: the scrim `div` is `::backdrop`, the
   box is the `<dialog>`, and the surface, the border and the blur are re-based
   onto the --panel-* tokens so the glass and liquid materials reach it (R4).
   Under the solid material those tokens resolve to the values the React modal
   used. The open panel is a column: the header and the footer keep their place
   and only the body scrolls. It fades and scales in and out through
   transitions; `overlay` and `display` keep it in the top layer while it
   leaves. */
export const styles = css`
    :host {
        display: contents;
    }

    .panel {
        box-sizing: border-box;
        width: calc(100% - var(--space-11) * 2);
        max-width: calc(var(--_base) * 55);
        max-height: calc(100% - var(--space-11) * 2);
        margin: auto;
        padding: 0;
        overflow: hidden;
        background: var(--panel-bg-strong);
        color: var(--on-background);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-4);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        outline: none;
        opacity: 0;
        transform: translateY(calc(var(--_base) * 2.5)) scale(0.96);
        transition:
            opacity var(--duration-medium-2) var(--easing-standard),
            transform var(--duration-medium-2) var(--easing-spring),
            overlay var(--duration-medium-2) allow-discrete,
            display var(--duration-medium-2) allow-discrete;
    }

    :host([size='large']) .panel {
        max-width: calc(var(--_base) * 75);
    }

    /* A closed dialog has display: none; only an open one is a column. */
    .panel[open] {
        display: flex;
        flex-direction: column;
        opacity: 1;
        transform: none;
    }

    @starting-style {
        .panel[open] {
            opacity: 0;
            transform: translateY(calc(var(--_base) * 2.5)) scale(0.96);
        }
    }

    .panel::backdrop {
        background: transparent;
        -webkit-backdrop-filter: blur(2px);
        backdrop-filter: blur(2px);
        transition:
            background-color var(--duration-short-3) var(--easing-standard),
            overlay var(--duration-short-3) allow-discrete,
            display var(--duration-short-3) allow-discrete;
    }

    .panel[open]::backdrop {
        background: var(--scrim);
    }

    @starting-style {
        .panel[open]::backdrop {
            background: transparent;
        }
    }

    .header {
        padding: var(--space-11) var(--space-11) 0;
    }

    .title {
        margin: 0;
        font-size: calc(var(--_base) * 2.5);
        font-weight: 700;
        letter-spacing: -0.015em;
        font-family: var(--font-default);
        line-height: 1.2;
    }

    .description {
        margin: var(--space-3) 0 0;
        color: var(--on-surface-variant);
        font-size: calc(var(--_base) * 1.75);
        line-height: 1.4;
    }

    /* The body scrolls between the header and the footer. Its block padding
       leaves room for the focus ring of what is at its edges. */
    .body {
        flex: 1 1 auto;
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
        padding: var(--space-10) var(--space-11);
    }

    /* A body that scrolls takes focus: its ring sits inside, where the panel
       does not clip it. */
    .body:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
        border-radius: 0;
    }

    .body.first {
        padding-top: var(--space-11);
    }

    .body.last {
        padding-bottom: var(--space-11);
    }

    /* With nothing in the body, the header and the footer keep one gap. */
    .body.empty {
        padding-block: calc(var(--space-10) / 2);
    }

    .footer {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-4);
        justify-content: flex-end;
        flex: none;
        padding: 0 var(--space-11) var(--space-11);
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

    /* Wider than a phone, labels stay on one line: the panel grows past its
       size to fit the footer's row, up to the large size and the viewport.
       Only past that do labels wrap, and the row never breaks. The header
       and the body are left out of the panel's measure, so their content
       never widens it. */
    @media (min-width: 600px) {
        .panel {
            min-width: min-content;
        }

        .header,
        .body {
            contain: inline-size;
        }

        .footer {
            box-sizing: border-box;
            flex-wrap: nowrap;
            align-self: flex-end;
            width: max-content;
            max-width: min(
                calc(var(--_base) * 75),
                calc(100vw - var(--space-11) * 2 - var(--_base) * 0.25)
            );
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel::backdrop {
            transition-duration: 0ms;
        }
    }
`;
