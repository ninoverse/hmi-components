import { css } from 'lit';

/* DonutChart — a ring of arc segments with a hole in the middle. The segment
   fills take the consumer or palette colour directly, or its texture in that
   colour, outlined in it; with nothing shown, an empty ring keeps the
   chart's place. The centre is an HTML box over the square inside the hole,
   so slotted content is real text, sized with the hole: a size container,
   its text 2 base at the default 220px, from 1.5 to 4 base. Ported from
   src/components/styled/donutChart.styled.css, where the centre was a
   foreignObject inside the SVG. The drawing's frame places the centre. */
export const styles = css`
    .segment[data-pattern] {
        stroke-width: calc(var(--_base) * 0.1875);
    }

    .track {
        fill: var(--outline-variant);
    }

    .center {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        container-type: size;
        text-align: center;
        line-height: 1.2;
        font-family: var(--font-display);
        font-weight: 700;
        color: var(--on-background);
    }

    .center slot {
        font-size: clamp(
            calc(var(--_base) * 1.5),
            15.4cqi,
            calc(var(--_base) * 4)
        );
    }

    .center[hidden] {
        display: none;
    }
`;
