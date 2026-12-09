import { css } from 'lit';

/* A carousel slide: one full-width snap point in the carousel's scroller. The
   carousel lays the slides out in a row; each slide is as wide as the row and
   as tall as the tallest, and snaps into place at its start. */
export const styles = css`
    :host {
        display: block;
        flex: 0 0 100%;
        min-width: 0;
        scroll-snap-align: start;
        scroll-snap-stop: always;
    }

    .base {
        height: 100%;
    }
`;
