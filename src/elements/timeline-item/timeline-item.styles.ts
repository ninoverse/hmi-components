import { css } from 'lit';

/* Timeline item: a marker in the rail at the inline start, then a body with a
   heading, an optional time and the description. An item that isn't its
   timeline's last draws the rail's line from under its marker to just above
   the next one, and, with the timeline's divider, a hairline under its body,
   halfway down the gap to the next event. The timeline sets
   --_timeline-divider to 1 for that; it inherits to its items. The line and the
   hairline are borders, so forced colours keep them.

   Colours read the panel tokens first, so the event reads in an ink card:
   --on-panel and --on-panel-variant for the text, --on-panel-track for the line
   and the hairline, --on-panel-outline, --on-panel-fill and the status tokens
   for the markers, and --on-panel-on-fill for the glyph on them. */
export const styles = css`
    :host {
        display: block;
        --_marker: calc(var(--_base) * 2);
        --_line: var(--on-panel-track, var(--outline-variant));
        /* The marker is centred on the heading's capitals, whatever the font and
           the page's line height: the heading and the time are trimmed to their
           capitals, so the body starts at the top of the capitals, and the
           marker sits half a cap height down, less half itself. When the marker
           is taller than the capitals, the base's top padding keeps it inside
           the item. cap and lh resolve where these are used, in the base, its
           line and the marker, which all take the heading's font. */
        --_pad-top: max(0px, calc(var(--_marker) / 2 - 0.5cap));
        --_marker-top: calc(0.5cap - var(--_marker) / 2);
    }

    /* Without text-box, the marker is centred on the heading's first line. */
    @supports not (text-box: trim-start cap alphabetic) {
        :host {
            --_pad-top: 0px;
            --_marker-top: calc((1lh - var(--_marker)) / 2);
        }
    }

    .base {
        position: relative;
        display: flex;
        gap: var(--space-6);
        padding-block: var(--_pad-top) var(--space-10);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.875);
    }

    :host(:last-child) .base {
        padding-block-end: 0;
    }

    /* The rail's line, from under this marker to just above the next one. */
    :host(:not(:last-child)) .base::before {
        content: '';
        position: absolute;
        inset-inline-start: calc((var(--_marker) - var(--_base) * 0.25) / 2);
        top: calc(
            var(--_pad-top) + var(--_marker-top) + var(--_marker) + var(--_base) *
                0.25
        );
        bottom: calc(
            var(--_base) * 0.25 - var(--_pad-top) - var(--_marker-top)
        );
        border-inline-start: calc(var(--_base) * 0.25) solid var(--_line);
    }

    /* The timeline's divider: a hairline from the body to the end. */
    :host(:not(:last-child)) .base::after {
        content: '';
        position: absolute;
        inset-inline: calc(var(--_marker) + var(--space-6)) 0;
        bottom: calc(var(--space-10) / 2);
        border-block-start: calc(
                var(--_base) * 0.125 * var(--_timeline-divider, 0)
            )
            solid var(--_line);
    }

    .marker {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--_marker);
        height: var(--_marker);
        margin-top: var(--_marker-top);
        border-radius: var(--corner-full);
        background: var(--on-panel-outline, var(--outline));
        color: var(--on-panel-on-fill, var(--on-primary));
    }

    .icon {
        display: inline-flex;
    }

    .icon svg {
        width: var(--_marker);
        height: var(--_marker);
    }

    ::slotted([slot='icon']) {
        width: calc(var(--_base) * 1.25);
        height: calc(var(--_base) * 1.25);
    }

    :host([variant='primary']) .marker {
        background: var(--on-panel-fill, var(--primary));
        color: var(--on-panel-on-fill, var(--on-primary));
    }

    :host([variant='info']) .marker {
        background: var(--on-panel-fill, var(--tertiary));
        color: var(--on-panel-on-fill, var(--on-tertiary));
    }

    :host([variant='success']) .marker {
        background: var(--on-panel-success, var(--success));
        color: var(--on-panel-on-fill, var(--on-success));
    }

    :host([variant='warning']) .marker {
        background: var(--on-panel-warning, var(--warning));
        color: var(--on-panel-on-fill, var(--on-warning));
        border-radius: 0;
        clip-path: polygon(50% 0, 100% 100%, 0 100%);
    }

    :host([variant='danger']) .marker {
        background: var(--on-panel-error, var(--error));
        color: var(--on-panel-on-fill, var(--on-error));
    }

    .body {
        flex: 1;
        min-width: 0;
    }

    .head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: var(--space-2) var(--space-5);
    }

    .title,
    .time,
    .description {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    /* Both start at their capitals, so the time can't rise above the heading's
       and the body's top is the heading's cap height. */
    .title,
    .time {
        text-box: trim-start cap alphabetic;
    }

    .title {
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.875);
        font-weight: 600;
        color: var(--on-panel, var(--on-surface));
    }

    .time {
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.375);
        font-variant-numeric: tabular-nums;
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    .time[hidden],
    .description[hidden] {
        display: none;
    }

    .description {
        margin-top: var(--space-2);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        line-height: 1.4;
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    /* Forced colours paint every background as Canvas: the marker keeps its
       shape in CanvasText, its glyph cut out of it in Canvas. */
    @media (forced-colors: active) {
        .marker {
            forced-color-adjust: none;
            background: CanvasText;
            color: Canvas;
        }

        :host([variant]) .marker {
            background: CanvasText;
            color: Canvas;
        }
    }
`;
