import { css } from 'lit';

/* Select — the trigger button matches Input's shape and chrome, so a row of
   mixed fields lines up. The chevron flips 180deg through the trigger's
   aria-expanded attribute. The label, hint and error around it come from the
   shared form styles, and the list's surface from the popover. The list's rows
   are drawn as hmi-menu-item's: the same padding, type, highlight and ring
   inside the row, the leading column that holds the check mark, and the first
   and last row's corners concentric with the panel's. Focus stays on the
   trigger, so the highlighted row is a class: .active, and .ring when the
   keyboard moved it. Ported from src/components/styled/select.styled.css. */
export const styles = css`
    /* A browser maps an \`align\` attribute on any element to \`text-align\`, and
       \`align="end"\` is ours: it would right-align the label, the hint and the
       list's text through inheritance. */
    :host {
        text-align: start;
    }

    .base {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-4);
        width: 100%;
        height: calc(var(--_base) * 5);
        padding: 0 var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        color: var(--on-background);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 500;
        text-align: start;
        cursor: default;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            box-shadow var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    .base:hover {
        border-color: var(--on-surface);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .base:focus-visible,
    .base[aria-expanded='true'] {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .base:disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .base:disabled:hover {
        border-color: var(--on-panel-outline, var(--outline));
    }

    .invalid {
        border-color: var(--error);
    }

    .invalid:focus-visible,
    .invalid[aria-expanded='true'] {
        border-color: var(--error);
        outline-color: var(--on-panel-error, var(--error));
    }

    .value,
    .placeholder {
        display: block;
        flex: 1;
        min-width: 0;
    }

    .value {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .placeholder {
        color: var(--ref-neutral-60);
    }

    .chevron {
        display: inline-flex;
        flex: none;
        color: var(--on-surface-variant);
        transition: transform var(--duration-short-3) var(--easing-standard);
    }

    .chevron svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .base[aria-expanded='true'] .chevron {
        transform: rotate(180deg);
    }

    .listbox {
        display: flex;
        flex-direction: column;
        gap: calc(var(--_base) * 0.125);
    }

    /* A row of the list. */
    .option {
        /* The ring sits on the row's highlight, which keeps the page's
           colours in an ink card too, so it keeps the page's ring. */
        --_focus-ring: var(--focus-ring);
        display: flex;
        align-items: center;
        gap: var(--space-5);
        padding: var(--space-4) var(--space-5);
        scroll-margin-block: var(--_panel-padding, 0px);
        border-start-start-radius: var(--corner-extra-small);
        border-start-end-radius: var(--corner-extra-small);
        border-end-end-radius: var(--corner-extra-small);
        border-end-start-radius: var(--corner-extra-small);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        color: var(--on-background);
        text-align: start;
        cursor: default;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
    }

    .option:first-child {
        border-start-start-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-tl) - var(--_panel-padding, 0px))
        );
        border-start-end-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-tr) - var(--_panel-padding, 0px))
        );
    }

    .option:last-child {
        border-end-end-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-br) - var(--_panel-padding, 0px))
        );
        border-end-start-radius: max(
            var(--corner-extra-small),
            calc(var(--corner-bl) - var(--_panel-padding, 0px))
        );
    }

    .option.active {
        background: var(--surface-container-highest);
    }

    /* The library's ring, inside the row: rows sit 1px apart. */
    .option.ring {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * -0.25);
    }

    .option[aria-disabled='true'] {
        cursor: not-allowed;
    }

    .option[aria-disabled='true'] :is(.check, .icon, .text) {
        opacity: var(--state-disabled-opacity);
    }

    /* The leading column: the chosen option's check mark. */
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
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .icon {
        color: var(--on-surface-variant);
    }

    .icon[hidden] {
        display: none;
    }

    ::slotted(svg[slot^='icon-']) {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .text {
        flex: 1;
        min-width: 0;
        line-height: 1.2;
        overflow-wrap: anywhere;
    }

    @media (forced-colors: active) {
        /* Drawn by the row, as native lists draw it, or the text's backplate
           would hide the highlight. */
        .option.active:not([aria-disabled='true']) {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
            outline-color: HighlightText;
        }

        .option.active:not([aria-disabled='true']) :is(.check, .icon) {
            color: HighlightText;
        }

        .option[aria-disabled='true'] {
            color: GrayText;
        }

        .option[aria-disabled='true'] :is(.check, .icon, .text) {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .base,
        .chevron,
        .option {
            transition-duration: 0ms;
        }
    }
`;
