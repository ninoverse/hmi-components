import { css } from 'lit';
import { inkPanelColours } from '../shared/panel.styles.js';

/* Tooltip — a bubble against its trigger, in the top layer. The bubble is placed
   by PositionController (shared/positioning.ts) with fixed insets, so it takes
   none of its own. Ported from src/components/styled/tooltip.styled.css: the
   inverse surface, the type, the shadow and the arrow, a 45deg-rotated square
   pinned to the edge that faces the trigger. Not panel-like (R4): it paints from
   --inverse-surface, as the React tooltip did, and gives what it holds the ink
   card's colours, so hmi-text, hmi-link and the rest read on it.

   The arrow and the entry motion follow data-side, the side the controller
   placed it on, which is the opposite one when it flipped, and the arrow sits
   at --_anchor-middle, the trigger's middle along that edge, kept clear of the
   corners. A long label wraps at 40 base units, and never wider than the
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

    .panel:popover-open {
        animation: tooltip-in var(--duration-short-4) var(--easing-spring) both;
    }

    .panel::after {
        content: "";
        position: absolute;
        width: var(--_arrow);
        height: var(--_arrow);
        background: var(--inverse-surface);
        transform: rotate(45deg);
    }

    /* Along the edge: at the trigger's middle, at least one arrow from either
       end, so the rounded corners never cut it. */
    .panel[data-side='top']::after,
    .panel[data-side='bottom']::after {
        left: clamp(
            var(--_arrow) * 0.5,
            var(--_anchor-middle, 50%) - var(--_arrow) * 0.5,
            100% - var(--_arrow) * 1.5
        );
    }

    .panel[data-side='left']::after,
    .panel[data-side='right']::after {
        top: clamp(
            var(--_arrow) * 0.5,
            var(--_anchor-middle, 50%) - var(--_arrow) * 0.5,
            100% - var(--_arrow) * 1.5
        );
    }

    .panel[data-side='top'] {
        --_from: 0, calc(var(--_base) * 0.5);
    }

    .panel[data-side='top']::after {
        bottom: calc(var(--_arrow) * -0.375);
    }

    .panel[data-side='bottom'] {
        --_from: 0, calc(var(--_base) * -0.5);
    }

    .panel[data-side='bottom']::after {
        top: calc(var(--_arrow) * -0.375);
    }

    .panel[data-side='left'] {
        --_from: calc(var(--_base) * 0.5), 0;
    }

    .panel[data-side='left']::after {
        right: calc(var(--_arrow) * -0.375);
    }

    .panel[data-side='right'] {
        --_from: calc(var(--_base) * -0.5), 0;
    }

    .panel[data-side='right']::after {
        left: calc(var(--_arrow) * -0.375);
    }

    @supports not selector(:popover-open) {
        :host([open]) .panel {
            animation: tooltip-in var(--duration-short-4) var(--easing-spring)
                both;
        }
    }

    /* It grows from the trigger's side, toward it. */
    @keyframes tooltip-in {
        from {
            opacity: 0;
            transform: translate(var(--_from, 0, 0)) scale(0.85);
        }
        to {
            opacity: 1;
            transform: none;
        }
    }

    .panel:popover-open,
    :host([open]) .panel {
        transform-origin: var(--_origin, center);
    }

    /* Forced colours draw the surface as the page's: an edge and the arrow in
       the text colour keep the bubble apart from what it covers. */
    @media (forced-colors: active) {
        .panel {
            border: calc(var(--_base) * 0.125) solid CanvasText;
        }

        .panel::after {
            background: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .panel:popover-open,
        :host([open]) .panel {
            animation-duration: 0ms;
        }
    }
`;
