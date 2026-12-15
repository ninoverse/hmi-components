import { css } from 'lit';

/* The look of a sidebar link, shared by the item's own link and an <a> the
   page slots into the sidebar or a group, which style it through ::slotted().
   Each is a declaration block, interpolated into each element's rules.

   The colours are the sidebar's --_side-* properties, which its variant sets
   and which inherit into its items; each falls back to the default panel's
   role, so an item outside a sidebar still draws. */

/** A link at rest: a full-width row, its text wrapping, on a rounded box. */
export const sideLink = css`
    display: flex;
    align-items: center;
    gap: var(--space-5);
    position: relative;
    margin: 0;
    padding: var(--space-4) var(--space-5);
    border: 0;
    border-radius: var(--corner-extra-small);
    background: none;
    font-family: var(--font-default);
    font-size: calc(var(--_base) * 1.625);
    font-weight: 500;
    line-height: 1.2;
    color: var(--_side-text, var(--on-surface-variant));
    text-align: start;
    text-decoration: none;
    overflow-wrap: anywhere;
    cursor: pointer;
    transition:
        background var(--duration-short-3) var(--easing-standard),
        color var(--duration-short-3) var(--easing-standard);
`;

/** A hovered link: a neutral tint, which the current page doesn't share. */
export const sideLinkHover = css`
    background: var(--_side-hover, var(--surface-container));
    color: var(--_side-hover-text, var(--on-surface));
`;

/** The current page: the primary tonal pair, heavier. */
export const sideLinkCurrent = css`
    background: var(--_side-current, var(--primary-container));
    color: var(--_side-current-text, var(--on-primary-container));
    font-weight: 600;
`;

/* The current page's mark, a ::before: a bar in --primary at the link's start
   edge, as the navbar's folded menu draws it. It is a border, so forced
   colours draw it in the text colour rather than dropping it. */
export const sideMark = css`
    content: '';
    position: absolute;
    inset-inline: 0 auto;
    inset-block: var(--space-2);
    border-inline-start: calc(var(--_base) * 0.375) solid
        var(--_side-mark, var(--primary));
    border-radius: var(--corner-full);
`;

/* The shared focus ring, an outline, which forced colours keep. */
export const sideFocus = css`
    outline: calc(var(--_base) * 0.25) solid var(--_side-ring, var(--_focus-ring));
    outline-offset: calc(var(--_base) * 0.25);
`;

/* Sidebar item: a link or a button, an icon before the text and content, such
   as a badge, after it. The sidebar sets current. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }

    .link {
        ${sideLink}
        width: 100%;
    }

    .link:hover {
        ${sideLinkHover}
    }

    .link:focus-visible {
        ${sideFocus}
        border-radius: var(--corner-extra-small);
    }

    .link[aria-current='page'] {
        ${sideLinkCurrent}
    }

    .link[aria-current='page']::before {
        ${sideMark}
    }

    .text {
        flex: 1;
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

        .link[aria-current='page'] {
            color: LinkText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .link {
            transition: none;
        }
    }
`;
