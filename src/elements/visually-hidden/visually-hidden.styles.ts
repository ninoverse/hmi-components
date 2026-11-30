import { css } from 'lit';

/* The host is the hidden box: clipped to one pixel and out of the flow, its
   content still read by assistive technology. `inline-block` keeps it a
   one-pixel box in its line when an outside rule changes its position.
   Content with focus is shown where it sits, so a skip link is seen. */
export const styles = css`
    :host {
        display: inline-block;
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        border: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    :host(:focus-within) {
        position: static;
        width: auto;
        height: auto;
        margin: 0;
        overflow: visible;
        clip-path: none;
        white-space: normal;
    }
`;
