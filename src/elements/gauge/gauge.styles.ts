import { css } from 'lit';

/* Gauge — a semicircular dial. The track and value arcs take their colours
   from the element, through --_track and --_value, and the track has an edge
   under it, a theme hook, which forced colours draw in GrayText round a
   Canvas track. Right to left the dial mirrors, so it fills from the right.
   The caption is an HTML box inside the dial, its bottom on the dial's
   baseline, so slotted content is real text; the scale's ends are an HTML row
   under the dial, which flips with the page's direction. The drawing's frame
   places both. Ported from src/components/styled/gauge.styled.css, where the
   label was an SVG <text> under the dial. */
export const styles = css`
    .track,
    .track-edge,
    .arc {
        fill: none;
        stroke-linecap: round;
    }

    .track {
        stroke: var(--_track);
    }

    .track-edge {
        stroke: var(--gauge-track-edge, transparent);
    }

    .arc {
        stroke: var(--_value);
    }

    .dial:dir(rtl) {
        transform: scaleX(-1);
        transform-origin: center;
        transform-box: view-box;
    }

    .caption {
        position: absolute;
        display: block;
        transform: translateY(-100%);
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        text-align: center;
        line-height: 1.2;
        font-family: var(--font-display);
        font-weight: 700;
        color: var(--on-background);
    }

    .caption[hidden] {
        display: none;
    }

    .scale {
        position: absolute;
        display: flex;
        justify-content: space-between;
        line-height: 1.2;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.25);
        font-variant-numeric: tabular-nums;
        color: var(--on-surface-variant);
    }

    .scale-label {
        display: block;
        white-space: nowrap;
    }

    @media (forced-colors: active) {
        .track {
            stroke: Canvas;
        }

        .track-edge {
            stroke: GrayText;
        }
    }
`;
