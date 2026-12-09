import { html, isServer, type PropertyValues, type TemplateResult } from 'lit';
import { customElement } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { HmiCheckable } from '../shared/checkable.js';
import { checkableStyles } from '../shared/checkable.styles.js';
import { formStyles } from '../shared/form.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './radio.styles.js';

export type { CheckedDetail as RadioChangeDetail } from '../shared/checkable.js';

/* The step each arrow key takes through the group, as a native radio's:
   left and right swap in right-to-left text. */
const STEP: Record<string, number> = {
    ArrowDown: 1,
    ArrowRight: 1,
    ArrowUp: -1,
    ArrowLeft: -1,
};
const MIRRORED = new Set(['ArrowLeft', 'ArrowRight']);

/**
 * A single labelled radio button: a circle with a dot. Radios that share a
 * `name`, in the same form and the same root (the document or one shadow
 * root), are one group: checking one unchecks the others, the arrow keys move
 * between them and check the radio they reach, and the group has a single tab
 * stop. The element does this itself, because a native radio only groups with
 * radios in its own tree and each `hmi-radio` keeps its input in a shadow root.
 * It follows native radios: the tab stop is the checked radio, unless it is
 * disabled, else the first enabled one; the arrows skip disabled and hidden
 * radios, wrap around, swap Left and Right in right-to-left text, and leave
 * Alt, Ctrl and Meta combinations to the browser. A radio added, removed or
 * renamed updates its group's tab stop and set size. A radio without a `name`
 * stands alone.
 *
 * Group the radios in a `<fieldset>` whose `<legend>` names the choice, or use
 * `hmi-radio-group`. Each radio is named by its `label` or slot, or as a native
 * one: a host `aria-label` or `aria-labelledby`, a `<label for>` or a wrapping
 * `<label>`; a host `aria-describedby` describes it.
 *
 * A checked radio submits `name=value` (`value` defaults to `'on'`), an
 * unchecked one nothing, and `form.reset()` restores each radio's initial state.
 * `required` is the group's: every radio of the group reads invalid while it is
 * required and none is checked, and the group draws as invalid after a failed
 * submit, until the user checks one. A radio draws no `*`: put it on the
 * group's legend; `hmi-radio-group` draws it on its label.
 *
 * `hmi-change` fires with `{ checked: true }` when the user checks the radio.
 * The radio that loses the check fires nothing, as with native radios, and
 * nothing fires for `checked` set from code. To choose from a list of options,
 * use `hmi-radio-group`.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * In forced colours the circle draws in system colours, its edge and dot in
 * `Highlight` while checked.
 *
 * @tag hmi-radio
 * @slot - Rich label content, instead of the `label` text.
 * @fires {CustomEvent<RadioChangeDetail>} hmi-change - The radio became checked.
 * @csspart base - The label row: circle and text.
 * @csspart box - The circle.
 * @csspart label - The label text.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-radio name="size" value="md" label="Medium"></hmi-radio>
 */
@customElement('hmi-radio')
export class HmiRadio extends HmiCheckable {
    static override styles = [
        baseStyles,
        formStyles,
        checkableStyles,
        visuallyHiddenStyles,
        styles,
    ];

    /* The root the radio was last connected in, so a removed radio can tell
       the group it left. */
    #root: Document | ShadowRoot | null = null;

    /** The radios of this group, in document order, this one included. */
    #peers(): HmiRadio[] {
        const root = this.getRootNode() as Document | ShadowRoot | HTMLElement;
        // No name, or no DOM to search (server rendering): the radio stands alone.
        if (!this.name || typeof root.querySelectorAll !== 'function') {
            return [this];
        }
        return Array.from(root.querySelectorAll<HmiRadio>('hmi-radio')).filter(
            (radio) => radio.name === this.name && radio.form === this.form,
        );
    }

    /** The radios named `name` in `root`, to update after this one leaves them. */
    static #group(
        root: ParentNode | null,
        name: string | undefined,
    ): HmiRadio[] {
        if (!root || !name) return [];
        return Array.from(root.querySelectorAll<HmiRadio>('hmi-radio')).filter(
            (radio) => radio.name === name,
        );
    }

    /** Whether the user can reach it: enabled and rendered. */
    get #reachable(): boolean {
        return !this.isDisabled && this.checkVisibility();
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        const root = this.getRootNode();
        this.#root =
            root instanceof Document || root instanceof ShadowRoot
                ? root
                : null;
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        // The group it left recounts its set and keeps a tab stop.
        for (const peer of HmiRadio.#group(this.#root, this.name))
            peer.requestUpdate();
        this.#root = null;
    }

    protected override get inputType(): 'radio' {
        return 'radio';
    }

    /* `required` is the group's: its legend, or a radio group's label,
       carries the marker, not each option. */
    protected override get marksRequired(): boolean {
        return false;
    }

    protected override get inputRequired(): boolean {
        return this.required && !this.#peers().some((peer) => peer.checked);
    }

    protected override get inputTabindex(): number | undefined {
        const peers = this.#peers();
        if (peers.length < 2) return undefined;
        /* The checked radio, unless the user can't reach it, as with
           native radios; else the first they can. */
        const tabbable =
            peers.find((peer) => peer.checked && !peer.isDisabled) ??
            peers.find((peer) => !peer.isDisabled);
        return tabbable === this ? undefined : -1;
    }

    protected override get setInfo() {
        const peers = this.#peers();
        return { position: peers.indexOf(this) + 1, size: peers.length };
    }

    protected override onInputKeydown(event: KeyboardEvent): void {
        let step = STEP[event.key];
        /* With a modifier the key is the browser's or the system's, such as
           Alt+Left for back, as native radios leave it. */
        if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
        if (MIRRORED.has(event.key) && this.matches(':dir(rtl)')) step = -step;
        const enabled = this.#peers().filter(
            (peer) => peer === this || peer.#reachable,
        );
        const next =
            enabled[
                (enabled.indexOf(this) + step + enabled.length) % enabled.length
            ];
        event.preventDefault();
        if (next && next !== this) next.#select();
    }

    #select(): void {
        this.input?.focus();
        this.input?.click();
    }

    override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        const others = this.#peers().filter((peer) => peer !== this);
        if (changed.has('checked') && this.checked) {
            for (const peer of others) {
                if (peer.checked) peer.checked = false;
            }
        }
        // A peer's tab stop, set position and `required` depend on this state.
        if (
            changed.has('checked') ||
            changed.has('name') ||
            changed.has('disabled')
        ) {
            for (const peer of others) peer.requestUpdate();
        }
        // The group it left by a new name recounts too.
        const before = changed.get('name');
        if (changed.has('name') && before) {
            for (const peer of HmiRadio.#group(this.#root, before))
                peer.requestUpdate();
        }
    }

    protected renderIndicator(): TemplateResult {
        return html`<span part="box" class="box" aria-hidden="true"></span>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-radio': HmiRadio;
    }
}
