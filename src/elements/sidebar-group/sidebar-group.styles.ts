import { css } from 'lit';
import {
    sideFocus,
    sideLink,
    sideLinkCurrent,
    sideLinkHover,
    sideMark,
} from '../sidebar-item/sidebar-item.styles.js';

/* Sidebar group: an uppercase heading over a stack of links. A group after
   another, or after a link, keeps a gap above it. An <a> the page slots in is
   drawn as an item's link is. */
export const styles = css`
    :host {
        display: block;
        min-width: 0;
    }

    :host(:not(:first-child)) {
        margin-block-start: var(--space-7);
    }

    .label {
        padding: 0 var(--space-4) var(--space-2);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.375);
        font-weight: 700;
        line-height: 1.3;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        overflow-wrap: anywhere;
        color: var(--_side-text, var(--on-surface-variant));
    }

    .label[hidden] {
        display: none;
    }

    .list {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
    }

    ::slotted(a) {
        ${sideLink}
    }

    ::slotted(a:hover) {
        ${sideLinkHover}
    }

    ::slotted(a:focus-visible) {
        ${sideFocus}
    }

    ::slotted(a[aria-current='page']) {
        ${sideLinkCurrent}
    }

    ::slotted(a[aria-current='page'])::before {
        ${sideMark}
    }

    @media (forced-colors: active) {
        ::slotted(a) {
            color: LinkText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        ::slotted(a) {
            transition: none;
        }
    }
`;
