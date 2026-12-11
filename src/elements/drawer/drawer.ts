import type { PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogActionDetail,
    type DialogCloseDetail,
    type DialogCloseReason,
    HmiDialog,
} from '../shared/dialog.js';
import { dialogHeaderStyles } from '../shared/dialog.styles.js';
import { toCssLength } from '../shared/dom.js';
import { styles } from './drawer.styles.js';

export type DrawerSide = 'left' | 'right' | 'top' | 'bottom';

/** Why a drawer is closing. */
export type DrawerCloseReason = DialogCloseReason;

export type DrawerCloseDetail = DialogCloseDetail;

export type DrawerActionDetail = DialogActionDetail;

/**
 * Drawer: a panel that slides in from an edge of the screen, over a scrim, with
 * a title, a description, a body and footer actions. It is a native `<dialog>`
 * opened with `showModal()`, so the page behind it is inert and focus is trapped
 * inside; the page also stops scrolling while it is open.
 *
 * The drawer owns its closing, as a native `<dialog>` does. Escape, a press on
 * the scrim, the close button and the invoker command `--close` fire the
 * cancelable `hmi-close` with the `reason`, then close it; `preventDefault()`
 * keeps it open. `close-label` names the close button and `hide-close` drops
 * it. A `<button commandfor="id" command="--open">` opens it with no script.
 * Footer actions given as an `actions` array fire `hmi-action` with the
 * action's `value` and do not close it: set `open` to `false` from the listener.
 *
 * `side` is the edge it comes from. `size` is its width for `left` and `right`
 * and its height for `top` and `bottom`: a number of px, or any CSS length. The
 * default is 40 base units wide, or 36 high, and never more than 90% of the
 * screen. `heading` and `description` are plain-text defaults of the `title` and
 * `description` slots. There is no `title` property: `title` is the native
 * tooltip attribute on every element. The drawer is named by its title; with no
 * title, by `label`, or the host's `aria-label`, or its `aria-labelledby`
 * naming an element inside it: the page outside is inert, and is not read.
 *
 * @tag hmi-drawer
 * @slot - The body, in a scrolling area between the description and the footer.
 * @slot title - The heading, in an `<h2>`. Defaults to `heading`.
 * @slot description - Supporting text under the title. Defaults to `description`.
 * @slot actions - The footer buttons. Defaults to the `actions` array.
 * @fires {CustomEvent<DrawerCloseDetail>} hmi-close - Escape, a press on the scrim, the close button or the `--close` command, before the drawer closes. Cancelable: `preventDefault()` keeps it open.
 * @fires {CustomEvent<DrawerActionDetail>} hmi-action - A button rendered from the `actions` array was activated.
 * @csspart base - The `<dialog>`.
 * @csspart panel - The `<dialog>`, under its panel-group name.
 * @csspart header - The row around the title, the description and the close button.
 * @csspart title - The `<h2>` around the title.
 * @csspart description - The paragraph around the description.
 * @csspart close - The close button.
 * @csspart body - The area around the default slot.
 * @csspart footer - The row around the actions.
 * @csspart action - A button rendered from the `actions` array.
 *
 * @example
 * <hmi-drawer open side="right" heading="Filters" description="Tune the result set.">
 *   <hmi-button slot="actions" variant="primary">Apply</hmi-button>
 * </hmi-drawer>
 */
@customElement('hmi-drawer')
export class HmiDrawer extends HmiDialog {
    static override styles = [baseStyles, dialogHeaderStyles, styles];

    /** The edge the panel slides in from. @default 'right' */
    @property({ reflect: true }) accessor side: DrawerSide = 'right';

    /** The panel's width for `left` and `right`, its height for `top` and `bottom`: a number of px, or any CSS length. Defaults to 40 base units wide, 36 high; never more than 90% of the screen. */
    @property() accessor size: string | number | undefined;

    protected override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (!changed.has('size')) return;
        if (this.size === undefined || this.size === '') {
            this.style.removeProperty('--_size');
        } else {
            this.style.setProperty('--_size', toCssLength(this.size));
        }
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-drawer': HmiDrawer;
    }
}
