import { css } from 'lit';

/* Link: an inline anchor in the link colour with a solid underline that
   thickens on hover, the cue that isn't colour. The host carries the colour
   and the underline's colour, thickness and offset, which the anchor inherits,
   so the host's style and class restyle the link; the host draws no line of
   its own, so forced colours keep the underline in LinkText. The underline's
   size follows the font. Only a real link (:any-link) is underlined: a
   placeholder without href is not. Inside a panel that sets them, such as an
   ink or accent card, the link takes --on-panel-link and --on-panel-variant.
   Ported from src/components/styled/link.styled.css. */
export const styles = css`
    :host {
        display: inline;
        color: var(--on-panel-link, var(--ref-primary-40));
        overflow-wrap: break-word;
        text-decoration-color: currentColor;
        text-decoration-thickness: max(1px, 0.0625em);
        text-underline-offset: 0.1875em;
    }

    :host([tone='muted']) {
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    .base {
        color: inherit;
        font: inherit;
        text-decoration: none;
    }

    .base:any-link {
        text-decoration-line: underline;
        text-decoration-color: inherit;
        text-decoration-thickness: inherit;
    }

    .base:any-link:hover {
        text-decoration-thickness: max(2px, 0.125em);
    }

    :host([underline='hover']) .base:not(:hover),
    :host([underline='none']) .base {
        text-decoration-line: none;
    }
`;
