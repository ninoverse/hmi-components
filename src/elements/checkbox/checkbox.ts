import { html, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { HmiCheckable } from '../shared/checkable.js';
import { checkableStyles } from '../shared/checkable.styles.js';
import { formStyles } from '../shared/form.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './checkbox.styles.js';

export type { CheckedDetail as CheckboxChangeDetail } from '../shared/checkable.js';

/**
 * Labelled checkbox: a boxed toggle with a check glyph, or a dash while
 * `indeterminate`. A native form control: a checked box submits `name=value`
 * (`'on'` by default), `form.reset()` restores the initial state, `required`
 * makes an unchecked box invalid and marks the label with `*`, and Enter
 * submits the form.
 *
 * `hmi-change` fires on every toggle with `{ checked }`. The element owns its
 * state: to veto a toggle, set `checked` back from a listener. The inline text
 * is `label`, or the default slot for richer content, beside the box on its
 * first line; `hint` and `error` render below, under the text. The box is
 * named by its text, or as a native checkbox is: by `aria-label` or
 * `aria-labelledby` on the host, or by a `<label for>` naming the host or a
 * `<label>` around it, a click on which toggles it. `aria-describedby` and
 * `aria-description` on the host describe it, after the hint or error. After
 * a failed submit, or once the user unticks a required box, it draws and reads
 * as invalid until it is valid or the form resets; the host matches
 * `:state(user-invalid)` meanwhile.
 *
 * Inside an ink card a checked box fills with `--on-panel-fill` and draws its
 * glyph in `--on-panel-on-fill`. Inside an ink or accent card its edge takes
 * the card's `--on-panel-outline`, as a switch's off track does. In forced
 * colours it fills with `Highlight`.
 *
 * @tag hmi-checkbox
 * @slot - Rich label content, instead of the `label` text.
 * @fires {CustomEvent<CheckboxChangeDetail>} hmi-change - The state was toggled.
 * @csspart base - The label row: box and text.
 * @csspart box - The check box.
 * @csspart label - The label text.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-checkbox name="terms" label="Accept terms" required></hmi-checkbox>
 */
@customElement('hmi-checkbox')
export class HmiCheckbox extends HmiCheckable {
    static override styles = [
        baseStyles,
        formStyles,
        checkableStyles,
        visuallyHiddenStyles,
        styles,
    ];

    /**
     * Mixed: neither on nor off, such as a "select all" box over a partial
     * selection. Drawn with a dash and read as mixed; the user's next toggle
     * clears it, as a native checkbox's. @default false
     */
    @property({ type: Boolean, reflect: true }) accessor indeterminate = false;

    protected override onToggle(): void {
        this.indeterminate = false;
    }

    override updated(changed: PropertyValues<this>): void {
        if (this.input) this.input.indeterminate = this.indeterminate;
        super.updated(changed);
    }

    protected renderIndicator(): TemplateResult {
        return html`<span part="box" class="box" aria-hidden="true">
            <svg class="check" viewBox="0 0 16 16" fill="none">
                <path d="M3 8.5l3 3 7-7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <svg class="dash" viewBox="0 0 16 16" fill="none">
                <path d="M4 8h8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
            </svg>
        </span>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-checkbox': HmiCheckbox;
    }
}
