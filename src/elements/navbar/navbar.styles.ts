import { css } from 'lit';
import {
    navLink,
    navLinkCurrent,
    navLinkHover,
    navMarkMenu,
    navMarkRow,
} from '../navbar-item/navbar-item.styles.js';

/* Navbar: the brand at the start, the links after it, taking the remaining
   space, and the actions at the end, on a panel surface with the structure's
   corners. Surface and border are the --panel-* tokens, so the glass and
   liquid materials reach it.

   When the row doesn't fit, the element sets data-layout="menu" and the links
   and actions fold into a list under the brand, behind the menu button. Before
   it has measured, data-layout="auto", a container query folds a bar
   narrower than 40em, so a page rendered on the server starts right on a
   phone. Both apply the one block, menuLayout.

   An <a> the page slots among the items is drawn as an item's link is, from
   the declarations navbar-item.styles.ts shares. */

/* The folded layout, nested under the <nav> it applies to. */
const menuLayout = css`
    height: auto;
    min-height: calc(var(--_base) * 7.5);
    flex-wrap: wrap;
    padding: var(--space-6);
    gap: var(--space-6);

    & .brand {
        flex: 1;
        min-width: 0;
        white-space: normal;
        overflow-wrap: anywhere;
    }

    & .toggle:not([hidden]) {
        display: inline-flex;
    }

    & .collapse {
        display: none;
        flex-basis: 100%;
        flex-direction: column;
        gap: var(--space-6);
    }

    & .collapse[data-open='true'] {
        display: flex;
    }

    & .links {
        flex-direction: column;
        align-items: stretch;
    }

    & .links ::slotted(*) {
        white-space: normal;
        overflow-wrap: anywhere;
    }

    & .links ::slotted(a[aria-current='page'])::after {
        ${navMarkMenu}
    }
`;

export const styles = css`
    :host {
        display: block;
        container-type: inline-size;
    }

    .panel {
        display: flex;
        align-items: center;
        height: calc(var(--_base) * 7.5);
        padding: 0 var(--space-10);
        gap: var(--space-10);
        background: var(--panel-bg);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        font-family: var(--font-default);
    }

    [hidden] {
        display: none !important;
    }

    .brand {
        display: flex;
        flex: none;
        align-items: center;
        min-width: 0;
        font-weight: 700;
        font-size: calc(var(--_base) * 2);
        letter-spacing: -0.01em;
        white-space: nowrap;
        color: var(--on-surface);
    }

    .brand-link,
    slot[name='brand'] {
        display: flex;
        align-items: center;
        gap: var(--space-5);
        min-width: 0;
    }

    .brand-link {
        margin: calc(var(--space-2) * -1) calc(var(--space-3) * -1);
        padding: var(--space-2) var(--space-3);
        border-radius: var(--corner-extra-small);
        color: inherit;
        text-decoration: none;
    }

    ::slotted([slot='logo']) {
        flex: none;
        display: block;
        height: calc(var(--_base) * 3.5);
        width: auto;
        max-width: calc(var(--_base) * 12);
    }

    .monogram {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 3.5);
        height: calc(var(--_base) * 3.5);
        border-radius: var(--corner-extra-small);
        background: var(--inverse-surface);
        color: var(--inverse-on-surface);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 700;
        line-height: 1;
    }

    .links {
        display: flex;
        align-items: center;
        gap: var(--space-1);
        flex: 1;
        min-width: 0;
    }

    /* One line each in the row; white-space inherits into an item's link. */
    .links ::slotted(*) {
        flex: none;
        white-space: nowrap;
    }

    .links ::slotted(a) {
        ${navLink}
    }

    .links ::slotted(a:hover) {
        ${navLinkHover}
    }

    .links ::slotted(a:focus-visible) {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .links ::slotted(a[aria-current='page']) {
        ${navLinkCurrent}
    }

    .links ::slotted(a[aria-current='page'])::after {
        ${navMarkRow}
    }

    .actions {
        display: flex;
        flex: none;
        align-items: center;
        gap: var(--space-4);
    }

    /* Transparent in the row (display: contents), so the links and the
       actions join the bar's own flex row; the folded menu in the menu
       layout. */
    .collapse {
        display: contents;
    }

    .toggle {
        display: none;
        flex: none;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 4.5);
        height: calc(var(--_base) * 4.5);
        padding: 0;
        margin: 0;
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-surface-variant);
        cursor: pointer;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
    }

    .toggle:hover {
        background: var(--surface-container);
        color: var(--on-surface);
    }

    .toggle svg {
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
    }

    .panel[data-layout='menu'] {
        ${menuLayout}
    }

    @container (max-width: 40em) {
        .panel[data-layout='auto'] {
            ${menuLayout}
        }
    }

    @media (forced-colors: active) {
        .links ::slotted(a) {
            color: LinkText;
        }

        .brand-link {
            color: LinkText;
        }

        .monogram {
            border: calc(var(--_base) * 0.125) solid CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .links ::slotted(a),
        .toggle {
            transition: none;
        }
    }
`;
