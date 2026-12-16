import {
    html,
    isServer,
    LitElement,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { property, query } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { supportsPopover } from './dom.js';
import { emit } from './events.js';
import {
    type PlacementAlign,
    type PlacementSide,
    PositionController,
} from './positioning.js';

export interface HoverPanelOpenChangeDetail {
    /** Whether the panel is open now. */
    open: boolean;
}

// The hover panels open now, the last opened last: Escape closes only the last.
const openPanels: HmiHoverPanel[] = [];

// The least time the pointer gets to cross the gap from the trigger onto the
// panel, whatever the close delay, so a panel that closes at once can still be
// reached.
const GAP_GRACE_MS = 100;

/**
 * What the hover panels (tooltip, hover-card) share: a floating panel that opens
 * when the pointer enters or focus reaches its trigger, after a delay, and closes
 * when they leave. The panel is a `popover="hint"` element in the top layer, and
 * `PositionController` keeps it against the trigger while it is open. Where the
 * browser has no `hint` the value reads as `manual`, and where it has no Popover
 * API the panel is a fixed-position element the element shows and hides.
 *
 * The element owns `open`. The pointer, focus, Escape and the browser (another
 * hint opening, an outside press) change it and fire `hmi-open-change` with the
 * new state; setting `open` yourself opens or closes it at once and fires nothing.
 * It stays open while the pointer is on the trigger or the panel, keyboard
 * focus is on the trigger, or any focus is in the panel; focus a press gave
 * the trigger holds nothing, so a panel doesn't stay behind after a click once
 * the pointer has gone. While the trigger is scrolled entirely out of view,
 * in a scrolling box or off the screen, the panel hides and stays open, and
 * shows again when the trigger is back; one with focus inside closes. Leaving the trigger always leaves the pointer
 * 100 ms to cross onto the panel. Escape closes the last panel opened and goes
 * no further, so it doesn't also close a dialog or a popover the panel sits
 * in. A panel that closes with focus inside gives it back to the trigger.
 *
 * A subclass is the element: it brings its `@customElement` tag, its styles, its
 * own properties, the delays and the placement through the protected methods, and
 * what the panel holds in `renderPanelContent()`.
 */
export class HmiHoverPanel extends LitElement {
    /** Whether the panel is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    @query('.panel') protected accessor panel!: HTMLElement;
    @query('slot[name="trigger"]')
    private accessor triggerSlot!: HTMLSlotElement;

    readonly #position = new PositionController(this, {
        anchor: () => this.anchor,
        panel: () => this.panel,
        side: () => this.placementSide(),
        align: () => this.alignment(),
        offset: () => this.gap(),
        onAnchorHidden: (hidden) => this.#onAnchorHidden(hidden),
    });

    // The pending open or close.
    #timer: ReturnType<typeof setTimeout> | undefined;
    // The window listener that closes the panel on Escape, while it is open.
    #escape: AbortController | undefined;
    // What holds it open: the pointer on the trigger or the panel, and
    // keyboard focus in either.
    #pointer = false;
    #focus = false;
    // Whether focus was in the panel as it began to close, and whether it is
    // being given back to the trigger, which opens nothing.
    #focusWasInside = false;
    #restoring = false;

    /** The element the panel is placed against: the first element in the `trigger` slot. */
    protected get anchor(): Element | null {
        return this.triggerSlot?.assignedElements()[0] ?? null;
    }

    /** How long the pointer or focus must stay on the trigger before the panel opens, in ms. */
    protected openDelayMs(): number {
        return 0;
    }

    /** How long after the pointer or focus leaves before the panel closes, in ms. */
    protected closeDelayMs(): number {
        return 0;
    }

    /** The side of the trigger the panel sits on. */
    protected placementSide(): PlacementSide {
        return 'bottom';
    }

    /** How the panel lines up with the trigger along its side. */
    protected alignment(): PlacementAlign {
        return 'center';
    }

    /** The gap between the trigger and the panel, in px. */
    protected gap(): number {
        return 6;
    }

    /** The panel's `part`. */
    protected panelPart(): string {
        return 'base';
    }

    /** The panel's `role`, if it has one. */
    protected panelRole(): string | undefined {
        return undefined;
    }

    /** What the panel holds. */
    protected renderPanelContent(): TemplateResult {
        return html`<slot></slot>`;
    }

    /** Called with the trigger as it is now, when the trigger or the element's properties change. */
    protected syncTrigger(_trigger: Element | null): void {}

    /** Whether the panel has anything to show: the pointer and focus open nothing when it hasn't. */
    protected hasContent(): boolean {
        return true;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        // A panel taken out of the document leaves the top layer: show it again
        // when it comes back still open.
        if (!isServer && this.hasUpdated && this.open) this.#sync();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#cancel();
        this.#escape?.abort();
        this.#escape = undefined;
        this.#unstack();
        this.#pointer = false;
        this.#focus = false;
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (isServer) return;
        this.syncTrigger(this.anchor);
        if (changed.has('open')) this.#sync();
        else if (this.open) this.#position.update();
    }

    // Brings the panel in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        const native = supportsPopover();
        if (this.open) {
            if (native && !panel.matches(':popover-open')) panel.showPopover();
            this.#listenForEscape();
            this.#position.start();
        } else {
            if (native) {
                // Its beforetoggle notes whether focus was inside, and its
                // toggle gives focus back.
                if (panel.matches(':popover-open')) panel.hidePopover();
            } else {
                this.#focusWasInside = this.#focusInside();
                this.#restoreFocus();
            }
            this.#escape?.abort();
            this.#escape = undefined;
            this.#unstack();
            this.#position.stop();
            panel.removeAttribute('data-anchor-hidden');
        }
    }

    // The trigger scrolled out of view: the panel hides until it is back, and
    // stays open. One that holds focus closes, giving focus back, so focus
    // isn't lost in a hidden panel.
    #onAnchorHidden(hidden: boolean): void {
        if (hidden && this.#focusInside()) {
            this.#cancel();
            this.#setOpen(false);
            return;
        }
        this.panel.toggleAttribute('data-anchor-hidden', hidden);
    }

    // On the window, before anything else hears it: a dialog or popover the
    // panel sits in would close on the same key, and a handled Escape's
    // default is what the browser closes them with.
    #listenForEscape(): void {
        this.#escape?.abort();
        this.#escape = new AbortController();
        this.#unstack();
        openPanels.push(this);
        window.addEventListener(
            'keydown',
            (event) => {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                if (openPanels.at(-1) !== this) return;
                event.preventDefault();
                event.stopPropagation();
                this.#cancel();
                this.#setOpen(false);
            },
            { capture: true, signal: this.#escape.signal },
        );
    }

    // Whether focus is in the panel's content: slotted, so in the tree the
    // element is in, where a control with a shadow root of its own, such as
    // hmi-button, is the active element, or in the element's own shadow root.
    #focusInside(): boolean {
        if (this.shadowRoot?.activeElement) return true;
        const active = (this.getRootNode() as Document | ShadowRoot)
            .activeElement;
        return (
            !!active && this.contains(active) && !this.anchor?.contains(active)
        );
    }

    // Gives focus back to the trigger if the panel closed with focus inside
    // it, unless focus has moved on since. The trigger taking it opens
    // nothing.
    #restoreFocus(): void {
        if (!this.#focusWasInside) return;
        this.#focusWasInside = false;
        const active = document.activeElement;
        if (active && active !== document.body && !this.#focusInside()) return;
        const trigger = this.anchor as HTMLElement | null;
        if (!trigger) return;
        this.#restoring = true;
        try {
            trigger.focus({ preventScroll: true });
        } finally {
            this.#restoring = false;
        }
    }

    #unstack(): void {
        const at = openPanels.indexOf(this);
        if (at >= 0) openPanels.splice(at, 1);
    }

    #cancel(): void {
        if (this.#timer === undefined) return;
        clearTimeout(this.#timer);
        this.#timer = undefined;
    }

    // Opens or closes after the delay, and lets a later enter or leave take the
    // pending one back.
    #schedule(open: boolean, least = 0): void {
        this.#cancel();
        if (this.open === open) return;
        if (open && !this.hasContent()) return;
        const delay = open
            ? this.openDelayMs()
            : Math.max(least, this.closeDelayMs());
        if (delay > 0) {
            this.#timer = setTimeout(() => {
                this.#timer = undefined;
                this.#setOpen(open);
            }, delay);
        } else {
            this.#setOpen(open);
        }
    }

    // A change the pointer, focus, Escape or the browser made: it is told to the
    // consumer. Nothing is told for a change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<HoverPanelOpenChangeDetail>(this, 'hmi-open-change', { open });
    }

    // The browser closed the panel by itself: Escape, an outside press, or another
    // hint opening. When the element closed it, `open` is already false.
    #onToggle(event: ToggleEvent): void {
        if (event.newState !== 'closed') return;
        this.#cancel();
        this.#setOpen(false);
        this.#restoreFocus();
    }

    // Fires before the panel hides, however it hides, while what it holds can
    // still have focus.
    #onBeforeToggle(event: ToggleEvent): void {
        if (event.newState === 'closed') {
            this.#focusWasInside = this.#focusInside();
        }
    }

    #onEnter(): void {
        this.#pointer = true;
        this.#schedule(true);
    }

    // Leaving the trigger leaves the pointer time to cross onto the panel.
    #onTriggerLeave(): void {
        this.#pointer = false;
        if (!this.#focus) this.#schedule(false, GAP_GRACE_MS);
    }

    #onPanelLeave(): void {
        this.#pointer = false;
        if (!this.#focus) this.#schedule(false);
    }

    // Focus from the keyboard on the trigger opens the panel and holds it;
    // focus a press gave the trigger leaves that to the pointer. Focus given
    // back to the trigger as the panel closed opens nothing.
    #onFocusIn(event: FocusEvent): void {
        const target = event.composedPath()[0];
        this.#focus =
            target instanceof Element && target.matches(':focus-visible');
        if (this.#focus && !this.#restoring) this.#schedule(true);
    }

    // Any focus in the panel holds it open: the user is working in it, from
    // the keyboard or after a press on a button or a field.
    #onPanelFocusIn(): void {
        this.#focus = true;
        this.#cancel();
    }

    // Focus moving between the trigger and the panel's content stays inside.
    #onFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget;
        if (
            next instanceof Node &&
            (this.contains(next) || this.shadowRoot?.contains(next))
        ) {
            return;
        }
        this.#focus = false;
        if (!this.#pointer) this.#schedule(false);
    }

    #onTriggerChange(): void {
        if (isServer) return;
        this.syncTrigger(this.anchor);
        if (this.open) this.#position.update();
    }

    override render() {
        return html`<span
                part="trigger"
                class="trigger"
                @mouseenter=${this.#onEnter}
                @mouseleave=${this.#onTriggerLeave}
                @focusin=${this.#onFocusIn}
                @focusout=${this.#onFocusOut}
                ><slot
                    name="trigger"
                    @slotchange=${this.#onTriggerChange}
                ></slot
            ></span>
            <div
                part=${this.panelPart()}
                class="panel"
                popover="hint"
                role=${ifDefined(this.panelRole())}
                @beforetoggle=${this.#onBeforeToggle}
                @toggle=${this.#onToggle}
                @mouseenter=${this.#onEnter}
                @mouseleave=${this.#onPanelLeave}
                @focusin=${this.#onPanelFocusIn}
                @focusout=${this.#onFocusOut}
            >
                ${this.renderPanelContent()}
            </div>`;
    }
}
