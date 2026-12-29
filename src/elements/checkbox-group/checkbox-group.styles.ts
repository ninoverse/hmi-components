import { css } from 'lit';

/* CheckboxGroup — the checkboxes in a column, as a radio group's radios, with
   a "Select all" box above them whose options sit in line with its label. The
   label, hint and error around it come from the shared form styles. */
export const styles = css`
    .base,
    .options {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--space-5);
    }

    :host([orientation='horizontal']) .options {
        flex-direction: row;
        flex-wrap: wrap;
        column-gap: var(--space-8);
    }

    /* Under "Select all", the options start where its label does: past the
       checkbox's 20px box and its gap. */
    .select-all + .options {
        padding-inline-start: calc(var(--_base) * 2.5 + var(--space-5));
    }

    /* An invalid group draws its boxes in the error colour, as a lone
       invalid checkbox does; forced colours keep the checkbox's own system
       colours. */
    @media not (forced-colors: active) {
        .base[aria-invalid='true'] hmi-checkbox:not([disabled])::part(box) {
            border-color: var(--error);
        }
    }
`;
