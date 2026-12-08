import { css } from 'lit';

/* Image — a shell around one image, built in or slotted. It reserves space (an
   optional aspect ratio or explicit size, else a 16:9 box until the image
   loads), shows a placeholder behind the image while it loads, applies
   object-fit and token-based rounding, and swaps to a fallback on error. The
   shell is the positioning context and owns its stacking context: the image
   paints above the placeholder, so it appears as soon as the browser has
   decoded it, with no client script gating its visibility. The surface paints
   only until the image loads, so a transparent image shows what is behind it.
   The shimmer is shimmerStyles, the skeleton's. Ported from
   src/components/styled/image.styled.css. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        position: relative;
        isolation: isolate;
        display: block;
        overflow: hidden;
        --_fit: cover;
        /* Valid only inside an ink card, which sets both roles; elsewhere
           unset, so the surface roles apply. */
        --_ink-surface: color-mix(
            in srgb,
            var(--on-panel-track) 100%,
            var(--on-panel-variant)
        );
        --_ink-icon: color-mix(
            in srgb,
            var(--on-panel-variant) 100%,
            var(--on-panel-track)
        );
    }

    .base:not([data-status='loaded']) {
        background-color: var(
            --_ink-surface,
            var(--surface-container-highest)
        );
    }

    .media {
        display: contents;
    }

    .media[hidden] {
        display: none;
    }

    .picture {
        display: contents;
    }

    .img,
    slot:not([name])::slotted(*) {
        position: relative;
        z-index: 1;
        display: block;
        width: 100%;
        height: 100%;
        object-fit: var(--_fit);
        object-position: var(--_position, 50% 50%);
    }

    .loader {
        position: absolute;
        inset: 0;
        z-index: 0;
        border-radius: inherit;
    }

    .fallback {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-1, calc(var(--_base) * 0.5));
        padding: calc(var(--_base) * 1);
        color: var(--_ink-icon, var(--on-surface-variant));
        container-type: inline-size;
    }

    .fallback svg {
        flex: none;
        width: 30%;
        max-width: calc(var(--_base) * 6);
        min-width: calc(var(--_base) * 3);
        height: auto;
    }

    .caption {
        display: -webkit-box;
        max-width: 100%;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        line-height: 1.35;
        text-align: center;
        overflow-wrap: anywhere;
    }

    /* Too narrow for words: the icon alone. */
    @container (max-width: 119.98px) {
        .caption {
            display: none;
        }
    }

    .radius-none {
        border-radius: 0;
    }

    .radius-small {
        border-radius: var(--corner-small);
    }

    .radius-medium {
        border-radius: var(--corner-medium);
    }

    .radius-large {
        border-radius: var(--corner-large);
    }

    .radius-full {
        border-radius: var(--corner-full);
    }

    /* Forced colours drop the surface: draw the empty box's edge. */
    @media (forced-colors: active) {
        .base:not([data-status='loaded']) {
            outline: 1px solid CanvasText;
            outline-offset: -1px;
        }
    }
`;
