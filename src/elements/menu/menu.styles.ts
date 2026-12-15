import { css } from 'lit';

/* Menu — a vertical list of items. Ported from .menu in
   src/components/styled/menu.styled.css. It paints no surface: the popover or the
   context menu around it supplies the chrome, as in the React tree. The first and
   last item take the surface's corner radii, which the React CSS did with
   .menu > .menu__item:first-child and :last-child; here the menu sets the
   --_radius-* properties on its first and last slotted item or group, and the
   item's button reads them; a group passes them on to its own first and last
   item. The item sits inside the surface's padding, which the
   popover and the context menu pass down as --_panel-padding, so its corners
   are the surface's less that inset: concentric, never below the items' own. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.125);
    }

    ::slotted(:is(hmi-menu-item, hmi-menu-group):first-child) {
        --_radius-tl: max(
            var(--corner-extra-small),
            calc(var(--corner-tl) - var(--_panel-padding, 0px))
        );
        --_radius-tr: max(
            var(--corner-extra-small),
            calc(var(--corner-tr) - var(--_panel-padding, 0px))
        );
    }

    ::slotted(:is(hmi-menu-item, hmi-menu-group):last-child) {
        --_radius-br: max(
            var(--corner-extra-small),
            calc(var(--corner-br) - var(--_panel-padding, 0px))
        );
        --_radius-bl: max(
            var(--corner-extra-small),
            calc(var(--corner-bl) - var(--_panel-padding, 0px))
        );
    }
`;
