import { type CSSResult, css } from 'lit';

/* What a bubble against an anchor shares, the tooltip's and the refused
   value's message of an editable table: an arrow, a 45deg-rotated square in
   the bubble's own background, pinned to the edge that faces the anchor, and
   an entry from that side. Both follow data-side, the side PositionController
   (positioning.ts) placed the bubble on, which is the opposite one when it
   flipped. The arrow sits at --_anchor-middle, the anchor's middle along that
   edge, kept clear of the corners, and is --_arrow wide. Each element gives
   the bubble its surface, type and size. */
export const bubbleStyles = (bubble: CSSResult) => css`
    ${bubble}::after {
        content: '';
        position: absolute;
        width: var(--_arrow);
        height: var(--_arrow);
        background: inherit;
        transform: rotate(45deg);
    }

    /* Along the edge: at the anchor's middle, at least one arrow from either
       end, so the rounded corners never cut it. */
    ${bubble}[data-side='top']::after,
    ${bubble}[data-side='bottom']::after {
        left: clamp(
            var(--_arrow) * 0.5,
            var(--_anchor-middle, 50%) - var(--_arrow) * 0.5,
            100% - var(--_arrow) * 1.5
        );
    }

    ${bubble}[data-side='left']::after,
    ${bubble}[data-side='right']::after {
        top: clamp(
            var(--_arrow) * 0.5,
            var(--_anchor-middle, 50%) - var(--_arrow) * 0.5,
            100% - var(--_arrow) * 1.5
        );
    }

    ${bubble}[data-side='top'] {
        --_from: 0, calc(var(--_base) * 0.5);
    }

    ${bubble}[data-side='top']::after {
        bottom: calc(var(--_arrow) * -0.375);
    }

    ${bubble}[data-side='bottom'] {
        --_from: 0, calc(var(--_base) * -0.5);
    }

    ${bubble}[data-side='bottom']::after {
        top: calc(var(--_arrow) * -0.375);
    }

    ${bubble}[data-side='left'] {
        --_from: calc(var(--_base) * 0.5), 0;
    }

    ${bubble}[data-side='left']::after {
        right: calc(var(--_arrow) * -0.375);
    }

    ${bubble}[data-side='right'] {
        --_from: calc(var(--_base) * -0.5), 0;
    }

    ${bubble}[data-side='right']::after {
        left: calc(var(--_arrow) * -0.375);
    }

    /* It grows from the anchor's side, toward it. */
    ${bubble}:popover-open {
        animation: bubble-in var(--duration-short-4) var(--easing-spring) both;
        transform-origin: var(--_origin, center);
    }

    @keyframes bubble-in {
        from {
            opacity: 0;
            transform: translate(var(--_from, 0, 0)) scale(0.85);
        }
        to {
            opacity: 1;
            transform: none;
        }
    }

    /* Forced colours draw the surface as the page's: an edge and the arrow in
       the text colour keep the bubble apart from what it covers. */
    @media (forced-colors: active) {
        ${bubble} {
            border: calc(var(--_base) * 0.125) solid CanvasText;
        }

        ${bubble}::after {
            background: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        ${bubble}:popover-open {
            animation-duration: 0ms;
        }
    }
`;
