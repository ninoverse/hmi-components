import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import type { HmiMenu, MenuFocusTarget } from '../menu/menu.js';
import { baseStyles } from '../shared/base.styles.js';
import { supportsPopover, toCssLength } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { PositionController } from '../shared/positioning.js';
import { styles } from './popover.styles.js';

export type PopoverAlign = 'start' | 'end';

export interface PopoverOpenChangeDetail {
    /** Whether the popover is open now. */
    open: boolean;
}

/**
 * Popover: a floating panel anchored to a trigger. The panel is a
 * `popover="auto"` element in the top layer, so it is never clipped by an
 * overflowing ancestor, and the browser closes it on an outside click or Escape
 * and when another popover opens.
 *
 * The element owns `open`: it follows the browser. A press on the trigger, an
 * outside click, Escape, focus moving out of the trigger and the panel, and
 * the trigger scrolled out of view change it and fire `hmi-open-change` with the new state; setting `open`
 * yourself opens or closes it and fires nothing. The trigger is the `trigger`
 * slot, and it gets `aria-expanded`: the disclosure pattern, where the panel's
 * content is read right after the trigger. A trigger that opens a menu or a
 * dialog says so with its own `aria-haspopup`.
 *
 * The panel opens under the trigger, from its start edge (`align="start"`) or
 * ending at its end edge (`end`), in the trigger's text direction, as wide as
 * the trigger at least. It stays on the screen: it opens above when there is
 * more room there, slides along the edge it would cross, and scrolls inside
 * when it is taller than the room it has. It follows the trigger as the page
 * scrolls or resizes, and closes once the trigger is scrolled entirely out of
 * view, in a scrolling box or off the screen.
 *
 * On open, focus stays on the trigger, or goes to the first element in the
 * panel with `autofocus`. When the panel closes with focus inside it, focus goes
 * back to the trigger.
 *
 * Holding an `hmi-menu`, it is a menu button: Enter, Space and ArrowDown on the
 * trigger open it with focus on the menu's first item, ArrowUp on its last, and
 * ArrowDown or ArrowUp on the trigger of an open menu move into it. Choosing an
 * item, the menu's `hmi-action`, closes it. The trigger says it opens a menu
 * with its own `aria-haspopup="menu"`.
 *
 * Holding an `hmi-menu`, the panel also grows no wider than 40 base units,
 * 320px, unless the trigger or `width` is wider: a long item wraps rather
 * than stretching the menu across the page.
 *
 * Where the browser has no Popover API, the same panel is a fixed-position
 * element that the element shows and hides, and the element closes it on an
 * outside press or Escape itself.
 *
 * @tag hmi-popover
 * @slot - The panel's content.
 * @slot trigger - The element that opens and closes the popover: the first element slotted is the anchor.
 * @fires {CustomEvent<PopoverOpenChangeDetail>} hmi-open-change - The user opened or closed the popover: a press on the trigger, an outside click, Escape, focus leaving it, an item chosen in a menu inside it, or the trigger scrolled out of view. Not cancelable, and not fired when `open` is set from code.
 * @csspart trigger - The wrapper around the trigger slot.
 * @csspart base - The floating panel.
 * @csspart panel - The floating panel, under its panel-group name.
 *
 * @example
 * <hmi-popover align="end" width="320">
 *   <hmi-button slot="trigger" variant="secondary">Open</hmi-button>
 *   Anchored to the trigger's end edge.
 * </hmi-popover>
 */
@customElement('hmi-popover')
export class HmiPopover extends LitElement {
    static override styles = [baseStyles, styles];

    /** Whether the popover is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** Which edge of the trigger the panel lines up with, in its text direction: its start edge, or its end edge. @default 'start' */
    @property({ reflect: true }) accessor align: PopoverAlign = 'start';

    /** The panel's minimum width: a number of px, or any CSS length (a plain number in an attribute is px). Defaults to the trigger's width. */
    @property() accessor width: string | number | undefined;

    // Whether the panel holds an `hmi-menu`, which caps its width.
    @state() private accessor holdsMenu = false;

    @query('.panel') private accessor panel!: HTMLElement;
    @query('slot[name="trigger"]')
    private accessor triggerSlot!: HTMLSlotElement;

