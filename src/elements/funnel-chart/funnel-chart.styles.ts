import { css } from 'lit';

/* FunnelChart — a centred bar per stage, with a connector between
   neighbours. The bars take the consumer's or the first chart colour; the
   connectors are a quiet surface tone, outlined in forced colours, where that
   tone gives way to the page's. The labels sit in a column over the page
   surface, in the body font with digits of one width, as the axes' labels
   are, in the on-surface token for contrast. Ported from
   src/components/styled/funnelChart.styled.css. */
export const styles = css`
    .connector {
        fill: var(--surface-container-highest);
    }

    .stage-label {
        fill: var(--on-surface);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        font-weight: 500;
        font-variant-numeric: tabular-nums;
    }

    @media (forced-colors: active) {
        .connector {
            fill: Canvas;
            stroke: GrayText;
        }
    }
`;
