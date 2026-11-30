import { css } from 'lit';

/* The clip that hides a box from sight while assistive technology still reads
   it: one pixel, out of the flow, clipped to nothing. 1px is a box to clip, not
   a size anyone sees, so it doesn't follow `--hmi-base`. `inline-block` keeps
   it one pixel in its line if something changes its position. `nowrap` stops
   some screen readers running the words of a one-pixel box together.
   `hmi-visually-hidden` puts these declarations on its host. */
export const visuallyHidden = css`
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
`;

/* The same clip as a class, for a node inside a shadow root: text read in
   place of what is drawn, a live region, or the native input under a
   checkable control's drawn box. It never shows on focus, so that input keeps
   its drawn focus ring and nothing more. Add it to `static styles`, and
   `class="visually-hidden"` to the node. */
export const visuallyHiddenStyles = css`
    .visually-hidden {
        ${visuallyHidden}
    }
`;
