import { html, type TemplateResult } from 'lit';
import { customElement } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { HmiCheckable } from '../shared/checkable.js';
import { checkableStyles } from '../shared/checkable.styles.js';
import { formStyles } from '../shared/form.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './switch.styles.js';

export type { CheckedDetail as SwitchChangeDetail } from '../shared/checkable.js';

/**
 * Labelled on/off toggle for a setting that applies at once: a pill-shaped
 * track with a thumb that slides to the inline end when on, so it mirrors in
 * right-to-left text. A native form control read as a switch, on or off: it
 * submits `name=value` (`'on'` by default) while on, `form.reset()` restores
 * the initial state, and Space toggles it and Enter submits the form.
 *
 * `hmi-change` fires on every toggle with `{ checked }`. The element owns its
 * state: to veto a toggle, set `checked` back from a listener. The inline text
 * is `label`, or the default slot for richer content, beside the track on its
 * first line; `hint` and `error` render below, under the text. The switch is
 * named by its text, or as a native control is: by `aria-label` or
 * `aria-labelledby` on the host, or by a `<label for>` naming the host or a
 * `<label>` around it, a click on which toggles it. `aria-describedby` and
 * `aria-description` on the host describe it, after the hint or error.
 *
 * `error` is the page's message when a toggle can't take effect, such as
 * notifications the browser blocks: set `checked` back and say why. An
 * invalid switch keeps its on or off colour and draws an error ring around
 * the track; the host matches `:state(user-invalid)` after a failed submit.
 * `required` makes the off state invalid, but a choice the user must agree
 * to reads better as `hmi-checkbox`.
 *
 * Inside an ink card the on track fills with `--on-panel-fill`, the thumb
 * with `--on-panel-on-fill` and the off track with `--on-panel-outline`. In
 * forced colours it draws in the system colours, on in `Highlight`. The
 * thumb's shadow is the `--switch-thumb-shadow` token, which the journal
 * structure sets to `none`.
 *
 * @tag hmi-switch
 * @slot - Rich label content, instead of the `label` text.
 * @fires {CustomEvent<SwitchChangeDetail>} hmi-change - The state was toggled.
 * @csspart base - The label row: track and text.
 * @csspart track - The pill-shaped track.
 * @csspart thumb - The sliding thumb.
 * @csspart label - The label text.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-switch name="notifications" label="Notifications" checked></hmi-switch>
 */
@customElement('hmi-switch')
export class HmiSwitch extends HmiCheckable {
    static override styles = [
        baseStyles,
        formStyles,
        checkableStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected override get inputRole(): 'switch' {
        return 'switch';
    }

    protected renderIndicator(): TemplateResult {
        return html`<span part="track" class="track" aria-hidden="true"
            ><span part="thumb" class="thumb"></span
        ></span>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-switch': HmiSwitch;
    }
}
