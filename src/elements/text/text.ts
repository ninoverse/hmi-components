import { html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './text.styles.js';

export type TextSize = 'xsmall' | 'small' | 'medium' | 'large' | 'xlarge';
export type TextWeight = 'regular' | 'medium' | 'semibold' | 'bold';
export type TextTone = 'default' | 'muted' | 'primary' | 'error' | 'inherit';
export type TextAlign = 'start' | 'center' | 'end';

/**
 * The body-copy primitive. A block of text in the structure's UI font, medium
 * size, regular weight and the standard text colour; size, weight, tone,
 * alignment and single-line truncation are opt-in.
 *
 * The host is the text, with no inner element, so the host's `style` and
 * `class` (and a React `style`) set its colour, font, size, line height and
 * spacing as on any element. It has no paragraph semantics: wrap it in a
 * `<p>`, or set `role="paragraph"` on the host, where the text is a
 * paragraph. There is no `as` property. A list can't sit in a paragraph: put
 * a native `<ul>` or `<ol>` beside the text, which `base.css` gives the
 * structure's indent and markers in the primary colour.
 *
 * With `inline` the text is a run inside a sentence: it takes the sentence's
 * font, size, weight, line height and colour, and changes only what `size`,
 * `weight` and `tone` set, so `<hmi-text inline tone="muted">` mutes a few
 * words and keeps the rest of the sentence's type.
 *
 * A word too long for its line, such as a URL or an id, breaks rather than
 * overflowing; set `overflow-wrap: normal` on the host to keep it whole.
 * `truncate` keeps the text on one line and ends it with an ellipsis; it
 * shrinks in a flex row or a grid track, and an inline run that truncates is
 * clipped to its line.
 *
 * Inside a panel that sets them, such as an ink card, the tones read the
 * panel's own colours, so they stay legible on its surface.
 *
 * @tag hmi-text
 * @slot - The text.
 * @cssprop --on-panel - The text colour inside a panel that sets it, such as an ink card; else `--on-surface`.
 * @cssprop --on-panel-variant - The muted tone inside a panel that sets it; else `--on-surface-variant`.
 * @cssprop --on-panel-link - The primary tone inside a panel that sets it; else `--primary`.
 * @cssprop --on-panel-error - The error tone inside a panel that sets it; else `--error`.
 *
 * @example
 * <hmi-text size="small" tone="muted">Secondary copy</hmi-text>
 * @example
 * <p>Updated <hmi-text inline tone="muted">2 minutes ago</hmi-text></p>
 */
@customElement('hmi-text')
export class HmiText extends LitElement {
    static override styles = [baseStyles, styles];

    /** Font size. Unset, a block is medium and an inline run keeps its sentence's. */
    @property({ reflect: true }) accessor size: TextSize | undefined;

    /** Font weight. Unset, a block is regular and an inline run keeps its sentence's. */
    @property({ reflect: true }) accessor weight: TextWeight | undefined;

    /** Colour role. Unset, a block is `default` and an inline run keeps its sentence's colour. */
    @property({ reflect: true }) accessor tone: TextTone | undefined;

    /** Horizontal alignment. Unset by default, so the text inherits it. */
    @property({ reflect: true }) accessor align: TextAlign | undefined;

    /** Keeps the text on one line and ends it with an ellipsis. @default false */
    @property({ type: Boolean, reflect: true }) accessor truncate = false;

    /** Lays the text out as a run inside a sentence, in the sentence's type. @default false */
    @property({ type: Boolean, reflect: true }) accessor inline = false;

    override render() {
        return html`<slot></slot>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-text': HmiText;
    }
}
