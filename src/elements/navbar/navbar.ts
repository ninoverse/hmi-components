import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../navbar-item/navbar-item.js';
import type {
    HmiNavbarItem,
    NavbarItemNavDetail,
} from '../navbar-item/navbar-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { activeElementDeep, readSlots } from '../shared/dom.js';
import { handleNavClick } from '../shared/nav.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { styles } from './navbar.styles.js';

export type { NavbarItemNavDetail } from '../navbar-item/navbar-item.js';

/** How the bar lays out its links: unmeasured, in one row, or behind the menu button. */
type Layout = 'auto' | 'row' | 'menu';

const isItem = (node: Element): node is HmiNavbarItem =>
    node.localName === 'hmi-navbar-item';

/** A click the browser handles itself: a new tab, a new window or a download. */
const isModified = (event: MouseEvent) =>
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey;

/* The first character a reader sees, an emoji or a letter with its accents
   whole. */
const firstGrapheme = (text: string): string => {
    const [first] = new Intl.Segmenter(undefined, {
        granularity: 'grapheme',
    }).segment(text.trim());
    return first?.segment ?? '';
};

const menuIcon = html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M2 4h12M2 8h12M2 12h12" />
</svg>`;

const closeIcon = html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M4 4l8 8M12 4l-8 8" />
</svg>`;

/**
 * Top navigation bar: a named navigation landmark with a brand, a row of
 * `hmi-navbar-item` links and trailing actions.
 *
 * When the links and actions don't fit the bar's own width, they fold behind a
 * menu button, whatever the width of the screen, so the bar works full width
 * or in a narrow column. Until the script runs, as in a page rendered on the
 * server, a bar narrower than 40em starts folded. Escape or a press outside
 * closes the open menu, and so does choosing a link in it.
 *
 * The item whose `value` is `current` is the current page, marked with a bar
 * under it and read as the current page. A router's own `<a>` can stand in
 * for an item as a direct child: it is styled as a link, and
 * `aria-current="page"` on it marks it current. See `docs/routers.md`.
 *
 * The brand is `brand` text after an image slotted as `logo`, or, with
 * `monogram`, after a square with the brand's first character. With
 * `brand-href` the brand is a link, home most often, which fires `hmi-nav` with
 * an empty `value`. For anything else, slot an element as `brand`.
 *
 * It is controlled: the element never changes `current`. A click on an item
 * fires the cancelable `hmi-nav`, which bubbles from the item and carries its
 * `href` for a router; cancel it to keep the browser from following the link.
 *
 * @tag hmi-navbar
 * @slot - The `hmi-navbar-item` links, or a router's own `<a>` elements, in order.
 * @slot logo - An image before the brand text, such as an `<svg>` or `<img>` with its `alt`.
 * @slot brand - The whole brand, replacing the logo, the monogram and the `brand` text.
 * @slot actions - Content after the links, such as a button or an account menu.
 * @csspart base - The `<nav>`.
 * @csspart panel - The `<nav>`, under its panel-group name.
 * @csspart brand - The brand block.
 * @csspart brand-link - The brand's link, with `brand-href`.
 * @csspart monogram - The square with the brand's first character, with `monogram`.
 * @csspart links - The links.
 * @csspart actions - The trailing actions.
 * @csspart toggle - The menu button, shown when the links are folded.
 * @fires {CustomEvent<NavbarItemNavDetail>} hmi-nav - The brand link or an item was activated. Cancelable. `detail` is `{ value, href }`, `value` empty for the brand.
 *
 * @example
 * <hmi-navbar brand="Ninoverse" brand-href="/" current="reports">
 *   <hmi-navbar-item href="/" value="overview">Overview</hmi-navbar-item>
 *   <hmi-navbar-item href="/reports" value="reports">Reports</hmi-navbar-item>
 *   <hmi-button slot="actions" size="small">Sign in</hmi-button>
 * </hmi-navbar>
 */
@customElement('hmi-navbar')
export class HmiNavbar extends LitElement {
    static override styles = [baseStyles, styles];

    /** The brand text. For anything other than text and a logo, slot an element as `brand`. @default '' */
    @property() accessor brand = '';

    /** Makes the brand a link to this URL, usually home. @default undefined */
    @property({ attribute: 'brand-href' }) accessor brandHref:
        | string
        | undefined;

    /** Draws a square with the brand's first character before it, unless an image is slotted as `logo`. @default false */
    @property({ type: Boolean }) accessor monogram = false;

    /** The `value` of the current item, marked as the current page. The element never changes it. @default undefined */
    @property() accessor current: string | undefined;

    /** The name of the navigation landmark. @default 'Main' */
    @property() accessor label = 'Main';

    /** The name of the menu button. @default 'Menu' */
    @property({ attribute: 'toggle-label' }) accessor toggleLabel = 'Menu';

    @state() private accessor menuOpen = false;
    @state() private accessor layout: Layout = 'auto';
    @state() private accessor hasBrandSlot = false;
    @state() private accessor hasLogo = false;
    @state() private accessor hasLinks = false;
    @state() private accessor hasActions = false;

