import { css } from 'lit';

/* The loading shimmer of hmi-skeleton and hmi-image: a flat surface, and a
   highlight band on ::after moved by `transform`, so the sweep runs on the
   compositor instead of repainting the surface every frame. The band repeats
   every two widths of the surface and travels two widths per loop, from the
   inline start to the inline end. Inside an ink card the surface takes the
   card's track colour (--on-panel-track) and the band a touch of its text;
   elsewhere --skeleton-bg and --skeleton-highlight are opt-in hooks, with no
   default, over the container roles. The sweep stops under reduced motion,
   leaving the still surface, and forced colours, which drop the fill, draw
   its edge.

   Add it to `static styles` and `class="shimmer"` to the surface. The surface
   must be a positioned block box, which the element sizes. */
export const shimmerStyles = css`
    .shimmer {
        overflow: hidden;
        /* Valid only inside an ink card, which sets both roles; elsewhere
           --on-panel-track is unset, so this is too and the hook applies. */
        --_ink-highlight: color-mix(
            in srgb,
            var(--on-panel-track) 92%,
            var(--on-panel)
        );
        background: var(
            --on-panel-track,
            var(--skeleton-bg, var(--surface-container-high))
        );
    }

    .shimmer::after {
        content: '';
        position: absolute;
        inset-block: 0;
        left: 0;
        width: 400%;
        background-image: linear-gradient(
            90deg,
            transparent 0%,
            var(
                    --_ink-highlight,
                    var(--skeleton-highlight, var(--surface-container-highest))
                )
                50%,
            transparent 100%
        );
        background-size: 50% 100%;
        animation: shimmer 1400ms linear infinite;
    }

    :host(:dir(rtl)) .shimmer::after {
        left: auto;
        right: 0;
        animation-name: shimmer-rtl;
    }

    @keyframes shimmer {
        from {
            transform: translateX(-75%);
        }
        to {
            transform: translateX(-25%);
        }
    }

    @keyframes shimmer-rtl {
        from {
            transform: translateX(75%);
        }
        to {
            transform: translateX(25%);
        }
    }

    /* Motion stops: a still surface. */
    @media (prefers-reduced-motion: reduce) {
        .shimmer::after {
            display: none;
        }
    }

    /* The fill is a background, which forced colours drops: draw the edge. */
    @media (forced-colors: active) {
        .shimmer {
            border: 1px solid CanvasText;
        }

        .shimmer::after {
            display: none;
        }
    }
`;
