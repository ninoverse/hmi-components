import { html, isServer, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { toCssLength } from '../shared/dom.js';
import {
    HmiHoverPanel,
    type HoverPanelOpenChangeDetail,
} from '../shared/hover-panel.js';
import { hoverPanelStyles } from '../shared/hover-panel.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import type { PlacementAlign, PlacementSide } from '../shared/positioning.js';
import { styles } from './hover-card.styles.js';

export type HoverCardSide = PlacementSide;

export type HoverCardAlign = PlacementAlign;

export type HoverCardOpenChangeDetail = HoverPanelOpenChangeDetail;

type DetailsTarget = Element & {
    ariaDetailsElements: readonly Element[] | null;
};

// Ids the hover cards give content that has none, unique on the page.
let nextId = 0;

/**
 * Hover card: a rich card shown when the pointer rests on its trigger or
 * keyboard focus reaches it, that stays open while the pointer is over the
 * card or focus is inside it. The card is a `popover="hint"` element in the
 * top layer, so no overflowing ancestor clips it, and it follows the trigger
 * as the page scrolls or resizes; while the trigger is scrolled entirely out
 * of view, the card hides, and shows again when it is back, or closes if focus
 * is inside it. It flips to the other side when its own has
 * no room, slides along the screen's edge, goes below or above when neither
 * side of the trigger has room, and scrolls inside when it is taller than the
 * room it has.
 *
 * The trigger is the `trigger` slot. The card opens after `open-delay` ms and
 * closes `close-delay` ms after the pointer or focus leaves; leaving the
 * trigger always leaves the pointer 100 ms to cross onto the card. Escape
 * closes it at once and goes no further, so a dialog or popover around it
 * stays open. A press on the trigger closes it too. A card that closes with
 * focus inside gives focus back to the trigger. An empty card opens nothing.
 *
 * Tab from the trigger moves into the open card, so a link inside it can be
 * reached from the keyboard; focus in the card, from a press too, keeps it
 * open. The trigger gets `aria-details` pointing at the card's content, by
 * element reference, so screen readers can tell there is a card and go to
 * it; `hmi-link` and `hmi-button` pass it on to their inner control. A
 * content element with no id gets one, `hmi-hover-card-content-<n>`, never
 * one the page already uses, since Chromium drops a reference to a plain
 * container that has none; the element takes it off again when it lets the
 * content go. Put the content in an
 * element: bare text can't be pointed at. A trigger with an `aria-details`
 * of its own keeps it, and the content gets no id.
 *
 * The card adds to its trigger: it shows only to a pointer that rests or to
 * keyboard focus, so the trigger must take focus, as a link or a button
 * does, and what the card holds must be reachable another way too, such as
 * the page the trigger links to. A touch screen has no hover: a tap on a
 * button trigger opens the card, and a tap on a link follows it.
 *
 * The host and the `trigger` wrapper have no box (`display: contents`), so
 * layout styles such as `grid-column` or `flex` go on the slotted trigger,
 * not on the hover card.
 *
 * The element owns `open`: it follows the pointer and focus. Setting `open`
 * yourself shows or hides the card at once and fires nothing.
 *
 * @tag hmi-hover-card
 * @slot - The card's content, in an element, so the trigger can point at it.
 * @slot trigger - The element that opens the card: the first element slotted is the anchor.
 * @fires {CustomEvent<HoverCardOpenChangeDetail>} hmi-open-change - The card opened or closed because the pointer, focus, Escape or the browser said so. Not cancelable, and not fired when `open` is set from code.
 * @csspart trigger - The wrapper around the trigger slot.
 * @csspart base - The floating card.
 * @csspart panel - The floating card, under its panel-group name.
 *
 * @example
 * <hmi-hover-card side="bottom" align="start">
 *   <a slot="trigger" href="/ada">@ada</a>
 *   Ada Lovelace, mathematician.
 * </hmi-hover-card>
 */
@customElement('hmi-hover-card')
export class HmiHoverCard extends HmiHoverPanel {
    static override styles = [baseStyles, hoverPanelStyles, styles];

    /** The side of the trigger the card sits on. @default 'bottom' */
    @property({ reflect: true }) accessor side: HoverCardSide = 'bottom';

    /** How the card lines up with the trigger along its side. @default 'center' */
    @property({ reflect: true }) accessor align: HoverCardAlign = 'center';

    /** How long the pointer or focus must stay on the trigger before the card opens, in ms. @default 300 */
    @property({ type: Number, attribute: 'open-delay' })
    accessor openDelay = 300;

    /** How long after the pointer or focus leaves before the card closes, in ms. @default 150 */
    @property({ type: Number, attribute: 'close-delay' })
    accessor closeDelay = 150;

    /** The card's width: a number of px, or any CSS length (a plain number in an attribute is px), up to the screen's width. Without it the card takes its content's width, up to 40 base units. @default undefined */
    @property() accessor width: string | number | undefined;

    @query('slot:not([name])')
    private accessor contentSlot!: HTMLSlotElement | null;

    // The trigger this element gave `aria-details`, so that only that one is
    // ever cleared, and a trigger's own is left alone.
    #given: DetailsTarget | undefined;
    // The content this element gave an id, with the id, so that only an id
    // it gave is ever taken off.
    readonly #ids = new Map<Element, string>();

    protected override placementSide(): PlacementSide {
        return this.side;
    }

    protected override openDelayMs(): number {
        return this.openDelay;
    }

    protected override closeDelayMs(): number {
        return this.closeDelay;
    }

    protected override alignment(): PlacementAlign {
        return this.align;
    }

    protected override panelPart(): string {
        return 'base panel';
    }

    // Something to show: an element, or text that isn't only white space.
    protected override hasContent(): boolean {
        return (this.contentSlot?.assignedNodes() ?? []).some(
            (node) =>
                node instanceof Element || (node.textContent ?? '').trim(),
        );
    }

    protected override syncTrigger(trigger: Element | null): void {
        const target = trigger as DetailsTarget | null;
        const content = this.contentSlot?.assignedElements() ?? [];
        const given = this.#given;
        if (given && (given !== target || content.length === 0)) {
            given.ariaDetailsElements = null;
            given.removeAttribute('aria-details');
            this.#given = undefined;
        }
        const pointed =
            !!target &&
            content.length > 0 &&
            (this.#given === target || !target.hasAttribute('aria-details'));
        this.#name(pointed ? content : []);
        if (!target || !pointed) return;
        const now = target.ariaDetailsElements ?? [];
        if (
            now.length !== content.length ||
            now.some((element, i) => element !== content[i])
        ) {
            target.ariaDetailsElements = content;
        }
        this.#given = target;
    }

    // Gives each element the trigger points at an id when it has none, and
    // takes the ids it gave off the elements it no longer points at.
    // Chromium leaves a container with no role, id or text of its own out of
    // the accessibility tree, and an `aria-details` that points at it with
    // it, so a card wrapped in a plain `<div>` would point at nothing; an id
    // keeps it in, and changes nothing a user sees or hears.
    #name(content: readonly Element[]): void {
        const root = this.getRootNode() as Document | ShadowRoot;
        for (const [element, id] of this.#ids) {
            if (content.includes(element)) continue;
            if (element.id === id) element.removeAttribute('id');
            this.#ids.delete(element);
        }
        for (const element of content) {
            if (element.id || this.#ids.has(element)) continue;
            let id: string;
            do {
                nextId += 1;
                id = `hmi-hover-card-content-${nextId}`;
            } while (root.getElementById(id));
            element.id = id;
            this.#ids.set(element, id);
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        const given = this.#given;
        if (given && !this.contains(given)) {
            given.ariaDetailsElements = null;
            given.removeAttribute('aria-details');
            this.#given = undefined;
            this.#name([]);
        }
    }

    #onContentChange(): void {
        this.requestUpdate();
    }

    protected override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (changed.has('width')) this.#applyWidth();
    }

    #applyWidth(): void {
        if (isServer) return;
        if (this.width === undefined || this.width === '') {
            this.panel.style.removeProperty('--_width');
        } else {
            this.panel.style.setProperty('--_width', toCssLength(this.width));
        }
    }

    protected override renderPanelContent() {
        return html`${renderLiquidFilter()}<slot
                @slotchange=${this.#onContentChange}
            ></slot>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-hover-card': HmiHoverCard;
    }
}
