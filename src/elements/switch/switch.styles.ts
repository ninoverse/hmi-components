import { css } from 'lit';

/* Switch — a pill-shaped track with a thumb that slides to the inline end
   when on, so it mirrors in right-to-left text. The shell, the clipped input
   and the disabled state come from the shared checkable styles. The track
   sits on the label's first line, and the hint or error starts under the
   label's text. Inside a panel, such as an ink card, the track and thumb read
   the panel's colours. The thumb's shadow is the --switch-thumb-shadow token,
   so the journal structure needs no selector here. */
export const styles = css`
    :host {
        --_track-w: calc(var(--_base) * 4.5);
        --_track-h: calc(var(--_base) * 2.75);
        --_inset: calc(var(--_base) * 0.25);
        --_thumb-size: calc(var(--_base) * 2.25);
        --_off: var(--on-panel-outline, var(--outline));
        --_on: var(--on-panel-fill, var(--primary));
        --_thumb: var(--on-panel-on-fill, var(--surface-container-lowest));
        --_error: var(--on-panel-error, var(--error));
        --_hover: var(--on-panel, var(--on-surface));
    }

    .base {
        align-items: flex-start;
    }

    /* A line shorter than the track is centred on it. */
    .label {
        padding-block: max(0px, (var(--_track-h) - 1.4em) / 2);
    }

    .track {
        --_track: var(--_off);
        position: relative;
        width: var(--_track-w);
        height: var(--_track-h);
        flex: none;
        /* Centred on the label's first line, whose height is 1.4em. */
        margin-block: max(0px, (1.4em - var(--_track-h)) / 2);
        background: var(--_track);
        border-radius: var(--corner-full);
        transition: background var(--duration-short-3) var(--easing-standard);
    }

    /* The pointer target reaches 26px high around the 22px track, WCAG 2.5.8. */
    .track::before {
        content: '';
        position: absolute;
        inset: calc(var(--_base) * -0.25);
    }

    .thumb {
        position: absolute;
        top: var(--_inset);
        inset-inline-start: var(--_inset);
        width: var(--_thumb-size);
        height: var(--_thumb-size);
        background: var(--_thumb);
        border-radius: var(--corner-full);
        box-shadow: var(--switch-thumb-shadow);
        transition:
            inset-inline-start var(--duration-short-3) var(--easing-spring),
            width var(--duration-short-1) var(--easing-standard);
    }

    .input:checked ~ .track {
        --_track: var(--_on);
    }

    .input:checked ~ .track .thumb {
        inset-inline-start: calc(
            var(--_track-w) - var(--_thumb-size) - var(--_inset)
        );
    }

    /* A state layer over the track while hovered, as the other controls'. */
    .base:hover:not(.disabled) .track {
        background: color-mix(
            in oklab,
            var(--_track),
            var(--_hover) calc(var(--state-hover-opacity) * 100%)
        );
    }

    .base:active:not(.disabled) .thumb {
        width: var(--_track-h);
    }

    .base:active:not(.disabled) .input:checked ~ .track .thumb {
        inset-inline-start: calc(
            var(--_track-w) - var(--_track-h) - var(--_inset)
        );
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .input:focus-visible ~ .track {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    /* Invalid: the track keeps its on or off colour, and an error ring
       stands where the focus ring would. */
    .input[aria-invalid='true']:not(:focus-visible) ~ .track {
        outline: calc(var(--_base) * 0.25) solid var(--_error);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .message {
        padding-inline-start: calc(var(--_track-w) + var(--space-5));
    }

    /* Forced colours: the track drawn in the system's colours, outlined
       while off and filled with Highlight while on; a disabled switch in
       GrayText, at full strength, since the system colour already says it. */
    @media (forced-colors: active) {
        .track,
        .base:hover:not(.disabled) .track {
            forced-color-adjust: none;
            background: Canvas;
            box-shadow: inset 0 0 0 1px CanvasText;
        }

        .thumb {
            forced-color-adjust: none;
            background: CanvasText;
            box-shadow: none;
        }

        .input:checked ~ .track,
        .base:hover:not(.disabled) .input:checked ~ .track {
            background: Highlight;
            box-shadow: none;
        }

        .input:checked ~ .track .thumb {
            background: HighlightText;
        }

        .input:focus-visible ~ .track {
            outline-color: CanvasText;
        }

        .input[aria-invalid='true']:not(:focus-visible) ~ .track {
            outline-color: CanvasText;
            outline-style: dashed;
        }

        .base.disabled,
        .base.disabled .label {
            opacity: 1;
            color: GrayText;
        }

        .base.disabled .input ~ .track {
            background: Canvas;
            box-shadow: inset 0 0 0 1px GrayText;
        }

        .base.disabled .input ~ .track .thumb {
            background: GrayText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .track,
        .thumb {
            transition: none;
        }
    }
`;
