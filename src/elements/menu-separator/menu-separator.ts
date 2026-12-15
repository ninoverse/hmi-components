import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './menu-separator.styles.js';

/**
 * Menu separator: a horizontal divider between sets of menu items. It meets the
 * border of the surface around the menu on both sides, past the padding around
 * the items, and is flush with a menu on its own. In forced colours it draws in
 * `GrayText`.
 *
 * Inside an `hmi-menu`, a separator with no shown item or group before or after
 * it, or right after another shown separator, draws nothing, so a page that
 * hides items leaves no line at an edge and never two in a row.
 *
 * @tag hmi-menu-separator
 * @csspart base - The line.
 *
 * @example
 * <hmi-menu-separator></hmi-menu-separator>
 */
@customElement('hmi-menu-separator')
export class HmiMenuSeparator extends LitElement {
    static override styles = [baseStyles, styles];

    /** Whether the menu hides the separator, as nothing shown is on one side of it, or another is right before it. The menu sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor collapsed = false;

    readonly #internals = isServer ? undefined : this.attachInternals();

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (!changed.has('collapsed') || !this.#internals) return;
        /* A browser without custom states shows every separator. */
        const states = this.#internals.states as CustomStateSet | undefined;
        if (this.collapsed) states?.add('collapsed');
        else states?.delete('collapsed');
    }

    override render() {
        return html`<div part="base" class="base" role="separator"></div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-menu-separator': HmiMenuSeparator;
    }
}
