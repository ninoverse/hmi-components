import { css } from 'lit';

/* Pagination: a <nav> with previous and next arrows round a window of pages,
   buttons or links. Every page and arrow is at least a 32px square at the
   default base, and numbers are tabular, so pages up to two digits keep one
   width and the window, which keeps one length, never moves the arrows.

   Colours read the panel tokens first, so the pager reads in an ink card:
   --on-panel-variant for the pages, arrows and ellipsis, --on-panel for a
   hovered page, --on-panel-fill and --on-panel-on-fill for the current page.
   A hovered page's fill is a tint of its own colour, so it shows on any
   surface. The focus ring is the shared outline from baseStyles, which forced
   colours keep. */
export const styles = css`
    :host {
        display: inline-flex;
        max-width: 100%;
    }

    :host(:state(empty)) {
        display: none;
    }

    .base {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--space-1);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .item {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin: 0;
        padding: 0 var(--space-2);
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-panel-variant, var(--on-surface-variant));
        font: inherit;
        text-decoration: none;
        cursor: pointer;
        transition:
            background var(--duration-short-3) var(--easing-standard),
            color var(--duration-short-3) var(--easing-standard);
    }

    .item:hover:not([aria-disabled='true']):not([aria-current]) {
        background: color-mix(in srgb, currentColor 10%, transparent);
        color: var(--on-panel, var(--on-surface));
    }

    .item[aria-current] {
        background: var(--on-panel-fill, var(--primary));
        color: var(--on-panel-on-fill, var(--on-primary));
        cursor: default;
    }

    .item[aria-disabled='true'] {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .item svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    :host(:dir(rtl)) .arrow svg {
        transform: scaleX(-1);
    }

    .ellipsis {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        color: var(--on-panel-variant, var(--on-surface-variant));
        user-select: none;
    }

    @media (forced-colors: active) {
        .item {
            color: LinkText;
        }

        button.item {
            color: ButtonText;
        }

        .item[aria-current] {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }

        .item[aria-disabled='true'] {
            color: GrayText;
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .item {
            transition: none;
        }
    }
`;
