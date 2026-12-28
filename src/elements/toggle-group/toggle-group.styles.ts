import { css } from 'lit';

/* ToggleGroup — the toggles in a row, or a column. With no orientation of
   its own it takes the toolbar's, which hmi-toolbar passes down as
   --_tools-direction. The toggles draw their own pressed state. */
export const styles = css`
    :host {
        display: inline-flex;
        vertical-align: middle;
        max-width: 100%;
    }

    .base {
        display: flex;
        flex-direction: var(--_tools-direction, row);
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_tools-gap, var(--space-2));
    }

    :host([orientation='horizontal']) .base {
        flex-direction: row;
    }

    :host([orientation='vertical']) .base {
        flex-direction: column;
    }
`;
