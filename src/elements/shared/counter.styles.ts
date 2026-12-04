import { css } from 'lit';

/* The message row of a text field with a counter: the hint or error at its
   start, wrapping, and the count at its end, on the first line, in figures of
   one width so it doesn't jitter as it changes. It reads the hint's colour,
   and the error's once past the limit. Used with formStyles, which sets the
   message's type and colours, and visuallyHiddenStyles, for the words read
   in place of the count and the live region. */
export const counterStyles = css`
    .messages {
        display: flex;
        align-items: baseline;
        gap: var(--space-4);
    }

    .messages > .message:not(.counter) {
        flex: 1;
        min-width: 0;
    }

    .counter {
        flex: none;
        margin-inline-start: auto;
        font-variant-numeric: tabular-nums;
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    .counter.over {
        color: var(--on-panel-error, var(--error));
    }
`;
