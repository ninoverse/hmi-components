import { css } from 'lit';

/* Accordion item: one section, a divider under it and one over the first. The
   panel's height animates with grid-template-rows 0fr → 1fr, so it reaches its
   content's natural height without measuring it; the closed panel is
   `hidden="until-found"` only once it has finished shrinking. In an ink or
   accent card the text takes the card's --on-panel* tokens. */
export const styles = css`
    :host {
        display: block;
        border-bottom: calc(var(--_base) * 0.125) solid var(--outline-variant);
    }

    :host(:first-child) {
        border-top: calc(var(--_base) * 0.125) solid var(--outline-variant);
    }

    .heading {
        margin: 0;
        font: inherit;
    }

    .trigger {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-8);
        margin: 0;
        padding: var(--space-9) var(--space-2);
        background: transparent;
        border: 0;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 2);
        font-weight: 600;
        letter-spacing: -0.005em;
        color: var(--on-panel, var(--on-surface));
        text-align: start;
        cursor: default;
        transition: color var(--duration-short-3) var(--easing-standard);
    }

    .trigger:hover {
        color: var(--on-panel-link, var(--primary));
    }

    /* The shared ring, drawn inside the row so a card or a scroll area
       doesn't cut it off. */
    .trigger:focus-visible {
        outline-offset: calc(var(--_base) * -0.25);
    }

    .trigger:disabled {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    .trigger:disabled:hover {
        color: var(--on-panel, var(--on-surface));
    }

    .title {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .chevron {
        display: inline-flex;
        flex: none;
        color: var(--on-panel-variant, var(--on-surface-variant));
        transition:
            transform var(--duration-medium-1) var(--easing-spring),
            color var(--duration-short-3) var(--easing-standard);
    }

    .chevron svg {
        width: calc(var(--_base) * 2.25);
        height: calc(var(--_base) * 2.25);
    }

    :host([open]) .chevron {
        transform: rotate(180deg);
        color: var(--on-panel-link, var(--primary));
    }

    .panel {
        display: grid;
        grid-template-rows: 0fr;
        transition: grid-template-rows var(--duration-medium-1)
            var(--easing-standard);
    }

    :host([open]) .panel {
        grid-template-rows: 1fr;
    }

    .panel-inner {
        min-height: 0;
        overflow: hidden;
    }

    .body {
        padding: 0 var(--space-2) var(--space-9);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        line-height: 1.5;
        color: var(--on-panel-variant, var(--on-surface-variant));
        overflow-wrap: anywhere;
    }

    @media (forced-colors: active) {
        .trigger:disabled {
            opacity: 1;
            color: GrayText;
        }

        .chevron,
        :host([open]) .chevron {
            color: inherit;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .trigger,
        .panel,
        .chevron {
            transition-duration: 0ms;
        }
    }
`;
