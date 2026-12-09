import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { handleNavClick } from '../shared/nav.js';
import { styles } from './breadcrumb-item.styles.js';

/** Detail of `hmi-nav`, fired by a crumb that links or acts. */
export interface BreadcrumbItemNavDetail {
    /** The crumb's `value`, or its text. */
    value: string;
    /** The crumb's `href`, or undefined for a crumb without one. For a router that navigates itself. */
    href: string | undefined;
}

/* The separator that draws the built-in chevron rather than text. */
const CHEVRON = 'chevron';

/* The built-in separator: a chevron pointing at the next crumb, which the
   styles mirror in right to left. */
const chevron = html`<svg
    class="chevron"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    ><path d="M6 3.5l4.5 4.5L6 12.5" /></svg>`;

/**
 * One crumb of an `hmi-breadcrumbs` trail. Its content is the crumb's text,
 * with any inline markup.
 *
 * With `href` the crumb is a link. Without one it is a button that only fires
 * `hmi-nav`, for an app that changes view without a URL, so the browser never
 * offers to open a page that doesn't exist. The trail's last crumb is the
 * current page: it is text, read as the current page, and its `href` is not
 * used.
 *
 * A plain click on a link fires the cancelable `hmi-nav`; cancel it to keep the
 * browser from following `href`, as a router does. A modified click (ctrl,
 * cmd, shift, alt or a non-primary button) fires nothing, so the browser can
 * open it in a new tab.
 *
 * An element slotted as `icon`, such as an `<svg>` or an `<img>`, sits before
 * the text, centred on its capitals.
 *
 * @tag hmi-breadcrumb-item
 * @slot - The crumb's text and inline markup.
 * @slot icon - An icon before the text, an `<svg>` or `<img>`, centred on the text's capitals.
 * @csspart base - The crumb and the separator after it.
 * @csspart link - The crumb's link or button, unless it is the current page.
 * @csspart current - The crumb, when it is the current page.
 * @csspart separator - The separator after the crumb.
 * @csspart more - The "…" button after the first crumb of a collapsed trail.
 * @fires {CustomEvent<BreadcrumbItemNavDetail>} hmi-nav - The crumb was activated. Cancelable. `detail` is `{ value, href }`. Bubbles out of the trail.
 *
 * @example
 * <hmi-breadcrumb-item href="/library">Library</hmi-breadcrumb-item>
 */
@customElement('hmi-breadcrumb-item')
export class HmiBreadcrumbItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The page the crumb links to. Without it, the crumb is a button that only fires `hmi-nav`. Not used on the current page. @default undefined */
    @property() accessor href: string | undefined;

    /** What `hmi-nav` reports; empty reports the crumb's text. @default '' */
    @property() accessor value = '';

    /** The crumb is the trail's last, the current page. The trail sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor current = false;

    /** What the trail draws after the crumb: text, or `chevron`. The trail sets it. @internal */
    @property({ attribute: false }) accessor separator = '/';

    readonly #internals = isServer ? undefined : this.attachInternals();

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'listitem';
    }

    /** The crumb is hidden in a collapsed trail. The trail sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor collapsed = false;

    /** In a collapsed trail, the name of the "…" button after the first crumb, which expands the trail; unset, there is none. The trail sets it. @internal */
    @property({ attribute: false }) accessor more: string | undefined;

    /* The trail expands itself, and moves focus to the first crumb it shows. */
    #expand = (): void => {
        (this.parentElement as { expand?: () => void } | null)?.expand?.();
    };

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (!changed.has('collapsed') || !this.#internals) return;
        /* A browser without custom states shows every crumb. */
        const states = this.#internals.states as CustomStateSet | undefined;
        if (this.collapsed) states?.add('collapsed');
        else states?.delete('collapsed');
    }

    #onClick(event: MouseEvent) {
        const detail = {
            value: this.value || (this.textContent ?? '').trim(),
            href: this.href,
        };
        if (this.href) handleNavClick(this, event, detail);
        else
            emit<BreadcrumbItemNavDetail>(this, 'hmi-nav', detail, {
                cancelable: true,
            });
    }

    override render() {
        const content = html`<slot name="icon"></slot><slot></slot>`;
        const crumb = this.current
            ? html`<span part="current" class="crumb current" aria-current="page"
                  >${content}</span
              >`
            : this.href
              ? html`<a
                    part="link"
                    class="crumb link"
                    href=${this.href}
                    @click=${this.#onClick}
                    >${content}</a
                >`
              : html`<button
                    part="link"
                    class="crumb link"
                    type="button"
                    @click=${this.#onClick}
                    >${content}</button
                >`;
        const separator = html`<span
            part="separator"
            class="separator"
            aria-hidden="true"
            >${this.separator === CHEVRON ? chevron : this.separator}</span
        >`;
        return html`<span part="base" class="base"
            >${crumb}${this.current ? nothing : separator}${
                this.more
                    ? html`<button
                              part="more"
                              class="crumb link"
                              type="button"
                              aria-label=${this.more}
                              @click=${this.#expand}
                              >…</button
                          >${separator}`
                    : nothing
            }</span
        >`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-breadcrumb-item': HmiBreadcrumbItem;
    }
}
