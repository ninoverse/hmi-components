import { css } from 'lit';

/* Breadcrumb item: the crumb, a link, a button or the current page's text,
   then the separator before the next crumb. Everything sits on the text's
   baseline: the trail lines its crumbs up by baseline, the built-in chevron is
   centred on the x-height as a typed "›" is, and a slotted icon on the
   capitals, in any font.

   Colours read the panel tokens first, so the trail reads in an ink card:
   --on-panel-variant for the links, --on-panel for the current page and a
   hovered link, --on-panel-outline for the separator. A hovered link's fill is
   a tint of its own colour, so it shows on any surface.

   The trail's last crumb is the current page. Until the trail marks it in the
   browser, :last-child draws it so, which a page rendered on the server needs. */
export const styles = css`
    :host {
        display: flex;
        align-items: baseline;
        min-width: 0;
        max-width: 100%;
        --_icon: calc(var(--_base) * 2);
    }

    :host(:state(collapsed)) {
        display: none;
    }

    .base {
        display: flex;
        align-items: baseline;
        gap: var(--space-2);
        min-width: 0;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.625);
    }

    .crumb {
        display: block;
        min-width: 0;
        margin: 0;
        padding: var(--space-2) var(--space-4);
        border: 0;
        border-radius: var(--corner-extra-small);
        background: none;
        font: inherit;
        line-height: inherit;
        text-align: start;
        overflow-wrap: anywhere;
    }

    .link {
        color: var(--on-panel-variant, var(--on-surface-variant));
        text-decoration: none;
        cursor: pointer;
        transition:
            background var(--duration-short-3) var(--easing-standard),
            color var(--duration-short-3) var(--easing-standard);
    }

    .link:hover {
        background: color-mix(in srgb, currentColor 10%, transparent);
        color: var(--on-panel, var(--on-surface));
    }

    .current,
    :host(:last-child) .link {
        color: var(--on-panel, var(--on-surface));
        font-weight: 600;
    }

    :host(:last-child) .link:hover {
        background: none;
    }

    ::slotted([slot='icon']) {
        width: var(--_icon);
        height: var(--_icon);
        margin-inline-end: var(--space-2);
        /* Its bottom half an icon below the capitals' middle. */
        vertical-align: calc(0.5cap - var(--_icon) / 2);
    }

    .separator {
        display: block;
        flex: none;
        color: var(--on-panel-outline, var(--outline));
        user-select: none;
    }

    :host(:last-child) .separator {
        display: none;
    }

    .chevron {
        width: calc(var(--_base) * 1.5);
        height: calc(var(--_base) * 1.5);
        vertical-align: middle;
    }

    :host(:dir(rtl)) .chevron {
        transform: scaleX(-1);
    }

    @media (forced-colors: active) {
        .link {
            color: LinkText;
        }

        .link:hover {
            text-decoration: underline;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .link {
            transition: none;
        }
    }
`;
