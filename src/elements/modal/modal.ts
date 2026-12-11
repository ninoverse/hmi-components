import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogActionDetail,
    type DialogCloseDetail,
    type DialogCloseReason,
    HmiDialog,
} from '../shared/dialog.js';
import { dialogHeaderStyles } from '../shared/dialog.styles.js';
import { styles } from './modal.styles.js';

export type { DialogAction } from '../shared/dialog.js';

export type ModalSize = 'medium' | 'large';

/** Why a modal is closing. */
export type ModalCloseReason = DialogCloseReason;

export type ModalCloseDetail = DialogCloseDetail;

export type ModalActionDetail = DialogActionDetail;

/**
 * Modal dialog: a panel over a scrim, with a header (title, description and a
 * close button), a body and footer actions. It is a native `<dialog>` opened
 * with `showModal()`, so the page behind it is inert and focus is trapped
 * inside; the page also stops scrolling while it is open. The header and the
 * footer keep their place, and only the body scrolls: while it does, it is a
 * tab stop, so a keyboard can scroll it. The footer keeps its buttons on one
 * row. Wider than a phone (600px), the panel grows to fit their labels on one
 * line, up to the large size; on a phone, labels wrap inside the buttons.
 *
 * The modal owns its closing, as a native `<dialog>` does. Escape, a press on
 * the backdrop, the close button and the invoker command `--close` fire the
 * cancelable `hmi-close` with the `reason`, then close it; `preventDefault()`
 * keeps it open, for a form with unsaved changes. Setting `open` from code
 * opens and closes it and fires nothing. Footer actions given as an `actions`
 * array fire `hmi-action` with the action's `value` and do not close it: set
 * `open` to `false` from the listener.
 *
 * With no script, a `<button commandfor="id" command="--open">` opens it, and
 * `--close` and `--toggle` close or toggle it. A form in the body submits from a
 * footer button slotted as `<hmi-button slot="actions" type="submit" form="…">`.
 *
 * On open, focus goes to the first slotted element with `autofocus`, or else to
 * the first focusable element: the close button, unless `hide-close` drops it.
 *
 * `heading` and `description` are plain-text defaults of the `title` and
 * `description` slots. There is no `title` property: `title` is the native
 * tooltip attribute on every element. The dialog is named by its title; with no
 * title, by `label`, or the host's `aria-label`, or its `aria-labelledby`
 * naming an element inside it: the page outside is inert, and is not read.
 *
 * @tag hmi-modal
 * @slot - The body, which scrolls when it is too tall.
 * @slot title - The heading, in an `<h2>`. Defaults to `heading`.
 * @slot description - Supporting text under the title. Defaults to `description`.
 * @slot actions - The footer buttons. Defaults to the `actions` array.
 * @fires {CustomEvent<ModalCloseDetail>} hmi-close - Escape, a press on the backdrop, the close button or the `--close` command, before the modal closes. Cancelable: `preventDefault()` keeps it open.
 * @fires {CustomEvent<ModalActionDetail>} hmi-action - A button rendered from the `actions` array was activated.
 * @csspart base - The `<dialog>`.
 * @csspart panel - The `<dialog>`, under its panel-group name.
 * @csspart header - The row around the title, the description and the close button.
 * @csspart title - The `<h2>` around the title.
 * @csspart description - The paragraph around the description.
 * @csspart close - The close button.
 * @csspart body - The scrolling area around the default slot.
 * @csspart footer - The row around the actions.
 * @csspart action - A button rendered from the `actions` array.
 *
 * @example
 * <button commandfor="edit" command="--open">Edit profile</button>
 * <hmi-modal id="edit" heading="Edit profile" description="Changes apply at once.">
 *   <hmi-button slot="actions" variant="primary">Save</hmi-button>
 * </hmi-modal>
 */
@customElement('hmi-modal')
export class HmiModal extends HmiDialog {
    static override styles = [baseStyles, dialogHeaderStyles, styles];

    /** The width preset. @default 'medium' */
    @property({ reflect: true }) accessor size: ModalSize = 'medium';
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-modal': HmiModal;
    }
}
