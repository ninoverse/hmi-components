import { css } from 'lit';

/* Asymmetric "leaf" corner with elevation-driven press feedback.
   Rest: elevation-1 → hover: elevation-3 → active: elevation-0 + 1px nudge.

   Each variant sets the fill, the text, the edge and the shadows as private
   custom properties, over primary's, so an unknown variant draws as primary.
   Hover is one state layer, the fill mixed with its own text colour at 8%, as
   MD3 has it, right on any surface. Ghost and link text read the panel's
   colours first, so they keep their contrast on an ink or accent card.

   The inner button fills the host, and its label wraps when the host is too
   narrow for it. The focus ring is baseStyles' outline; `.base` outranks that
   rule's radius, so focus keeps the leaf corner. In a toolbar (.tool, while
   toolCorners is set) every corner is the toolbar's even --_tool-corner,
   but a corner that meets the bar's edge (a .nest-* class, from
   toolCorners), which nests in the bar's corner, as the toolbar's
   --_tool-corner-*. */
export const styles = css`
    :host {
        --_fill: var(--primary);
        --_ink: var(--on-primary);
        --_edge: transparent;
        --_shadow: var(--elevation-1);
        --_shadow-hover: var(--elevation-3);
        display: inline-flex;
        vertical-align: middle;
        max-width: 100%;
    }

    .base {
        flex: 1 1 auto;
        min-width: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-4);
        min-height: calc(var(--_base) * 5);
        padding: calc(var(--_base) * 0.5) var(--space-8);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        border: calc(var(--_base) * 0.125) solid var(--_edge);
        background: var(--_fill);
        color: var(--_ink);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.005em;
        text-align: center;
        cursor: default;
        user-select: none;
        box-shadow: var(--_shadow);
        position: relative;
        transition:
            box-shadow var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard),
            border-color var(--duration-short-3) var(--easing-standard),
            color var(--duration-short-3) var(--easing-standard),
            text-decoration-thickness var(--duration-short-3)
                var(--easing-standard),
            transform var(--duration-short-1) var(--easing-emphasized-accelerate);
    }

    .base:not([disabled]):hover {
        background: color-mix(in oklab, var(--_fill), var(--_ink) 8%);
        box-shadow: var(--_shadow-hover);
    }

    .base:not([disabled]):active {
        box-shadow: var(--elevation-0);
        transform: translateY(calc(var(--_base) * 0.125));
        transition-duration: var(--duration-short-1);
    }

    .base[disabled] {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    ::slotted(svg) {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
        flex: none;
    }

    /* Variants */
    :host([variant='secondary']) {
        --_fill: var(--surface-container-lowest);
        --_ink: var(--on-background);
        --_edge: var(--outline-variant);
    }
    :host([variant='secondary']) .base:not([disabled]):hover {
        border-color: var(--outline);
    }

    :host([variant='ghost']) {
        --_fill: transparent;
        --_ink: var(--on-panel, var(--on-background));
        --_shadow: none;
        --_shadow-hover: none;
    }

    :host([variant='soft']) {
        --_fill: var(--primary-container);
        --_ink: var(--on-primary-container);
    }

    :host([variant='danger']) {
        --_fill: var(--error);
        --_ink: var(--on-error);
    }

    /* A link takes no box: no size's height or padding, no border, which
       forced colours would draw. Its underline is hmi-link's: solid, sized
       from the font, thicker on hover. */
    :host([variant='link']) {
        --_fill: transparent;
        --_ink: var(--on-panel-link, var(--primary));
        --_shadow: none;
        --_shadow-hover: none;
    }
    :host([variant='link']) .base {
        min-height: 0;
        padding: 0;
        border-width: 0;
        text-decoration-line: underline;
        text-decoration-color: currentColor;
        text-decoration-thickness: max(1px, 0.0625em);
        text-underline-offset: 0.1875em;
    }
    :host([variant='link']) .base:not([disabled]):hover {
        background: transparent;
        text-decoration-thickness: max(2px, 0.125em);
    }
    :host([variant='link']) .base:not([disabled]):active {
        transform: none;
    }

    /* A toggle, marked by aria-pressed: pressed, it fills with the secondary
       container in every variant but a link, so a pressed ghost tool in a
       toolbar reads at a glance. In forced colours it fills with Highlight. */
    :host([aria-pressed='true']:not([variant='link'])) {
        --_fill: var(--secondary-container);
        --_ink: var(--on-secondary-container);
        --_edge: transparent;
    }

    @media (forced-colors: active) {
        :host([aria-pressed='true']:not([variant='link'])) .base {
            forced-color-adjust: none;
            background: Highlight;
            color: HighlightText;
        }
    }

    .base.tool {
        border-start-start-radius: var(--_tool-corner, var(--corner-tl));
        border-start-end-radius: var(--_tool-corner, var(--corner-tr));
        border-end-end-radius: var(--_tool-corner, var(--corner-br));
        border-end-start-radius: var(--_tool-corner, var(--corner-bl));
    }

    .base.nest-tl {
        border-start-start-radius: var(--_tool-corner-tl, var(--corner-tl));
    }

    .base.nest-tr {
        border-start-end-radius: var(--_tool-corner-tr, var(--corner-tr));
    }

    .base.nest-br {
        border-end-end-radius: var(--_tool-corner-br, var(--corner-br));
    }

    .base.nest-bl {
        border-end-start-radius: var(--_tool-corner-bl, var(--corner-bl));
    }

    /* Sizes */
    :host([size='small']) .base {
        min-height: calc(var(--_base) * 4);
        padding-inline: var(--space-6);
        font-size: calc(var(--_base) * 1.5);
    }
    :host([size='large']) .base {
        min-height: calc(var(--_base) * 6);
        padding-inline: var(--space-10);
        font-size: calc(var(--_base) * 2);
    }
    :host([variant='link'][size]) .base {
        min-height: 0;
        padding: 0;
    }

    :host([as-icon]) .base {
        flex: none;
        width: calc(var(--_base) * 5);
        height: calc(var(--_base) * 5);
        padding: 0;
    }
    :host([as-icon][size='small']) .base {
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
    }
    :host([as-icon][size='large']) .base {
        width: calc(var(--_base) * 6);
        height: calc(var(--_base) * 6);
    }

    @media (prefers-reduced-motion: reduce) {
        .base {
            transition: none;
        }
        .base:not([disabled]):active {
            transform: none;
        }
    }
`;
