import { css } from 'lit';

/* Carousel: a native scroller that snaps to one full-width slide at a time,
   with a row of controls under it. The row comes first in the markup, so it
   comes first in the Tab order, and \`order\` draws it under the slides. The
   scroller paints nothing: slides bring their own background and take the
   page's or the card's text colour. Arrows and dots read the panel tokens, so
   they follow an ink or accent card. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
    }

    .viewport {
        display: flex;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        border-radius: var(--corner-large);
    }

    .viewport::-webkit-scrollbar {
        display: none;
    }

    ::slotted(:not(hmi-carousel-item)) {
        display: none;
    }

    .controls {
        order: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-2);
    }

    .arrow,
    .rotation {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 5);
        height: calc(var(--_base) * 5);
        margin: 0;
        padding: 0;
        background: transparent;
        color: var(--on-panel, var(--on-surface));
        border: calc(var(--_base) * 0.125) solid
            var(--on-panel-outline, var(--outline-variant));
        border-radius: var(--corner-full);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .arrow:hover:not(:disabled),
    .rotation:hover {
        background: color-mix(in srgb, currentColor 8%, transparent);
    }

    .arrow:disabled {
        opacity: 0.38;
        cursor: default;
    }

    .arrow svg {
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
    }

    .rotation svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    /* The chevrons point the way the row runs. */
    :host(:dir(rtl)) .arrow svg {
        transform: scaleX(-1);
    }

    .dots {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        min-width: 0;
    }

    /* A 24px target around a small mark. */
    .dot {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 3);
        height: calc(var(--_base) * 3);
        margin: 0;
        padding: 0;
        background: none;
        border: 0;
        border-radius: var(--corner-full);
        cursor: pointer;
    }

    .dot::before {
        content: '';
        display: block;
        width: calc(var(--_base) * 1.25);
        height: calc(var(--_base) * 1.25);
        border-radius: var(--corner-full);
        background: var(--on-panel-outline, var(--outline));
        transition:
            background var(--duration-short-2) var(--easing-standard),
            width var(--duration-short-2) var(--easing-standard);
    }

    .dot[aria-current='true']::before {
        width: calc(var(--_base) * 3);
        background: var(--on-panel-fill, var(--primary));
    }

    @media (forced-colors: active) {
        .dot::before {
            forced-color-adjust: none;
            background: ButtonText;
        }

        .dot[aria-current='true']::before {
            background: Highlight;
        }

        .arrow:disabled {
            color: GrayText;
            border-color: GrayText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .arrow,
        .rotation,
        .dot::before {
            transition: none;
        }
    }
`;
