import { css } from 'lit';

/* A step: its indicator, its title and description, and the line to the next
   step. Under it (horizontal), the step is a column, centred, and the line
   runs from its indicator to the next one's, half a column on each side; it
   relies on the stepper's columns sharing the row equally. Beside it
   (:state(vertical)), the indicator sits on the start side, centred on the
   title's first line, and the line hangs from it to the bottom of the step,
   padding included, where the next indicator starts. Insets are logical, so
   both layouts mirror in right to left.

   Colours read the panel tokens first, so a step reads in an ink card:
   --on-panel and --on-panel-variant for text, --on-panel-fill and
   --on-panel-on-fill for the active indicator, --on-panel-link for a
   completed step's check, --on-panel-track and --on-panel-outline for an
   upcoming one and the empty line. The line is a border, so forced colours
   keep it: solid where filled, dashed where not. The focus ring is the
   shared outline from baseStyles. */
export const styles = css`
    :host {
        display: block;
        position: relative;
        min-width: 0;
        font-family: var(--font-default);
        text-align: center;
    }

    :host(:state(vertical)) {
        text-align: start;
    }

    /* Under its line: a centred column, each line of text clear of the
       neighbours' by --space-6. */
    .base {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(var(--_base) * 0.125);
    }

    /* Beside its line: the indicator on the start side, out of the flow, so
       the description follows the title closely; the step is at least as
       tall as the indicator. */
    :host(:state(vertical)) .base {
        display: block;
        min-height: calc(var(--_base) * 4);
    }

    .control {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-2);
        max-width: calc(100% - var(--space-6));
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--on-panel-variant, var(--on-surface-variant));
        font: inherit;
        text-align: inherit;
        text-decoration: none;
    }

    :host(:state(vertical)) .control {
        display: block;
        position: relative;
        max-width: none;
        padding-top: calc(var(--_base) * 0.75);
        padding-inline-start: calc(var(--_base) * 4 + var(--space-4));
    }

    a.control,
    button.control {
        cursor: pointer;
    }

    .indicator {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: calc(var(--_base) * 4);
        height: calc(var(--_base) * 4);
        border-radius: 50%;
        border: calc(var(--_base) * 0.125) solid
            var(--on-panel-outline, var(--outline-variant));
        background: var(--on-panel-track, var(--surface-container-high));
        color: var(--on-panel-variant, var(--on-surface-variant));
        font-family: var(--font-display);
        font-size: calc(var(--_base) * 1.875);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        transition:
            background var(--duration-short-3) var(--easing-standard),
            border-color var(--duration-short-3) var(--easing-standard),
            color var(--duration-short-3) var(--easing-standard);
    }

    .indicator svg {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
    }

    [data-status='active'] .indicator {
        background: var(--on-panel-fill, var(--primary));
        border-color: var(--on-panel-fill, var(--primary));
        color: var(--on-panel-on-fill, var(--on-primary));
    }

    [data-status='completed'] .indicator {
        color: var(--on-panel-link, var(--primary));
        border-color: currentColor;
        background: color-mix(in srgb, currentColor 14%, transparent);
    }

    .label {
        min-width: 0;
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        line-height: calc(var(--_base) * 2.5);
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    [data-status='completed'] .label,
    [data-status='active'] .label {
        color: var(--on-panel, var(--on-surface));
    }

    [data-status='active'] .label {
        font-weight: 700;
    }

    a.control:hover .label,
    button.control:hover .label {
        color: var(--on-panel-link, var(--primary));
    }

    /* The title's first line centres on the indicator. */
    :host(:state(vertical)) .indicator {
        position: absolute;
        top: 0;
        inset-inline-start: 0;
    }

    :host(:state(vertical)) .label {
        display: block;
    }

    .description {
        max-width: calc(100% - var(--space-6));
        font-size: calc(var(--_base) * 1.5);
        line-height: calc(var(--_base) * 2);
        color: var(--on-panel-variant, var(--on-surface-variant));
    }

    :host(:state(vertical)) .description {
        display: block;
        max-width: none;
        margin-top: calc(var(--_base) * 0.125);
        padding-inline-start: calc(var(--_base) * 4 + var(--space-4));
    }

    .description[hidden] {
        display: none;
    }

    /* Beside its line a step has the row's width, so any word wraps; under it,
       a word wider than its column makes the stepper fold instead. */
    :host(:state(vertical)) .label,
    :host(:state(vertical)) .description {
        overflow-wrap: anywhere;
    }

    .connector {
        position: absolute;
        pointer-events: none;
        border: 0 solid var(--on-panel-outline, var(--outline));
        transition: border-color var(--duration-medium-2)
            var(--easing-standard);
    }

    .connector.filled {
        border-color: var(--on-panel-fill, var(--primary));
    }

    :host(:not(:state(vertical))) .connector {
        top: calc(var(--_base) * 1.9375);
        inset-inline-start: calc(50% + var(--_base) * 2);
        inset-inline-end: calc(-50% + var(--_base) * 2);
        border-top-width: calc(var(--_base) * 0.125);
    }

    :host(:state(vertical)) .connector {
        top: calc(var(--_base) * 4);
        bottom: 0;
        inset-inline-start: calc(var(--_base) * 1.9375);
        border-inline-start-width: calc(var(--_base) * 0.125);
    }

    /* The stepper's variants. halo and ring draw outside the circle, with
       box-shadow, so the layout never moves; ring's gap is a transparent
       border, which shows whatever is under the step, a card included. */
    [data-variant='halo'][data-status='active'] .indicator {
        box-shadow: 0 0 0 calc(var(--_base) * 0.5)
            color-mix(
                in srgb,
                var(--on-panel-fill, var(--primary)) 24%,
                transparent
            );
    }

    [data-variant='ring'][data-status='active'] .indicator {
        border: calc(var(--_base) * 0.25) solid transparent;
        background-clip: padding-box;
        box-shadow: 0 0 0 calc(var(--_base) * 0.25)
            var(--on-panel-fill, var(--primary));
    }

    [data-variant='done-filled'][data-status='completed'] .indicator {
        background: var(--on-panel-fill, var(--primary));
        border-color: var(--on-panel-fill, var(--primary));
        color: var(--on-panel-on-fill, var(--on-primary));
    }

    [data-variant='done-filled'][data-status='active'] .indicator {
        background: transparent;
        border-width: calc(var(--_base) * 0.25);
        color: var(--on-panel-fill, var(--primary));
    }

    [data-variant='plain'] .indicator {
        background: transparent;
        border-color: transparent;
    }

    [data-variant='plain'][data-status='active'] .indicator {
        color: var(--on-panel-fill, var(--primary));
    }

    @media (forced-colors: active) {
        .connector {
            border-color: CanvasText;
        }

        .connector.empty {
            border-style: dashed;
        }

        [data-status='active'] .indicator {
            forced-color-adjust: none;
            background: Highlight;
            border-color: Highlight;
            color: HighlightText;
        }

        [data-status='completed'] .indicator {
            border-color: CanvasText;
            color: CanvasText;
        }

        [data-variant='halo'][data-status='active'] .indicator,
        [data-variant='ring'][data-status='active'] .indicator {
            box-shadow: none;
            border-color: Highlight;
            background-clip: border-box;
        }

        [data-variant='done-filled'][data-status='completed'] .indicator {
            forced-color-adjust: none;
            background: CanvasText;
            border-color: CanvasText;
            color: Canvas;
        }

        [data-variant='done-filled'][data-status='active'] .indicator,
        [data-variant='plain'][data-status='active'] .indicator {
            background: Canvas;
            color: Highlight;
        }

        [data-variant='plain'] .indicator {
            forced-color-adjust: none;
            background: Canvas;
            border-color: Canvas;
            color: CanvasText;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .indicator,
        .connector {
            transition: none;
        }
    }
`;
