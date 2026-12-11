import { css } from 'lit';

/* ConfirmDialog — the modal's panel, scrim, type and footer (modal.styles.ts),
   with the message moved from the header into the body: the title stays at
   the top and the buttons at the bottom, and the message scrolls between
   them with whatever the default slot holds. */
export const styles = css`
    /* The message sits under the title as in the modal's header, so the body
       starts at the header's own gap. */
    .body {
        padding-top: var(--space-3);
    }

    .body.first {
        padding-top: var(--space-11);
    }

    .description {
        margin: 0;
    }

    /* The default slot's content, a step below the message. */
    .description:not([hidden]) + slot {
        margin-top: var(--space-8);
    }

    .body:not(.filled) > slot:not([name]) {
        display: none;
    }
`;
