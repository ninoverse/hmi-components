import { css } from 'lit';

/* The declarations that set the --on-panel* colours back, for an element that
   paints its own surface inside an ink or accent card: a floating panel
   (popover, hover card, context menu, the combobox list, toast, modal, drawer,
   confirm dialog, command palette) and a box with a background. Each token is
   guaranteed-invalid, so hmi-text, the form elements and the rest read their
   own fallbacks, the surface roles, as they do on the page. The select, date
   picker and colour picker get it through their hmi-popover.

   Put it inside the rule of the node that paints the surface:
   css`.panel { ${resetPanelColours} }`. */
export const resetPanelColours = css`
    --on-panel: initial;
    --on-panel-variant: initial;
    --on-panel-link: initial;
    --on-panel-track: initial;
    --on-panel-fill: initial;
    --on-panel-on-fill: initial;
    --on-panel-outline: initial;
    --on-panel-success: initial;
    --on-panel-warning: initial;
    --on-panel-error: initial;
`;
