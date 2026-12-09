import { css } from 'lit';

/* Carousel: a native scroller that snaps to one full-width slide at a time,
   with a row of controls under it. The row comes first in the markup, so it
   comes first in the Tab order, and the grid draws it under the slides. The
   scroller paints nothing: slides bring their own background and take the
   page's or the card's text colour. The controls read the panel tokens, so
   they follow an ink or accent card.

   The look comes from the host's reflected axes: `variant` styles the
   buttons, `indicator` the marks, `placement` lays out the row, `surface`
   holds it, `arrows` and `peek` switch parts on. */
export const styles = css`
    :host {
        display: block;
    }

    .base {
        --_ink: var(--on-panel, var(--on-surface));
        --_quiet: var(--on-panel-variant, var(--on-surface-variant));
        --_line: var(--on-panel-outline, var(--outline-variant));
        --_mark: var(--on-panel-outline, var(--outline));
        --_fill: var(--on-panel-fill, var(--primary));
        --_on-fill: var(--on-panel-on-fill, var(--on-primary));
        --_tonal: var(--on-panel-track, var(--secondary-container));
        --_on-tonal: var(--on-panel, var(--on-secondary-container));
        --_holder: var(--on-panel-track, var(--surface-container-high));
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas: 'view' 'ctl';
        gap: var(--space-4) var(--space-2);
        color: var(--_ink);
    }

    .base.sides {
        grid-template-columns: auto minmax(0, 1fr) auto;
        grid-template-areas: 'prev view next' '. ctl .';
        align-items: center;
    }

    .viewport {
        grid-area: view;
        display: flex;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        border-radius: var(--corner-large);
    }

    .viewport::-webkit-scrollbar {
        display: none;
    }

    ::slotted(:not(hmi-carousel-item)) {
        display: none;
    }

    /* Peek: each slide takes most of the row and snaps to its middle, so
       its neighbours show, dimmed, either side. */
    :host([peek]) .viewport {
        gap: var(--space-2);
    }

    :host([peek]) ::slotted(hmi-carousel-item) {
        flex-basis: 78%;
        scroll-snap-align: center;
        transition: opacity var(--duration-short-2) var(--easing-standard);
    }

    :host([peek]) ::slotted(hmi-carousel-item[inert]) {
        opacity: 0.55;
        cursor: pointer;
    }

    .controls {
        grid-area: ctl;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-2);
        min-width: 0;
    }

    .side.prev {
        grid-area: prev;
    }

    .side.next {
        grid-area: next;
    }

    /* Placement: the indicator takes the room left, centred between the
       arrows at the edges, or first with the arrows at the end. */
    :host([placement='edges']:not([variant='inline'])) .indicator,
    :host([placement='end']:not([variant='inline'])) .indicator,
    :host([surface='bar']) .indicator {
        flex: 1;
    }

    :host([placement='edges']:not([variant='inline'])) .indicator {
        justify-content: center;
    }

    :host([placement='end']:not([variant='inline'])) .indicator,
    :host([surface='bar']) .indicator {
        justify-content: flex-start;
    }

    /* Surface: one capsule around the row, or a bar across it. */
    :host([surface='pill']) .controls {
        max-width: 100%;
        padding: calc(var(--_base) * 0.5);
        border-radius: var(--corner-full);
        background: var(--_holder);
    }

    /* Beside the indicator, the capsule only wraps the controls. */
    :host([surface='pill'][placement='center']) .controls,
    :host([surface='pill'][variant='inline']) .controls {
        justify-self: center;
    }

    :host([surface='bar']) .controls {
        justify-content: flex-start;
        padding: calc(var(--_base) * 0.5) calc(var(--_base) * 0.5)
            calc(var(--_base) * 0.5) calc(var(--_base) * 1.75);
        border-radius: var(--corner-large);
        background: var(--_holder);
    }

    .caption {
        display: block;
        flex: none;
        max-width: 50%;
        overflow: hidden;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* Buttons: the arrows and the rotation button. */
    .btn {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin: 0;
        padding: 0;
        background: transparent;
        color: var(--_ink);
        border: calc(var(--_base) * 0.125) solid transparent;
        border-radius: var(--corner-full);
        cursor: pointer;
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .btn:hover:not(:disabled) {
        background: color-mix(in srgb, currentColor 8%, transparent);
    }

    .btn svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    .rotation svg {
        width: calc(var(--_base) * 1.75);
        height: calc(var(--_base) * 1.75);
    }

    .arrow:disabled {
        opacity: 0.38;
        cursor: default;
    }

    /* The chevrons point the way the row runs. */
    :host(:dir(rtl)) .arrow svg {
        transform: scaleX(-1);
    }

    :host([variant='ring']) .btn {
        width: calc(var(--_base) * 5);
        height: calc(var(--_base) * 5);
        border-color: var(--_line);
    }

    :host([variant='ring']) .arrow svg {
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
    }

    :host([variant='tonal']) .btn {
        background: var(--_tonal);
        color: var(--_on-tonal);
    }

    :host([variant='tonal']) .btn:hover:not(:disabled) {
        background: color-mix(in srgb, var(--_on-tonal) 12%, var(--_tonal));
    }

    /* Split: both arrows in one outlined pill. A button outside it, the
       rotation button or an arrow at the sides, is outlined alone. */
    .pair {
        display: inline-flex;
        flex: none;
    }

    .pair .btn {
        width: calc(var(--_base) * 4.5);
        height: calc(var(--_base) * 3.5);
        border-color: var(--_line);
        border-radius: 0;
    }

    .pair .prev {
        border-start-start-radius: var(--corner-full);
        border-end-start-radius: var(--corner-full);
    }

    .pair .next {
        margin-inline-start: calc(var(--_base) * -0.125);
        border-start-end-radius: var(--corner-full);
        border-end-end-radius: var(--corner-full);
    }

    :host([variant='split']) .rotation,
    :host([variant='split']) .side {
        border-color: var(--_line);
    }

    /* Inline: the current mark grows into a capsule that holds the arrows. */
    .capsule {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        min-width: calc(var(--_base) * 3);
        height: calc(var(--_base) * 3.25);
        margin: 0 calc(var(--_base) * 0.5);
        padding: 0 calc(var(--_base) * 0.25);
        background: var(--_fill);
        color: var(--_on-fill);
        border: calc(var(--_base) * 0.125) solid transparent;
        border-radius: var(--corner-full);
    }

    .capsule .btn {
        width: calc(var(--_base) * 3);
        height: calc(var(--_base) * 3);
        color: inherit;
        border: 0;
    }

    .capsule .btn svg {
        width: calc(var(--_base) * 1.625);
        height: calc(var(--_base) * 1.625);
    }

    .capsule .btn:hover:not(:disabled) {
        background: color-mix(in srgb, currentColor 16%, transparent);
    }

    .capsule .mark,
    .capsule .mark[aria-current='true'] {
        color: inherit;
        cursor: default;
    }

    .capsule .mark.dots,
    .capsule .mark.segments {
        min-width: 0;
        width: 0;
        overflow: hidden;
    }

    .capsule .mark::before {
        display: none;
    }

    .capsule .counter {
        color: inherit;
        font-weight: 700;
    }

    .segments .capsule {
        flex: 1.6;
        justify-content: space-between;
        margin: 0;
    }

    /* Indicators. */
    .indicator {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        min-width: 0;
    }

    .indicator.segments,
    .indicator.scrubber {
        flex: 1;
        min-width: calc(var(--_base) * 12);
    }

    /* A mark is a 24px target around what it draws. */
    .mark {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        min-width: calc(var(--_base) * 3);
        height: calc(var(--_base) * 3);
        margin: 0;
        padding: 0;
        background: none;
        color: var(--_quiet);
        border: 0;
        border-radius: var(--corner-full);
        font: inherit;
        cursor: pointer;
    }

    .mark:hover {
        color: var(--_ink);
    }

    .mark.dots::before,
    .mark.segments::before {
        content: '';
        display: block;
        width: calc(var(--_base) * 1.25);
        height: calc(var(--_base) * 1.25);
        border-radius: var(--corner-full);
        background: var(--_mark);
        transition:
            background var(--duration-short-2) var(--easing-standard),
            width var(--duration-short-2) var(--easing-standard);
    }

    .mark.dots[aria-current='true']::before {
        width: calc(var(--_base) * 3);
        background: var(--_fill);
    }

    .indicator.segments {
        flex-wrap: nowrap;
        gap: calc(var(--_base) * 0.5);
    }

    .mark.segments {
        flex: 1;
        min-width: calc(var(--_base) * 1.5);
    }

    .mark.segments::before {
        width: 100%;
        height: calc(var(--_base) * 0.5);
    }

    .mark.segments[aria-current='true']::before {
        background: var(--_fill);
    }

    .indicator.numbers {
        gap: calc(var(--_base) * 0.5);
        align-items: baseline;
    }

    .mark.numbers {
        padding: 0 calc(var(--_base) * 0.5);
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 1.75);
        font-variant-numeric: tabular-nums;
    }

    .mark.numbers[aria-current='true'] {
        color: var(--_ink);
        font-size: calc(var(--_base) * 2.5);
        font-weight: 700;
    }

    .capsule .mark.numbers[aria-current='true'] {
        color: inherit;
        font-size: calc(var(--_base) * 1.75);
    }

    .indicator.labels {
        gap: 0 calc(var(--_base) * 1.5);
    }

    .mark.labels {
        height: auto;
        min-height: calc(var(--_base) * 3);
        padding: 0;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
        font-weight: 500;
        border-radius: var(--corner-extra-small);
        box-shadow: inset 0 calc(var(--_base) * -0.25) 0 transparent;
    }

    .mark.labels[aria-current='true'] {
        color: var(--_ink);
        box-shadow: inset 0 calc(var(--_base) * -0.25) 0 var(--_fill);
    }

    .capsule .mark.labels[aria-current='true'] {
        padding: 0 calc(var(--_base) * 0.25);
        color: inherit;
        box-shadow: none;
    }

    .counter {
        min-width: calc(var(--_base) * 5.5);
        padding: 0 calc(var(--_base) * 0.5);
        color: var(--_quiet);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        text-align: center;
        white-space: nowrap;
    }

    /* Scrubber: a slider whose thumb is one slide's share of the track, at
       least wide enough to grab. */
    .indicator.scrubber {
        --_w: max(
            calc(100% / var(--_count)),
            calc(var(--_base) * 3)
        );
        --_left: calc(
            (100% - var(--_w)) * var(--_at) / max(var(--_count) - 1, 1)
        );
        position: relative;
        display: flex;
    }

    .track {
        position: relative;
        display: block;
        flex: 1;
        height: calc(var(--_base) * 3);
        border-radius: var(--corner-full);
        cursor: pointer;
        touch-action: none;
    }

    .track::before {
        content: '';
        position: absolute;
        inset-inline: 0;
        top: calc(50% - var(--_base) * 0.25);
        height: calc(var(--_base) * 0.5);
        border-radius: var(--corner-full);
        background: var(--_mark);
    }

    .thumb {
        position: absolute;
        display: block;
        inset-inline-start: var(--_left);
        top: calc(50% - var(--_base) * 0.625);
        width: var(--_w);
        height: calc(var(--_base) * 1.25);
        border-radius: var(--corner-full);
        background: var(--_fill);
        transition: inset-inline-start var(--duration-short-2)
            var(--easing-standard);
    }

    :host([variant='inline']) .indicator.scrubber {
        --_w: max(calc(100% / var(--_count)), calc(var(--_base) * 7));
    }

    /* The capsule lies on the thumb; pressing between its arrows still
       reaches the track, so the thumb can be dragged by it. */
    .capsule.on-thumb {
        position: absolute;
        inset-inline-start: var(--_left);
        top: calc(50% - var(--_base) * 1.625);
        width: var(--_w);
        margin: 0;
        justify-content: space-between;
        pointer-events: none;
        transition: inset-inline-start var(--duration-short-2)
            var(--easing-standard);
    }

    .capsule.on-thumb .btn {
        pointer-events: auto;
    }

    /* arrows="pointer": touch screens get no arrows, since people swipe. */
    @media not (any-pointer: fine) {
        :host([arrows='pointer']) .arrow,
        :host([arrows='pointer']) .pair {
            display: none;
        }
    }

    @media (forced-colors: active) {
        .mark.dots::before,
        .mark.segments::before,
        .track::before {
            forced-color-adjust: none;
            background: ButtonText;
        }

        .mark.dots[aria-current='true']::before,
        .mark.segments[aria-current='true']::before,
        .thumb {
            forced-color-adjust: none;
            background: Highlight;
        }

        .mark.numbers[aria-current='true'],
        .mark.labels[aria-current='true'] {
            color: Highlight;
        }

        .capsule {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }

        .arrow:disabled {
            color: GrayText;
            border-color: GrayText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .btn,
        .mark::before,
        .thumb,
        .capsule.on-thumb,
        :host([peek]) ::slotted(hmi-carousel-item) {
            transition: none;
        }
    }
`;
