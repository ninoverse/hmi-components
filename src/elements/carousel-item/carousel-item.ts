import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { applyTemplate } from '../shared/format.js';
import { styles } from './carousel-item.styles.js';

/**
 * One slide of an `hmi-carousel`: any content, such as an image, a card or a
 * paragraph. Assistive technology reads it as a group described as a slide and
 * named by `label`, or by its place, "2 of 5" from the carousel's
 * `slide-label`, when `label` is unset.
 *
 * The carousel says which slide is shown: the others are `inert`, out of the
 * Tab order and away from assistive technology, while they stay in the layout,
 * so a swipe draws the next one as it comes in.
 *
 * @tag hmi-carousel-item
 * @slot - The slide's content.
 * @csspart base - The slide's box.
 *
 * @example
 * <hmi-carousel-item label="Line 2 at dawn"><img src="line-2.jpg" alt=""></hmi-carousel-item>
 */
@customElement('hmi-carousel-item')
export class HmiCarouselItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The slide's name, read with it; unset, the name is its place, such as "2 of 5". @default undefined */
    @property() accessor label: string | undefined;

    /** The slide is the one shown. The carousel sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor current = true;

    /** The slide's place among the carousel's, from 1, and how many there are, with the carousel's template for its name. The carousel sets it. @internal */
    @property({ attribute: false }) accessor place:
        | { n: number; count: number; template: string }
        | undefined;

    readonly #internals = isServer ? undefined : this.attachInternals();

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (isServer || !this.#internals) return;
        this.#internals.role = 'group';
        this.#internals.ariaRoleDescription = 'slide';
        this.#internals.ariaLabel =
            this.label ||
            (this.place
                ? applyTemplate(this.place.template, {
                      n: this.place.n,
                      count: this.place.count,
                  })
                : null);
        if (changed.has('current')) this.inert = !this.current;
    }

    override render() {
        return html`<div part="base" class="base"><slot></slot></div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-carousel-item': HmiCarouselItem;
    }
}