    #observer: ResizeObserver | undefined;
    #abort: AbortController | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#abort = new AbortController();
        const { signal } = this.#abort;
        this.#observer = new ResizeObserver(this.#measure);
        this.#observer.observe(this);
        document.addEventListener('pointerdown', this.#onOutsidePress, {
            signal,
        });
        document.fonts?.addEventListener('loadingdone', this.#measure, {
            signal,
        });
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#abort?.abort();
    }

    #items(): HmiNavbarItem[] {
        return Array.from(this.children).filter(isItem);
    }

    /* Marks the current item, and tells each item whether it sits in the menu. */
    #sync = (): void => {
        for (const item of this.#items()) {
            item.current =
                this.current !== undefined && item.key === this.current;
            item.inMenu = this.layout === 'menu';
        }
    };

    /* Lays the bar out as one row and checks whether that row fits: the
       links and actions fold behind the menu button when it doesn't. The row
       is measured whatever is shown, so the answer never depends on the
       layout it replaces. */
    #measure = (): void => {
        const nav = this.renderRoot.querySelector<HTMLElement>('nav');
        if (!nav) return;
        const shown = nav.dataset.layout;
        nav.dataset.layout = 'row';
        /* The links shrink to the room left, so their own overflow counts
           too: the bar alone never overflows once they do. */
        const links = nav.querySelector<HTMLElement>('.links');
        const fits =
            nav.scrollWidth <= nav.clientWidth + 1 &&
            (!links || links.scrollWidth <= links.clientWidth + 1);
        nav.dataset.layout = shown;
        const layout = fits ? 'row' : 'menu';
        if (layout === this.layout) return;
        this.layout = layout;
        if (layout === 'row') this.#close(false);
    };

    /* Watches what the row holds, so a label that grows measures it again. */
    #observeContent = (): void => {
        if (!this.#observer) return;
        this.#observer.disconnect();
        this.#observer.observe(this);
        for (const node of this.renderRoot.querySelectorAll('.brand, .actions'))
            this.#observer.observe(node);
        for (const child of this.children) this.#observer.observe(child);
    };

    #close(refocus: boolean): void {
        if (!this.menuOpen) return;
        this.menuOpen = false;
        if (refocus)
            this.renderRoot.querySelector<HTMLElement>('.toggle')?.focus();
    }

    /* Whether focus is on the bar or on anything inside it, slotted or in a
       shadow root. */
    #holdsFocus(): boolean {
        let node: Node | null = activeElementDeep();
        while (node) {
            if (node === this) return true;
            node =
                node.parentNode ??
                (node instanceof ShadowRoot ? node.host : null);
        }
        return false;
    }

    #onOutsidePress = (event: PointerEvent): void => {
        if (this.menuOpen && !event.composedPath().includes(this))
            this.#close(false);
    };

    #onKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || !this.menuOpen) return;
        event.stopPropagation();
        this.#close(true);
    };

    /* Choosing a link in the open menu closes it. The link it hides would take
       focus with it, so focus moves to the menu button. */
    #onLinksClick = (event: MouseEvent): void => {
        if (!this.menuOpen || isModified(event)) return;
        const chosen = event
            .composedPath()
            .some(
                (node) =>
                    node instanceof HTMLElement &&
                    (node.localName === 'a' || node.localName === 'button'),
            );
        if (chosen) this.#close(this.#holdsFocus());
    };

    #onBrandClick = (event: MouseEvent): void => {
        handleNavClick<NavbarItemNavDetail>(this, event, {
            value: '',
            href: this.brandHref,
        });
    };

    #onItemsChange = (event: Event): void => {
        this.hasLinks =
            (event.target as HTMLSlotElement).assignedElements().length > 0;
        this.#sync();
        this.#observeContent();
        this.#measure();
    };

    #slotFlag =
        (flag: 'hasBrandSlot' | 'hasLogo' | 'hasActions') =>
        (event: Event): void => {
            this[flag] =
                (event.target as HTMLSlotElement).assignedElements().length > 0;
        };

    protected override updated(changed: PropertyValues): void {
        if (changed.has('current') || changed.has('layout')) this.#sync();
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
        this.#sync();
        this.#observeContent();
        this.#measure();
    }

    #renderBrand() {
        const showMonogram = this.monogram && !this.hasLogo && !!this.brand;
        const content = html`<slot
                name="logo"
                @slotchange=${this.#slotFlag('hasLogo')}
            ></slot
            >${
                showMonogram
                    ? html`<span part="monogram" class="monogram" aria-hidden="true"
                          >${firstGrapheme(this.brand)}</span
                      >`
                    : nothing
            }${this.brand ? html`<span class="brand-text">${this.brand}</span>` : nothing}`;
        return this.brandHref
            ? html`<a
                  part="brand-link"
                  class="brand-link"
                  href=${this.brandHref}
                  @click=${this.#onBrandClick}
                  >${content}</a
              >`
            : content;
    }

    override render() {
        const hasBrand = !!this.brand || this.hasBrandSlot || this.hasLogo;
        const collapsible = this.hasLinks || this.hasActions;
        return html`<nav
            part="base panel"
            class="panel"
            aria-label=${this.label}
            data-layout=${this.layout}
            @keydown=${this.#onKeydown}
        >
            ${renderLiquidFilter()}
            <div part="brand" class="brand" ?hidden=${!hasBrand}>
                <slot name="brand" @slotchange=${this.#slotFlag('hasBrandSlot')}
                    >${this.#renderBrand()}</slot
                >
            </div>
            <button
                type="button"
                part="toggle"
                class="toggle"
                aria-label=${this.toggleLabel}
                aria-expanded=${this.menuOpen}
                aria-controls="menu"
                ?hidden=${!collapsible}
                @click=${() => {
                    this.menuOpen = !this.menuOpen;
                }}
            >
                ${this.menuOpen ? closeIcon : menuIcon}
            </button>
            <div class="collapse" id="menu" data-open=${this.menuOpen}>
                <div
                    part="links"
                    class="links"
                    ?hidden=${!this.hasLinks}
                    @click=${this.#onLinksClick}
                >
                    <slot @slotchange=${this.#onItemsChange}></slot>
                </div>
                <div part="actions" class="actions" ?hidden=${!this.hasActions}>
                    <slot
                        name="actions"
                        @slotchange=${this.#slotFlag('hasActions')}
                    ></slot>
                </div>
            </div>
        </nav>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-navbar': HmiNavbar;
    }
}
