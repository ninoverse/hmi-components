import { css } from 'lit';

/* Spacer — inserts empty space between siblings. Its sizes are the
   structure's spacing steps, the ones hmi-flex's and hmi-grid's gap and
   hmi-box's padding use, so a spacer and a gap of the same name match in
   every structure. Medium vertical is the base rule: an unknown or missing
   size or axis keeps it. In a flex container, flex-basis gives the size along
   the container's direction, whatever the axis; outside one, the axis picks
   height or width, and a horizontal spacer is inline-block, so it spaces
   inline content on its line. `grow` takes the free space of a flex container
   instead. */
export const styles = css`
    :host {
        --_size: var(--space-8);
        display: block;
        flex: 0 0 var(--_size);
        height: var(--_size);
    }

    :host([size='small']) {
        --_size: var(--space-4);
    }
    :host([size='large']) {
        --_size: var(--space-11);
    }

    :host([axis='horizontal']) {
        display: inline-block;
        height: auto;
        width: var(--_size);
    }

    :host([grow]) {
        flex: 1 1 0;
        align-self: stretch;
        height: auto;
        width: auto;
    }
`;
