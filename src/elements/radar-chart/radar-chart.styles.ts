import { css } from 'lit';

/* RadarChart — a polar grid with series outlines. The series fill and stroke
   take the consumer or palette colour directly; the rings, the spokes and the
   labels are tokenised (the labels in shared/chart.ts). A series is filled
   only where the chart says so, and fades while the reader is on another. */
export const styles = css`
    .ring {
        fill: none;
        stroke: var(--outline-variant);
        stroke-width: 1;
    }

    .spoke {
        stroke: var(--outline-variant);
        stroke-width: 1;
    }

    .area {
        fill-opacity: 0.2;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .area.current {
        stroke-width: 2.5;
    }

    /* A ring's value sits on a chip in the surface's colour, so it reads over
       the outlines and fills it crosses. */
    .ring-chip {
        fill: var(--chart-point-edge, var(--surface));
        stroke: var(--outline-variant);
        stroke-width: 1;
        rx: var(--corner-full, 9999px);
    }

    .ring-label {
        fill: var(--on-surface);
        font-weight: 500;
    }

    .faded {
        opacity: 0.35;
    }

    @media (forced-colors: active) {
        .ring-chip {
            fill: Canvas;
            stroke: CanvasText;
        }

        .ring-label {
            fill: CanvasText;
        }
    }
`;
