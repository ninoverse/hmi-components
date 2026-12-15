import { css } from 'lit';

/* Menu group — a set of items with a heading and its own dividers. The heading
   is v5's menu label, small bold capitals, at 11px, as the sidebar's group
   heading over rows of the same size, and starts where the item labels start:
   past the leading column (.lead-column) when the menu's rows keep one. The
   dividers are drawn as hmi-menu-separator draws one, reaching past the menu's
   padding; the menu tells the group which of them to draw (.before, .after).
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
        height: calc(var(--_base) * 0.125);
        margin: var(--space-2) calc(var(--_base) * -0.5);
        background: var(--outline-variant);
    }

    .base.before .separator.start,
    .base.after .separator.end {
        display: block;
    }

    .label {
        display: block;
        padding: var(--space-4) var(--space-5) var(--space-2);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.375);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        overflow-wrap: anywhere;
        color: var(--on-surface-variant);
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
        .separator {
            forced-color-adjust: none;
            background: GrayText;
        }
    }
`;
