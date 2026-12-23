import { css } from 'lit';

/* DonutChart — a ring of arc segments with a hole in the middle. The segment
   fills take the consumer or palette colour directly; the centre is an HTML box
   over the hole, so slotted content is real text. Ported from
   src/components/styled/donutChart.styled.css, where the centre was a
   foreignObject inside the SVG. The host places the centre: it is as tall as
   the drawing, or with fit-height the drawing covers it. */
export const styles = css`
    :host {
        position: relative;
    }

    .center {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        text-align: center;
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 2);
        font-weight: 700;
        color: var(--on-background);
    }

    .center[hidden] {
        display: none;
    }
`;
