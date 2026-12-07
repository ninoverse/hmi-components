import { css } from 'lit';

/* RadioGroup — the radios in a column. The label, hint and error around it come
   from the shared form styles. Ported from the .radio-group rule of
   src/components/styled/radio.styled.css. */
export const styles = css`
    .base {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--space-5);
    }

    :host([orientation='horizontal']) .base {
        flex-direction: row;
        flex-wrap: wrap;
        column-gap: var(--space-8);
    }

    /* An invalid group draws its circles in the error colour, as a lone
       invalid radio does; forced colours keep the radio's own system colours. */
    @media not (forced-colors: active) {
        .base[aria-invalid='true'] > hmi-radio:not([disabled])::part(box) {
            border-color: var(--error);
        }
    }
`;
