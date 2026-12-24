import { css } from 'lit';

/* BulletChart — a horizontal KPI gauge SVG. The range bands use tokenised
   surface shades, set per band from the element; the measure bar takes the
   consumer colour; the target is a strong vertical tick. Ported from
   src/components/styled/bulletChart.styled.css. The caption is an HTML box
   over the column left of the track, so slotted content is real text. */
export const styles = css`
    :host {
        position: relative;
    }

    .caption {
        position: absolute;
        top: 0;
        bottom: 0;
        /* The drawing doesn't mirror, so the column stays on the left. */
        left: 0;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        overflow: hidden;
        text-align: right;
        color: var(--on-surface-variant);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        font-weight: 600;
    }

    .caption[hidden] {
        display: none;
    }

    .target {
        stroke: var(--on-background);
        stroke-width: 3;
    }
`;
