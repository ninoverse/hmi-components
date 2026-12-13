import { css } from 'lit';

/* Kbd — a styled <kbd> element that renders one keyboard key as a small
   key cap. Uses the display font to feel tactile. Combos are composed by the
   consumer: <hmi-kbd>Ctrl</hmi-kbd> + <hmi-kbd>K</hmi-kbd>. Ported from
   src/components/styled/kbd.styled.css, with the edge in --outline, the font
   from --kbd-font, and a label that follows the text around it. */
export const styles = css`
    /* The cap is centred on the capitals of the text around it, whatever its
       font, size and line height: the base's first flex item, an empty
       ::before at its middle, gives the host its baseline, which sits half a
       cap height up, in the host's font, the text's. */
    :host {
        display: inline-flex;
        vertical-align: 0.5cap;
    }

    .base {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: calc(var(--_base) * 2.5);
        /* Below body text, the label and the block padding shrink with the
           text, 6/7 and 2/7 of its size, so a key never makes a line taller;
           from body text (--_base * 1.75) up they are the tokens'. */
        padding: min(var(--space-2), calc(2em / 7)) var(--space-3);
        /* hmi-key-symbols, from base.css, draws only the arrows and key
           symbols, which none of the theme fonts has. */
        font-family: hmi-key-symbols, var(--kbd-font, var(--font-display));
        font-size: max(min(calc(var(--_base) * 1.5), calc(6em / 7)), 0.75em);
        font-weight: 600;
        line-height: 1;
        color: var(--on-surface);
        background: var(--surface-container-high);
        border: 1px solid var(--outline);
        border-bottom-width: 2px;
        border-radius: var(--corner-extra-small);
        box-shadow: 0 1px 0 0 var(--outline);
        white-space: nowrap;
    }

    .base::before {
        content: '';
        align-self: center;
    }

    .base[hidden] {
        display: none;
    }

    /* The label is trimmed to its capitals, so the padding is even around
       them; without text-box it keeps the font's em box. */
    .keys,
    .text {
        display: block;
        text-box: trim-both cap alphabetic;
    }

    :host([size='small']) .base {
        min-width: calc(var(--_base) * 2);
        padding: min(var(--space-1), calc(1em / 7)) var(--space-2);
        font-size: max(min(calc(var(--_base) * 1.25), calc(5em / 7)), 0.625em);
    }
`;
