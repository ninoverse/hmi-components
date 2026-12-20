import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './menu-group.styles.js';

/**
 * Menu group: a set of `hmi-menu-item` rows inside an `hmi-menu`, such as the
 * choices of "Sort by". It is a `role="group"` named by `label`, which it also
 * draws as the group's heading, lined up with the item labels. An
 * `aria-label` or `aria-labelledby` on the host names it too, for a group
 * without a heading, but `label` keeps the host out of the menu's
 * accessibility tree.
 *
 * Inside a menu, the group sets itself off with its own dividers: one above
 * when anything comes before it, and one below when an item or label follows,
 * never two between adjacent groups, and none beside an `hmi-menu-separator`.
 * `hide-separators` turns them off. `heading-line` draws a line after the
 * heading instead of the divider above the group, as the command palette's
 * `heading-line` does; a group without a `label` keeps its divider.
 *
 * Radio items are one choice per group: choosing one unchecks the other radio
 * items of its group only, so a menu can hold several sets. The menu's arrow
 * keys, typeahead and Tab stop go through the group as if its items were the
 * menu's own.
 *
 * @tag hmi-menu-group
 * @slot - The group's `hmi-menu-item` rows.
 * @csspart base - The group, with `role="group"`.
 * @csspart label - The heading. It is hidden while `label` is empty.
 * @csspart separator - Each divider the group draws.
 *
 * @example
 * <hmi-menu-group label="Sort by">
 *   <hmi-menu-item type="radio" checked>Name</hmi-menu-item>
 *   <hmi-menu-item type="radio">Date modified</hmi-menu-item>
 * </hmi-menu-group>
 */
@customElement('hmi-menu-group')
export class HmiMenuGroup extends LitElement {
    static override styles = [baseStyles, styles];

    /** The group's name, drawn as its heading. @default '' */
    @property() accessor label = '';

    /** Turns off the dividers the group draws in a menu. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'hide-separators' })
    accessor hideSeparators = false;

    /** Draws a line after the heading instead of the divider above the group. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'heading-line' })
    accessor headingLine = false;

    /** Whether something comes before the group in its menu. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor separatorBefore =
        false;

    /** Whether an item or a label follows the group in its menu. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor separatorAfter =
        false;

    /** Whether the menu's rows keep a leading column, which the heading lines up with. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor leadColumn = false;

    @query('.base') private accessor base!: HTMLElement | null;

    readonly #aria = new HostAriaController(this, () => this.base);

    /* Written here, not bound in the template: the menu sets these as the page
       loads, and hydration adopts the server's nodes without writing a
       binding's value. */
    protected override updated(_changed: PropertyValues<this>): void {
        const base = this.base;
        if (!base) return;
        base.classList.toggle(
            'before',
            this.separatorBefore &&
                !this.hideSeparators &&
                !(this.headingLine && this.label),
        );
        base.classList.toggle(
            'after',
            this.separatorAfter && !this.hideSeparators,
        );
        base.classList.toggle('lead-column', this.leadColumn);
    }

    override render() {
        return html`<div
            part="base"
            class="base ${this.label ? 'labelled' : ''}"
            role="group"
            aria-label=${this.label || this.#aria.aria('aria-label')}
            aria-description=${this.#aria.aria('aria-description')}
        >
            <div
                part="separator"
                class="separator start"
                aria-hidden="true"
            ></div>
            <div
                part="label"
                class="label"
                aria-hidden="true"
                ?hidden=${!this.label}
            >
                ${this.label || nothing}
            </div>
            <slot></slot>
            <div part="separator" class="separator end" aria-hidden="true"></div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-menu-group': HmiMenuGroup;
    }
}
