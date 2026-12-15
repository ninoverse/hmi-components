import { css } from 'lit';

/* ScrollArea: the host is the scroll container, so a height, a flex or grid
   track, padding and the native scroll API all apply to it. It scrolls
   vertically unless `orientation` says otherwise, an unknown value included.
   `maxHeight` arrives as --_max-height, which .base resets so an area inside
   doesn't inherit it. The thumb is --outline in both scrollbar paths: the
   standard scrollbar-* properties, and ::-webkit-scrollbar for browsers
   without them. scrollbar-color inherits, so .base resets it, and the
   content's own scrollers keep theirs. */
export const styles = css`
    :host {
        display: block;
        overflow-x: hidden;
        overflow-y: auto;
        max-height: var(--_max-height, none);
        scrollbar-width: thin;
        scrollbar-color: var(--outline) transparent;
    }

    :host([orientation='horizontal']) {
        overflow-x: auto;
        overflow-y: hidden;
    }

    :host([orientation='both']) {
        overflow: auto;
    }

    /* baseStyles' ring reaches only the shadow tree. Inset, so a scrolling
       ancestor doesn't clip it and the host's corners stay square. */
    :host(:focus-visible) {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * -0.25);
    }

    .base {
        --_max-height: initial;
        scrollbar-color: auto;
    }

    :host::-webkit-scrollbar {
        width: var(--_base);
        height: var(--_base);
    }

    :host::-webkit-scrollbar-track {
        background-color: transparent;
    }

    :host::-webkit-scrollbar-thumb {
        background-color: var(--outline);
        border: calc(var(--_base) * 0.25) solid transparent;
        background-clip: padding-box;
        border-radius: var(--corner-full);
    }
`;
