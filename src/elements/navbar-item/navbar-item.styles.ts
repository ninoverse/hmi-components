import { css } from 'lit';

/* The look of a navbar link, shared by the item's own link and an <a> the
   page slots into the navbar, which styles it through ::slotted(). Each is a
   declaration block, interpolated into both elements' rules. A link takes its
   white-space from what holds it: the navbar keeps each link on one line in
   its row and lets it wrap in the folded menu. */

/** A link at rest: one line of text, its hover fill on a rounded box. */
export const navLink = css`
    display: flex;
    align-items: center;
    gap: var(--space-3);
    position: relative;
    margin: 0;
    padding: var(--space-4) var(--space-7);
    border: 0;
    border-radius: var(--corner-extra-small);
    background: none;
    font-family: var(--font-default);
    font-size: calc(var(--_base) * 1.625);
    font-weight: 500;
    line-height: 1.5;
    color: var(--on-surface-variant);
    text-decoration: none;
    cursor: pointer;
    transition:
        background var(--duration-short-3) var(--easing-standard),
        color var(--duration-short-3) var(--easing-standard);
`;

/** A hovered link: a tint, which the current page doesn't share. */
export const navLinkHover = css`
    background: var(--surface-container);
    color: var(--on-surface);
`;

/** The current page: full-strength text, heavier. */
export const navLinkCurrent = css`
    color: var(--on-surface);
    font-weight: 600;
`;

/* The current page's mark, a ::after: a bar in --primary under the text in
   the row, at the start edge in the collapsed menu. It is a border, so forced
   colours draw it in the text colour rather than dropping it. */

/** The mark under a link in the row. */
export const navMarkRow = css`
    content: '';
    position: absolute;
    inset-inline: var(--space-7);
    inset-block-end: 0;
    border-block-end: calc(var(--_base) * 0.375) solid var(--primary);
    border-radius: var(--corner-full);
`;

/** The mark at the start of a link in the menu. */
export const navMarkMenu = css`
    inset-inline: 0 auto;
    inset-block: var(--space-2);
    border-block-end: 0;
    border-inline-start: calc(var(--_base) * 0.375) solid var(--primary);
`;

/* Navbar item: a link or a button, an icon before the text and content, such
   as a badge, after it. The navbar sets current and inMenu. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }

    .link {
        ${navLink}
        width: 100%;
        text-align: start;
    }

    .link:hover {
        ${navLinkHover}
    }

    .link[aria-current='page'] {
        ${navLinkCurrent}
    }

    .link[aria-current='page']::after {
        ${navMarkRow}
    }

    .link[aria-current='page'][data-menu='true']::after {
        ${navMarkMenu}
    }

    .text {
        min-width: 0;
    }

    ::slotted([slot='icon']) {
        flex: none;
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    ::slotted([slot='end']) {
        flex: none;
    }

    @media (forced-colors: active) {
        .link {
            color: LinkText;
        }

        .link:hover {
            text-decoration: underline;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .link {
            transition: none;
        }
    }
`;
