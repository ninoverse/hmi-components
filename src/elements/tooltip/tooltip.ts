import { html, isServer, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    HmiHoverPanel,
    type HoverPanelOpenChangeDetail,
} from '../shared/hover-panel.js';
import { hoverPanelStyles } from '../shared/hover-panel.styles.js';
import type { PlacementSide } from '../shared/positioning.js';
import { styles } from './tooltip.styles.js';

export type TooltipSide = PlacementSide;

export type TooltipOpenChangeDetail = HoverPanelOpenChangeDetail;

// How long after a tooltip closes the next one opens with no delay, so the
// pointer can move along a toolbar reading each, as native toolbars allow.
const WARM_MS = 300;
// Shared by every tooltip on the page: how many are open, and when the last
// one closed.
let shown = 0;
let lastHidden = Number.NEGATIVE_INFINITY;

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

type Reference = 'aria-label' | 'aria-description';

/**
 * Tooltip: a small bubble that names or describes its trigger, shown when the
 * pointer rests on the trigger or keyboard focus reaches it, and hidden when
 * they leave or on Escape. The bubble is a `popover="hint"` element in the top
 * layer, so no overflowing ancestor clips it, and it follows the trigger as
 * the page scrolls or resizes; while the trigger is scrolled entirely out of
 * view, the bubble hides, and shows again when it is back. It flips to the other side when its own has no
 * room, slides along the screen's edge, and wraps a long label; its arrow
 * points at the trigger's middle wherever it ends up.
 *
 * The pointer can move onto the bubble, which stays open while it is there,
 * so a magnified screen can be read. Once one tooltip has shown, the next one
 * opens at once for 300 ms after it closes. Escape closes the bubble and goes
 * no further, so a dialog or popover around it stays open.
 *
 * The trigger is the `trigger` slot, and the text is `label`, or the `label`
 * slot for rich content. A trigger cannot point at a bubble inside a shadow
 * root, so the element gives the trigger the text, plain, itself: as its
 * `aria-label` when the trigger has no name of its own (no text, image `alt`,
 * `aria-label`, `aria-labelledby` or `label`), so an icon button needs only
 * the tooltip; as its `aria-description` otherwise; and nothing when the text
 * is the trigger's name already. It leaves an `aria-label` or
 * `aria-description` the trigger has of its own alone. The bubble is
 * `role="tooltip"`.
 *
 * The trigger must take focus, as a button or a link does, or keyboard users
 * never see the bubble. A touch screen has no hover, so it never shows a
 * tooltip: put nothing there that a user needs and can't find otherwise. The
 * bubble holds no controls: the pointer can reach it, the keyboard can't. For
 * those, use `hmi-hover-card`.
 *
 * The host and the `trigger` wrapper have no box (`display: contents`), so
 * layout styles such as `grid-column` or `flex` go on the slotted trigger,
 * not on the tooltip.
 *
 * The element owns `open`: it follows the pointer and focus. Setting `open`
 * yourself shows or hides the bubble at once and fires nothing.
 *
 * @tag hmi-tooltip
 * @slot trigger - The element the tooltip describes: the first element slotted is the anchor.
 * @slot label - The bubble's content, text and inline elements without controls. Defaults to `label`.
 * @fires {CustomEvent<TooltipOpenChangeDetail>} hmi-open-change - The bubble opened or closed because the pointer, focus, Escape or the browser said so. Not cancelable, and not fired when `open` is set from code.
 * @csspart trigger - The wrapper around the trigger slot.
 * @csspart base - The bubble.
 *
 * @example
 * <hmi-tooltip label="Copy">
 *   <hmi-button slot="trigger" variant="secondary">Copy</hmi-button>
 * </hmi-tooltip>
 */
@customElement('hmi-tooltip')
export class HmiTooltip extends HmiHoverPanel {
    static override styles = [baseStyles, hoverPanelStyles, styles];

    /** The side of the trigger the bubble sits on, when it has room there. @default 'top' */
    @property({ reflect: true }) accessor side: TooltipSide = 'top';

    /** The bubble's text: the default of the `label` slot, and the trigger's name or description. */
    @property() accessor label = '';

    /** How long the pointer or focus must stay on the trigger before the bubble shows, in ms. @default 200 */
    @property({ type: Number }) accessor delay = 200;

    @query('slot[name="label"]')
    private accessor labelSlot!: HTMLSlotElement | null;

