import { css } from 'lit';

/* Accordion: a stack of hmi-accordion-item sections. Each item draws its own
   heading, panel and dividers, so the accordion paints nothing, and an empty
   one draws nothing at all. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        flex-direction: column;
    }
`;
