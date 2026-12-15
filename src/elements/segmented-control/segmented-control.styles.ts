import { css } from 'lit';

/* SegmentedControl — a track of segments laid out inline, each a label around
   a visually hidden native radio. The chosen segment fills with the primary
   colour. The label, hint and error around it come from the shared form
   styles. */
export const styles = css`
    .base {
        /* The ring sits on the track, which keeps the page's colours in an
           ink card too, so it keeps the page's ring. */
        --_focus-ring: var(--focus-ring);
        --_edge: calc(var(--_base) * 0.125);
        --_inset: calc(var(--_base) * 0.5);
        display: inline-flex;
        align-self: flex-start;
        max-width: 100%;
        padding: calc(var(--_inset) - var(--_edge));
        gap: var(--space-1);
        background: var(--surface-container);
        border: var(--_edge) solid var(--outline-variant);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        font-family: var(--font-default);
    }

    .full-width {
        display: flex;
        align-self: stretch;
    }

    .invalid {
        border-color: var(--error);
    }

    /* Each segment nests in the track: its corners are the track's, less the
       inset, so a chosen segment follows the track's shape in every
       structure. The side padding is the first and last grid column, sized
       from the gap up to the full padding: a roomy row keeps it all, and a
       tight one gives it up before a label has to wrap. */
    .segment {
        position: relative;
        display: inline-grid;
        grid-template-columns:
            minmax(var(--space-2), var(--_pad)) auto auto
            minmax(var(--space-2), var(--_pad));
        align-items: center;
        justify-content: center;
        flex: 0 1 auto;
        border-start-start-radius: max(
            0px,
            calc(var(--corner-tl) - var(--_inset))
        );
        border-start-end-radius: max(0px, calc(var(--corner-tr) - var(--_inset)));
        border-end-end-radius: max(0px, calc(var(--corner-br) - var(--_inset)));
        border-end-start-radius: max(
            0px,
            calc(var(--corner-bl) - var(--_inset))
        );
        cursor: pointer;
        color: var(--on-surface-variant);
        text-align: center;
        user-select: none;
        transition:
            background var(--duration-short-2) var(--easing-standard),
            color var(--duration-short-2) var(--easing-standard);
    }

    .segment::before {
        content: '';
        grid-column: 1;
    }

    .segment::after {
        content: '';
        grid-column: 4;
    }

    .full-width .segment {
        flex: 1 1 0;
    }

    .size-small .segment {
        --_pad: var(--space-5);
        min-height: calc(var(--_base) * 3.5);
        padding-block: calc(var(--_base) * 0.25);
        font-size: calc(var(--_base) * 1.5);
    }

    .size-medium .segment {
        --_pad: var(--space-7);
        min-height: calc(var(--_base) * 4.5);
        padding-block: calc(var(--_base) * 0.5);
        font-size: calc(var(--_base) * 1.75);
    }

    .size-large .segment {
        --_pad: var(--space-9);
        min-height: calc(var(--_base) * 5.5);
        padding-block: calc(var(--_base) * 0.75);
        font-size: calc(var(--_base) * 2);
    }

    .icon {
        grid-column: 2;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-inline-end: var(--space-2);
    }

    .icon[hidden] {
        display: none;
    }

    /* The icon follows the segment's text size. */
    ::slotted(svg) {
        width: 1.15em;
        height: 1.15em;
    }

    /* A label wraps at its spaces, and hyphenates in the page's language,
       rather than push the control out of its container. */
    .segment-label {
        grid-column: 3;
        font-weight: 600;
        line-height: 1.25;
        overflow-wrap: break-word;
        hyphens: auto;
    }

    .segment:hover:not(:has(:disabled, :checked)) {
        background: var(--surface-container-high);
        color: var(--on-surface);
    }

    .segment:has(:checked) {
        background: var(--primary);
        color: var(--on-primary);
    }

    /* The library's ring, drawn as an outline, so forced colours keep it. */
    .segment:has(:focus-visible) {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .segment:has(:disabled) {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .base.disabled {
        opacity: var(--state-disabled-opacity);
    }

    /* The whole control is already dimmed: do not dim each segment again. */
    .disabled .segment:has(:disabled) {
        opacity: 1;
    }

    /* Forced colours: the chosen segment in Highlight; a disabled one in
       GrayText, at full strength, since the system colour already says it. */
    @media (forced-colors: active) {
        .base {
            border-color: CanvasText;
        }

        .segment:has(:checked) {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }

        .base .segment:has(:checked:disabled) {
            background: GrayText;
            color: Canvas;
        }

        .base.disabled,
        .segment:has(:disabled),
        .disabled .segment:has(:disabled) {
            opacity: 1;
            color: GrayText;
        }

        .base.disabled {
            border-color: GrayText;
        }

        .segment:has(:focus-visible) {
            outline-color: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .segment {
            transition: none;
        }
    }
`;