    // The name or description this element put on a trigger, so that it is
    // only ever removed or changed there, and a trigger's own is left alone.
    #given:
        | { trigger: Element; attribute: Reference; text: string }
        | undefined;
    // Whether this tooltip counts in `shown`.
    #counted = false;
    // Watches the trigger and the label slot's content for text changes.
    #watch: MutationObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#watch = new MutationObserver(() => this.requestUpdate());
        if (this.hasUpdated) this.#observe();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#watch?.disconnect();
        this.#watch = undefined;
        this.#count(false);
    }

    protected override placementSide(): PlacementSide {
        return this.side;
    }

    protected override openDelayMs(): number {
        const warm = shown > 0 || Date.now() - lastHidden < WARM_MS;
        return warm ? 0 : this.delay;
    }

    // Time to cross the gap from the trigger onto the bubble.
    protected override closeDelayMs(): number {
        return 100;
    }

    protected override gap(): number {
        return 8;
    }

    protected override panelRole(): string {
        return 'tooltip';
    }

    protected override hasContent(): boolean {
        return this.#text() !== '' || this.#slotted().length > 0;
    }

    protected override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (isServer) return;
        this.#count(this.open);
    }

    #count(open: boolean): void {
        if (open === this.#counted) return;
        this.#counted = open;
        if (open) {
            shown += 1;
        } else {
            shown -= 1;
            lastHidden = Date.now();
        }
    }

    // What the label slot holds: its nodes with something in them.
    #slotted(): Node[] {
        return (this.labelSlot?.assignedNodes() ?? []).filter(
            (node) =>
                node instanceof Element || collapse(node.textContent ?? ''),
        );
    }

    // The text a screen reader gets: the label slot's, or `label`.
    #text(): string {
        const slotted = this.#slotted();
        if (slotted.length > 0) {
            return collapse(slotted.map((node) => node.textContent).join(' '));
        }
        return collapse(this.label);
    }

    // The trigger's name without this element's `aria-label`, or `null` when
    // it has none.
    #nameOf(trigger: Element): string | null {
        const ours =
            this.#given?.trigger === trigger &&
            this.#given.attribute === 'aria-label' &&
            trigger.getAttribute('aria-label') === this.#given.text;
        const labelledBy = trigger.getAttribute('aria-labelledby');
        if (labelledBy) {
            const root = trigger.getRootNode() as Document | ShadowRoot;
            const text = collapse(
                labelledBy
                    .split(/\s+/)
                    .map((id) => root.getElementById?.(id)?.textContent ?? '')
                    .join(' '),
            );
            if (text) return text;
        }
        const label = trigger.getAttribute('aria-label');
        if (label && !ours) return collapse(label);
        const property = (trigger as { label?: unknown }).label;
        if (
            trigger.localName.startsWith('hmi-') &&
            typeof property === 'string' &&
            collapse(property)
        ) {
            return collapse(property);
        }
        const text = collapse(trigger.textContent ?? '');
        if (text) return text;
        const inner = trigger.querySelector(
            'img[alt]:not([alt=""]), [aria-label]:not([aria-label=""])',
        );
        if (inner) {
            return collapse(
                inner.getAttribute('aria-label') ??
                    inner.getAttribute('alt') ??
                    '',
            );
        }
        return null;
    }

    protected override syncTrigger(trigger: Element | null): void {
        this.#observe();
        const text = this.#text();
        let want: Reference | undefined;
        if (trigger && text) {
            const name = this.#nameOf(trigger);
            if (name === null) want = 'aria-label';
            else if (name.toLowerCase() !== text.toLowerCase()) {
                want = 'aria-description';
            }
        }
        const given = this.#given;
        if (given && (given.trigger !== trigger || given.attribute !== want)) {
            if (given.trigger.getAttribute(given.attribute) === given.text) {
                given.trigger.removeAttribute(given.attribute);
            }
            this.#given = undefined;
        }
        if (!trigger || !want) return;
        if (this.#given) {
            if (this.#given.text !== text) {
                trigger.setAttribute(want, text);
                this.#given.text = text;
            }
        } else if (!trigger.hasAttribute(want)) {
            trigger.setAttribute(want, text);
            this.#given = { trigger, attribute: want, text };
        }
    }

    // Text changes in the trigger or the label slot change what the trigger
    // is given; attributes aren't watched, so writing them doesn't loop.
    #observe(): void {
        const watch = this.#watch;
        if (!watch) return;
        watch.disconnect();
        const options = { childList: true, characterData: true, subtree: true };
        const trigger = this.anchor;
        if (trigger) watch.observe(trigger, options);
        for (const node of this.#slotted()) watch.observe(node, options);
    }

    #onLabelChange(): void {
        this.requestUpdate();
    }

    protected override renderPanelContent() {
        return html`<slot name="label" @slotchange=${this.#onLabelChange}
            >${this.label}</slot
        >`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tooltip': HmiTooltip;
    }
}
