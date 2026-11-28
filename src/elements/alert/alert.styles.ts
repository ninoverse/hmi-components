import { css } from 'lit';

/* Alert — banner with a variant icon, title/body stack, and an optional
   action pinned right. The title and action need no wrappers: a slot with
   nothing assigned has no box, so an unused one adds no flex gap. The body
   has one, a block, so its text and inline elements flow as one paragraph
   rather than each becoming a line of the column. Ported from
   src/components/styled/alert.styled.css. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        align-items: flex-start;
        gap: var(--space-6);
        padding: var(--space-7) var(--space-8);
        background: var(--surface-container-high);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        font-family: var(--font-default);
        color: var(--on-background);
    }

    /* The icon takes the text's colour, the variant's own: its accent
       colour fell under 3:1 on the container in the light palettes. */
    .icon {
        display: inline-flex;
        flex: none;
        margin-top: calc(var(--_base) * 0.125);
    }

    .icon svg,
    ::slotted(svg[slot='icon']) {
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
    }

    .content {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        font-size: calc(var(--_base) * 1.625);
        line-height: 1.4;
        color: inherit;
    }

    /* Read before the message, never seen: the icon and colour show it. */
    .tone {
        position: absolute;
        width: calc(var(--_base) * 0.125);
        height: calc(var(--_base) * 0.125);
        margin: calc(var(--_base) * -0.125);
        padding: 0;
        border: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    /* A paragraph or list in the body sits as bare text does: the page's own
       rules, such as one on p + p, still space them, since they win over these. */
    ::slotted(:is(p, ul, ol)) {
        margin-block: 0;
    }

    ::slotted([slot='title']) {
        margin: 0;
        font-size: calc(var(--_base) * 1.75);
        font-weight: 700;
        line-height: 1.3;
    }

    ::slotted([slot='action']) {
        align-self: center;
        flex: none;
    }

    :host([variant='info']) .base {
        background: var(--tertiary-container);
        color: var(--on-tertiary-container);
        border-color: color-mix(
            in oklab,
            var(--tertiary) 30%,
            var(--outline-variant)
        );
    }

    :host([variant='success']) .base {
        background: var(--success-container);
        color: var(--on-success-container);
        border-color: color-mix(
            in oklab,
            var(--success) 30%,
            var(--outline-variant)
        );
    }

    :host([variant='warning']) .base {
        background: var(--warning-container);
        color: var(--on-warning-container);
        border-color: color-mix(
            in oklab,
            var(--warning) 30%,
            var(--outline-variant)
        );
    }

    :host([variant='danger']) .base {
        background: var(--error-container);
        color: var(--on-error-container);
        border-color: color-mix(
            in oklab,
            var(--error) 30%,
            var(--outline-variant)
        );
    }
`;
