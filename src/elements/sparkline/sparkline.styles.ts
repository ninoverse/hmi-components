import { css } from 'lit';

/* Sparkline — a compact, axis-less trend line. The line and the dots take the
   colour directly; the area fill reuses it at low opacity, so it reads as a
   tint under the line. It sits in the line of text, 15 base wide where the
   page sets no width; with its table shown, as wide as the table needs. */
export const styles = css`
    :host {
        display: inline-block;
        vertical-align: middle;
    }

    :host(:state(unsized)) {
        inline-size: calc(var(--_base) * 15);
    }

    :host(:state(unsized):state(table-shown)) {
        inline-size: fit-content;
        min-inline-size: calc(var(--_base) * 15);
    }

    .base {
        display: block;
    }

    .area {
        opacity: 0.15;
    }

    caption {
        white-space: nowrap;
    }
`;
