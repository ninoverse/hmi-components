import { css } from 'lit';

/* Toolbar — an outlined bar of tools, in a row that wraps, or a column. It
   passes its direction down as --_tools-direction, and its gap as
   --_tools-gap, which a toggle group inside lays its toggles by. Separators
   stop short of the bar's edge, as in the mockup. The corners of the first
   and last tools that meet the bar's edge nest in the bar's: the bar's
   corners less its edge and padding, passed to the tools as
   --_tool-corner-*, which hmi-button reads for the corners its toolbar
   names in toolCorners. Every other corner of a tool is --_tool-corner, the
   smallest of the theme's corners, so the tools between are even all round. */
export const styles = css`
    :host {
        display: inline-flex;
        vertical-align: middle;
        max-width: 100%;
    }

    .base {
        --_tools-direction: row;
        --_tools-gap: var(--space-1);
        --_edge: calc(var(--_base) * 0.125);
        --_inset: calc(var(--space-1) + var(--_edge));
        display: flex;
        flex-direction: var(--_tools-direction);
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_tools-gap);
        max-width: 100%;
        padding: var(--space-1);
        border: var(--_edge) solid
            var(--on-panel-outline, var(--outline-variant));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
    }

    ::slotted(*) {
        --_tool-corner: min(
            var(--corner-tl),
            var(--corner-tr),
            var(--corner-br),
            var(--corner-bl)
        );
        --_tool-corner-tl: max(0px, calc(var(--corner-tl) - var(--_inset)));
        --_tool-corner-tr: max(0px, calc(var(--corner-tr) - var(--_inset)));
        --_tool-corner-br: max(0px, calc(var(--corner-br) - var(--_inset)));
        --_tool-corner-bl: max(0px, calc(var(--corner-bl) - var(--_inset)));
    }

    :host([orientation='vertical']) .base {
        --_tools-direction: column;
    }

    ::slotted(hmi-divider[orientation='vertical']) {
        margin: var(--space-2) var(--space-1);
    }

    ::slotted(hmi-divider:not([orientation='vertical'])) {
        margin: var(--space-1) var(--space-2);
    }

    @media (forced-colors: active) {
        .base {
            border-color: CanvasText;
        }
    }
`;
