import { css } from 'lit';

/* Heatmap — a matrix of solid cells, each a shade of the consumer colour
   mixed into the surface, so it looks the same over any background. The
   corners are the theme's smallest, at most a quarter of a cell; an empty
   cell is a dashed outline; the pivot of a diverging scale is the surface,
   ringed. The numbers take the text colour the element picks per cell, in the
   body font with digits of one width, as the names do (the axis labels in
   shared/chart.ts). The key under the grid is a strip of the scale with its
   ends numbered. Ported from src/components/styled/heatmap.styled.css. */
export const styles = css`
    :host {
        --_to: right;
    }

    :host(:dir(rtl)) {
        --_to: left;
    }

    /* An upright key sits beside the grid, against the figure. */
    .figure {
        position: relative;
    }

    .cell,
    .empty {
        rx: min(var(--corner-extra-small, 0px), var(--_cell-round, 0px));
    }

    .empty {
        fill: none;
        stroke: var(--outline-variant);
        stroke-width: 1;
        stroke-dasharray: 3 2;
    }

    .pivot {
        stroke: var(--outline-variant);
        stroke-width: 1;
    }

    .value {
        fill: var(--on-surface);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        direction: ltr;
    }

    /* Where neither text colour reads 4.5:1 on the cell, the other one rings
       the number, so the number stands on its ring. */
    .value.ringed {
        stroke-width: calc(var(--_base) * 0.25);
        stroke-linejoin: round;
        paint-order: stroke;
    }

    .key {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: calc(var(--_base) * 1) calc(var(--_base) * 2);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        line-height: 1.25;
        color: var(--on-surface-variant);
        font-variant-numeric: tabular-nums;
    }

    .scale {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.5);
        inline-size: calc(var(--_base) * 24);
        max-inline-size: 100%;
    }

    .strip {
        display: block;
        block-size: calc(var(--_base) * 1.5);
        border-radius: var(--corner-extra-small, 0);
    }

    .ends {
        display: flex;
        justify-content: space-between;
    }

    /* One number, every value the same: in the middle of the strip. */
    .ends > :only-child {
        margin: auto;
    }

    /* As the scale is: its swatch level with the strip, its words on the
       line of the numbers. */
    .no-data {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: calc(var(--_base) * 0.5);
    }

    .key.upright {
        --_to: top;
        position: absolute;
        inset-block-start: 0;
        flex-direction: column;
        flex-wrap: nowrap;
        margin: 0;
    }

    .upright .scale {
        flex: 1;
        flex-direction: row;
        gap: calc(var(--_base) * 0.75);
        inline-size: auto;
        min-block-size: 0;
    }

    /* Upright, the numbers are beside the strip, and its words beside the
       swatch. */
    .upright .no-data {
        flex-direction: row;
        align-items: center;
        gap: calc(var(--_base) * 0.75);
        block-size: calc(var(--_base) * 1.5);
    }

    .upright .strip {
        inline-size: calc(var(--_base) * 1.5);
        block-size: auto;
    }

    /* The highest at the top, the lowest at the bottom, each level with
       its end of the strip. */
    .upright .ends {
        flex-direction: column-reverse;
        line-height: 1;
    }

    .swatch {
        display: inline-block;
        inline-size: calc(var(--_base) * 1.5);
        block-size: calc(var(--_base) * 1.5);
        border: 1px dashed var(--outline-variant);
        border-radius: var(--corner-extra-small, 0);
    }

    @media (forced-colors: active) {
        .empty,
        .pivot {
            stroke: GrayText;
        }

        .swatch {
            border-color: GrayText;
        }

        .strip {
            forced-color-adjust: none;
        }
    }
`;
