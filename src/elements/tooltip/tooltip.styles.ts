import { css } from 'lit';
import { bubbleStyles } from '../shared/bubble.styles.js';
import { inkPanelColours } from '../shared/panel.styles.js';

/* Tooltip — a bubble against its trigger, in the top layer. The bubble is placed
   by PositionController (shared/positioning.ts) with fixed insets, so it takes
   none of its own. Ported from src/components/styled/tooltip.styled.css: the
   inverse surface, the type and the shadow; the arrow and the entry are the
   shared bubble's (shared/bubble.styles.ts). Not panel-like (R4): it paints from
   --inverse-surface, as the React tooltip did, and gives what it holds the ink
   card's colours, so hmi-text, hmi-link and the rest read on it.

   A long label wraps at 40 base units, and never wider than the
   screen less the controller's 8px margins. */
export const styles = css`
    .panel {
        ${inkPanelColours}
        --_arrow: var(--_base);
        max-width: min(calc(var(--_base) * 40), calc(100vw - 16px));
        padding: var(--space-3) var(--space-5);
        background: var(--inverse-surface);
        color: var(--inverse-on-surface);
        border: none;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        font-weight: 500;
        line-height: 1.2;
        border-radius: var(--corner-small);
        box-shadow: var(--elevation-3);
        overflow-wrap: break-word;
    }

    /* Without the Popover API the bubble enters as one in the top layer does. */
    @supports not selector(:popover-open) {
        :host([open]) .panel {
            animation: bubble-in var(--duration-short-4) var(--easing-spring)
                both;
            transform-origin: var(--_origin, center);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        :host([open]) .panel {
            animation-duration: 0ms;
        }
    }

    ${bubbleStyles(css`.panel`)}
`;
