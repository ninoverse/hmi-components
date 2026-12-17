import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* ColorPicker — the bordered field matches Input's shape and chrome, so a row of
   mixed fields lines up. It holds a swatch button that opens the panel, and
   the colour typed as text, always left to right. The panel is the date
   picker's: a manual popover in the top layer, placed under the field by
   PositionController, as wide as the field and no narrower than 35 base units.
   It holds the colour area, the hue and opacity sliders, the swatches and a
   footer. The label, hint and error around them come from the shared form
   styles. Ported from src/components/styled/colorPicker.styled.css.
   Differences from it: the field is a text field, the panel draws its own
   area and sliders where v5 had the browser's colour input, the chosen swatch
   has a check mark, every colour tile has a 3:1 edge, and forced colours keep
   the colours. */
export const styles = css`
    .base {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-2);
        height: calc(var(--_base) * 5);
        padding-block: 0;
        padding-inline: var(--space-2) var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        color: var(--on-background);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        text-align: start;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            box-shadow var(--duration-short-3) var(--easing-standard);
    }

    .base:hover:not(.disabled) {
        border-color: var(--on-surface);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .base:has(.control:focus-visible),
    .base:has(.trigger:focus-visible),
    :host([open]) .base {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid,
    .invalid:hover:not(.disabled) {
        border-color: var(--error);
    }

    .invalid:has(.control:focus-visible),
    .invalid:has(.trigger:focus-visible),
    :host([open]) .invalid {
        border-color: var(--error);
        outline-color: var(--on-panel-error, var(--error));
    }

    .disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* The button comes after the text in the tree, so a label's press and the
       host's focus reach the text first, but sits at the field's start. */
    .trigger {
        order: -1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 3.5);
        height: calc(var(--_base) * 3.5);
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: var(--corner-extra-small);
        cursor: pointer;
    }

    /* The field draws the ring for the button inside it. */
    .trigger:focus-visible {
        outline: none;
    }

    .trigger:disabled {
        cursor: not-allowed;
    }

    /* A colour tile: the colour over a checkerboard, which shows through a
       colour that isn't opaque, with an edge at 3:1 against the field or the
       panel, so white on a light surface and black on a dark one still show. */
    .preview,
    .swatch {
        --_checks: repeating-conic-gradient(#c8c8c8 0 25%, #ffffff 0 50%) 0 0 /
            calc(var(--_base) * 1) calc(var(--_base) * 1);
        background:
            linear-gradient(var(--_color, var(--_swatch)), var(--_color, var(--_swatch))),
            var(--_checks);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        forced-color-adjust: none;
    }

    .preview {
        display: block;
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
        border-radius: var(--corner-extra-small);
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    .trigger:hover:not(:disabled) .preview,
    .trigger[aria-expanded='true'] .preview {
        transform: scale(1.1);
    }

    /* No colour: the tile crossed out. */
    .preview.none {
        background: linear-gradient(
                to top right,
                transparent calc(50% - 1px),
                var(--error) calc(50% - 1px) calc(50% + 1px),
                transparent calc(50% + 1px)
            ),
            var(--surface-container-lowest);
    }

    .control {
        flex: 1;
        min-width: 0;
        width: 100%;
        height: 100%;
        padding: 0 var(--space-2);
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        font-variant-numeric: tabular-nums;
        outline: none;
    }

    /* The text is always left to right, but sits at the field's start. */
    :host(:dir(rtl)) .control {
        text-align: right;
    }

    .control:disabled {
        cursor: not-allowed;
    }

    /* The panel: hmi-popover's surface, edge, corners and motion. */
    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        /* The host worked its ring out from the card's colours: the panel's
           is the page's. */
        --_focus-ring: var(--focus-ring);
        position: fixed;
        box-sizing: border-box;
        inset: auto;
        margin: 0;
        /* As wide as the field, but never so narrow that the area is hard to
           use, nor wider than the screen. */
        width: min(
            max(var(--_anchor-width, 0px), calc(var(--_base) * 35)),
            calc(100vw - var(--_base) * 2)
        );
        max-height: var(--_max-height, 100vh);
        padding: 0;
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--panel-bg);
        color: var(--on-surface);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        font-family: var(--font-default);
        text-align: start;
        outline: none;
        transform-origin: var(--_origin, top);
        opacity: 0;
        transform: scale(0.94);
        transition:
            opacity var(--duration-short-2) var(--easing-standard-accelerate),
            transform var(--duration-short-2)
                var(--easing-standard-accelerate),
            overlay var(--duration-short-2) allow-discrete,
            display var(--duration-short-2) allow-discrete;
    }

    .panel:popover-open {
        display: block;
        opacity: 1;
        transform: none;
        transition-duration: var(--duration-short-4);
        transition-timing-function: var(--easing-spring);
    }

    @starting-style {
        .panel:popover-open {
            opacity: 0;
            transform: scale(0.94);
        }
    }

    /* Without the Popover API the panel is a plain fixed element: the element
       shows it while it is open. */
    @supports not selector(:popover-open) {
        .panel {
            display: none;
            z-index: 1000;
            opacity: 1;
            transform: none;
        }

        :host([open]) .panel {
            display: block;
        }
    }

    .dialog {
        display: flex;
        flex-direction: column;
        gap: var(--space-6);
        padding: var(--space-6);
        user-select: none;
        -webkit-user-select: none;
    }

    /* The colour area: the hue, whitened to the start and darkened down. */
    .area,
    .slider {
        position: relative;
        border: calc(var(--_base) * 0.125) solid var(--outline);
        border-radius: var(--corner-small);
        forced-color-adjust: none;
        touch-action: none;
        cursor: crosshair;
    }

    .area {
        height: calc(var(--_base) * 18);
        background:
            linear-gradient(to top, #000000, transparent),
            linear-gradient(to right, #ffffff, var(--_hue));
    }

    :host(:dir(rtl)) .area {
        background:
            linear-gradient(to top, #000000, transparent),
            linear-gradient(to left, #ffffff, var(--_hue));
    }

    /* The thumb's middle is the value, so at either end it reaches half its
       width past the track, into the panel's padding. */
    .slider {
        height: calc(var(--_base) * 2);
        border-radius: calc(var(--_base) * 1);
        cursor: pointer;
    }

    .hue {
        background: linear-gradient(
            to right,
            #ff0000,
            #ffff00 17%,
            #00ff00 33%,
            #00ffff 50%,
            #0000ff 67%,
            #ff00ff 83%,
            #ff0000
        );
    }

    :host(:dir(rtl)) .hue {
        background: linear-gradient(
            to left,
            #ff0000,
            #ffff00 17%,
            #00ff00 33%,
            #00ffff 50%,
            #0000ff 67%,
            #ff00ff 83%,
            #ff0000
        );
    }

    .alpha {
        background:
            linear-gradient(to right, transparent, var(--_solid)),
            repeating-conic-gradient(#c8c8c8 0 25%, #ffffff 0 50%) 0 0 /
                calc(var(--_base) * 1) calc(var(--_base) * 1);
    }

    :host(:dir(rtl)) .alpha {
        background:
            linear-gradient(to left, transparent, var(--_solid)),
            repeating-conic-gradient(#c8c8c8 0 25%, #ffffff 0 50%) 0 0 /
                calc(var(--_base) * 1) calc(var(--_base) * 1);
    }

    /* The thumb: the colour in a white ring with a dark edge, which reads on
       any colour under it. */
    .thumb {
        position: absolute;
        z-index: 1;
        top: 50%;
        width: calc(var(--_base) * 2.5);
        height: calc(var(--_base) * 2.5);
        border: calc(var(--_base) * 0.25) solid #ffffff;
        border-radius: 50%;
        box-shadow:
            0 0 0 calc(var(--_base) * 0.125) rgb(0 0 0 / 0.6),
            inset 0 0 0 calc(var(--_base) * 0.125) rgb(0 0 0 / 0.3);
        translate: -50% -50%;
        cursor: grab;
    }

    .alpha .thumb {
        background:
            linear-gradient(var(--_fill), var(--_fill)),
            repeating-conic-gradient(#c8c8c8 0 25%, #ffffff 0 50%) 0 0 /
                calc(var(--_base) * 0.75) calc(var(--_base) * 0.75);
    }

    .thumb:focus-visible {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .swatches {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(calc(var(--_base) * 3), 1fr));
        gap: var(--space-4);
    }

    .swatch {
        --_color: var(--_swatch);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: 1;
        padding: 0;
        border-radius: var(--corner-small);
        color: #ffffff;
        cursor: pointer;
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    /* The check mark is dark on a light swatch. */
    .swatch.light {
        color: #1b1b1b;
    }

    .swatch svg {
        width: 60%;
        height: 60%;
        max-width: calc(var(--_base) * 2.5);
    }

    .swatch:hover {
        transform: scale(1.08);
    }

    .swatch[aria-checked='true'] {
        outline: calc(var(--_base) * 0.25) solid var(--primary);
        outline-offset: calc(var(--_base) * 0.25);
    }

    /* The library's ring, twice as wide as the chosen swatch's, so the two
       read apart. */
    .swatch:focus-visible {
        outline: calc(var(--_base) * 0.5) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: var(--space-4);
    }

    .eyedropper {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin-inline-end: auto;
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: 50%;
        color: var(--on-surface-variant);
        cursor: pointer;
    }

    .eyedropper svg {
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
    }

    .eyedropper:hover {
        background: var(--surface-container-high);
        color: var(--primary);
    }

    .action {
        padding: var(--space-2) var(--space-4);
        background: transparent;
        border: 0;
        border-radius: var(--corner-small);
        color: var(--primary);
        font: inherit;
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        cursor: pointer;
    }

    .action:hover:not(:disabled) {
        background: var(--surface-container-high);
    }

    .action:disabled {
        color: var(--on-surface-variant);
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    /* Forced colours keep the colours, which are the content here, and draw
       the edges, the chosen swatch and the focus in system colours. */
    @media (forced-colors: active) {
        .preview,
        .swatch,
        .area,
        .slider {
            border-color: CanvasText;
        }

        .preview.none {
            forced-color-adjust: auto;
            background: Canvas;
            border-style: dashed;
        }

        .swatch[aria-checked='true'] {
            outline-color: Highlight;
        }

        .swatch:focus-visible,
        .thumb:focus-visible {
            outline-color: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .base,
        .preview,
        .panel,
        .panel:popover-open,
        .swatch {
            transition-duration: 0ms;
        }

        .swatch:hover,
        .trigger:hover:not(:disabled) .preview,
        .trigger[aria-expanded='true'] .preview {
            transform: none;
        }
    }
`;
