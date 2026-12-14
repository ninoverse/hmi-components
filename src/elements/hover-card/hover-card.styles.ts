import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Hover card — a card against its trigger, in the top layer. The card is placed
   by PositionController (shared/positioning.ts) with fixed insets, so it takes
   none of its own. The controller also writes the height its side has room for
   (--_max-height), where it grows from (--_origin) and the side it ended on
   (data-side). Ported from src/components/styled/hoverCard.styled.css: the
   surface, the border and the blur are re-based onto the --panel-* tokens so
   the glass and liquid materials reach it (R4); under the solid material they
   resolve to the values the React hover card used. Unlike the tooltip, the
   card is interactive, so it keeps the pointer. Its width is its content's, up
   to 40 base units, or `width` (--_width), up to the screen's; a card taller
   than its room scrolls inside. It scales in from the trigger and out again,
   `overlay` and `display` keeping it in the top layer while it leaves. */
export const styles = css`
    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        width: var(--_width, auto);
        min-width: 0;
        max-width: min(
            var(--_width, calc(var(--_base) * 40)),
            calc(100vw - var(--_base) * 2)
        );
        max-height: var(--_max-height, none);
        overflow: auto;
        overscroll-behavior: contain;
        padding: var(--space-6);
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
        transform-origin: var(--_origin, top);
        opacity: 0;
        transform: scale(0.96);
        transition:
            opacity var(--duration-short-2) var(--easing-standard-accelerate),
            transform var(--duration-short-2)
                var(--easing-standard-accelerate),
            overlay var(--duration-short-2) allow-discrete,
            display var(--duration-short-2) allow-discrete;
    }

    .panel:popover-open {
        opacity: 1;
        transform: none;
        transition-duration: var(--duration-short-4);
        transition-timing-function: var(--easing-spring);
    }

    @starting-style {
        .panel:popover-open {
            opacity: 0;
            transform: scale(0.96);
        }
    }

    /* Without the Popover API the panel is a plain fixed element, shown
       without motion. */
    @supports not selector(:popover-open) {
        .panel {
            opacity: 1;
            transform: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel:popover-open {
            transition-duration: 0ms;
        }
    }
`;
