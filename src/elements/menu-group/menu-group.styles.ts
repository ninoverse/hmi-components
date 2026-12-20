import { css } from 'lit';
import {
    menuLine,
    menuLineForced,
} from '../menu-separator/menu-separator.styles.js';
import {
    groupHeading,
    groupHeadingLine,
    groupHeadingLineAfter,
} from '../shared/group.styles.js';

/* Menu group — a set of items with a heading and its own dividers. The heading
   is the command palette's, from shared/group.styles.ts: small bold capitals
   in the primary colour, starting where the item labels start: past the
   leading column (.lead-column) when the menu's rows keep one. The dividers
   are hmi-menu-separator's line, which meets the surface's border; the menu
   tells the group which of them to draw (.before, .after). With heading-line,
   a labelled group draws a line after its heading in place of the divider
   above it.
   The items inside take the menu's corner radii only where they touch the
   surface: the first item of a first group without a heading, and the last item
   of a last group. */
export const styles = css`
    :host {
        display: block;
        --_group-tl: var(--_radius-tl, var(--corner-extra-small));
        --_group-tr: var(--_radius-tr, var(--corner-extra-small));
        --_group-br: var(--_radius-br, var(--corner-extra-small));
        --_group-bl: var(--_radius-bl, var(--corner-extra-small));
    }

    .base {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.125);
    }

    .separator {
        display: none;
        ${menuLine}
    }

    .base.before .separator.start,
    .base.after .separator.end {
        display: block;
    }

    .label {
        display: block;
        ${groupHeading}
    }

    :host([heading-line]) .label:not([hidden]) {
        ${groupHeadingLine}
    }

    :host([heading-line]) .label::after {
        ${groupHeadingLineAfter}
    }

    .base.lead-column .label {
        padding-inline-start: calc(
            var(--space-5) * 2 + var(--_base) * 1.75
        );
    }

    .label[hidden] {
        display: none;
    }

    ::slotted(*) {
        --_radius-tl: var(--corner-extra-small);
        --_radius-tr: var(--corner-extra-small);
        --_radius-br: var(--corner-extra-small);
        --_radius-bl: var(--corner-extra-small);
    }

    .base:not(.labelled) ::slotted(hmi-menu-item:first-child) {
        --_radius-tl: var(--_group-tl);
        --_radius-tr: var(--_group-tr);
    }

    ::slotted(hmi-menu-item:last-child) {
        --_radius-br: var(--_group-br);
        --_radius-bl: var(--_group-bl);
    }

    @media (forced-colors: active) {
        .separator,
        :host([heading-line]) .label::after {
            ${menuLineForced}
        }
    }
`;
