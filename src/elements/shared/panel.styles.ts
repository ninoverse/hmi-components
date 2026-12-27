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
    --on-panel-surface: initial;
    --on-panel-chart-1: initial;
    --on-panel-chart-2: initial;
    --on-panel-chart-3: initial;
    --on-panel-chart-4: initial;
    --on-panel-chart-5: initial;
    --on-panel-chart-6: initial;
    --on-panel-chart-7: initial;
    --on-panel-chart-8: initial;
`;

/* The ink card's colours for what it holds, for an element that paints the
   inverse surface: the ink card and the tooltip. Text, muted text and links;
   the empty track and the fill of a bar, a checked checkbox and a switch, the
   glyph and the thumb on that fill; the edges of a switch, a checkbox, a radio
   and a field; the status colours, each blended toward the text; the
   focus ring, in the link's colour; and for a chart, the card's surface,
   which its marks' edges and a heatmap's shades are drawn from, and the
   chart colours of the other scheme, --inverse-chart-1 to 8, which the theme
   tunes for the inverse surface. A theme without them leaves the chart
   colours as they are. The link and the ring, the edges, the error and the
   muted text take --panel-ink-link, --panel-ink-outline, --panel-ink-error
   and --panel-ink-variant where a material sets them, and the chart colours
   lean --panel-ink-chart-mix toward the card's text, none by default.

   Put it inside the rule of the node that paints the surface:
   css`.panel { ${inkPanelColours} }`. */
export const inkPanelColours = css`
    --on-panel: var(--inverse-on-surface);
    --on-panel-variant: var(
        --panel-ink-variant,
        color-mix(in oklab, var(--inverse-on-surface) 90%, var(--inverse-surface))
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
    );
    --on-panel-focus-ring: var(--panel-ink-link, var(--inverse-primary));
    --on-panel-surface: var(--inverse-surface);
    --on-panel-chart-1: color-mix(
        in oklab,
        var(--inverse-chart-1),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-2: color-mix(
        in oklab,
        var(--inverse-chart-2),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-3: color-mix(
        in oklab,
        var(--inverse-chart-3),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-4: color-mix(
        in oklab,
        var(--inverse-chart-4),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-5: color-mix(
        in oklab,
        var(--inverse-chart-5),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-6: color-mix(
        in oklab,
        var(--inverse-chart-6),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-7: color-mix(
        in oklab,
        var(--inverse-chart-7),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
    --on-panel-chart-8: color-mix(
        in oklab,
        var(--inverse-chart-8),
        var(--inverse-on-surface) var(--panel-ink-chart-mix, 0%)
    );
`;
