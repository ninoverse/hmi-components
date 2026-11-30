import { css } from 'lit';
import { visuallyHidden } from '../shared/visually-hidden.styles.js';

/* The host is the hidden box, with the clip every hidden node shares: one
   pixel, out of the flow, its content still read by assistive technology.
   Content with focus is shown where it sits, so a skip link is seen. */
export const styles = css`
    :host {
        ${visuallyHidden}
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
