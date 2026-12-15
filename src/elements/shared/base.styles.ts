import { css } from 'lit';

/* Shared by every element as `static override styles = [baseStyles, styles]`.
   Provides the sizing base (`--_base`, the root's `--hmi-base`, which
   `base.css` keeps as `--_hmi-root-base`), the box-sizing reset and the focus
   ring that the light-DOM `globals.css` gives the React tree — none of which
   cross a shadow boundary. `--hmi-base` set below the root changes nothing,
   as the theme's `--space-*` and `--corner-*` resolve at the root too. Without
   `base.css`, the nearest `--hmi-base` stands in. */
export const baseStyles = css`
    :host {
        --_base: var(--_hmi-root-base, var(--hmi-base, 8px));
        /* The ring for what sits on the surface around the element: an ink
           card sets --on-panel-focus-ring; else the theme's --focus-ring. An
           element that draws its ring over a fill of its own, which doesn't
           follow the card, sets this back to --focus-ring. */
        --_focus-ring: var(--on-panel-focus-ring, var(--focus-ring));
        box-sizing: border-box;
    }

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }

    :host([hidden]) {
        display: none !important;
    }

    :focus {
        outline: none;
    }

    :focus-visible {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
        border-radius: var(--corner-extra-small);
    }
`;