    readonly #position = new PositionController(this, {
        anchor: () => this.#trigger(),
        panel: () => this.panel,
        align: () => (this.align === 'end' ? 'end' : 'start'),
        offset: 6,
        matchWidth: true,
        onAnchorHidden: (hidden) => {
            if (hidden) this.#setOpen(false);
        },
    });

    // Whether the popover was open when the pointer went down on the trigger: the
    // browser's light dismiss closes it on that very press, so the click that
    // follows must not open it again.
    #openAtPress: boolean | undefined;
    // The document listeners while it is open: focus moving out and, where there
    // is no Popover API, an outside press and Escape.
    #listeners: AbortController | undefined;
    // The trigger the popover last gave `aria-expanded` to.
    #ariaTrigger: Element | undefined;
    // Whether focus was in the panel as it started closing.
    #focusWasInside = false;
    // Which item of a menu inside takes focus as the panel opens from the keyboard.
    #focusMenu: MenuFocusTarget | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        // A panel taken out of the document leaves the top layer: show it again
        // when it comes back still open.
        if (!isServer && this.hasUpdated && this.open) this.#sync();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (changed.has('width')) this.#applyWidth();
        if (isServer) return;
        if (changed.has('open')) this.#sync();
        else if (changed.has('align') && this.open) this.#position.update();
    }

    #trigger(): Element | null {
        return this.triggerSlot?.assignedElements()[0] ?? null;
    }

    #applyWidth(): void {
        if (this.width === undefined || this.width === '') {
            this.panel.style.removeProperty('--_min-width');
        } else {
            this.panel.style.setProperty(
                '--_min-width',
                toCssLength(this.width),
            );
        }
    }

    // `aria-expanded` follows `open`, on the current trigger only.
    #syncAria(): void {
        const trigger = this.#trigger();
        if (this.#ariaTrigger && this.#ariaTrigger !== trigger) {
            this.#ariaTrigger.removeAttribute('aria-expanded');
        }
        this.#ariaTrigger = trigger ?? undefined;
        trigger?.setAttribute('aria-expanded', String(this.open));
    }

    // Whether focus is in the panel's content, in the tree the popover is in.
    #focusInside(): boolean {
        const active = (this.getRootNode() as Document | ShadowRoot)
            .activeElement;
        return (
            !!active &&
            this.contains(active) &&
            !this.#trigger()?.contains(active)
        );
    }

    // Brings the panel in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        this.#syncAria();
        const native = supportsPopover();
        if (this.open) {
            if (native) {
                if (!panel.matches(':popover-open')) panel.showPopover();
            }
            this.#listen(native);
            this.#position.start();
            this.#focusOnOpen();
            this.#focusMenuOnOpen();
        } else {
            this.#focusMenu = undefined;
            this.#listeners?.abort();
            this.#listeners = undefined;
            if (native) {
                // Its beforetoggle, which fires at once, notes whether focus
                // was inside, so focus goes back now rather than a task later
                // at its toggle, which then finds nothing to do.
                if (panel.matches(':popover-open')) panel.hidePopover();
            } else {
                this.#focusWasInside = this.#focusInside();
            }
            this.#restoreFocus();
            this.#position.stop();
        }
    }

    // The first element in the panel with `autofocus`. The browser's own
    // popover focusing steps look only in the panel's tree, which slotted
    // content is not in.
    #focusOnOpen(): void {
        const target = this.querySelector<
            HTMLElement & { updateComplete?: Promise<unknown> }
        >(
            ':scope > :not([slot])[autofocus], :scope > :not([slot]) [autofocus]',
        );
        if (!target) return;
        const focus = () => {
            if (this.open && !target.contains(document.activeElement)) {
                target.focus();
            }
        };
        focus();
        // A custom element that has not rendered yet has nothing to delegate
        // focus to.
        void target.updateComplete?.then(focus);
    }

    // The `hmi-menu` the panel holds, if it holds one.
    #menu(): HmiMenu | null {
        return this.querySelector<HmiMenu>(':scope > hmi-menu:not([slot])');
    }

    // A menu opened from the keyboard takes focus on its first or last item,
    // once it has rendered.
    #focusMenuOnOpen(): void {
        const target = this.#focusMenu;
        this.#focusMenu = undefined;
        const menu = this.#menu();
        if (!target || !menu) return;
        void menu.updateComplete.then(() => {
            if (this.open) menu.focusItem(target);
        });
    }

    // Gives focus back to the trigger if the panel closed with focus inside it,
    // unless focus has moved on since, such as into another popover's
    // `autofocus` field as that one opened. It doesn't scroll: a trigger
    // scrolled out of view closed it.
    #restoreFocus(): void {
        if (!this.#focusWasInside) return;
        this.#focusWasInside = false;
        const active = document.activeElement;
        if (!active || active === document.body || this.#focusInside()) {
            (this.#trigger() as HTMLElement | null)?.focus({
                preventScroll: true,
            });
        }
    }

    // Focus moving out of the trigger and the panel closes it. Without the
    // Popover API there is no light dismiss either: an outside press or Escape
    // closes the panel.
    #listen(native: boolean): void {
        this.#listeners?.abort();
        this.#listeners = new AbortController();
        const { signal } = this.#listeners;
        const outside = (event: Event) => !event.composedPath().includes(this);
        document.addEventListener(
            'focusin',
            (event) => {
                if (outside(event)) this.#setOpen(false);
            },
            { signal },
        );
        if (native) return;
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (outside(event)) this.#setOpen(false);
            },
            { capture: true, signal },
        );
        document.addEventListener(
            'keydown',
            (event) => {
                if (event.key === 'Escape') this.#setOpen(false);
            },
            { signal },
        );
    }

    // A change the user made: it is told to the consumer. Nothing is told for a
    // change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<PopoverOpenChangeDetail>(this, 'hmi-open-change', { open });
    }

    // Fires before the panel hides, however it hides, while what it holds can
    // still have focus.
    #onBeforeToggle(event: ToggleEvent): void {
        if (event.newState === 'closed') {
            this.#focusWasInside = this.#focusInside();
        }
    }

    // The browser closed the panel by itself: an outside click, Escape, or
    // another popover opening. When the element closed it, `open` is already
    // false and focus is already back.
    #onToggle(event: ToggleEvent): void {
        if (event.newState !== 'closed') return;
        this.#setOpen(false);
        this.#restoreFocus();
    }

    #onPointerDown(): void {
        this.#openAtPress = this.open;
        this.#focusMenu = undefined;
    }

    #onKeyDown(event: KeyboardEvent): void {
        this.#openAtPress = undefined;
        const menu = this.#menu();
        if (!menu || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        // Enter and Space click the trigger, which opens the panel.
        if (event.key === 'Enter' || event.key === ' ') {
            this.#focusMenu = this.open ? undefined : 'first';
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const target = event.key === 'ArrowDown' ? 'first' : 'last';
            if (this.open) {
                menu.focusItem(target);
            } else {
                this.#focusMenu = target;
                this.#setOpen(true);
            }
        }
    }

    // An item chosen in a menu inside closes the panel, which gives focus back
    // to the trigger.
    #onAction(event: Event): void {
        const source = event.composedPath()[0];
        if (source instanceof Element && source.localName === 'hmi-menu') {
            this.#setOpen(false);
        }
    }

    #onTriggerClick(): void {
        const wasOpen = this.#openAtPress ?? this.open;
        this.#openAtPress = undefined;
        this.#setOpen(!wasOpen);
    }

    #onContentChange(): void {
        this.holdsMenu = this.#menu() !== null;
    }

    #onTriggerChange(): void {
        if (isServer) return;
        this.#syncAria();
        // The anchor may be a new element: measure and observe it.
        if (this.open) this.#position.start();
    }

    override render() {
        return html`<span
                part="trigger"
                class="trigger"
                @pointerdown=${this.#onPointerDown}
                @keydown=${this.#onKeyDown}
                @click=${this.#onTriggerClick}
                ><slot
                    name="trigger"
                    @slotchange=${this.#onTriggerChange}
                ></slot
            ></span>
            <div
                part="base panel"
                class=${this.holdsMenu ? 'panel menu' : 'panel'}
                popover="auto"
                @beforetoggle=${this.#onBeforeToggle}
                @toggle=${this.#onToggle}
                @hmi-action=${this.#onAction}
            >
                ${renderLiquidFilter()}
                <slot @slotchange=${this.#onContentChange}></slot>
            </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-popover': HmiPopover;
    }
}
