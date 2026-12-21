import { css } from 'lit';
import {
    row,
    rowDimmed,
    rowGlyph,
    rowHighlight,
    rowHighlightForced,
    rowLabel,
    rowParts,
    rowRing,
} from '../shared/row.styles.js';

/* Menu item — a row of a menu. Ported from .menu__item in
   src/components/styled/menu.styled.css: a flex row that highlights on hover
   and focus, with the danger colours. The row's look is the listbox rows', from
   shared/row.styles.ts. The first and last item of a menu take the menu's
   corner radii through --_radius-*, which hmi-menu sets on them. A row leads
   with one column: a checkable item's mark, or the icon. Inside a menu that has
   icons or checkable items, every row keeps the leading column (.lead-column,
   which the item writes from what the menu tells it), so the labels line up. A
   disabled row dims its contents, never its focus ring or highlight, since the
   arrows reach it. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        ${row}
        width: 100%;
        background: transparent;
        border: 0;
        border-start-start-radius: var(--_radius-tl, var(--corner-extra-small));
        border-start-end-radius: var(--_radius-tr, var(--corner-extra-small));
        border-end-end-radius: var(--_radius-br, var(--corner-extra-small));
        border-end-start-radius: var(--_radius-bl, var(--corner-extra-small));
        line-height: inherit;
        text-decoration: none;
    }

    :host(:not([disabled])) .base:hover,
    .base:focus-visible {
        ${rowHighlight}
    }

    .base:focus-visible {
        ${rowRing}
    }

    :host([disabled]) .base {
        cursor: not-allowed;
    }

    :host([disabled]) :is(.check, .icon, .label, .shortcut) {
        ${rowDimmed}
    }

    :host([danger]) .base {
        color: var(--error);
    }

    :host([danger]:not([disabled])) .base:hover,
    :host([danger]) .base:focus-visible {
        background: var(--error-container);
    }

    ${rowParts}

    .base.lead-column .icon[hidden] {
        display: inline-flex;
    }

    ::slotted(svg[slot='icon']) {
        ${rowGlyph}
    }

    :host([danger]) .icon {
        color: var(--error);
    }

    .label {
        ${rowLabel}
    }

    @media (forced-colors: active) {
        /* The danger row's hover names [danger] too, or its own background,
           more specific, would win over the highlight. */
        :host(:not([disabled])) .base:hover,
        :host(:not([disabled])) .base:focus-visible,
        :host([danger]:not([disabled])) .base:hover {
            ${rowHighlightForced}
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
