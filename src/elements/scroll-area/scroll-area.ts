import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './scroll-area.styles.js';

export type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both';

/* A digit-only attribute is a pixel count, as a React number was. */
const maxHeightConverter = {
    fromAttribute: (value: string | null): number | string | null =>
        value !== null && /^\d+(\.\d+)?$/.test(value) ? Number(value) : value,
};

/**
 * A scrollable container with themed scrollbars. The host itself is the scroll
 * container, so it scrolls as a `<div>` with `overflow: auto` would.
 * `orientation` picks the axis that scrolls; the other is hidden. Any other
 * value scrolls vertically.
 *
 * Limit its size as any box: `maxHeight`, or `max-height`, `height` or
 * `flex: 1` (with `min-height: 0`) on the host for a vertical area, and its
 * width for a horizontal one. In a flex row or a grid track it shrinks to fit
 * and scrolls, rather than widen its track. The host is `box-sizing:
 * border-box`, so its padding and border count within the limit, and its
 * padding scrolls with the content.
 *
 * `maxHeight` is set on the host when the element runs in the browser, and a
 * `max-height` in the page's CSS or the host's `style` wins over it. A server
 * render holds the limit only as CSS, so give it there as `style` (React's
 * `style` included).
 *
 * The host's scroll API and events are the native ones: `scrollTop`,
 * `scrollTo()`, `scroll` and `scrollend`, and `scroll-snap-type`,
 * `scroll-padding`, `overscroll-behavior` and `scrollbar-gutter` set on the
 * host. The thumb is `--outline`; the scrollbars of the content's own
 * scrollers, such as a code block's, stay native.
 *
 * Keyboard: when the content holds something focusable, Tab reaches that.
 * When it holds nothing focusable, Chrome and Firefox make the host itself a
 * tab stop that the arrow keys scroll; Safari doesn't, so give the host
 * `tabindex="0"`. A focusable area needs a name: `role="region"` and
 * `aria-label` on the host.
 *
 * @tag hmi-scroll-area
 * @slot - The scrollable content.
 * @csspart base - The block that holds the content, inside the scrolling host.
 *
 * @example
 * <hmi-scroll-area max-height="160" tabindex="0" role="region" aria-label="Release notes">…</hmi-scroll-area>
 */
@customElement('hmi-scroll-area')
export class HmiScrollArea extends LitElement {
    static override styles = [baseStyles, styles];

    /** Axis that scrolls; the other is hidden. @default 'vertical' */
    @property({ reflect: true }) accessor orientation: ScrollAreaOrientation =
        'vertical';

    /** Height at which the area starts to scroll: a number is pixels, a string is any CSS length. @default undefined */
    @property({ attribute: 'max-height', converter: maxHeightConverter })
    accessor maxHeight: number | string | undefined;

    override willUpdate(changed: PropertyValues<this>) {
        if (isServer || !changed.has('maxHeight')) return;
        const { maxHeight } = this;
        const value =
            typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;
        if (value) this.style.setProperty('--_max-height', value);
        else this.style.removeProperty('--_max-height');
    }

    override render() {
        return html`<div part="base" class="base"><slot></slot></div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-scroll-area': HmiScrollArea;
    }
}
