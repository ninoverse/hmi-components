import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Context menu — a card at the pointer, in the top layer. The card is placed by
   the element with fixed left and top, and grows from the corner at the pointer,
   which the element sets as its transform-origin, so it takes no inset of its
   own here, and it is as wide as its content: measured by its layout size, it
   never shrinks to fit the room beside the pointer. It grows no wider than 40
   base units, the tooltip's and the hover card's cap, so a long item wraps. Ported from
   src/components/styled/contextMenu.styled.css: the surface, the border and the
   blur are re-based onto the --panel-* tokens so the glass and liquid materials
   reach it (R4); under the solid material they resolve to the values the React
   context menu used. */
export const styles = css`
    :host {
        display: contents;
    }

    .trigger {
        display: contents;
    }

    /* A long press opens the menu, not the system's callout. */
    ::slotted([slot='trigger']) {
        -webkit-touch-callout: none;
    }

    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        position: fixed;
        inset: auto;
        box-sizing: border-box;
        margin: 0;
        width: max-content;
        min-width: calc(var(--_base) * 18);
        max-width: min(calc(var(--_base) * 40), calc(100vw - var(--_base) * 2));
        /* A menu taller than the screen scrolls inside the card, and the page
           behind it stays put. */
        max-height: calc(100dvh - var(--_base) * 2);
        padding: var(--space-2);
        /* What a menu inside insets its corners by. */
        --_panel-padding: var(--space-2);
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--panel-bg);
        color: var(--on-background);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
    }

    .panel:popover-open {
        animation: context-menu-in var(--duration-short-4) var(--easing-spring)
            both;
    }

    /* Without the Popover API the card is a plain fixed element: the element
       shows it while it is open. */
    @supports not selector(:popover-open) {
        .panel {
            display: none;
            z-index: 1000;
        }

        :host([open]) .panel {
            display: block;
            animation: context-menu-in var(--duration-short-4)
                var(--easing-spring) both;
        }
    }

    @keyframes context-menu-in {
        from {
            opacity: 0;
            transform: scale(0.94);
        }
        to {
            opacity: 1;
            transform: scale(1);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel:popover-open,
        :host([open]) .panel {
            animation-duration: 0ms;
        }
    }
`;
