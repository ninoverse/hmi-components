import { html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './link.styles.js';

export type LinkUnderline = 'always' | 'hover' | 'none';
export type LinkTone = 'primary' | 'muted';
export type LinkCurrent =
    | 'page'
    | 'step'
    | 'location'
    | 'date'
    | 'time'
    | 'true';

/**
 * Inline anchor in the link colour, with a solid underline that thickens on
 * hover. The underline can be always on, hover-only or off, and the muted
 * tone reuses the secondary text role.
 *
 * The link colour is under 3:1 against body text in every theme, so in
 * running text the underline is what marks a link: keep `underline="always"`
 * there. `hover` and `none` are for links whose place already says they are
 * links, such as a navigation list or a card's footer.
 *
 * The host carries the link's colour and its underline's colour, thickness and
 * offset, and the anchor inherits them, so the host's `style` and `class` (and
 * React's `style`) restyle the link: `color`, `font`, `text-decoration-color`,
 * `text-decoration-thickness`, `text-underline-offset`. Whether the line shows
 * is `underline`: `text-decoration: none` on the host can't remove it. A long
 * word, such as a URL, breaks rather than overflow (`overflow-wrap`, which a
 * consumer can override on the host).
 *
 * The anchor is an inner `<a part="base">`. The element forwards `href`,
 * `target`, `rel`, `download`, `hreflang`, `referrerpolicy`, `ping` and `type`
 * to it as given, `current` as `aria-current`, and `label` as `aria-label`.
 * The host's `aria-label`, `aria-description`, `aria-expanded`,
 * `aria-haspopup` and `aria-current` reach the anchor too, `label` and
 * `current` winning, and its `aria-labelledby`, `aria-describedby`,
 * `aria-controls` and `aria-details` reach it as element references, so a
 * tooltip or a hover card around the link reaches assistive technology.
 * Without `href` the anchor is a
 * placeholder: not focusable, not a link to assistive technology, and drawn
 * without an underline or a pointer. Focus is delegated: `el.focus()` focuses
 * the anchor.
 *
 * A click is native, and `click` is composed, so a plain listener sees it. A
 * client-side router takes it there: skip a modified click, so "open in a new
 * tab" keeps working, then cancel it and navigate.
 *
 * @tag hmi-link
 * @slot - The link content.
 * @csspart base - The inner `<a>`.
 * @cssprop --on-panel-link - The link colour inside a panel that sets it, such as an ink or accent card; else `--primary`.
 * @cssprop --on-panel-variant - The muted tone inside a panel that sets it; else `--on-surface-variant`.
 *
 * @example
 * <hmi-link href="/docs">Read the docs</hmi-link>
 *
 * @example
 * <hmi-link href="/settings" current="page" underline="none">Settings</hmi-link>
 *
 * @example
 * link.addEventListener('click', (event) => {
 *     if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
 *     event.preventDefault();
 *     router.push(link.href);
 * });
 */
@customElement('hmi-link')
export class HmiLink extends LitElement {
    static override styles = [baseStyles, styles];

    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** When the underline shows; any other value draws it always. @default 'always' */
    @property({ reflect: true }) accessor underline: LinkUnderline = 'always';

    /** Colour role; any other value is `primary`. @default 'primary' */
    @property({ reflect: true }) accessor tone: LinkTone = 'primary';

    /** Destination, forwarded to the anchor. Without it the anchor is a placeholder, not a link. @default undefined */
    @property() accessor href: string | undefined;

    /** Where to open the destination, forwarded to the anchor. @default undefined */
    @property() accessor target: string | undefined;

    /** Relationship, forwarded to the anchor as given: add `noreferrer` to keep the referrer from the destination. @default undefined */
    @property() accessor rel: string | undefined;

    /** Downloads the destination instead of navigating; the value is the file name, empty for the server's. @default undefined */
    @property() accessor download: string | undefined;

    /** Language of the destination, forwarded to the anchor. @default undefined */
    @property() accessor hreflang: string | undefined;

    /** Referrer policy for the navigation, forwarded to the anchor as `referrerpolicy`. @default undefined */
    @property({ attribute: 'referrerpolicy' }) accessor referrerPolicy:
        | string
        | undefined;

    /** URLs to ping when the link is followed, forwarded to the anchor. @default undefined */
    @property() accessor ping: string | undefined;

    /** MIME type of the destination, forwarded to the anchor. @default undefined */
    @property() accessor type: string | undefined;

    /** Marks the link as the current item of a set, forwarded as `aria-current`: `page` in a navigation. @default undefined */
    @property() accessor current: LinkCurrent | undefined;

    /** Accessible name, forwarded to `aria-label` on the inner anchor. @default undefined */
    @property() accessor label: string | undefined;

    readonly #aria = new HostAriaController(this, () =>
        this.renderRoot?.querySelector('a'),
    );

    override render() {
        const aria = (name: Parameters<HostAriaController['aria']>[0]) =>
            this.#aria.aria(name);
        return html`<a
            part="base"
            class="base"
            href=${ifDefined(this.href)}
            target=${ifDefined(this.target)}
            rel=${ifDefined(this.rel)}
            download=${ifDefined(this.download)}
            hreflang=${ifDefined(this.hreflang)}
            referrerpolicy=${ifDefined(this.referrerPolicy)}
            ping=${ifDefined(this.ping)}
            type=${ifDefined(this.type)}
            aria-current=${this.current ?? aria('aria-current')}
            aria-label=${this.label ?? aria('aria-label')}
            aria-description=${aria('aria-description')}
            aria-expanded=${aria('aria-expanded')}
            aria-haspopup=${aria('aria-haspopup')}
            ><slot></slot
        ></a>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-link': HmiLink;
    }
}
