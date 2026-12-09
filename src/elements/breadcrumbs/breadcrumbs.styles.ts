import { css } from 'lit';

/* Breadcrumbs: a <nav> around a list of hmi-breadcrumb-item crumbs, laid out on
   one line and wrapping, every crumb on the same baseline. Each crumb draws its
   own separator, and a collapsed trail's first crumb its "…" button. The list
   starts a crumb's padding before the start edge, so the first crumb's text
   lines up with the text above and below the trail, and a hovered or focused
   crumb's box hangs into the margin. */
export const styles = css`
    :host {
        display: block;
    }

    .list {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: var(--space-2);
        margin-inline-start: calc(var(--space-4) * -1);
    }
`;
