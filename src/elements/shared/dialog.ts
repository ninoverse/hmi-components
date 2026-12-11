import {
    html,
    isServer,
    LitElement,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { HostAriaController } from './aria.js';
import { type DialogAction, renderDialogActions } from './dialog-actions.js';
import { activeElementDeep, readSlots } from './dom.js';
import { emit } from './events.js';
import { renderLiquidFilter } from './panel.js';
import { lockScroll } from './scroll-lock.js';

export type { DialogAction } from './dialog-actions.js';

/** Why a dialog is closing: Escape, a press outside it, its close button, or an invoker command. */
export type DialogCloseReason = 'escape' | 'backdrop' | 'button' | 'command';

export interface DialogCloseDetail {
    /** What the user did: pressed Escape, pressed outside the dialog, pressed its close button, or pressed a button with `command="--close"` or `"--toggle"`. */
    reason: DialogCloseReason;
}

/** The invoker commands a dialog answers, from a `<button commandfor command>`. */
type DialogCommand = '--open' | '--close' | '--toggle';

export interface DialogActionDetail {
    /** The `value` of the `DialogAction` that was activated. */
    value: string;
}

/** The words that name a dialog: the ids of its title and description, or its own label. */
export interface DialogNaming {
    /** The `id` of the element that holds the title. */
    labelledBy?: string | undefined;
    /** The `id` of the element that holds the description. */
    describedBy?: string | undefined;
    /** The accessible name, for a dialog without a title. */
    label?: string | undefined;
}

/**
 * What every modal dialog shares: a native `<dialog>` opened with `showModal()`,
 * kept in step with `open`. The page behind is inert and stops scrolling while it
 * is open, and focus goes back to what had it when it closes.
 *
 * The dialog owns its closing. Escape, a press on the backdrop and the invoker
 * command `--close` fire the cancelable `hmi-close` with the `reason` first, and
 * the dialog closes unless a listener calls `preventDefault()`, as a native
 * `<dialog>`'s `cancel` does. `open` set from code opens and closes it and fires
 * nothing. A `<button commandfor="id" command="--open">` opens it, and
 * `--close` and `--toggle` close or toggle it, with no script.
 *
 * On open, focus goes to the first slotted element with `autofocus`, or else
 * where the browser puts it: the first focusable element in the dialog.
 *
 * A subclass is the element: it brings its `@customElement` tag, its styles and
 * its content, which it renders through `renderDialog()`, and it can close itself
 * the same way with `requestClose()`.
 */
export class HmiDialogBase extends LitElement {
    /** Whether the dialog is open. Set it from the `hmi-close` listener to close it. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    @query('dialog') private accessor dialog!: HTMLDialogElement;

    #restoreFocusTo: HTMLElement | null = null;
    #unlockScroll: (() => void) | undefined;
    // Whether a `cancel` the browser would not let us cancel has asked already
    // about the `close` that follows it.
    #asked = false;

    constructor() {
        super();
        if (!isServer) {
            this.addEventListener('command', (event) =>
                this.#onCommand(event as Event & { command: string }),
            );
        }
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override connectedCallback(): void {
        super.connectedCallback();
        // A dialog taken out of the document leaves the top layer: show it again
        // when it comes back still open.
        if (!isServer && this.hasUpdated) this.#sync();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#unlockScroll?.();
        this.#unlockScroll = undefined;
    }

    protected override updated(changed: PropertyValues): void {
        if (changed.has('open') && !isServer) this.#sync();
    }

    // Brings the `<dialog>` in step with `open`.
    #sync(): void {
        const dialog = this.dialog;
        if (!dialog) return;
        if (this.open && !dialog.matches(':modal')) {
            // A dialog taken out of the document keeps its `open` attribute but
            // leaves the top layer: close it before showing it again.
            if (dialog.open) dialog.close();
            this.#restoreFocusTo ??= activeElementDeep(
                document,
            ) as HTMLElement | null;
            dialog.showModal();
            this.#unlockScroll ??= lockScroll();
            this.#autofocus();
        } else if (!this.open) {
            if (dialog.open) dialog.close();
            this.#release();
        }
    }

    // The browser's dialog focusing steps find a native `autofocus` in the flat
    // tree, but not on a custom element such as `hmi-input`, which delegates it.
    #autofocus(): void {
        const target = this.querySelector<HTMLElement>('[autofocus]');
        if (target && !target.contains(document.activeElement)) target.focus();
    }

    // Lets the page scroll again and gives focus back to what had it.
    #release(): void {
        this.#unlockScroll?.();
        this.#unlockScroll = undefined;
        const target = this.#restoreFocusTo;
        this.#restoreFocusTo = null;
        if (target?.isConnected) target.focus?.();
    }

    /**
     * Fires the cancelable `hmi-close` with `reason`, then closes the dialog
     * unless a listener cancelled it. A listener that sets `open` itself keeps
     * what it set. Returns whether the dialog closed.
     */
    protected requestClose(reason: string): boolean {
        const proceed = emit<{ reason: string }>(
            this,
            'hmi-close',
            { reason },
            { cancelable: true },
        );
        if (proceed) this.open = false;
        return !this.open;
    }

    // Escape. The native close is held back, so the dialog closes only through
    // `open`, after `hmi-close`.
    #onCancel(event: Event): void {
        event.preventDefault();
        if (!event.cancelable) this.#asked = true;
        this.requestClose('escape');
    }

    // The browser closed the dialog by itself: a second Escape with no other
    // interaction in between cannot be cancelled. If `hmi-close` was cancelled,
    // or not asked yet and is cancelled now, the dialog opens again.
    #onClose(): void {
        const asked = this.#asked;
        this.#asked = false;
        if (!this.open || this.dialog.open) return;
        if (!asked && this.requestClose('escape')) return;
        if (this.open) this.dialog.showModal();
    }

    #onCommand(event: Event & { command: string }): void {
        const command = event.command as DialogCommand;
        if (command === '--open') this.open = true;
        else if (command === '--close' && this.open)
            this.requestClose('command');
        else if (command === '--toggle') {
            if (this.open) this.requestClose('command');
            else this.open = true;
        }
    }

    // A press outside the dialog's box lands on the `<dialog>` itself, through
    // the backdrop. The panel's own padding is inside the box.
    #onPointerDown(event: MouseEvent): void {
        if (event.target !== this.dialog) return;
        const box = this.dialog.getBoundingClientRect();
        const outside =
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom;
        if (outside) this.requestClose('backdrop');
    }

    /** The `<dialog>` around `content`, wired to Escape, the backdrop and `open`. */
    protected renderDialog(
        content: TemplateResult,
        naming: DialogNaming = {},
    ): TemplateResult {
        return html`<dialog
            part="base panel"
            class="panel"
            aria-labelledby=${naming.labelledBy ?? nothing}
            aria-describedby=${naming.describedBy ?? nothing}
            aria-label=${naming.label || nothing}
            @cancel=${this.#onCancel}
            @close=${this.#onClose}
            @mousedown=${this.#onPointerDown}
        >
            ${renderLiquidFilter()} ${content}
        </dialog>`;
    }
}

