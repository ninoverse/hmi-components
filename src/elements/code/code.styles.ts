import { css } from 'lit';

/* Code — monospace code rendering in two modes. Inline is a tinted <code>
   chip that sits within running text; block wraps a <pre><code> for
   multi-line snippets with horizontal scroll. Code reads left to right,
   isolated from the text around it, unless the host carries its own `dir`.
   Inline code is set solid, so its taller mono line never makes a line of
   text taller, and wraps open at the break, since Chromium doesn't count a
   cloned end padding when it breaks a line. The mono face comes from
   --font-mono (constants.css), which carries the same stack the legacy
   code and menu-shortcut CSS hardcode. Ported from
   src/components/styled/code.styled.css. */
export const styles = css`
    :host {
        display: inline;
    }

    :host([block]) {
        display: block;
    }

    .base {
        font-family: var(--font-mono);
        color: var(--on-surface);
        unicode-bidi: isolate;
        text-align: start;
    }

    :host(:not([dir])) .base {
        direction: ltr;
    }

    :host(:not([block])) .base {
        padding: calc(var(--_base) * 0.125) calc(var(--_base) * 0.625);
        font-size: 0.9em;
        background: var(--surface-container-high);
        border: 1px solid var(--outline-variant);
        border-radius: var(--corner-extra-small);
        line-height: 1;
        overflow-wrap: anywhere;
    }

    :host([block]) .base {
        margin: 0;
        padding: var(--space-6) var(--space-8);
        font-size: 0.9em;
        line-height: 1.5;
        background: var(--surface-container-high);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-radius: var(--corner-medium);
        overflow-x: auto;
    }

    /* A block box as wide as the longest line, so a change to the content
       resizes it and the element can tell when the block scrolls. */
    .content {
        display: block;
        inline-size: max-content;
        font-family: inherit;
    }
`;
