import { css } from 'lit';

/* Menu item — a row of a menu. Ported from .menu__item in
   src/components/styled/menu.styled.css: a flex button that highlights on hover
   and focus, with the danger colours. The first and last item of a menu take the
   menu's corner radii through --_radius-*, which hmi-menu sets on them. The line
   height is inherited, as the React tree's global `button { font: inherit }` made
   it: a native button's own `normal` would make the row a pixel shorter. The icon
   and shortcut wrappers are real boxes, as the React spans were, and are hidden
   while empty so that they add no gap; the label's flex: 1 pushes the shortcut to
   the end. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        align-items: center;
        gap: var(--space-5);
        width: 100%;
        padding: var(--space-4) var(--space-5);
        background: transparent;
        border: 0;
        border-start-start-radius: var(--_radius-tl, var(--corner-extra-small));
        border-start-end-radius: var(--_radius-tr, var(--corner-extra-small));
        border-end-end-radius: var(--_radius-br, var(--corner-extra-small));
        border-end-start-radius: var(--_radius-bl, var(--corner-extra-small));
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        line-height: inherit;
        color: var(--on-background);
        text-align: start;
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard),
            box-shadow var(--duration-short-2) var(--easing-standard);
    }

    :host(:not([disabled])) .base:hover {
        background: var(--surface-container-highest);
    }

    .base:focus-visible {
        outline: none;
        box-shadow: 0 0 0 calc(var(--_base) * 0.375) var(--ring);
        background: var(--surface-container-highest);
    }

    :host([disabled]) .base {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    :host([danger]) .base {
        color: var(--error);
    }

    :host([danger]:not([disabled])) .base:hover {
        background: var(--error-container);
    }

    .icon {
        display: inline-flex;
        flex: none;
        color: var(--on-surface-variant);
    }

    .icon[hidden],
    .shortcut[hidden] {
        display: none;
    }

    ::slotted(svg[slot='icon']) {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    :host([danger]) .icon {
        color: var(--error);
    }

    .label {
        flex: 1;
        line-height: 1.2;
    }

    .shortcut {
        margin-left: auto;
        font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace;
        font-size: calc(var(--_base) * 1.375);
        color: var(--on-surface-variant);
    }

    @media (prefers-reduced-motion: reduce) {
        .base {
            transition-duration: 0ms;
        }
    }
`;