/**
 * What the dialog group (modal, drawer) shares on top of the base: a header with
 * the title, the description and a close button, a body that scrolls, and a
 * footer of actions. Footer actions given as an `actions` array fire
 * `hmi-action` with the action's `value`, and do not close the dialog.
 *
 * The close button fires `hmi-close` with `reason: 'button'`, as Escape and the
 * backdrop do with theirs. `close-label` names it, and `hide-close` drops it.
 * The dialog is named by its title, or else by `label`, or the host's
 * `aria-label` or `aria-labelledby`.
 *
 * A subclass is the element: it brings its `@customElement` tag, its styles and
 * its own properties.
 */
export class HmiDialog extends HmiDialogBase {
    /** The title, as plain text: the default of the `title` slot. */
    @property() accessor heading = '';

    /** Supporting text under the title: the default of the `description` slot. */
    @property() accessor description = '';

    /** The footer actions, rendered as buttons: the default of the `actions` slot. A property only: there is no attribute. @default [] */
    @property({ type: Array, attribute: false })
    accessor actions: DialogAction[] = [];

    /** The accessible name of the dialog when it has no title. The host's `aria-label` or `aria-labelledby` name it too. */
    @property() accessor label = '';

    /** The accessible name of the close button. @default 'Close' */
    @property({ attribute: 'close-label' }) accessor closeLabel = 'Close';

    /** Drops the close button, for a dialog whose footer has its own way out. */
    @property({ type: Boolean, reflect: true, attribute: 'hide-close' })
    accessor hideClose = false;

    // Whether a slot holds content of the consumer's: an element, or text that
    // is not blank. A slot another element forwards into this one counts through
    // what it holds.
    @state() private accessor titleSlotted = false;
    @state() private accessor descriptionSlotted = false;
    @state() private accessor actionsSlotted = false;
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

