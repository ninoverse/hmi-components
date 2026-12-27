import { css } from 'lit';
import { AXIS_FONT } from '../shared/chart.js';

/* ScatterPlot — a self-contained Cartesian scatter SVG. The markers take the
   consumer colour directly, at full strength, with a thin edge in the
   surface's colour drawn under the fill, so dots that touch stay apart; the
   axis labels and the grid are tokenised, in shared/chart.ts. */
export const styles = css`
    .point {
        stroke: var(--chart-point-edge, var(--_chart-surface));
        stroke-width: 2;
        stroke-linejoin: round;
        paint-order: stroke;
    }

    .axis-title {
        font-size: calc(var(--_base) * ${AXIS_FONT});
        font-variant-numeric: normal;
    }

    @media (forced-colors: active) {
        .point {
            stroke: Canvas;
        }
    }
`;
