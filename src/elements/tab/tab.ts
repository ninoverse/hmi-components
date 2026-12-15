import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../badge/badge.js';
import type { BadgeVariant } from '../badge/badge.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { handleNavClick } from '../shared/nav.js';
import { styles } from './tab.styles.js';

/** How `hmi-tabs` draws its strip: a sunken track with a raised pill on the chosen tab, or a bar under it. */
export type TabsVariant = 'pill' | 'underline';

/** Detail of `hmi-nav`, fired by a tab that links. */
export interface TabNavDetail {
    /** The tab's `value`, or its text. */
    value: string;
    /** The tab's `href`. For a router that navigates itself. */
    href: string | undefined;
}

/**
 * One tab of an `hmi-tabs`. Its content is the tab's label, with any inline
 * markup; an element slotted as `icon` goes before it, and `badge` is the text
 * of a trailing `hmi-badge`, primary on the chosen tab unless `badge-variant`
 * says otherwise. Content slotted as `badge` replaces that text.
 *
 * The tabs mark the tab whose `value` is theirs as chosen, and show the
 * `hmi-tab-panel` with the same `value`, which the tab controls. A tab with
 * `href` is a link instead: the tabs are then a navigation list of links, the
 * chosen one the current page, and choosing one fires the cancelable `hmi-nav`
 * and leaves `value` to the page, as a route does. A modified click (ctrl, cmd,
 * shift, alt or a non-primary button) fires nothing, so the browser can open it
 * in a new tab.
 *
 * Style a tab by its state with `:state(selected)`, such as
 * `hmi-tab:state(selected)::part(label)`.
 *
 * @tag hmi-tab
 * @slot - The tab's label and inline markup.
 * @slot icon - An icon before the label.
 * @slot badge - Rich content inside the badge, in place of `badge`.
 * @csspart control - The tab itself: a `role="tab"` button, or a link.
 * @csspart icon - The icon.
 * @csspart label - The label.
 * @csspart badge - The `hmi-badge`.
 * @fires {CustomEvent<TabNavDetail>} hmi-nav - A tab with `href` was chosen. Cancelable: cancel it to keep the browser from following `href`. `detail` is `{ value, href }`. Bubbles out of the tabs.
 *
 * @example
 * <hmi-tab value="inbox" badge="12">Inbox</hmi-tab>
 */
@customElement('hmi-tab')
export class HmiTab extends LitElement {
    static override styles = [baseStyles, styles];

    /** The tab's identity: what the tabs' `value` matches, what their events report, and the `value` of the panel it controls. Empty uses the tab's text. @default '' */
    @property() accessor value = '';

    /** The page of the tab. With it, the tab is a link firing `hmi-nav`, and the page sets the tabs' `value`. @default undefined */
    @property() accessor href: string | undefined;

    /** The tab can't be chosen, and the arrow keys skip it. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** Text of a trailing badge, such as a count. None draws no badge. @default undefined */
    @property() accessor badge: string | undefined;

    /** The badge's variant. Unset, it is `primary` on the chosen tab and `default` on the others. @default undefined */
    @property({ attribute: 'badge-variant' }) accessor badgeVariant:
        | BadgeVariant
        | undefined;

    /** The tab is the chosen one. The tabs set it. @internal */
    @property({ type: Boolean, attribute: false }) accessor selected = false;

    /** The tab is the tabs' one tab stop. The tabs set it. @internal */
    @property({ type: Boolean, attribute: false }) accessor tabbable = false;

    /** The tabs' look. The tabs set it. @internal */
    @property({ attribute: false }) accessor variant: TabsVariant = 'pill';

    /** The tabs are a column. The tabs set it. @internal */
    @property({ type: Boolean, attribute: false }) accessor vertical = false;

    /** Which end of the strip the tab is at: `start`, `end`, `both` or none. The tabs set it, so the ring takes the indicator's corners. @internal */
    @property({ attribute: false }) accessor edge:
        | ''
        | 'start'
        | 'end'
        | 'both' = '';

    /** The panel the tab controls. The tabs set it. @internal */
    @property({ attribute: false }) accessor panel: HTMLElement | null = null;

    @state() private accessor hasBadge = false;

    @query('.control') private accessor control!: HTMLElement | null;

    readonly #internals = isServer ? undefined : this.attachInternals();

    /** What the tabs' `value` matches: `value`, or the tab's text. */
    get key(): string {
        return this.value || (this.textContent ?? '').trim();
    }

    /** Moves the focus to the tab. */
    override focus(options?: FocusOptions): void {
        this.control?.focus(options);
    }

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (!changed.has('selected')) return;
        const states = this.#internals?.states as CustomStateSet | undefined;
        if (this.selected) states?.add('selected');
        else states?.delete('selected');
    }

    /* aria-controls points at the panel, which is in the page's tree: an id
       can't cross the shadow boundary, an element reference can. */
    protected override updated(): void {
        const control = this.control as
            | (HTMLElement & { ariaControlsElements?: Element[] | null })
            | null;
        if (control && 'ariaControlsElements' in control)
            control.ariaControlsElements =
                this.panel && !this.href ? [this.panel] : null;
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    #onBadge = (event: Event): void => {
        this.hasBadge =
            (event.target as HTMLSlotElement).assignedNodes().length > 0;
    };

    #onClick = (event: MouseEvent): void => {
        if (this.disabled) {
            event.preventDefault();
            return;
        }
        handleNavClick<TabNavDetail>(this, event, {
            value: this.key,
            href: this.href,
        });
    };

    #renderContent() {
        const variant =
            this.badgeVariant ?? (this.selected ? 'primary' : 'default');
        return html`<span part="icon" class="icon" aria-hidden="true" hidden
                ><slot
                    name="icon"
                    @slotchange=${(e: Event) => toggleEmpty(e, false)}
                ></slot></span
            ><span part="label" class="label"><slot></slot></span
            ><hmi-badge
                part="badge"
                variant=${variant}
                ?hidden=${!this.badge && !this.hasBadge}
                ><slot name="badge" @slotchange=${this.#onBadge}
                    >${this.badge ?? nothing}</slot
                ></hmi-badge
            >`;
    }

    override render() {
        const look = this.variant === 'underline' ? 'underline' : 'pill';
        if (this.href !== undefined)
            return html`<a
                part="control"
                class="control"
                data-variant=${look}
                ?data-vertical=${this.vertical}
                data-edge=${this.edge || nothing}
                href=${this.disabled ? nothing : this.href}
                aria-current=${this.selected ? 'page' : nothing}
                aria-disabled=${this.disabled ? 'true' : nothing}
                @click=${this.#onClick}
                >${this.#renderContent()}</a
            >`;
        return html`<button
            part="control"
            class="control"
            data-variant=${look}
            ?data-vertical=${this.vertical}
            data-edge=${this.edge || nothing}
            type="button"
            role="tab"
            aria-selected=${this.selected ? 'true' : 'false'}
            tabindex=${this.tabbable ? '0' : '-1'}
            ?disabled=${this.disabled}
        >
            ${this.#renderContent()}
        </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tab': HmiTab;
    }
}
