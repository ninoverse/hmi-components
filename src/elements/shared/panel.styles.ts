import { css } from 'lit';

/* The declarations that set the --on-panel* colours back, for an element that
   paints its own surface inside an ink or accent card: a floating panel
   (popover, hover card, context menu, the combobox list, the date picker's
   calendar, toast, modal, drawer, confirm dialog, command palette) and a box
   with a background. Each token is guaranteed-invalid, so hmi-text, the form
   elements and the rest read their own fallbacks, the surface roles and
   --focus-ring, as they do on the page. The select and colour picker get it
   through their hmi-popover.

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
    --on-panel-focus-ring: initial;
`;

/* The ink card's colours for what it holds, for an element that paints the
   inverse surface: the ink card and the tooltip. Text, muted text and links;
   the empty track and the fill of a bar, a checked checkbox and a switch, the
   glyph and the thumb on that fill; the edges of a switch, a checkbox, a radio
   and a field; the status colours, each blended toward the text; and the
   focus ring, in the link's colour. The link and the ring, the edges and the
   error take --panel-ink-link, --panel-ink-outline and --panel-ink-error
   where a material sets them.

   Put it inside the rule of the node that paints the surface:
   css`.panel { ${inkPanelColours} }`. */
export const inkPanelColours = css`
    --on-panel: var(--inverse-on-surface);
    --on-panel-variant: color-mix(
        in oklab,
        var(--inverse-on-surface) 90%,
        var(--inverse-surface)
    );
    --on-panel-link: var(--panel-ink-link, var(--inverse-primary));
    --on-panel-track: color-mix(
        in srgb,
        var(--inverse-on-surface) 20%,
        var(--inverse-surface)
    );
    --on-panel-fill: var(--inverse-primary);
    --on-panel-on-fill: var(--inverse-surface);
    --on-panel-outline: var(
        --panel-ink-outline,
        color-mix(in oklab, var(--inverse-on-surface) 60%, var(--inverse-surface))
    );
    --on-panel-success: color-mix(
        in oklab,
        var(--success) 35%,
        var(--inverse-on-surface)
    );
    --on-panel-warning: color-mix(
        in oklab,
        var(--warning) 35%,
        var(--inverse-on-surface)
    );
    --on-panel-error: var(
        --panel-ink-error,
        color-mix(in oklab, var(--error) 35%, var(--inverse-on-surface))
    );    --on-panel-focus-ring: var(--panel-ink-link, var(--inverse-primary));
`;
