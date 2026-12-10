import { css } from 'lit';
import {
    sideFocus,
    sideLink,
    sideLinkCurrent,
    sideLinkHover,
    sideMark,
} from '../sidebar-item/sidebar-item.styles.js';

/* Sidebar — a vertical app navigation panel: hmi-sidebar-group sections, each
   a heading over a stack of links, or links straight in it. A panel-like
   element: surface and border are the --panel-* tokens, so the glass and
   liquid materials reach it. The host carries the width, so it behaves as one
   box in a flex or grid layout.

   An <a> the page slots among the items is drawn as an item's link is, from
   the declarations sidebar-item.styles.ts shares. */
export const styles = css`
    :host {
        display: block;
        width: 100%;
        max-width: calc(var(--_base) * 30);
    }

    .panel {
        padding: var(--space-8);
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

    /* The variants. Each sets the surface, and the --_side-* colours its links
       and headings read, which inherit into the slotted items and groups. A
       hover is a tint of the text over whatever the surface is, so it shows
       on glass and liquid too. */
    :host([variant='plain']) .panel {
        background: none;
        border-color: transparent;
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
    }

    :host([variant='ink']) {
        --_side-text: color-mix(
            in oklab,
            var(--inverse-on-surface) 90%,
            var(--inverse-surface)
        );
        --_side-hover: color-mix(
            in srgb,
            var(--inverse-on-surface) 14%,
            transparent
        );
        --_side-hover-text: var(--inverse-on-surface);
        --_side-current: color-mix(
            in srgb,
            var(--inverse-primary) 16%,
            transparent
        );
        --_side-current-text: var(--inverse-on-surface);
        --_side-mark: var(--inverse-primary);
        --_side-ring: var(--inverse-primary);
    }

    :host([variant='ink']) .panel {
        background: var(--panel-ink-bg);
        border-color: transparent;
    }

    :host([variant='accent']) {
        --_side-text: color-mix(
            in oklab,
            var(--on-primary-container) 92%,
            var(--primary-container)
        );
        --_side-hover: color-mix(
            in srgb,
            var(--on-primary-container) 10%,
            transparent
        );
        --_side-hover-text: var(--on-primary-container);
        --_side-current: var(--primary);
        --_side-current-text: var(--on-primary);
        --_side-mark: var(--on-primary);
    }

    :host([variant='accent']) .panel {
        background: var(--panel-accent-bg);
        border-color: color-mix(
            in oklab,
            var(--primary) 18%,
            var(--panel-border)
        );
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
