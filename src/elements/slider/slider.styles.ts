import { css } from 'lit';

/* Slider — a native range input. The input is the 24px row the pointer hits;
   its track pseudo-element draws the 8px track, with the fill up to the
   thumb's centre as a gradient from --_p, the value's share of the range,
   which the element sets on the base, mirrored in right-to-left text. The
   marks and the stop indicator are dots laid over the track. Each vendor
   pseudo-element gets rules of its own: a selector list that names one the
   browser doesn't know is dropped whole. Inside an ink card the track, fill
   and dots take the card's colours (--on-panel-track, --on-panel-fill,
   --on-panel-on-fill). The label, hint and error come from the shared form
   styles; the shown value ends the label row. */
export const styles = css`
    .header {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: var(--space-4);
    }

    .header .label {
        min-width: 0;
    }

    .value {
        margin-inline-start: auto;
        min-width: 0;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        color: var(--on-panel, var(--on-surface));
        text-align: end;
        font-variant-numeric: tabular-nums;
    }

    .base {
        --_fill: var(--on-panel-fill, var(--primary));
        --_track: var(--on-panel-track, var(--surface-container-high));
        --_dir: to right;
        --_r: calc(var(--_base) * 1.125);
        position: relative;
        display: flex;
        align-items: center;
        width: 100%;
    }

    .base:dir(rtl) {
        --_dir: to left;
    }

    /* The marks and the stop dot sit where the thumb's centre would be for
       their value: the thumb travels from one radius in to one radius short
       of the end. */
    .dots {
        position: absolute;
        inset-inline: 0;
        inset-block: 0;
        pointer-events: none;
    }

    .dot {
        position: absolute;
        inset-block-start: 50%;
        inset-inline-start: calc(var(--_r) + var(--_at) * (100% - 2 * var(--_r)));
        display: block;
        inline-size: calc(var(--_base) * 0.5);
        block-size: calc(var(--_base) * 0.5);
        margin-block-start: calc(var(--_base) * -0.25);
        margin-inline-start: calc(var(--_base) * -0.25);
        border-radius: 50%;
        background: var(--_fill);
    }

    .dot.on {
        background: var(--on-panel-on-fill, var(--on-primary));
    }

    .invalid .dot.on {
        background: var(--on-error);
    }

    /* Each label is placed by its share of the row and shifted back by the
       same share of its own width, so the first starts at the track's start,
       the last ends at its end, and none leaves the row. */
    .mark-labels {
        position: relative;
        display: block;
        block-size: 1.4em;
        margin-inline: var(--_r);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        line-height: 1.4;
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    .mark-label {
        position: absolute;
        inset-inline-start: calc(var(--_at) * 100%);
        translate: calc(var(--_at) * -100%);
        white-space: nowrap;
    }

    .mark-label.crowded {
        visibility: hidden;
    }

    .mark-label:dir(rtl) {
        translate: calc(var(--_at) * 100%);
    }

    .invalid {
        --_fill: var(--on-panel-error, var(--error));
    }

    .control {
        --_track-bg: linear-gradient(
            var(--_dir),
            var(--_fill) calc(var(--_r) + var(--_p, 0) * (100% - 2 * var(--_r))),
            var(--_track) calc(var(--_r) + var(--_p, 0) * (100% - 2 * var(--_r)))
        );
        flex: 1;
        min-width: 0;
        margin: 0;
        -webkit-appearance: none;
        appearance: none;
        block-size: calc(var(--_base) * 3);
        background: transparent;
        border-radius: var(--corner-full);
        cursor: pointer;
    }

    .control::-webkit-slider-runnable-track {
        block-size: var(--_base);
        border-radius: var(--corner-full);
        background: var(--_track-bg);
    }

    .control::-moz-range-track {
        block-size: var(--_base);
        border-radius: var(--corner-full);
        background: var(--_track-bg);
    }

    .control::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
        margin-top: calc(var(--_base) * -0.625);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.25) solid var(--_fill);
        border-radius: 50%;
        box-shadow: var(--elevation-1);
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    .control::-moz-range-thumb {
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.25) solid var(--_fill);
        border-radius: 50%;
        box-shadow: var(--elevation-1);
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    .control:hover::-webkit-slider-thumb {
        transform: scale(1.1);
    }

    .control:hover::-moz-range-thumb {
        transform: scale(1.1);
    }

    .control:active::-webkit-slider-thumb {
        transform: scale(1.2);
    }

    .control:active::-moz-range-thumb {
        transform: scale(1.2);
    }

    .disabled .control,
    .disabled .dots {
        opacity: var(--state-disabled-opacity);
    }

    .disabled .control {
        cursor: not-allowed;
    }

    .disabled .control::-webkit-slider-thumb {
        transform: none;
    }

    .disabled .control::-moz-range-thumb {
        transform: none;
    }

    /* Range: the row is the pointer's, as tall as the native row. */
    .range {
        block-size: calc(var(--_base) * 3);
        cursor: pointer;
        touch-action: pan-y;
        -webkit-tap-highlight-color: transparent;
    }

    /* In the flow, so the row is as wide as a native range would make it
       where nothing stretches it: 16 bases, about the native 129px. */
    .track {
        flex: 1;
        min-inline-size: 0;
        inline-size: calc(var(--_base) * 16);
        block-size: var(--_base);
        border-radius: var(--corner-full);
        background: linear-gradient(
            var(--_dir),
            var(--_track) calc(var(--_r) + var(--_p0, 0) * (100% - 2 * var(--_r))),
            var(--_fill) calc(var(--_r) + var(--_p0, 0) * (100% - 2 * var(--_r))),
            var(--_fill) calc(var(--_r) + var(--_p1, 1) * (100% - 2 * var(--_r))),
            var(--_track) calc(var(--_r) + var(--_p1, 1) * (100% - 2 * var(--_r)))
        );
    }

    .thumb {
        position: absolute;
        inset-block-start: 50%;
        inset-inline-start: calc(var(--_r) + var(--_at) * (100% - 2 * var(--_r)));
        display: block;
        inline-size: calc(var(--_r) * 2);
        block-size: calc(var(--_r) * 2);
        margin-block-start: calc(var(--_r) * -1);
        margin-inline-start: calc(var(--_r) * -1);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.25) solid var(--_fill);
        border-radius: 50%;
        box-shadow: var(--elevation-1);
        transition: transform var(--duration-short-2) var(--easing-standard);
    }

    .thumb:hover {
        transform: scale(1.1);
    }

    .thumb.active {
        transform: scale(1.2);
    }

    /* The keyboard's ring only: focus the pointer gave a thumb draws none,
       as a native range's doesn't. */
    .range:not(.pointer) input:focus-visible + .thumb {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .disabled.range {
        cursor: not-allowed;
    }

    /* Faded as one, as a native range is, so the fill doesn't show through
       the thumbs. */
    .disabled.range {
        opacity: var(--state-disabled-opacity);
    }

    .disabled.range .dots {
        opacity: 1;
    }

    .disabled .thumb {
        transform: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .control::-webkit-slider-thumb {
            transition: none;
        }

        .control::-moz-range-thumb {
            transition: none;
        }

        .thumb {
            transition: none;
        }
    }

    /* Forced colours drop backgrounds and shadows: the track keeps an edge,
       the fill and the thumb's ring take Highlight, GrayText when disabled. */
    @media (forced-colors: active) {
        .base {
            --_fill: Highlight;
            --_track: Canvas;
        }

        .disabled {
            --_fill: GrayText;
        }

        .disabled .control {
            opacity: 1;
        }

        .dot {
            forced-color-adjust: none;
            background: CanvasText;
        }

        .dot.on {
            background: Canvas;
        }

        .control::-webkit-slider-runnable-track {
            forced-color-adjust: none;
            border: 1px solid CanvasText;
        }

        .control::-moz-range-track {
            forced-color-adjust: none;
            border: 1px solid CanvasText;
        }

        .control::-webkit-slider-thumb {
            forced-color-adjust: none;
            margin-top: calc(var(--_base) * -0.625 - 1px);
            background: Canvas;
        }

        .control::-moz-range-thumb {
            forced-color-adjust: none;
            background: Canvas;
        }

        .track {
            forced-color-adjust: none;
            border: 1px solid CanvasText;
        }

        .disabled.range {
            opacity: 1;
        }

        .thumb {
            forced-color-adjust: none;
            background: Canvas;
        }
    }
`;
