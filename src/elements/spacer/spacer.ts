import { html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './spacer.styles.js';

export type SpacerSize = 'small' | 'medium' | 'large';
export type SpacerAxis = 'vertical' | 'horizontal';

/**
 * Inserts empty space between siblings. Its sizes are the structure's spacing
 * steps, `--space-4`, `--space-8` and `--space-11`, the ones `hmi-flex`'s and
 * `hmi-grid`'s `gap` use, so they follow the structure as a gap does. An
 * unknown `size` or `axis` keeps the medium vertical default.
 *
 * In a flex container the spacer takes its size along the container's
 * direction, whatever `axis` says. Elsewhere `axis` picks height (vertical) or
 * width (horizontal); a horizontal spacer is inline-block, so it also spaces
 * inline content without breaking the line. `grow` instead takes the free
 * space of a flex container, pushing its neighbours apart; outside flex it does
 * nothing.
 *
 * For even spacing, a `gap` on the container is usually the better tool; a
 * spacer inside a gap adds to it. A size of your own is the host's `height` or
 * `width`, with `flex-basis` too inside a flex container.
 *
 * Purely presentational: the host sets `aria-hidden="true"` unless you set
 * `aria-hidden` yourself.
 *
 * @tag hmi-spacer
 *
 * @example
 * <hmi-spacer size="large"></hmi-spacer>
 * @example
 * <hmi-flex><span>Left</span><hmi-spacer grow></hmi-spacer><span>Right</span></hmi-flex>
 */
@customElement('hmi-spacer')
export class HmiSpacer extends LitElement {
    static override styles = [baseStyles, styles];

    /** Length of the gap: the structure's `--space-4`, `--space-8` or `--space-11`. Ignored with `grow`. @default 'medium' */
    @property({ reflect: true }) accessor size: SpacerSize = 'medium';

    /** Direction the space applies along outside a flex container. Ignored with `grow`. @default 'vertical' */
    @property({ reflect: true }) accessor axis: SpacerAxis = 'vertical';

    /** Fills the free space of a flex container instead of a fixed size. @default false */
    @property({ type: Boolean, reflect: true }) accessor grow = false;

    override connectedCallback(): void {
        super.connectedCallback();
        if (!this.hasAttribute('aria-hidden')) {
            this.setAttribute('aria-hidden', 'true');
        }
    }

    override render() {
        return html``;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-spacer': HmiSpacer;
    }
}
