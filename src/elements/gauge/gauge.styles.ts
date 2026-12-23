import { css } from 'lit';

/* Gauge — a semicircular dial. The track and value arcs take their colours from
   the element; the caption is an HTML box under the dial, so slotted content is
   real text. Ported from src/components/styled/gauge.styled.css, where the label
   was an SVG <text>. The host places the caption: it is as tall as the
   drawing, or with fit-height the drawing covers it. */
export const styles = css`
    :host {
        position: relative;
    }

    .track,
    .arc {
        fill: none;
        stroke-linecap: round;
    }

    .caption {
        position: absolute;
        left: 0;
        right: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 38px;
        text-align: center;
        line-height: 1;
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 2.5);
        font-weight: 700;
        color: var(--on-background);
    }

    .caption[hidden] {
        display: none;
    }
`;
