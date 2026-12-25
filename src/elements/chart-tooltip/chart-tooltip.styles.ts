import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* ChartTooltip — the card a chart shows on hover: an optional heading and one
   row per series (colour swatch, label, right-aligned value). Positioning is the
   consumer's job; this is content only. The swatch fill is a consumer series
   colour, set through `color` and consumed here as currentColor.

   Ported from src/components/styled/chartTooltip.styled.css. It paints from the
   --panel-* tokens, as the hover card does, so the glass and liquid materials
   reach it (R4): the panel surface, not the inverse one v5 used, since the
   chart colours are tuned for 3:1 on the page's surfaces and fall to 1.1:1 on
   an inverse one. Its 1px border is what forced colours keep as its edge. The
   swatch keeps its series colour there too, outlined, as the chart keeps its
   lines and the legend its keys. A long label wraps beside its swatch, which
   sits on the first line; the value stays on one line. With no heading and no
   rows, the card isn't drawn. */
export const styles = css`
    :host {
        display: inline-block;
        pointer-events: none;
    }

    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        min-width: calc(var(--_base) * 14);
        padding: var(--space-4) var(--space-5);
        background: var(--panel-bg);
        color: var(--on-surface);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-radius: var(--corner-small);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
    }

    .panel:has(> .heading[hidden]):not(:has(.row)) {
        display: none;
    }

    .heading {
        font-weight: 700;
    }

    .heading[hidden] {
        display: none;
    }

    .list {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.375);
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .row {
        display: flex;
        align-items: start;
        gap: var(--space-3);
    }

    .swatch {
        --_size: calc(var(--_base) * 1.25);
        display: block;
        width: var(--_size);
        height: var(--_size);
        flex: none;
        margin-block: calc((1lh - var(--_size)) / 2);
        border-radius: var(--corner-extra-small);
        background: currentColor;
        forced-color-adjust: none;
    }

    .swatch[data-marker='circle'] {
        border-radius: 50%;
    }

    .swatch[data-marker='line'] {
        --_size: calc(var(--_base) * 0.375);
        width: calc(var(--_base) * 2);
        border-radius: var(--corner-full);
    }

    .label {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .row[data-current] .label {
        font-weight: 700;
    }

    .value {
        flex: none;
        margin-inline-start: auto;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    @media (forced-colors: active) {
        .swatch {
            outline: calc(var(--_base) * 0.125) solid CanvasText;
        }
    }
`;
