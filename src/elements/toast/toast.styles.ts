import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Toast — a slide-in stack pinned to a corner or an edge of the screen, in the
   top layer (`popover="manual"`). The stack ignores the pointer so it does not
   cover what is behind it, and each toast takes it back so its buttons work.
   Ported from src/components/styled/toast.styled.css: the portal and its z-index
   are the popover, and the surface, the border and the blur are re-based onto
   the --panel-* tokens so the glass and liquid materials reach it (R4). Under
   the solid material those tokens resolve to the values the React toast used.
   Its sides are logical, so the stack and its slide mirror in right to left. */
export const styles = css`
    :host {
        display: contents;
    }

    /* A popover is a centred, bordered box by default: it is a bare column pinned
       to its place here. Closed, it is display: none. The newest toast is the one
       nearest the edge. --_dx and --_dy are where a toast slides in from. */
    .list {
        --_edge: calc(var(--_base) * 3);
        --_dx: calc(var(--_base) * 5);
        --_dy: 0px;
        position: fixed;
        inset: auto;
        inset-block-end: var(--_edge);
        inset-inline-end: var(--_edge);
        box-sizing: border-box;
        flex-direction: column;
        align-items: flex-end;
        gap: var(--space-5);
        width: auto;
        height: auto;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: visible;
        background: transparent;
        color: inherit;
        pointer-events: none;
    }

    .list[data-placement^='top'] {
        flex-direction: column-reverse;
        inset-block-end: auto;
        inset-block-start: var(--_edge);
    }

    .list[data-placement$='start'] {
        --_dx: calc(var(--_base) * -5);
        align-items: flex-start;
        inset-inline-end: auto;
        inset-inline-start: var(--_edge);
    }

    .list[data-placement$='center'] {
        --_dx: 0px;
        --_dy: calc(var(--_base) * 5);
        align-items: center;
        inset-inline-end: auto;
        left: 50%;
        translate: -50% 0;
    }

    .list[data-placement='top-center'] {
        --_dy: calc(var(--_base) * -5);
    }

    .list:dir(rtl) {
        --_dx: calc(var(--_base) * -5);
    }

    .list[data-placement$='start']:dir(rtl) {
        --_dx: calc(var(--_base) * 5);
    }

    .list[data-placement$='center']:dir(rtl) {
        --_dx: 0px;
    }

    /* On a narrow screen the stack spans it, whatever the corner. */
    @media (max-width: 480px) {
        .list,
        .list[data-placement] {
            --_edge: calc(var(--_base) * 2);
            align-items: stretch;
            inset-inline: var(--_edge);
            translate: none;
        }

        .list .toast {
            width: auto;
            max-width: none;
        }
    }

    .list:popover-open {
        display: flex;
    }

    /* Without the Popover API the stack is a plain fixed element. */
    @supports not selector(:popover-open) {
        .list {
            display: flex;
            z-index: 1200;
        }
    }

    .toast {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        position: relative;
        display: flex;
        align-items: flex-start;
        gap: var(--space-6);
        box-sizing: border-box;
        width: calc(var(--_base) * 40);
        min-width: 0;
        max-width: min(calc(var(--_base) * 47.5), calc(100vw - var(--_edge) * 2));
        padding: var(--space-7) var(--space-8);
        overflow: hidden;
        background: var(--panel-bg);
        color: var(--on-background);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        pointer-events: auto;
        animation: toast-in var(--duration-medium-2) var(--easing-spring) both;
    }

    .toast[data-leaving='true'] {
        animation: toast-out var(--duration-short-4) var(--easing-standard) both;
    }

    @keyframes toast-in {
        from {
            opacity: 0;
            transform: translate(var(--_dx), var(--_dy)) scale(0.95);
        }
        to {
            opacity: 1;
            transform: translateX(0) scale(1);
        }
    }

    @keyframes toast-out {
        to {
            opacity: 0;
            transform: translate(var(--_dx), var(--_dy)) scale(0.95);
        }
    }

    .icon {
        display: inline-flex;
        flex: none;
        margin-top: calc(var(--_base) * 0.125);
        color: var(--on-surface-variant);
    }

    .icon svg {
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
    }

    .content {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: var(--space-1);
        min-width: 0;
    }

    .title {
        margin: 0;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 700;
        line-height: 1.3;
    }

    .body {
        margin: 0;
        color: var(--on-surface-variant);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        line-height: 1.4;
    }

    .action,
    .close {
        flex: none;
        align-self: flex-start;
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        color: var(--on-surface-variant);
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard),
            box-shadow var(--duration-short-2) var(--easing-standard);
    }

    .action:hover,
    .close:hover {
        background: var(--surface-container-highest);
        color: var(--on-background);
    }

    /* The action is a text button in the primary colour, as tall as the close
       button's target. */
    .action {
        min-height: calc(var(--_base) * 3);
        margin-block: calc(var(--_base) * -0.25);
        padding: 0 var(--space-4);
        color: var(--primary);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 700;
        line-height: 1.2;
        white-space: nowrap;
    }

    .action:hover {
        color: var(--primary);
    }

    /* 24px, the smallest target WCAG 2.5.8 asks for. */
    .close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 3);
        height: calc(var(--_base) * 3);
        margin-block-start: calc(var(--_base) * -0.25);
        margin-inline-start: var(--space-2);
        padding: 0;
    }

    .close svg {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
    }

    .toast[data-variant='info'] .icon {
        color: var(--tertiary);
    }

    .toast[data-variant='success'] .icon {
        color: var(--success);
    }

    .toast[data-variant='warning'] .icon {
        color: var(--warning);
    }

    .toast[data-variant='danger'] .icon {
        color: var(--error);
    }

    @media (prefers-reduced-motion: reduce) {
        .toast,
        .toast[data-leaving='true'] {
            animation-duration: 0ms;
        }

        .action,
        .close {
            transition-duration: 0ms;
        }
    }
`;
