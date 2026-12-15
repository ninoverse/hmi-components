import { css } from 'lit';

/* Menu item — a row of a menu. Ported from .menu__item in
   src/components/styled/menu.styled.css: a flex row that highlights on hover
   and focus, with the danger colours. The first and last item of a menu take the
   menu's corner radii through --_radius-*, which hmi-menu sets on them. A row
   leads with one column: a checkable item's mark, or the icon. The icon and
   shortcut wrappers are real boxes, hidden while empty so that they add no gap;
   inside a menu that has icons or checkable items, every row keeps the leading
   column (.lead-column, which the item writes from what the menu tells it), so
   the labels line up. The label's flex: 1 pushes the shortcut to
   the end. The label and the shortcut share one line height, so a row is as
   tall with a shortcut as without. A disabled row dims its contents, never its
   focus ring or highlight, since the arrows reach it. */
export const styles = css`
    :host {
        display: block;
        /* The ring sits on the row's highlight, which keeps the page's
           colours in an ink card too, so it keeps the page's ring. */
        --_focus-ring: var(--focus-ring);
    }

    .base {
        display: flex;
        align-items: center;
        gap: var(--space-5);
        width: 100%;
        padding: var(--space-4) var(--space-5);
        background: transparent;
        border: 0;
        border-start-start-radius: var(--_radius-tl, var(--corner-extra-small));
        border-start-end-radius: var(--_radius-tr, var(--corner-extra-small));
        border-end-end-radius: var(--_radius-br, var(--corner-extra-small));
        border-end-start-radius: var(--_radius-bl, var(--corner-extra-small));
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        line-height: inherit;
        color: var(--on-background);
        text-align: start;
        text-decoration: none;
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
    }

    :host(:not([disabled])) .base:hover,
    .base:focus-visible {
        background: var(--surface-container-highest);
    }

    /* The library's ring, inside the row: rows sit 1px apart. */
    .base:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
    }

    :host([disabled]) .base {
        cursor: not-allowed;
    }

    :host([disabled]) :is(.check, .icon, .label, .shortcut) {
        opacity: var(--state-disabled-opacity);
    }

    :host([danger]) .base {
        color: var(--error);
    }

    :host([danger]:not([disabled])) .base:hover,
    :host([danger]) .base:focus-visible {
        background: var(--error-container);
    }

    .check,
    .icon {
        display: inline-flex;
        flex: none;
        justify-content: center;
        min-inline-size: calc(var(--_base) * 1.75);
    }

    .check {
        color: var(--primary);
    }

    .check svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .icon {
        color: var(--on-surface-variant);
    }

    .icon[hidden],
    .shortcut[hidden] {
        display: none;
    }

    .base.lead-column .icon[hidden] {
        display: inline-flex;
    }

    ::slotted(svg[slot='icon']) {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    :host([danger]) .icon {
        color: var(--error);
    }

    .label {
        flex: 1;
        min-width: 0;
        line-height: 1.2;
        overflow-wrap: anywhere;
    }

    /* A shortcut reads left to right in right-to-left text too, as ⌘N. */
    .shortcut {
        margin-inline-start: auto;
        line-height: 1.2;
        color: var(--on-surface-variant);
        white-space: nowrap;
        direction: ltr;
        unicode-bidi: isolate;
    }

    @media (forced-colors: active) {
        /* Drawn by the row, as native menus draw it, or the text's backplate
           would hide the highlight. */
        :host(:not([disabled])) .base:hover,
        :host(:not([disabled])) .base:focus-visible {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
            outline-color: HighlightText;
        }

        :host(:not([disabled])) .base:is(:hover, :focus-visible)
            :is(.check, .icon, .shortcut) {
            color: HighlightText;
        }

        :host([disabled]) .base {
            color: GrayText;
        }

        :host([disabled]) :is(.check, .icon, .label, .shortcut) {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .base {
            transition-duration: 0ms;
        }
    }
`;
