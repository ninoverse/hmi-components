import { css } from 'lit';

/* A tab's panel: a block the tabs show or hide. Hidden, its box is
   hidden="until-found", which the browser's own styles keep out of sight and
   room while find in page still reaches its text, so nothing here sets the
   box's display. Its focus ring is the shared outline from baseStyles. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }
`;
