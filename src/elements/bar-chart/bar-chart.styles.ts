import { css } from 'lit';

/* BarChart — a self-contained Cartesian bar chart SVG. The bars take the
   consumer colour directly, or its texture in that colour, outlined in
   it, the grid cut out behind it; their far end's corners follow
   the theme's --corner-extra-small, the bar reaching past its base into the
   side of zero cut away, so that end stays square; an inner segment of a
   stacked bar is square.
   The line at zero is a step stronger than the grid. The axis labels and the
   grid are tokenised, in shared/chart.ts. */
export const styles = css`
    .bar {
        shape-rendering: geometricPrecision;
        rx: var(--corner-extra-small, 0);
    }

    .bar[data-flat] {
        rx: 0;
    }

    .bar[data-pattern] {
        stroke-width: calc(var(--_base) * 0.1875);
    }

    .baseline {
        stroke: var(--_chart-edge);
        stroke-width: 1;
    }
`;
