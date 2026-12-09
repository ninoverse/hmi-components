import { css } from 'lit';

/* Textarea — the native textarea is the bordered box, `rows` lines of 1.5
   line height tall, with input's leaf corners, edge and focus ring. It fills a
   host given a height. The resize handle is vertical; `resize="auto"` grows
   the box with its text where `field-sizing` exists, never below `rows`
   lines (`--_rows`, set by the element). The label, hint and error around it
   come from the shared form styles. Ported from
   src/components/styled/textarea.styled.css. */
export const styles = css`
    .control {
        display: block;
        flex: 1;
        width: 100%;
        min-height: calc(
            1lh * var(--_rows, 3) + var(--space-5) * 2 + var(--_base) * 0.25
        );
        padding: var(--space-5) var(--space-6);
        background: var(--surface-container-lowest);
        border: calc(var(--_base) * 0.125) solid var(--on-panel-outline, var(--outline));
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        line-height: 1.5;
        color: var(--on-background);
        outline: none;
        resize: vertical;
        transition:
            border-color var(--duration-short-3) var(--easing-standard),
            outline-color var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard);
    }

    :host([resize='none']) .control {
        resize: none;
    }

    @supports (field-sizing: content) {
        :host([resize='auto']) .control {
            resize: none;
            field-sizing: content;
        }
    }

    .control::placeholder {
        color: var(--ref-neutral-60);
    }

    /* Read-only and disabled fields don't react to the pointer. */
    .control:hover:not(:disabled, .readonly) {
        border-color: var(--on-surface);
    }

    /* The library's ring, an outline, so forced colours keep it. */
    .control:focus-visible {
        border-color: var(--primary);
        outline: calc(var(--_base) * 0.25) solid var(--ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    .invalid,
    .invalid:hover:not(:disabled, .readonly) {
        border-color: var(--error);
    }

    .invalid:focus-visible {
        border-color: var(--error);
        outline-color: color-mix(in oklab, var(--error) 50%, transparent);
    }

    /* Read-only: muted, so it doesn't invite an edit. */
    .readonly {
        background: var(--surface-container);
    }

    .control:disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    @media (prefers-reduced-motion: reduce) {
        .control {
            transition: none;
        }
    }
`;
