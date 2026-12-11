import { html, isServer, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../button/button.js';
import '../spinner/spinner.js';
import { styles as modalStyles } from '../modal/modal.styles.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    type DialogCloseReason,
    HmiDialogBase,
    hasSlottedContent,
    ScrollingBodyController,
} from '../shared/dialog.js';
import { dialogStyles } from '../shared/dialog.styles.js';
import { activeElementDeep } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { styles } from './confirm-dialog.styles.js';

export type ConfirmDialogVariant = 'default' | 'danger';

/** Why a confirm dialog is cancelling: its Cancel button, Escape, or the invoker command `--close` or `--toggle`. */
export type ConfirmDialogCancelReason = Exclude<DialogCloseReason, 'backdrop'>;

export interface ConfirmDialogCancelDetail {
    /** What the user did: pressed Cancel, pressed Escape, or pressed a button with `command="--close"` or `"--toggle"`. */
    reason: ConfirmDialogCancelReason;
}

export type ConfirmDialogConfirmDetail = Record<string, never>;

// The input types where Enter submits a form, as one-line text fields.
const NOT_TEXT = new Set([
    'button',
    'checkbox',
    'color',
    'file',
    'hidden',
    'image',
    'radio',
    'range',
    'reset',
    'submit',
]);

/**
 * Confirmation dialog: a question, a cancel and a confirm button, for a
 * destructive or irreversible action. It is an alert dialog: a native
 * `<dialog>` opened with `showModal()`, so the page behind it is inert, focus is
 * trapped inside and the page stops scrolling, with the `alertdialog` role.
 *
 * It waits for an answer. Cancel, Escape and the invoker command `--close` fire
 * the cancelable `hmi-cancel` with the `reason`, then close it;
 * `preventDefault()` keeps it open. A press on the backdrop does nothing.
 * Confirm fires `hmi-confirm` and leaves it open: set `open` to `false` from the
 * listener, or set `loading` while the work runs, then close it. While
 * `loading`, nothing closes it, Confirm shows a spinner, and focus stays in the
 * dialog. Setting `open` from code fires nothing. With no script, a
 * `<button commandfor="id" command="--open">` opens it.
 *
 * On open, focus goes to Cancel when `variant` is `danger`, and to Confirm
 * otherwise, unless a slotted element has `autofocus`. Enter and Space press the
 * focused button, and Enter in a one-line field in the body confirms, as a
 * form's does. A key held down from before the dialog opened never answers it.
 *
 * The title stays at the top and the buttons at the bottom; the message and the
 * body between them scroll when they don't fit. While they do, the body is a tab
 * stop, so a keyboard can scroll it.
 *
 * `heading` and `description` are plain-text defaults of the `title` and
 * `description` slots; `confirm-label` and `cancel-label` are those of the
 * `confirm-label` and `cancel-label` slots. There is no `title` property:
 * `title` is the native tooltip attribute on every element. The dialog is named
 * by its title; with no title, by `label`, or the host's `aria-label`, and
 * described by its message.
 *
 * @tag hmi-confirm-dialog
 * @slot - More content under the message, such as a list of what goes or a field to type a name in. It scrolls with the message.
 * @slot title - The question, in an `<h2>`. Defaults to `heading`.
 * @slot description - The message under the title. Defaults to `description`.
 * @slot confirm-label - The confirm button's text. Defaults to `confirm-label`.
 * @slot cancel-label - The cancel button's text. Defaults to `cancel-label`.
 * @fires {CustomEvent<ConfirmDialogCancelDetail>} hmi-cancel - Cancel, Escape or the `--close` command, before the dialog closes. Cancelable: `preventDefault()` keeps it open.
 * @fires {CustomEvent<ConfirmDialogConfirmDetail>} hmi-confirm - Confirm was pressed, or Enter in a one-line field. The dialog stays open.
 * @csspart base - The `<dialog>`.
 * @csspart panel - The `<dialog>`, under its panel-group name.
 * @csspart header - The row around the title.
 * @csspart title - The `<h2>` around the title.
 * @csspart body - The scrolling area around the message and the default slot.
 * @csspart description - The paragraph around the message.
 * @csspart footer - The row around the two buttons.
 * @csspart cancel - The cancel button.
 * @csspart confirm - The confirm button.
 *
 * @example
 * <button commandfor="delete" command="--open">Delete the project</button>
 * <hmi-confirm-dialog id="delete" variant="danger" heading="Delete the project?" description="This can't be undone." confirm-label="Delete"></hmi-confirm-dialog>
 */
