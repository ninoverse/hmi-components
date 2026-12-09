import { css } from 'lit';

/* Timeline: the list around its hmi-timeline-item children, which draw
   their own markers, rail and hairline. The divider reaches them through
   --_timeline-divider, which they inherit; a timeline without one sets it back
   to 0, so a timeline nested in an event doesn't take its parent's. */
export const styles = css`
    :host {
        display: block;
        --_timeline-divider: 0;
    }

    :host([divider]) {
        --_timeline-divider: 1;
    }

    .base {
        display: flex;
        flex-direction: column;
    }
`;
