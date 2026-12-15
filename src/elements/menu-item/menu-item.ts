import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots, toggleEmpty } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { styles } from './menu-item.styles.js';

/** What a menu item is: a command, a checkbox or one choice of a group. */
export type MenuItemType = 'normal' | 'checkbox' | 'radio';

/** Detail of `hmi-change`: whether the item is now checked. */
export interface MenuItemChangeDetail {
    checked: boolean;
}

const roles: Record<MenuItemType, string> = {
    normal: 'menuitem',
    checkbox: 'menuitemcheckbox',
    radio: 'menuitemradio',
};

const checkMark = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M3 8.5l3 3 7-7" />
</svg>`;

const radioMark = html`<svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="3.5" fill="currentColor" />
</svg>`;

/**
 * Menu item: an activatable row of a menu, with a label, an optional leading
 * icon and an optional trailing hint such as a keyboard shortcut. The row is a
 * native `<button>`, or an `<a>` when it has an `href`. Enter and Space
 * activate it, and activation is the native `click`, which crosses the shadow
 * root; inside an `hmi-menu`, the menu also fires `hmi-action` with the item's
 * `value`, and closes the popover or context menu around it.
 *
 * A disabled item reads as unavailable (`aria-disabled`) and does nothing when
 * activated: no `click` leaves it, and a link row has no `href`. It still takes
 * focus, so the menu's arrow keys reach it and a screen reader learns the
 * command exists; its contents are dimmed, its focus ring is not.
 *
 * `type="checkbox"` makes a toggle, a `menuitemcheckbox`, which paints a check
 * mark while `checked`, and `type="radio"` one choice of a group, a
 * `menuitemradio`, which paints a dot. The mark takes the place of the icon:
 * a checkable item draws no `icon` slot. Choosing a checkbox item flips its
 * `checked`; choosing a radio item checks it and unchecks the other radio
 * items of its group, those with the same parent. Either fires a cancelable
 * `hmi-change` with the new state before the click reaches the menu, and
 * `preventDefault()` puts the old state back. Space on a checkbox item toggles
 * it without a click, so the menu stays open. `checked` set from code fires
 * nothing, and means nothing on a `normal` item.
 *
 * The row's name is its label, or `label` when set; the host's `aria-label`,
 * `aria-labelledby` and other ARIA reach the row too, but `label` keeps the
 * host out of the menu's accessibility tree. The shortcut is not part of the
 * name: it describes the row, and reads left to right in right-to-left text.
 *
 * Inside an `hmi-menu`, the labels line up: when any item has an icon, or is a
 * checkbox or radio item, every row keeps one leading column for it.
 *
 * `shortcut` is a plain-text default of the `shortcut` slot, and an
 * `<svg slot="icon">` is sized to the row's text.
 *
 * @tag hmi-menu-item
 * @slot - The label.
 * @slot icon - Rendered before the label. An `<svg>` is sized to the text. Not drawn on a checkbox or radio item, whose mark takes its place.
 * @slot shortcut - Rendered after the label. Defaults to `shortcut`.
 * @csspart base - The row: the inner `<button>`, or `<a>` with an `href`.
 * @csspart check - The wrapper around the mark of a checkbox or radio item: a check mark, or a dot.
 * @csspart icon - The wrapper around the icon slot. It is hidden while the slot is empty.
 * @csspart label - The wrapper around the label.
 * @csspart shortcut - The wrapper around the shortcut slot. It is hidden while there is no shortcut.
 * @fires {CustomEvent<MenuItemChangeDetail>} hmi-change - The user checked or unchecked a checkbox or radio item. Cancelable: `preventDefault()` puts the old state back.
 *
 * @example
 * <hmi-menu-item shortcut="⌘S">Save</hmi-menu-item>
 * <hmi-menu-item type="checkbox" checked>Show grid</hmi-menu-item>
 * <hmi-menu-item href="/docs" target="_blank">Documentation</hmi-menu-item>
 */
@customElement('hmi-menu-item')
export class HmiMenuItem extends LitElement {
    static override styles = [baseStyles, styles];
    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** Styles the item as a destructive action. @default false */
    @property({ type: Boolean, reflect: true }) accessor danger = false;

    /** Disables the item: it reads as unavailable and does nothing when activated, but still takes focus. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** What the menu's `hmi-action` carries when the item is chosen. @default '' */
    @property() accessor value = '';

    /** A command (`normal`), a toggle (`checkbox`) or one choice of a group (`radio`). @default 'normal' */
    @property({ reflect: true }) accessor type: MenuItemType = 'normal';

    /** Whether a checkbox or radio item is checked: it paints a check mark, or a radio item a dot. @default false */
    @property({ type: Boolean, reflect: true }) accessor checked = false;

    /** A trailing hint, such as a keyboard shortcut: the default of the `shortcut` slot. @default '' */
    @property() accessor shortcut = '';

    /** Accessible name, before the host's `aria-label`: for a row whose content isn't one, such as an icon alone. @default undefined */
    @property() accessor label: string | undefined;

    /** Makes the row a link to this URL. @default undefined */
    @property() accessor href: string | undefined;

    /** Where a link row opens, as an anchor's `target`. @default undefined */
    @property() accessor target: string | undefined;

    /** Whether the item is its menu's one Tab stop; unset outside a menu. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor tabStop:
        | boolean
        | undefined;

    /** Whether the row keeps a leading column, as another item of its menu has an icon or a mark. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor leadColumn = false;

    @query('.base') private accessor base!: HTMLElement | null;
    @query('.shortcut') private accessor shortcutPart!: HTMLElement | null;

    readonly #aria = new HostAriaController(
        this,
        () => this.base,
        // The shortcut describes the row while it shows.
        () => ({
            'aria-describedby':
                this.shortcutPart && !this.shortcutPart.hidden
                    ? [this.shortcutPart]
                    : [],
        }),
    );

    get #checkable(): boolean {
        return this.type === 'checkbox' || this.type === 'radio';
    }

    get #isLink(): boolean {
        return this.href !== undefined;
    }

    /** Activates the row, as a press does; nothing while disabled. */
    override click(): void {
        if (this.disabled) return;
        if (this.base) this.base.click();
        else super.click();
    }

    // The user checks or unchecks the item: the state changes first, then a
    // cancelable `hmi-change`; a listener that cancels puts it back, unless it
    // has set `checked` itself.
    #toggle(): void {
        if (!this.#checkable) return;
        const checked = this.type === 'checkbox' ? !this.checked : true;
        if (checked === this.checked) return;
        const siblings =
            this.type === 'radio'
                ? Array.from(this.parentElement?.children ?? []).filter(
                      (node): node is HmiMenuItem =>
                          node !== this &&
                          node instanceof HmiMenuItem &&
                          node.type === 'radio' &&
                          node.checked,
                  )
                : [];
        this.checked = checked;
        for (const sibling of siblings) sibling.checked = false;
        const proceed = emit<MenuItemChangeDetail>(
            this,
            'hmi-change',
            { checked },
            { cancelable: true },
        );
        if (!proceed && this.checked === checked) {
            this.checked = !checked;
            for (const sibling of siblings) sibling.checked = true;
        }
    }

    // A disabled item lets no click out: the row stays focusable, so the
    // browser would otherwise activate it.
    #onClick(event: MouseEvent): void {
        if (this.disabled) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        this.#toggle();
    }

    // Space toggles a checkbox item without a click, so the menu stays open;
    // on a link, which Space would scroll past, it activates as Enter does.
    #onKeyDown(event: KeyboardEvent): void {
        if (event.key !== ' ' || event.repeat) return;
        if (this.type === 'checkbox') {
            event.preventDefault();
            if (!this.disabled) this.#toggle();
        } else if (this.#isLink) {
            event.preventDefault();
            this.click();
        }
    }

    #onShortcutChange = (event: Event): void => {
        toggleEmpty(event, !!this.shortcut);
        this.requestUpdate();
    };

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    /* Written here, not bound in the template: the menu sets these as the page
       loads, and hydration adopts the server's row without writing a
       binding's value. */
    protected override updated(changed: PropertyValues<this>): void {
        const base = this.base;
        if (!base) return;
        if (
            changed.has('tabStop') ||
            changed.has('href') ||
            changed.has('disabled')
        ) {
            if (this.tabStop !== undefined) {
                base.setAttribute('tabindex', this.tabStop ? '0' : '-1');
            } else if (this.#isLink && this.disabled) {
                // An anchor without an href takes no focus of its own.
                base.setAttribute('tabindex', '0');
            } else {
                base.removeAttribute('tabindex');
            }
        }
        base.classList.toggle('lead-column', this.leadColumn);
    }

    // One leading column: a checkable item's mark, or the icon.
    #renderLead() {
        if (this.#checkable) {
            const mark = this.type === 'radio' ? radioMark : checkMark;
            return html`<span part="check" class="check" aria-hidden="true"
                >${this.checked ? mark : nothing}</span
            >`;
        }
        return html`<span part="icon" class="icon" hidden
            ><slot
                name="icon"
                @slotchange=${(e: Event) => toggleEmpty(e, false)}
            ></slot
        ></span>`;
    }

    #renderContent() {
        return html`${this.#renderLead()}<span part="label" class="label"><slot></slot></span
            ><span
                part="shortcut"
                class="shortcut"
                aria-hidden="true"
                ?hidden=${!this.shortcut}
                ><slot
                    name="shortcut"
                    @slotchange=${this.#onShortcutChange}
                    >${this.shortcut}</slot
                ></span
            >`;
    }

    override render() {
        const aria = (name: Parameters<HostAriaController['aria']>[0]) =>
            this.#aria.aria(name);
        const role = roles[this.type] ?? roles.normal;
        const checked = this.#checkable ? String(this.checked) : undefined;
        const disabled = this.disabled ? 'true' : undefined;
        if (this.#isLink) {
            return html`<a
                part="base"
                class="base"
                role=${role}
                href=${ifDefined(this.disabled ? undefined : this.href)}
                target=${ifDefined(this.target)}
                aria-checked=${ifDefined(checked)}
                aria-disabled=${ifDefined(disabled)}
                aria-label=${this.label ?? aria('aria-label')}
                aria-description=${aria('aria-description')}
                aria-current=${aria('aria-current')}
                @click=${this.#onClick}
                @keydown=${this.#onKeyDown}
                >${this.#renderContent()}</a
            >`;
        }
        return html`<button
            part="base"
            class="base"
            type="button"
            role=${role}
            aria-checked=${ifDefined(checked)}
            aria-disabled=${ifDefined(disabled)}
            aria-label=${this.label ?? aria('aria-label')}
            aria-description=${aria('aria-description')}
            aria-expanded=${aria('aria-expanded')}
            aria-haspopup=${aria('aria-haspopup')}
            aria-current=${aria('aria-current')}
            @click=${this.#onClick}
            @keydown=${this.#onKeyDown}
        >
            ${this.#renderContent()}
        </button>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-menu-item': HmiMenuItem;
    }
}