@customElement('hmi-confirm-dialog')
export class HmiConfirmDialog extends HmiDialogBase {
    static override styles = [baseStyles, dialogStyles, modalStyles, styles];

    /** The question, as plain text: the default of the `title` slot. */
    @property() accessor heading = '';

    /** The message under the title, as plain text: the default of the `description` slot. */
    @property() accessor description = '';

    /** The confirm button's text: the default of the `confirm-label` slot. @default 'Confirm' */
    @property({ attribute: 'confirm-label' }) accessor confirmLabel = 'Confirm';

    /** The cancel button's text: the default of the `cancel-label` slot. @default 'Cancel' */
    @property({ attribute: 'cancel-label' }) accessor cancelLabel = 'Cancel';

    /** `danger` styles the confirm button as destructive, and starts focus on Cancel. @default 'default' */
    @property({ reflect: true }) accessor variant: ConfirmDialogVariant =
        'default';

    /** While the confirmed action runs: both buttons are disabled, nothing closes the dialog, and Confirm shows a spinner. */
    @property({ type: Boolean, reflect: true }) accessor loading = false;

    /** What the spinner says while `loading`. @default 'Loading' */
    @property({ attribute: 'loading-label' }) accessor loadingLabel = 'Loading';

    /** Disables the confirm button, for example until a field is filled in. */
    @property({ type: Boolean, reflect: true, attribute: 'confirm-disabled' })
    accessor confirmDisabled = false;

    /** The accessible name of the dialog when it has no title. The host's `aria-label` names it too. */
    @property() accessor label = '';

    @query('dialog') private accessor dialogElement!: HTMLDialogElement;

