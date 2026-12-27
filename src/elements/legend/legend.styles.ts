import { css } from 'lit';

/* Legend — a row of series keys and labels for a chart. The key's colour is a
   consumer-provided series colour (set through `color` and consumed here as
   currentColor); everything else is tokenised. A browser maps an `align`
   attribute to `text-align`, which the labels would inherit: `inherit` beats
   that mapping, and a label reads from its start, beside its key, however it
   wraps. The key sits on the label's first line: the entry's font size is
   the label's, so `1lh` is the label's line. In forced colours the key keeps
   its series colour, as the chart's drawing does, outlined in the text
   colour; the hollow key is a border, which forced colours keep. Ported from
   src/components/styled/legend.styled.css. */
export const styles = css`
    :host {
        display: block;
        text-align: inherit;
    }

    .base {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--space-3) var(--space-8);
        margin: 0;
        padding: 0;
        list-style: none;
        font-family: var(--font-default);
    }

    :host([align='start']) .base {
        justify-content: flex-start;
    }

    :host([align='end']) .base {
        justify-content: flex-end;
    }

    .item,
    .toggle {
        display: inline-flex;
        align-items: start;
        gap: var(--space-3);
        text-align: start;
    }

    .item {
        font-size: calc(var(--_base) * 1.5);
    }

    .toggle {
        margin: calc(var(--_base) * -0.5);
        padding: calc(var(--_base) * 0.5);
        border: 0;
        border-radius: var(--corner-extra-small);
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }

    .toggle:hover {
        background: color-mix(
            in oklab,
            currentColor calc(var(--state-hover-opacity) * 100%),
            transparent
        );
    }

    .item[data-inactive] .label {
        text-decoration: line-through;
    }

    .swatch {
        --_size: calc(var(--_base) * 1.5);
        display: block;
        width: var(--_size);
        height: var(--_size);
        flex: none;
        margin-block: calc((1lh - var(--_size)) / 2);
        border-radius: var(--corner-extra-small);
        background: currentColor;
        forced-color-adjust: none;
    }

    .swatch[data-marker='circle'] {
        border-radius: 50%;
    }

    .swatch[data-marker='line'] {
        --_size: calc(var(--_base) * 0.375);
        width: calc(var(--_base) * 2);
        border-radius: var(--corner-full);
    }

    .swatch[data-inactive] {
        border: calc(var(--_base) * 0.25) solid currentColor;
        background: transparent;
    }

    .swatch[data-marker='line'][data-inactive] {
        border-width: calc(var(--_base) * 0.125);
    }

    .label {
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    @media (forced-colors: active) {
        .swatch {
            outline: calc(var(--_base) * 0.125) solid CanvasText;
        }

        .toggle:hover {
            background: none;
            outline: calc(var(--_base) * 0.125) solid Highlight;
        }
    }
`;
