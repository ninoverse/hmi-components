import { css } from 'lit';

/* Stepper: a list of hmi-stepper-item steps. Horizontal, the steps share the
   row in equal columns, which each step's line relies on to reach the next
   indicator. Vertical, they stack, spaced by --stepper-item-gap, the line of
   each step running through that space. data-layout is set from orientation,
   and by the measurement that folds a horizontal stepper whose titles don't
   fit. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        align-items: flex-start;
        margin: 0;
        padding: 0;
        font-family: var(--font-default);
    }

    .base[data-layout='horizontal'] ::slotted(*) {
        flex: 1 1 0;
        min-width: 0;
    }

    .base[data-layout='vertical'] {
        flex-direction: column;
        align-items: stretch;
    }

    .base[data-layout='vertical'] ::slotted(:not(:last-child)) {
        padding-bottom: var(--stepper-item-gap, var(--space-8));
    }
`;
