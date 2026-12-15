import { css } from 'lit';

/* Tabs: the strip of hmi-tab tabs, then the panels. Two variants:
   - pill (default): the tabs sit in a sunken track, which hugs them unless
     full-width, and the indicator is a raised pill with an edge in
     --outline, so the chosen tab stands out at 3:1 or more in light and dark;
   - underline: the tabs sit on a baseline in --outline across the whole
     host, and the indicator is a bar in --primary on it.
   The strip is a scroll container: tabs stay on one line and scroll in it,
   its scrollbar hidden, and a mask fades an edge where more tabs are. The
   indicator is inside it, so it scrolls with the tabs; the element places
   it in the strip's layout pixels. Vertical, the strip is a column beside
   the panels, and the underline runs along its start edge.

   Colours read the panel tokens first, so the tabs read in an ink card:
   --on-panel-track for the track, --on-panel-fill for the pill, and
   --on-panel-outline for its edge and the baseline. In forced colours the
   pill's edge and the bar are Highlight, and the baseline CanvasText. */
export const styles = css`
    :host {
        display: block;
        position: relative;
        min-width: 0;
    }

    .base {
        display: flex;
        flex-direction: column;
        gap: var(--space-8);
        min-width: 0;
    }

    :host([orientation='vertical']) .base {
        flex-direction: row;
        align-items: flex-start;
    }

    .nav {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .panels {
        min-width: 0;
    }

    .panels[hidden] {
        display: none;
    }

    :host([orientation='vertical']) .panels {
        flex: 1 1 0;
    }

    .list {
        --_fs: 0px;
        --_fe: 0px;
        --_fade: to right;
        position: relative;
        display: flex;
        gap: var(--space-1);
        box-sizing: border-box;
        width: fit-content;
        max-width: 100%;
        min-width: 0;
        padding: var(--space-2);
        /* An indicator at an end of the strip sits a padding in from its
           corner, so its corner is the strip's less that padding: the gap
           between them stays even round the curve. Never below a tab's own
           small radius. The tabs read these too, for their focus ring. */
        --_tabs-corner-tl: max(
            var(--corner-extra-small),
            calc(var(--corner-tl) - var(--space-2))
        );
        --_tabs-corner-tr: max(
            var(--corner-extra-small),
            calc(var(--corner-tr) - var(--space-2))
        );
        --_tabs-corner-br: max(
            var(--corner-extra-small),
            calc(var(--corner-br) - var(--space-2))
        );
        --_tabs-corner-bl: max(
            var(--corner-extra-small),
            calc(var(--corner-bl) - var(--space-2))
        );
        background: var(--on-panel-track, var(--surface-container));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        overflow: auto;
        overscroll-behavior: contain;
        scrollbar-width: none;
    }

    .list::-webkit-scrollbar {
        display: none;
    }

    :host(:dir(rtl)) .list {
        --_fade: to left;
    }

    .list[data-fade] {
        mask-image: linear-gradient(
            var(--_fade),
            transparent,
            #000 var(--_fs),
            #000 calc(100% - var(--_fe)),
            transparent
        );
    }

    .list[data-fade~='start'] {
        --_fs: var(--space-13);
    }

    .list[data-fade~='end'] {
        --_fe: var(--space-13);
    }

    :host([orientation='vertical']) .list {
        --_fade: to bottom;
        flex-direction: column;
        flex: none;
        max-width: none;
    }

    :host([full-width]:not([orientation='vertical'])) .list {
        width: 100%;
    }

    ::slotted(hmi-tab) {
        position: relative;
        z-index: 1;
        flex: none;
    }

    /* Equal shares, but never narrower than a tab's label: past that, the
       strip scrolls. */
    :host([full-width]:not([orientation='vertical'])) ::slotted(hmi-tab) {
        flex: 1 1 0;
        min-width: max-content;
    }

    /* A panel belongs in the panel slot. */
    .list ::slotted(:not(hmi-tab)) {
        display: none;
    }

    .indicator {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 0;
        box-sizing: border-box;
        width: 0;
        height: 0;
        opacity: 0;
        pointer-events: none;
        background: var(--on-panel-fill, var(--surface-container-lowest));
        border: calc(var(--_base) * 0.125) solid
            var(--on-panel-outline, var(--outline));
        border-radius: var(--corner-extra-small);
        box-shadow: var(--elevation-1);
    }

    /* Placed once without a transition, then it slides. */
    .indicator[data-ready] {
        transition:
            transform var(--duration-medium-1) var(--easing-spring),
            width var(--duration-medium-1) var(--easing-spring),
            height var(--duration-medium-1) var(--easing-spring),
            opacity var(--duration-short-3) var(--easing-standard),
            border-radius var(--duration-short-3) var(--easing-standard);
    }

    /* The outer corners follow the strip's, a padding in, so the indicator on
       the first or last tab fits its corner. A middle tab keeps the small radius. */
    :host(:not([variant='underline'])) .indicator[data-edge='start'] {
        border-start-start-radius: var(--_tabs-corner-tl);
        border-end-start-radius: var(--_tabs-corner-bl);
    }

    :host(:not([variant='underline'])) .indicator[data-edge='end'] {
        border-start-end-radius: var(--_tabs-corner-tr);
        border-end-end-radius: var(--_tabs-corner-br);
    }

    :host(:not([variant='underline'])) .indicator[data-edge='both'] {
        border-start-start-radius: var(--_tabs-corner-tl);
        border-start-end-radius: var(--_tabs-corner-tr);
        border-end-end-radius: var(--_tabs-corner-br);
        border-end-start-radius: var(--_tabs-corner-bl);
    }

    /* Vertical, the first tab is at the top: its corners are the strip's top
       ones, the last tab's its bottom ones. */
    :host([orientation='vertical']:not([variant='underline']))
        .indicator[data-edge='start'] {
        border-radius: var(--corner-extra-small);
        border-start-start-radius: var(--_tabs-corner-tl);
        border-start-end-radius: var(--_tabs-corner-tr);
    }

    :host([orientation='vertical']:not([variant='underline']))
        .indicator[data-edge='end'] {
        border-radius: var(--corner-extra-small);
        border-end-start-radius: var(--_tabs-corner-bl);
        border-end-end-radius: var(--_tabs-corner-br);
    }

    :host([variant='underline']) .list {
        width: auto;
        padding: 0;
        gap: var(--space-2);
        background: none;
        border-radius: 0;
        border-bottom: calc(var(--_base) * 0.125) solid
            var(--on-panel-outline, var(--outline));
    }

    :host([variant='underline'][orientation='vertical']) .list {
        border-bottom: 0;
        border-inline-start: calc(var(--_base) * 0.125) solid
            var(--on-panel-outline, var(--outline));
    }

    :host([variant='underline']) .indicator {
        top: auto;
        bottom: 0;
        height: 0;
        background: none;
        border: 0;
        border-bottom: calc(var(--_base) * 0.25) solid
            var(--on-panel-link, var(--primary));
        border-radius: 0;
        box-shadow: none;
    }

    :host([variant='underline'][orientation='vertical']) .indicator {
        top: 0;
        bottom: auto;
        left: auto;
        inset-inline-start: 0;
        width: 0;
        border-bottom: 0;
        border-inline-start: calc(var(--_base) * 0.25) solid
            var(--on-panel-link, var(--primary));
    }

    @media (prefers-reduced-motion: reduce) {
        .indicator[data-ready] {
            transition: none;
        }
    }

    @media (forced-colors: active) {
        .indicator,
        :host([variant='underline']) .indicator {
            border-color: Highlight;
        }

        :host([variant='underline']) .list {
            border-color: CanvasText;
        }
    }
`;
