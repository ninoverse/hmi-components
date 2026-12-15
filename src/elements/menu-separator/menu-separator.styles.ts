import { css } from 'lit';

/* The line, shared with hmi-menu-group's dividers. It reaches past the padding
   of the surface around the menu, which the popover and the context menu pass
   down as --_panel-padding, so it meets the surface's border on both sides, and
   is flush with a bare menu. v5's .menu__sep reached a fixed half base past it. */
export const menuLine = css`
    height: calc(var(--_base) * 0.125);
    margin: var(--space-2) calc(var(--_panel-padding, 0px) * -1);
    background: var(--outline-variant);
`;

/* Forced colours paint a background as Canvas, which hides the line. */
export const menuLineForced = css`
    forced-color-adjust: none;
    background: GrayText;
`;

/* Menu separator — a divider. Ported from .menu__sep in
   src/components/styled/menu.styled.css. The menu hides one with nothing shown
   on one side of it, or right after another, as :state(collapsed). */
export const styles = css`
    :host {
        display: block;
    }

    :host(:state(collapsed)) {
        display: none;
    }

    .base {
        ${menuLine}
    }

    @media (forced-colors: active) {
        .base {
            ${menuLineForced}
        }
    }
`;
