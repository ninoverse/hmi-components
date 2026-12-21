import { css } from 'lit';
import { resetPanelColours } from '../shared/panel.styles.js';

/* Popover — a floating panel against a trigger, in the top layer. The panel is
   positioned by PositionController (shared/positioning.ts) with fixed insets, so
   it takes no inset of its own here. The controller also writes the height its
   side has room for (--_max-height), where it grows from (--_origin) and the side
   it ended on (data-side). Its minimum width is the trigger's (--_anchor-width)
   unless `width` says otherwise (--_min-width). Holding a menu (.menu), it
   grows no wider than 40 base units, the tooltip's and the hover card's cap,
   so a long item wraps; the minimum still wins over it. The surface, the border and the
   blur come from the --panel-* tokens, so the glass and liquid materials reach
   it (R4). It scales in from the trigger and out again, `overlay` and `display`
   keeping it in the top layer while it leaves. */
export const styles = css`
    :host {
        display: contents;
    }

    /* A browser maps an \`align\` attribute on any element to \`text-align\`, and
       \`align="end"\` is ours: it would right-align the trigger and the panel's
       text through inheritance. */
    .trigger {
        display: contents;
        text-align: start;
    }

    .panel {
        /* Its own colours, not those of an ink or accent card around it. */
        ${resetPanelColours}
        position: fixed;
        box-sizing: border-box;
        margin: 0;
        min-width: var(--_min-width, var(--_anchor-width, 0px));
        max-width: calc(100vw - var(--_base) * 2);
        max-height: var(--_max-height, none);
        padding: var(--space-4);
        /* What a menu inside insets its corners by. */
        --_panel-padding: var(--space-4);
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--panel-bg);
        color: var(--on-background);
        border: calc(var(--_base) * 0.125) solid var(--panel-border);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        box-shadow: var(--elevation-3);
        -webkit-backdrop-filter: var(--panel-filter);
        backdrop-filter: var(--panel-filter);
        text-align: start;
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

    .panel.menu {
        max-width: min(calc(var(--_base) * 40), calc(100vw - var(--_base) * 2));
    }

    .panel:popover-open {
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

    @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel:popover-open {
            transition-duration: 0ms;
        }
    }
`;
