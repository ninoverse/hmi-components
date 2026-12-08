import { css } from 'lit';

/* List — a vertical stack of rows inside one surface card. Each row has a
   bottom divider (except the last) and, when reorderable, a handle: a menu
   button that also drags its row. A dragged row lifts and follows the pointer
   (--_drag-y, set on the row), and a line in --primary marks where it will
   land: at the top of the row it goes before, or at the bottom of the list.
   Rows don't react to hover: only the handle does. The trailing content moves
   under the text when both don't fit on one line. The divider style is the
   --list-divider-style token (dashed in the journal structure). */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 0;
        list-style: none;
        background: var(--surface-container-high);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        overflow: hidden;
    }

    .base[hidden] {
        display: none;
    }

    .item {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-3) var(--space-6);
        padding: var(--space-6) var(--space-8);
        border-bottom: calc(var(--_base) * 0.125)
            var(--list-divider-style, solid) var(--outline-variant);
        transition: opacity var(--duration-short-3) var(--easing-standard);
    }

    .item:last-child {
        border-bottom: 0;
    }

    .item[data-dragging='true'] {
        z-index: 1;
        translate: 0 var(--_drag-y, 0);
        background: var(--surface-container-highest);
        box-shadow: var(--elevation-2);
        transition: none;
    }

    /* Where the dragged row will land. */
    .item[data-drop='before']::before,
    .base[data-drop-end='true'] > .item:last-child::after {
        content: '';
        position: absolute;
        inset-inline: 0;
        height: calc(var(--_base) * 0.375);
        z-index: 2;
        background: var(--primary);
        pointer-events: none;
    }

    .item[data-drop='before']::before {
        top: calc(var(--_base) * -0.25);
    }

    .base[data-drop-end='true'] > .item:last-child::after {
        bottom: 0;
    }

    .handle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-width: calc(var(--_base) * 3);
        min-height: calc(var(--_base) * 3);
        margin: 0;
        padding: var(--space-2);
        border: 0;
        background: none;
        color: var(--on-surface-variant);
        border-radius: var(--corner-extra-small);
        cursor: grab;
        touch-action: none;
    }

    .handle:hover {
        background: color-mix(in oklab, transparent, var(--on-surface) 8%);
    }

    .item[data-dragging='true'] .handle {
        cursor: grabbing;
    }

    .handle svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    .start {
        display: inline-flex;
        align-items: center;
        flex: none;
    }

    .main {
        flex: 1 1 calc(var(--_base) * 16);
        min-width: 0;
    }

    .title,
    .subtitle {
        margin: 0;
        overflow-wrap: anywhere;
    }

    .title {
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        color: var(--on-background);
        line-height: 1.3;
    }

    .subtitle {
        margin-top: var(--space-1);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        color: var(--on-surface-variant);
        line-height: 1.3;
    }

    /* Under the text when both don't fit, still at the row's end. */
    .end {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: var(--space-3);
        flex: 0 1 auto;
        min-width: 0;
        margin-inline-start: auto;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        line-height: 1.3;
        color: var(--on-surface-variant);
        overflow-wrap: anywhere;
        text-align: end;
    }

    .start[hidden],
    .title[hidden],
    .subtitle[hidden],
    .end[hidden] {
        display: none;
    }

    @media (forced-colors: active) {
        .item[data-dragging='true'] {
            outline: calc(var(--_base) * 0.25) solid Highlight;
            outline-offset: calc(var(--_base) * -0.25);
        }

        .item[data-drop='before']::before,
        .base[data-drop-end='true'] > .item:last-child::after {
            forced-color-adjust: none;
            background: Highlight;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .item {
            transition: none;
        }
    }
`;
