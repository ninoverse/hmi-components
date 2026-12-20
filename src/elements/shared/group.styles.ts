import { css } from 'lit';

/* A group's heading over rows, for hmi-menu-group and hmi-command-palette:
   small bold capitals at 11px in the primary colour, so that it reads as a
   heading and not as one more row, starting where the row labels start. */
export const groupHeading = css`
    padding: var(--space-4) var(--space-5) var(--space-2);
    font-family: var(--font-default);
    font-size: calc(var(--_base) * 1.375);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    overflow-wrap: anywhere;
    color: var(--primary);
`;

/* The heading-line style, in place of the dividers between groups: the
   heading is a row, and its ::after, groupHeadingLineAfter, a line from the
   text to the row's end, in the heading's colour. */
export const groupHeadingLine = css`
    display: flex;
    align-items: center;
    gap: var(--space-3);
`;

export const groupHeadingLineAfter = css`
    content: '';
    flex: 1 0 var(--space-6);
    height: calc(var(--_base) * 0.125);
    background: var(--primary);
`;
