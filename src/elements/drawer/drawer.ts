import type { PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogActionDetail,
    type DialogCloseDetail,
    type DialogCloseReason,
    HmiDialog,
} from '../shared/dialog.js';
import { dialogStyles } from '../shared/dialog.styles.js';
import { toCssLength } from '../shared/dom.js';
import { styles } from './drawer.styles.js';

/** The edge a drawer comes from: `start` and `end` follow the text direction, `left` and `right` don't. */
export type DrawerSide = 'left' | 'right' | 'start' | 'end' | 'top' | 'bottom';

/** Why a drawer is closing. */
export type DrawerCloseReason = DialogCloseReason;

export type DrawerCloseDetail = DialogCloseDetail;

export type DrawerActionDetail = DialogActionDetail;

/**
 * Drawer: a panel that slides in from an edge of the screen, over a scrim, with
 * a title, a description, a body and footer actions. It is a native `<dialog>`
 * opened with `showModal()`, so the page behind it is inert and focus is trapped
 * inside; the page also stops scrolling while it is open. The header and the
 * footer stay in place, and only the body scrolls. It slides out the way it
 * came, and doesn't move under reduced motion.
 *
 * The drawer owns its closing, as a native `<dialog>` does. Escape, a press on
 * the scrim, the close button and the invoker command `--close` fire the
 * cancelable `hmi-close` with the `reason`, then close it; `preventDefault()`
 * keeps it open. `close-label` names the close button and `hide-close` drops
 * it. A `<button commandfor="id" command="--open">` opens it with no script.
 * Footer actions given as an `actions` array fire `hmi-action` with the
 * action's `value` and do not close it: set `open` to `false` from the listener.
 *
 * `side` is the edge it comes from: `left` and `right` are the screen's,
 * `start` and `end` follow the text direction, so a `start` drawer is on the
 * right in right-to-left text. `size` is the width of a side drawer and the
 * height of a `top` or `bottom` one: a number of px, or any CSS length. A side
 * drawer is 40 base units wide by default, and grows past that, wider than a
 * phone, to keep its footer's labels on one line; a `top` or `bottom` drawer
 * fits its content. Neither is ever more than 90% of the screen.
 *
 * The footer keeps its buttons on one row: wider than a phone their labels
 * stay on one line, and on a phone they wrap inside the buttons, and only a
 * button that still doesn't fit goes to a second row. `heading` and `description` are plain-text defaults of the `title` and
 * `description` slots. There is no `title` property: `title` is the native
 * tooltip attribute on every element. The drawer is named by its title; with no
 * title, by `label`, or the host's `aria-label`, or its `aria-labelledby`
 * naming an element inside it: the page outside is inert, and is not read.
 *
 * @tag hmi-drawer
 * @slot - The body, in the area that scrolls between the header and the footer.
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
 * @csspart body - The area around the default slot, which scrolls.
 * @csspart footer - The row around the actions, under a rule.
 * @csspart action - A button rendered from the `actions` array.
 *
 * @example
 * <hmi-drawer open side="right" heading="Filters" description="Tune the result set.">
 *   <hmi-button slot="actions" variant="primary">Apply</hmi-button>
 * </hmi-drawer>
 */
@customElement('hmi-drawer')
export class HmiDrawer extends HmiDialog {
    static override styles = [baseStyles, dialogStyles, styles];

    /** The edge the panel slides in from: `left`, `right`, `top` or `bottom`, or `start` or `end`, which follow the text direction. @default 'right' */
    @property({ reflect: true }) accessor side: DrawerSide = 'right';

    /** The width of a side drawer, the height of a `top` or `bottom` one: a number of px, or any CSS length. A side drawer is 40 base units wide by default, a `top` or `bottom` one fits its content; never more than 90% of the screen. */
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
