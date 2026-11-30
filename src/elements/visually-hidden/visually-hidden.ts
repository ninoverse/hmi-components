import { html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './visually-hidden.styles.js';

/**
 * Hides its content visually while keeping it available to assistive
 * technology (the standard `sr-only` clip technique). Use it for labels,
 * headings and live-region text that sighted users don't need.
 *
 * The host is the hidden box: a one-pixel box out of the flow, which takes no
 * room in a line, a flex row or a grid. There is no `as` property: wrap the
 * host in the element you need, such as
 * `<h2><hmi-visually-hidden>Title</hmi-visually-hidden></h2>`, so the heading
 * or label keeps its semantics. For a live region, put the role on the host:
 * `<hmi-visually-hidden role="status">3 results found</hmi-visually-hidden>`.
 *
 * Content that takes focus is shown where it sits while it has focus, so a
 * skip link is seen by the keyboard users who reach it. To show it somewhere
 * else, such as pinned to a corner, position the host from the page: its own
 * `style` and `class` win over the element's styles. To hide a native control
 * behind a custom-drawn one, use `opacity: 0` instead.
 *
 * Before the module loads, `base.css` hides it with the same clip, so the text
 * is read and takes no room from the first paint.
 *
 * @tag hmi-visually-hidden
 * @slot - The content that stays available to assistive technology.
 *
 * @example
 * <button><svg aria-hidden="true">…</svg><hmi-visually-hidden>Search</hmi-visually-hidden></button>
 *
 * @example
 * <hmi-visually-hidden><a href="#main">Skip to content</a></hmi-visually-hidden>
 */
@customElement('hmi-visually-hidden')
export class HmiVisuallyHidden extends LitElement {
    static override styles = [baseStyles, styles];

    override render() {
        return html`<slot></slot>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-visually-hidden': HmiVisuallyHidden;
    }
}
