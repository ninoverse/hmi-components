import { css } from 'lit';

/* A row of a menu or a list, for hmi-menu-item and the listbox rows of
   shared/listbox.styles.ts (hmi-select, hmi-combobox, hmi-command-palette).
   The look is one; the selectors are each element's own, since the menu
   highlights the row that has focus and the listbox the active row while focus
   stays in its field. Each element keeps its own corners. */

/* The row: a flex line with the label's type. The ring sits on the row's
   highlight, which keeps the page's colours in an ink card too, so it keeps
   the page's ring. */
export const row = css`
    --_focus-ring: var(--focus-ring);
    display: flex;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-4) var(--space-5);
    font-family: var(--font-default);
    font-size: calc(var(--_base) * 1.625);
    color: var(--on-background);
    text-align: start;
    cursor: default;
    transition:
        background var(--duration-short-2) var(--easing-standard),
        color var(--duration-short-2) var(--easing-standard);
`;

/* The highlighted row. */
export const rowHighlight = css`
    background: var(--surface-container-highest);
`;

/* The library's ring, inside the row: rows sit 1px apart. */
export const rowRing = css`
    outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
    outline-offset: calc(var(--_base) * -0.25);
`;

/* A disabled row dims its contents, never its ring or highlight. */
export const rowDimmed = css`
    opacity: var(--state-disabled-opacity);
`;

/* The label's column, which pushes the shortcut to the end. The label and the
   shortcut share one line height, so a row is as tall with a shortcut as
   without. */
export const rowLabel = css`
    flex: 1;
    min-width: 0;
    line-height: 1.2;
    overflow-wrap: anywhere;
`;

/* A row's icon, the check mark's or a slotted one. */
export const rowGlyph = css`
    width: calc(var(--_base) * 1.75);
    height: calc(var(--_base) * 1.75);
`;

/* The leading column, a check mark (.check) or an icon (.icon), and the
   trailing shortcut (.shortcut), which both rows name alike. The icon and the
   shortcut are hidden while empty, so that they add no gap. A shortcut reads
   left to right in right-to-left text too, as ⌘N. */
export const rowParts = css`
    .check,
    .icon {
        display: inline-flex;
        flex: none;
        justify-content: center;
        min-inline-size: calc(var(--_base) * 1.75);
    }

    .check {
        color: var(--primary);
    }

    .check svg {
        ${rowGlyph}
    }

    .icon {
        color: var(--on-surface-variant);
    }

    .shortcut {
        flex: none;
        margin-inline-start: auto;
        line-height: 1.2;
        color: var(--on-surface-variant);
        white-space: nowrap;
        direction: ltr;
        unicode-bidi: isolate;
    }

    .icon[hidden],
    .shortcut[hidden] {
        display: none;
    }
`;

/* In forced colours the highlighted row is drawn by the row, as native menus
   and lists draw it, or the text's backplate would hide the highlight. */
export const rowHighlightForced = css`
    forced-color-adjust: none;
    background: Highlight;
    color: HighlightText;
    outline-color: HighlightText;
`;
