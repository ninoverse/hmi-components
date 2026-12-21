import { html, isServer, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { baseStyles } from '../shared/base.styles.js';
import { activeElementDeep, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { matchesHotkey } from '../shared/hotkey.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { statusIcon } from '../shared/status-icon.js';
import {
    activeToastStack,
    claimToasts,
    getToasts,
    holdToasts,
    isToastRelay,
    releaseToastStack,
    releaseToasts,
    subscribeToasts,
    type ToastContent,
    type ToastItem,
    type ToastVariant,
    toast,
} from '../shared/toast.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './toast.styles.js';

export type {
    ToastAction,
    ToastContent,
    ToastItem,
    ToastOptions,
    ToastVariant,
} from '../shared/toast.js';
export { toast } from '../shared/toast.js';

/** Detail of `hmi-dismiss`. */
export interface ToastDismissDetail {
    /** The id `toast.show()` returned for the toast. */
    id: number;
}

const closeIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    aria-hidden="true"
>
    <path d="M4 4l8 8M12 4l-8 8" />
</svg>`;

/** Where the stack sits: the bottom or the top of the screen, at its start, centre or end, which follow the text direction. */
export type ToastPlacement =
    | 'bottom-end'
    | 'bottom-start'
    | 'bottom-center'
    | 'top-end'
    | 'top-start'
    | 'top-center';

/** The tone screen readers hear before a toast's text, by variant, unless `variantLabels` rewords it. */
const VARIANT_LABELS: Record<ToastVariant, string> = {
    info: 'Info:',
    success: 'Success:',
    warning: 'Warning:',
    danger: 'Error:',
};

interface Announcement {
    readonly id: number;
    readonly text: string;
}

// The toasts a stack has announced, so the stack that takes the queue over, a
// dialog's or the page's again, does not announce them twice.
const announced = new Set<number>();

const plain = (content: ToastContent | undefined): string =>
    typeof content === 'string' ? content : (content?.textContent ?? '').trim();

/**
 * Toast stack: shows the toasts that `toast.show()` queues, pinned to a corner or
 * an edge of the screen by `placement`. Mount one near your app root and raise
 * toasts from anywhere with the `toast` object (`toast.success('Saved', 'Changes
 * are live.')`; `import { toast } from '@ninoverse/hmi-components/wc/toast'`, or
 * `HmiElements.toast` in the drop-in bundle). Each toast has a `variant` (`info`,
 * `success`, `warning` or `danger`), an optional `title` and `body`, text or a DOM
 * node the caller built, a `duration` in milliseconds (4000 by default, `0` to stay
 * until dismissed) and an optional `action`, a button such as Undo that runs its
 * `onAction` and dismisses the toast.
 *
 * The stack is a `popover="manual"` element in the top layer, so the page's
 * overflow cannot clip it, and, while it shows the queue, a region landmark named
 * by `label`. It shows at most
 * `max` toasts; the others wait their turn, their clocks not started. While the
 * pointer or focus is in the stack, or the page is hidden, every clock stops, and
 * goes on with the time it had left. Screen readers hear each toast once, as it
 * shows, with its tone first ("Error:"): a danger toast at once, the others
 * politely. A toast's text is read from a node's `textContent` for that.
 *
 * The keyboard: `hotkey`, such as `F8`, moves focus to the newest toast, and Escape
 * in the stack gives it back. When the toast that has focus goes, focus moves to
 * the next one, or back to where it was before the stack.
 *
 * The close button asks to dismiss a toast with the cancelable `hmi-dismiss`, on
 * this element even while a dialog shows the toast; the timer, an action and
 * `toast.dismiss(id)` fire nothing.
 *
 * One stack shows the queue at a time: the last one connected. A modal dialog
 * (modal, drawer, confirm-dialog, command-palette) makes everything outside it
 * inert, so while one is open it shows the toasts in a stack of its own, inside the
 * dialog, with the settings of the stack it covers, and gives them back when it
 * closes. A queue belongs to one copy of the module, so the `wc/toast` module and
 * the drop-in bundle each have their own.
 *
 * @tag hmi-toast
 * @fires {CustomEvent<ToastDismissDetail>} hmi-dismiss - The user pressed a toast's close button. Cancelable: `preventDefault()` keeps the toast. Not fired for the timer, an action or `toast.dismiss(id)`.
 * @csspart base - The stack.
 * @csspart list - The stack, under its role name.
 * @csspart toast - One toast. `data-variant` is its variant, and `data-leaving` is `true` while it plays its exit animation.
 * @csspart panel - One toast, under its panel-group name.
 * @csspart icon - A toast's status icon.
 * @csspart content - The title and the body of a toast.
 * @csspart title - A toast's heading line.
 * @csspart body - A toast's message line.
 * @csspart action - A toast's action button.
 * @csspart close - A toast's close button.
 *
 * @example
 * <hmi-toast hotkey="F8"></hmi-toast>
 * <script type="module">
 *   import { toast } from '@ninoverse/hmi-components/wc/toast';
 *   toast.success('Saved', 'Changes synced to the cloud.');
 * </script>
 */
@customElement('hmi-toast')
export class HmiToast extends LitElement {
    static override styles = [baseStyles, visuallyHiddenStyles, styles];

    /** Accessible name of each toast's close button. @default 'Dismiss' */
    @property({ attribute: 'dismiss-label' }) accessor dismissLabel = 'Dismiss';

    /** Accessible name of the stack's region landmark. @default 'Notifications' */
    @property() accessor label = 'Notifications';

    /** Where the stack sits; `start` and `end` follow the text direction. Below 480px wide the stack spans the screen. @default 'bottom-end' */
    @property() accessor placement: ToastPlacement = 'bottom-end';

    /** How many toasts show at once; the others wait their turn. `0` shows them all. @default 3 */
    @property({ type: Number }) accessor max = 3;

    /** A key that moves focus to the newest toast, such as `F8` or `mod+shift+n` (`mod` is ⌘ on Apple systems, Ctrl elsewhere). Empty for none. @default '' */
    @property() accessor hotkey = '';

    /** The tone words screen readers hear before a toast, by variant, such as `{ danger: 'Errore:' }`. A property only. @default {} */
    @property({ type: Object, attribute: false })
    accessor variantLabels: Partial<Record<ToastVariant, string>> = {};

    @state() private accessor items: readonly ToastItem[] = [];
    // Whether this stack shows the queue now.
    @state() private accessor active = false;
    @state() private accessor announcements: readonly Announcement[] = [];

    @query('.list') private accessor list!: HTMLElement;

    #unsubscribe: (() => void) | undefined;
    #listeners: AbortController | undefined;
    #claimed = false;
    // The stack a dialog's relay stands in for, whose settings it takes.
    #covers: HmiToast | undefined;
    // What had focus before it came into the stack, to give it back.
    #origin: HTMLElement | null = null;
    readonly #pointerHold = {};
    readonly #focusHold = {};

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#listeners = new AbortController();
        document.addEventListener('keydown', (event) => this.#onHotkey(event), {
            signal: this.#listeners.signal,
        });
        this.#unsubscribe = subscribeToasts((next) => this.#receive(next));
        if (isToastRelay(this)) {
            // A dialog's relay takes the queue only from a stack it covers.
            const below = activeToastStack();
            if (below instanceof HmiToast) {
                this.#covers = below;
                this.#claim();
            }
        } else {
            this.#claim();
        }
        this.#receive(getToasts());
        if (this.hasUpdated) this.#open();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
        this.#unsubscribe?.();
        this.#unsubscribe = undefined;
        if (this.#claimed) releaseToastStack(this);
        this.#claimed = false;
        this.#covers = undefined;
        this.active = false;
        // Nothing here will tell the clocks that the pointer or focus has left.
        releaseToasts(this.#pointerHold);
        releaseToasts(this.#focusHold);
    }

    protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
        if (changed.has('max') && this.#claimed && !this.#covers) this.#claim();
    }

    protected override updated(): void {
        if (isServer) return;
        this.#open();
        // A stack with nothing in it, or one that no longer shows the queue,
        // holds nothing.
        const shown = this.shadowRoot?.querySelector('.toast');
        if (!this.active || !shown) releaseToasts(this.#pointerHold);
        if (!this.shadowRoot?.activeElement) releaseToasts(this.#focusHold);
    }

    #claim(): void {
        claimToasts(this, this.#settings.max);
        this.#claimed = true;
    }

    // The settings it shows the queue with: its own, or a relay's covered stack's.
    get #settings(): HmiToast {
        return this.#covers ?? this;
    }

    // The stack stays open while the element is connected: it holds the live
    // regions that announce a toast, and one that appeared with its first toast
    // would not.
    #open(): void {
        const list = this.list;
        // An update can still be queued when the element has just been taken out.
        if (!this.isConnected || !list || !supportsPopover()) return;
        if (list.matches(':popover-open')) return;
        list.showPopover();
    }

    #receive(next: readonly ToastItem[]): void {
        const focused = this.#focusedId();
        const active = this.#claimed && activeToastStack() === this;
        const before = this.items;
        this.items = next;
        this.active = active;
        if (focused !== undefined) {
            const item = next.find((candidate) => candidate.id === focused);
            if (!active || !item || item.leaving)
                this.#moveFocusFrom(focused, before);
        }
        const queued = new Set(next.map((item) => item.id));
        for (const id of announced) if (!queued.has(id)) announced.delete(id);
        const kept = this.announcements.filter((entry) =>
            next.some((item) => item.id === entry.id && !item.leaving),
        );
        const added: Announcement[] = [];
        if (active) {
            for (const item of next) {
                if (item.waiting || item.leaving || announced.has(item.id))
                    continue;
                announced.add(item.id);
                added.push({ id: item.id, text: this.#spoken(item) });
            }
        }
        if (added.length > 0 || kept.length !== this.announcements.length)
            this.announcements = [...kept, ...added];
    }

    #tone(variant: ToastVariant): string {
        return this.#settings.variantLabels[variant] ?? VARIANT_LABELS[variant];
    }

    #spoken(item: ToastItem): string {
        return [this.#tone(item.variant), plain(item.title), plain(item.body)]
            .filter((part) => part !== '')
            .join(' ');
    }

    #shown(): readonly ToastItem[] {
        return this.active ? this.items.filter((item) => !item.waiting) : [];
    }

    #focusedId(): number | undefined {
        const focused = this.shadowRoot?.activeElement;
        const item = focused?.closest<HTMLElement>('.toast');
        return item ? Number(item.dataset.id) : undefined;
    }

    // The toast that has focus is going: focus moves to the next one shown, else
    // the one before, else back to where it was before the stack.
    #moveFocusFrom(id: number, before: readonly ToastItem[]): void {
        const order = before.filter((item) => !item.waiting && !item.leaving);
        const at = order.findIndex((item) => item.id === id);
        const shown = new Set(this.#shown().map((item) => item.id));
        const candidates = [
            ...order.slice(at + 1),
            ...order.slice(0, at).reverse(),
        ];
        const target = candidates.find(
            (item) =>
                shown.has(item.id) &&
                !this.items.find((next) => next.id === item.id)?.leaving,
        );
        void this.updateComplete.then(() => {
            if (target && this.#focusToast(target.id)) return;
            const origin = this.#origin;
            this.#origin = null;
            if (origin?.isConnected) origin.focus();
        });
    }

    // Focuses the first button of a toast; returns whether it found one.
    #focusToast(id: number): boolean {
        const button = this.shadowRoot?.querySelector<HTMLElement>(
            `.toast[data-id="${id}"] button`,
        );
        button?.focus();
        return !!button;
    }

    #onHotkey(event: KeyboardEvent): void {
        const hotkey = this.#settings.hotkey;
        if (!hotkey || !this.active || event.repeat || event.defaultPrevented)
            return;
        if (!matchesHotkey(hotkey, event)) return;
        const newest = this.#shown()
            .filter((item) => !item.leaving)
            .at(-1);
        if (!newest) return;
        event.preventDefault();
        const from = activeElementDeep(document) as HTMLElement | null;
        if (!from || !this.list.contains(from)) this.#origin = from;
        this.#focusToast(newest.id);
    }

    #inStack(node: EventTarget | null): boolean {
        return node instanceof Node && !!this.list?.contains(node);
    }

    #onFocusIn(event: FocusEvent): void {
        if (!this.#inStack(event.relatedTarget))
            this.#origin =
                (event.relatedTarget as HTMLElement | null) ?? this.#origin;
        holdToasts(this.#focusHold);
    }

    #onFocusOut(event: FocusEvent): void {
        if (!this.#inStack(event.relatedTarget)) releaseToasts(this.#focusHold);
    }

    #onKeyDown(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || !this.#origin?.isConnected) return;
        // Escape gives focus back, and does not reach a dialog around the stack.
        event.preventDefault();
        event.stopPropagation();
        const origin = this.#origin;
        this.#origin = null;
        origin.focus();
    }

    // The close button asks; a listener that cancels keeps the toast. A relay
    // asks on the stack it covers, where the page listens.
    #dismiss(id: number): void {
        const proceed = emit<ToastDismissDetail>(
            this.#settings,
            'hmi-dismiss',
            { id },
            { cancelable: true },
        );
        if (proceed) toast.dismiss(id);
    }

    #act(item: ToastItem): void {
        item.action?.onAction();
        toast.dismiss(item.id);
    }

    #renderToast(item: ToastItem): TemplateResult {
        const { id, action } = item;
        return html`<div
            part="toast panel"
            class="toast"
            data-id=${id}
            data-variant=${item.variant}
            data-leaving=${item.leaving ? 'true' : 'false'}
        >
            <span part="icon" class="icon">${statusIcon(item.variant)}</span>
            <div part="content" class="content">
                <span class="visually-hidden">${this.#tone(item.variant)}</span>
                ${item.title ? html`<p part="title" class="title">${item.title}</p>` : nothing}
                ${item.body ? html`<p part="body" class="body">${item.body}</p>` : nothing}
            </div>
            ${
                action
                    ? html`<button
                          part="action"
                          class="action"
                          type="button"
                          @click=${() => this.#act(item)}
                      >
                          ${action.label}
                      </button>`
                    : nothing
            }
            <button
                part="close"
                class="close"
                type="button"
                aria-label=${this.#settings.dismissLabel}
                @click=${() => this.#dismiss(id)}
            >
                ${closeIcon}
            </button>
        </div>`;
    }

    override render() {
        const settings = this.#settings;
        const urgent = new Set(
            this.items
                .filter((item) => item.variant === 'danger')
                .map((item) => item.id),
        );
        const polite = this.announcements.filter(
            (entry) => !urgent.has(entry.id),
        );
        const assertive = this.announcements.filter((entry) =>
            urgent.has(entry.id),
        );
        return html`${renderLiquidFilter()}
            <div
                part="base list"
                class="list"
                popover="manual"
                role=${settings.label && this.active ? 'region' : nothing}
                aria-label=${(this.active && settings.label) || nothing}
                data-placement=${settings.placement}
                @pointerover=${() => holdToasts(this.#pointerHold)}
                @pointerout=${(event: PointerEvent) => {
                    if (!this.#inStack(event.relatedTarget))
                        releaseToasts(this.#pointerHold);
                }}
                @focusin=${this.#onFocusIn}
                @focusout=${this.#onFocusOut}
                @keydown=${this.#onKeyDown}
            >
                ${repeat(
                    this.#shown(),
                    (item) => item.id,
                    (item) => this.#renderToast(item),
                )}
                <div class="visually-hidden" aria-live="polite">
                    ${repeat(
                        polite,
                        (entry) => entry.id,
                        (entry) => html`<p>${entry.text}</p>`,
                    )}
                </div>
                <div class="visually-hidden" aria-live="assertive">
                    ${repeat(
                        assertive,
                        (entry) => entry.id,
                        (entry) => html`<p>${entry.text}</p>`,
                    )}
                </div>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-toast': HmiToast;
    }
}
