import { css } from 'lit';

/* BulletChart — a horizontal KPI gauge. The bands are the theme's text colour
   at stepped strengths, set per band from the element, with a line at each
   threshold; the measure bar takes the consumer colour; the target is a
   strong tick with a gap of the surface round it, so it shows on the bar.
   In an ink or accent card the text, the surface and the edges are the
   card's.
   Right to left the drawing mirrors, as hmi-meter's bar does. The caption,
   the scale's numbers and the band names are HTML over the drawing, placed
   from its inline start, so slotted content is real text and the row flips
   with the page's direction. Ported from
   src/components/styled/bulletChart.styled.css. */
export const styles = css`
    .drawing:dir(rtl) {
        transform: scaleX(-1);
        transform-origin: center;
        transform-box: view-box;
    }

    .threshold,
    .tick {
        stroke: var(--_chart-edge);
    }

    /* A gap of the surface round the bar and the target, so each stands out
       on any band and on the other. */
    .knockout,
    .measure {
        stroke: var(--_chart-surface);
    }

    .measure {
        paint-order: stroke;
        stroke-linejoin: round;
    }

    .target {
        stroke: var(--_chart-text);
    }

    .target.wedge {
        fill: var(--_chart-text);
        stroke: var(--_chart-surface);
        stroke-linejoin: round;
    }

    .caption {
        position: absolute;
        inset-inline-start: 0;
        display: flex;
        align-items: center;
        overflow: hidden;
        padding-inline-end: calc(var(--_base) * 0.5);
        /* Start-aligned, as a table's first column: Chromium draws no “…”
           on a clamped line aligned to the end. */
        text-align: start;
        line-height: 1.2;
        color: var(--_chart-text-muted);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        font-weight: 600;
    }

    .caption-text {
        display: -webkit-box;
        width: 100%;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: var(--_lines, 2);
        overflow: hidden;
        overflow-wrap: anywhere;
    }

    .caption.above {
        padding-inline-end: 0;
    }

    .caption.above .caption-text {
        display: block;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .caption[hidden] {
        display: none;
    }

    .scale {
        position: absolute;
        inset-inline: 0;
        height: calc(var(--_base) * 2);
        line-height: 1.2;
        color: var(--_chart-text-muted);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.25);
        font-variant-numeric: tabular-nums;
        pointer-events: none;
    }

    .scale-label {
        position: absolute;
        top: calc(var(--_base) * 0.5);
        translate: -50% 0;
        white-space: nowrap;
    }

    .scale-label:dir(rtl) {
        translate: 50% 0;
    }

    @media (forced-colors: active) {
        .threshold,
        .tick {
            stroke: CanvasText;
        }

        .knockout,
        .measure,
        .target.wedge {
            stroke: Canvas;
        }

        .target {
            stroke: CanvasText;
        }

        .target.wedge {
            fill: CanvasText;
        }
    }
`;
