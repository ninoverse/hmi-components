import { css } from 'lit';

/* FileUpload — a dashed drop zone backed by a hidden file input, with the list
   of selected files below it. The label above and the error below come from
   the shared form styles. Ported from
   src/components/styled/fileUpload.styled.css. */
export const styles = css`
    .base {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
        width: 100%;
    }

    /* The zone holds the button and the hint beside it, not inside it, so
       the hint describes the button without being read into its name. */
    .zone {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-3);
        padding: var(--space-12) var(--space-8);
        background: var(--surface-container);
        border: calc(var(--_base) * 0.25) dashed var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        color: var(--on-surface);
        text-align: center;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    .control {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-3);
        padding: 0;
        background: none;
        border: 0;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }

    /* The button reaches over the whole zone, hint included, so a click
       anywhere on it opens the chooser. */
    .control::after {
        content: '';
        position: absolute;
        inset: 0;
    }

    /* The ring goes round the zone, not round the prompt. */
    .control:focus-visible {
        outline: none;
    }

    .zone:has(.control:focus-visible) {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    /* No more specific than the drag and invalid states below, which win. */
    :where(.base:not(.disabled)) .zone:hover {
        border-color: var(--primary);
        background: var(--surface-container-high);
    }

    /* A solid edge as well as the colours, so forced colours show it too. */
    .drag-over .zone {
        border-style: solid;
        border-color: var(--primary);
        background: var(--primary-container);
        color: var(--on-primary-container);
    }

    .invalid .zone {
        border-color: var(--error);
    }

    /* What can't be used is muted. A disabled field's hint and files stay
       readable, as information about the form, as other fields' hints do. */
    .control:disabled,
    .disabled .file-icon,
    .remove:disabled {
        opacity: var(--state-disabled-opacity);
    }

    .disabled .zone {
        border-color: var(--outline-variant);
    }

    .control:disabled {
        cursor: not-allowed;
    }

    /* Inside the zone, on its own surface rather than the page's. */
    .zone .hint {
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
        color: var(--on-surface-variant);
    }

    .icon {
        display: inline-flex;
        color: var(--primary);
    }

    .icon svg {
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
    }

    .prompt {
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.875);
        font-weight: 600;
        color: var(--on-surface);
    }

    .list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
    }

    .item {
        display: flex;
        align-items: center;
        gap: var(--space-4);
        padding: var(--space-4) var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--outline-variant);
        border-radius: var(--corner-extra-small);
        font-family: var(--font-default);
        color: var(--on-surface);
    }

    .file-icon {
        display: inline-flex;
        color: var(--on-surface-variant);
        flex-shrink: 0;
    }

    .file-icon svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    /* The whole name shows: it is what the user checks before sending. */
    .file-name {
        flex: 1;
        min-width: 0;
        font-size: calc(var(--_base) * 1.625);
        font-weight: 500;
        overflow-wrap: anywhere;
    }

    .size {
        unicode-bidi: plaintext;
        font-size: calc(var(--_base) * 1.5);
        color: var(--on-surface-variant);
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
    }

    .remove {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        margin-block: calc(var(--_base) * -0.75);
        margin-inline-end: calc(var(--_base) * -1);
        padding: 0;
        flex-shrink: 0;
        background: transparent;
        border: 0;
        border-radius: 50%;
        cursor: pointer;
        color: var(--on-surface-variant);
        transition: background var(--duration-short-2) var(--easing-standard);
    }

    .remove:hover:not(:disabled) {
        background: var(--surface-container-high);
        color: var(--error);
    }

    .remove:disabled {
        cursor: not-allowed;
    }

    .remove svg {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
    }

    @media (forced-colors: active) {
        .drag-over .zone {
            border-color: Highlight;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .zone,
        .remove {
            transition: none;
        }
    }
`;