    /** Whether the body holds more than it shows, and so scrolls. */
    @state() private accessor bodyScrolls = false;

    #observer: ResizeObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#observer = new ResizeObserver(() => this.#measure());
        if (this.hasUpdated) this.#observe();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#observer = undefined;
    }

    protected override firstUpdated(): void {
        super.firstUpdated();
        this.#observe();
    }

    /* The body resizes with the panel and its slot with the content, which
       goes on growing once the body stops at the panel's limit: either can
       make the body start or stop scrolling. */
    #observe(): void {
        const observer = this.#observer;
        const body = this.renderRoot.querySelector('.body');
        if (!observer || !body) return;
        observer.observe(body);
        const content = body.querySelector('slot');
        if (content) observer.observe(content);
    }

    /* A body that scrolls is a tab stop, so a keyboard can scroll it when it
       holds nothing that takes focus. */
    #measure(): void {
        const body = this.renderRoot.querySelector('.body');
        if (!body) return;
        const { overflowY } = getComputedStyle(body);
        this.bodyScrolls =
            (overflowY === 'auto' || overflowY === 'scroll') &&
            body.scrollHeight > body.clientHeight;
    }

    #onSlotChange(event: Event, set: (hasContent: boolean) => void): void {
        const slot = event.currentTarget as HTMLSlotElement;
        set(
            slot
                .assignedNodes({ flatten: true })
                .some(
                    (node) =>
                        node.nodeType === Node.ELEMENT_NODE ||
                        (node.nodeType === Node.TEXT_NODE &&
                            (node.textContent ?? '').trim() !== ''),
                ),
        );
    }

    override render() {
        const hasTitle = this.titleSlotted || this.heading !== '';
        const hasDescription =
            this.descriptionSlotted || this.description !== '';
        const hasActions = this.actionsSlotted || this.actions.length > 0;
        const hasHeader = hasTitle || hasDescription || !this.hideClose;
        const hostLabel = this.#aria.aria('aria-label');
        return this.renderDialog(
            html`<div part="header" class="header" ?hidden=${!hasHeader}>
                    <div class="heading">
                        <h2
                            part="title"
                            class="title"
                            id="title"
                            ?hidden=${!hasTitle}
                        >
                            <slot
                                name="title"
                                @slotchange=${(e: Event) =>
                                    this.#onSlotChange(e, (v) => {
                                        this.titleSlotted = v;
                                    })}
                                ></slot
                            >${this.titleSlotted ? nothing : this.heading}
                        </h2>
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
                            >${
                                this.descriptionSlotted
                                    ? nothing
                                    : this.description
                            }
                        </p>
                    </div>
                    ${
                        this.hideClose
                            ? nothing
                            : html`<button
                                  part="close"
                                  class="close"
                                  type="button"
                                  aria-label=${this.closeLabel}
                                  @click=${() => this.requestClose('button')}
                              >
                                  <svg
                                      viewBox="0 0 16 16"
                                      fill="none"
                                      stroke="currentColor"
                                      stroke-width="2"
                                      stroke-linecap="round"
                                      aria-hidden="true"
                                  >
                                      <path d="M4 4l8 8M12 4l-8 8" />
                                  </svg>
                              </button>`
                    }
                </div>
                <div
                    part="body"
                    class=${`body${hasHeader ? '' : ' first'}${hasActions ? '' : ' last'}${this.bodySlotted ? '' : ' empty'}`}
                    tabindex=${this.bodyScrolls ? '0' : nothing}
                >
                    <slot
                        @slotchange=${(e: Event) =>
                            this.#onSlotChange(e, (v) => {
                                this.bodySlotted = v;
                            })}
                    ></slot>
                </div>
                <div part="footer" class="footer" ?hidden=${!hasActions}>
                    <slot
                        name="actions"
                        @slotchange=${(e: Event) =>
                            this.#onSlotChange(e, (v) => {
                                this.actionsSlotted = v;
                            })}
                        >${renderDialogActions(this.actions, (value) =>
                            emit<DialogActionDetail>(this, 'hmi-action', {
                                value,
                            }),
                        )}</slot
                    >
                </div>`,
            {
                labelledBy: hasTitle ? 'title' : undefined,
                describedBy: hasDescription ? 'description' : undefined,
                label: hasTitle
                    ? undefined
                    : this.label ||
                      (hostLabel === nothing ? undefined : hostLabel),
            },
        );
    }
}
