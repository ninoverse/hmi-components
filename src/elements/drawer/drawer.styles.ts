import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Drawer — a panel pinned to an edge, in the top layer, over a scrim. The page
   behind is inert (`showModal()`) and the element stops it scrolling. Ported
   from src/components/styled/drawer.styled.css: the scrim `div` is
   `::backdrop`, the box is the `<dialog>`, pinned with `inset` instead of flex
   alignment, and the surface, the edge and the blur come from tokens (R4). The
   surface is --drawer-bg, which defaults to the dialogs' strong panel surface.

   The open panel is a column: the header and the footer keep their place and
   only the body scrolls. A side drawer is full height; a top or bottom one
   fits its content, up to 90% of the screen, unless `size` sets its height.
   The edges that face the page are drawn in --panel-border, which forced
   colours turn into CanvasText; the edges on the screen's border keep clear of
   a phone's notch and home bar through the safe-area insets. It slides in and
   out through transitions, `overlay` and `display` keeping it in the top layer
   while it leaves, and reduced motion drops the slide. */
export const styles = css`
    :host {
        display: contents;
    }

    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        --_edge: calc(var(--_base) * 0.125) solid var(--panel-border);
        --_pad: var(--space-10);
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: hidden;
        background: var(--drawer-bg);
        color: var(--on-surface);
        box-shadow: var(--elevation-4);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        outline: none;
        transform: var(--_from);
        transition:
            transform var(--duration-medium-2)
                var(--easing-emphasized-accelerate),
            overlay var(--duration-medium-2) allow-discrete,
            display var(--duration-medium-2) allow-discrete;
    }

    /* A closed dialog has display: none; only an open one is a column. */
    .panel[open] {
        display: flex;
        flex-direction: column;
        transform: none;
        transition-duration: var(--duration-medium-3);
        transition-timing-function: var(--easing-emphasized-decelerate);
    }

    @starting-style {
        .panel[open] {
            transform: var(--_from);
        }
    }

    .panel::backdrop {
        background: transparent;
        transition:
            background-color var(--duration-medium-2) var(--easing-standard),
            overlay var(--duration-medium-2) allow-discrete,
            display var(--duration-medium-2) allow-discrete;
    }

    .panel[open]::backdrop {
        background: var(--scrim);
    }

    @starting-style {
        .panel[open]::backdrop {
            background: transparent;
        }
    }

    /* The sides. Start and end follow the drawer's direction: a start
       drawer is on the left in left-to-right text and on the right in
       right-to-left text. */
    :host([side='left']) .panel,
    :host([side='start']:dir(ltr)) .panel,
    :host([side='end']:dir(rtl)) .panel {
        inset: 0 auto 0 0;
        border-right: var(--_edge);
        padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom)
            env(safe-area-inset-left);
        --_from: translateX(-100%);
    }

    :host([side='right']) .panel,
    :host(:not([side])) .panel,
    :host([side='end']:dir(ltr)) .panel,
    :host([side='start']:dir(rtl)) .panel {
        inset: 0 0 0 auto;
        border-left: var(--_edge);
        padding: env(safe-area-inset-top) env(safe-area-inset-right)
            env(safe-area-inset-bottom) 0;
        --_from: translateX(100%);
    }

    :host([side='top']) .panel {
        inset: 0 0 auto 0;
        border-bottom: var(--_edge);
        padding: env(safe-area-inset-top) env(safe-area-inset-right) 0
            env(safe-area-inset-left);
        --_from: translateY(-100%);
    }

    :host([side='bottom']) .panel {
        inset: auto 0 0 0;
        border-top: var(--_edge);
        padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom)
            env(safe-area-inset-left);
        --_from: translateY(100%);
    }

    :host([side='left']) .panel,
    :host([side='right']) .panel,
    :host([side='start']) .panel,
    :host([side='end']) .panel,
    :host(:not([side])) .panel {
        width: var(--_size, calc(var(--_base) * 40));
        max-width: 90vw;
        height: 100%;
        max-height: none;
    }

    :host([side='top']) .panel,
    :host([side='bottom']) .panel {
        width: 100%;
        max-width: none;
        height: var(--_size, auto);
        max-height: 90dvh;
    }

    /* Only the corners facing the page are round, from the corner tokens,
       which name logical corners: --corner-tl is the start of the first line.
       A left or right drawer stays on its physical side, so in right-to-left
       text its inner corners are the other logical pair: a left drawer there
       is at the end of the line, as a right drawer is in left-to-right text.
       A start or end drawer moves with the text, and keeps its pair. */
    :host([side='left']) .panel {
        border-radius: 0 var(--corner-tr) var(--corner-br) 0;
    }

    :host([side='left']:dir(rtl)) .panel {
        border-radius: 0 var(--corner-tl) var(--corner-bl) 0;
    }

    :host([side='right']) .panel,
    :host(:not([side])) .panel {
        border-radius: var(--corner-tl) 0 0 var(--corner-bl);
    }

    :host([side='right']:dir(rtl)) .panel,
    :host(:not([side]):dir(rtl)) .panel {
        border-radius: var(--corner-tr) 0 0 var(--corner-br);
    }

    :host([side='start']) .panel {
        border-radius: 0;
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
    }

    :host([side='end']) .panel {
        border-radius: 0;
        border-start-start-radius: var(--corner-tl);
        border-end-start-radius: var(--corner-bl);
    }

    :host([side='top']) .panel {
        border-radius: 0;
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
    }

    :host([side='bottom']) .panel {
        border-radius: 0;
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
    }

    .header {
        padding: var(--_pad) var(--_pad) 0;
    }

    .title {
        margin: 0;
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 2.5);
        font-weight: 600;
    }

    .description {
        margin: var(--space-6) 0 0;
        font-size: calc(var(--_base) * 1.75);
        color: var(--on-surface-variant);
    }

    /* The body's block padding is the gap to the header and the footer, and
       leaves room for the focus ring of what is at its edges. */
    .body {
        padding: var(--space-6) var(--_pad);
    }

    .body.first {
        padding-top: var(--_pad);
    }

    .body.last {
        padding-bottom: var(--_pad);
    }

    /* The footer sits under a rule as wide as the content. */
    .footer {
        position: relative;
        padding: var(--space-4) var(--_pad) var(--_pad);
    }

    .footer::before {
        content: '';
        position: absolute;
        inset: 0 var(--_pad) auto;
        border-top: calc(var(--_base) * 0.0625) solid var(--outline-variant);
    }

    /* Wider than a phone, labels stay on one line: a side drawer grows past
       its size to fit the footer's row, up to 90% of the screen. Only past
       that do labels wrap. */
    @media (min-width: 600px) {
        .panel {
            min-width: min-content;
        }

        .footer {
            width: max-content;
            min-width: 100%;
            max-width: calc(90vw - var(--_base) * 0.125);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel[open],
        .panel::backdrop {
            transition-duration: 0ms;
        }
    }
`;