    @state() private accessor titleSlotted = false;
    @state() private accessor descriptionSlotted = false;
    @state() private accessor bodySlotted = false;

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('dialog'),
        () => {
            const root = this.renderRoot as ShadowRoot | undefined;
            const title = root?.getElementById('title');
            const description = root?.getElementById('description');
            return {
                'aria-labelledby': title && !title.hidden ? [title] : [],
                'aria-describedby':
                    description && !description.hidden ? [description] : [],
            };
        },
    );

    readonly #body = new ScrollingBodyController(this);

    // The button that had focus when `loading` took it away.
    #focusBeforeLoading:
        | (HTMLElement & { updateComplete: Promise<boolean> })
        | null = null;

    constructor() {
        super();
        // Captured, so a repeated key is stopped before a button acts on it.
        if (!isServer) {
            this.addEventListener(
                'keydown',
                (event) => this.#onKeydown(event),
                true,
            );
        }
    }

    /* Cancel, Escape and `--close` ask with `hmi-cancel`. A press on the
       backdrop is no answer, and while loading nothing closes the dialog. */
    protected override requestClose(reason: string): boolean {
        if (reason === 'backdrop' || this.loading) return !this.open;
        const proceed = emit<ConfirmDialogCancelDetail>(
            this,
            'hmi-cancel',
            { reason: reason as ConfirmDialogCancelReason },
            { cancelable: true },
        );
        if (proceed) this.open = false;
        return !this.open;
    }

    /* Focus starts on the least destructive answer: Cancel for `danger`,
       Confirm otherwise. The buttons may not have rendered yet when the
       dialog opens with the page, so this waits for the one it focuses. */
    protected override focusOnOpen(): boolean {
        if (super.focusOnOpen()) return true;
        const target = this.#button(
            this.variant === 'danger' || this.confirmDisabled
                ? 'cancel'
                : 'confirm',
        );
        if (!target) return false;
        void target.updateComplete.then(() => {
            if (this.open && !this.#hasFocus(target)) target.focus();
        });
        return true;
    }

    /* A disabled button drops focus to the page as soon as it is disabled,
       during the render: which one had it is read before. */
    protected override willUpdate(changed: PropertyValues<this>): void {
        super.willUpdate(changed);
        if (changed.has('loading') && this.loading && this.open) {
            this.#focusBeforeLoading =
                [this.#button('confirm'), this.#button('cancel')].find(
                    (b) => b !== null && this.#hasFocus(b),
                ) ?? null;
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (changed.has('loading') && changed.get('loading') !== undefined) {
            this.#onLoadingChange();
        }
    }

    #button(name: 'cancel' | 'confirm') {
        return this.renderRoot?.querySelector<
            HTMLElement & { updateComplete: Promise<boolean> }
        >(`hmi-button[part="${name}"]`);
    }

    #hasFocus(element: Element): boolean {
        const active = activeElementDeep(document);
        return (
            active !== null &&
            (element === active ||
                element.contains(active) ||
                element.shadowRoot?.contains(active) === true)
        );
    }

    /* The dialog keeps focus while loading, and gives it back to the button
       that had it once that is enabled again. */
    #onLoadingChange(): void {
        if (!this.open) return;
        const dialog = this.dialogElement;
        const active = activeElementDeep(document);
        if (this.loading) {
            if (
                this.#focusBeforeLoading ||
                active === document.body ||
                active === null
            ) {
                dialog.focus();
            }
            return;
        }
        const target = this.#focusBeforeLoading;
        this.#focusBeforeLoading = null;
        if (target && active === dialog) {
            void target.updateComplete.then(() => {
                if (activeElementDeep(document) === dialog) target.focus();
            });
        }
    }

    #confirm(): void {
        if (this.loading || this.confirmDisabled) return;
        emit<ConfirmDialogConfirmDetail>(this, 'hmi-confirm', {});
    }

    /* A key held down from before the dialog opened repeats into it: a
       repeated Enter or Space never presses a button here. Enter in a one-line
       field confirms, as it submits a form. */
    #onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        if (event.repeat) {
            event.preventDefault();
            return;
        }
        if (
            event.key !== 'Enter' ||
            event.isComposing ||
            event.shiftKey ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey
        ) {
            return;
        }
        // The dialog renders no field of its own: any is the consumer's.
        const target = event.composedPath()[0];
        if (target instanceof HTMLInputElement && !NOT_TEXT.has(target.type)) {
            event.preventDefault();
            this.#confirm();
        }
    }

    #onSlotChange(event: Event, set: (hasContent: boolean) => void): void {
        set(hasSlottedContent(event.currentTarget as HTMLSlotElement));
    }

    override render() {
        const hasTitle = this.titleSlotted || this.heading !== '';
        const hasDescription =
            this.descriptionSlotted || this.description !== '';
        const hostLabel = this.#aria.aria('aria-label');
        const label = hasTitle
            ? undefined
            : this.label || (hostLabel === nothing ? undefined : hostLabel);
        return this.renderDialog(
            html`<div part="header" class="header" ?hidden=${!hasTitle}>
                    <h2 part="title" class="title" id="title" ?hidden=${!hasTitle}>
                        <slot
                            name="title"
                            @slotchange=${(e: Event) =>
                                this.#onSlotChange(e, (v) => {
                                    this.titleSlotted = v;
                                })}
                        ></slot
                        >${this.titleSlotted ? nothing : this.heading}
                    </h2>
                </div>
                <div
                    part="body"
                    class=${`body${hasTitle ? '' : ' first'}${hasDescription || this.bodySlotted ? '' : ' empty'}${this.bodySlotted ? ' filled' : ''}`}
                    tabindex=${this.#body.scrolls ? '0' : nothing}
                >
                    <p
                        part="description"
                        class="description"
                        id="description"
                        ?hidden=${!hasDescription}
                    >
                        <slot
                            name="description"
                            @slotchange=${(e: Event) =>
                                this.#onSlotChange(e, (v) => {
                                    this.descriptionSlotted = v;
                                })}
                        ></slot
                        >${this.descriptionSlotted ? nothing : this.description}
                    </p>
                    <slot
                        @slotchange=${(e: Event) =>
                            this.#onSlotChange(e, (v) => {
                                this.bodySlotted = v;
                            })}
                    ></slot>
                </div>
                <div part="footer" class="footer">
                    <hmi-button
                        part="cancel"
                        variant="ghost"
                        ?disabled=${this.loading}
                        @click=${() => this.requestClose('button')}
                    >
                        <slot name="cancel-label">${this.cancelLabel}</slot>
                    </hmi-button>
                    <hmi-button
                        part="confirm"
                        variant=${this.variant === 'danger' ? 'danger' : 'primary'}
                        ?disabled=${this.loading || this.confirmDisabled}
                        @click=${() => this.#confirm()}
                    >
                        ${
                            this.loading
                                ? html`<hmi-spinner
                                      slot="left-icon"
                                      size="small"
                                      label=${this.loadingLabel}
                                  ></hmi-spinner>`
                                : nothing
                        }
                        <slot name="confirm-label">${this.confirmLabel}</slot>
                    </hmi-button>
                </div>`,
            {
                labelledBy: hasTitle ? 'title' : undefined,
                describedBy: hasDescription ? 'description' : undefined,
                label,
                role: 'alertdialog',
                busy: this.loading,
            },
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-confirm-dialog': HmiConfirmDialog;
    }
}
