import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { HmiButton } from '../button/button.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { isSeparator, toolOf, whenRendered } from '../shared/tools.js';
import { styles } from './toggle-group.styles.js';

export type ToggleGroupOrientation = 'horizontal' | 'vertical';

/** Detail of `hmi-change`: the value the group now holds. */
export interface ToggleGroupChangeDetail {
    /** The pressed toggle's value; with `multiple`, every pressed toggle's, in the toggles' order. */
    value: string | readonly string[];
}

const isButton = (node: unknown): node is HmiButton =>
    node instanceof Element && node.localName === 'hmi-button';

/**
 * A set of toggle buttons that share one value: each child is an
 * `hmi-button` with a `value`, or a tooltip or popover whose trigger is one.
 * The group marks each toggle `aria-pressed`, `"true"` when its value is in
 * `value` and `"false"` otherwise, which `hmi-button` draws as pressed.
 *
 * Without `multiple`, one toggle is pressed at a time, as text alignment is:
 * pressing another moves the press to it, and pressing the pressed one
 * changes nothing. With `multiple`, each toggle turns on and off by itself,
 * as bold and italic do, and `value` is the list of the pressed ones, in the
 * toggles' order. Set the list as a property; the attribute holds one value.
 *
 * The element owns `value`: pressing a toggle sets it and fires the
 * cancelable `hmi-change`, never for `value` set from code. Cancel the event,
 * or set `value` back from the listener, to keep the toggles as they were.
 * `disabled` disables every toggle, and gives back, when it is cleared, only
 * the toggles it disabled.
 *
 * On its own, each toggle is a tab stop, as buttons are; in an `hmi-toolbar`
 * the toolbar's arrow keys move between them. The group is a `role="group"`
 * named by `label`. It lays its toggles in a row, or a column with
 * `orientation="vertical"`; with no `orientation`, it follows the toolbar it
 * is in. It is not a form control, and submits nothing.
 *
 * @tag hmi-toggle-group
 * @slot - The toggles: `hmi-button`s, each with a `value`, or tooltips and popovers around them.
 * @csspart base - The row of toggles, the `role="group"` node.
 * @fires {CustomEvent<ToggleGroupChangeDetail>} hmi-change - The user pressed a toggle, and `value` already holds the change. Cancelable: `preventDefault()` puts the old value back.
 *
 * @example
 * <hmi-toggle-group label="Alignment" value="left">
 *   <hmi-button variant="ghost" as-icon value="left" label="Align left">…</hmi-button>
 *   <hmi-button variant="ghost" as-icon value="center" label="Align centre">…</hmi-button>
 * </hmi-toggle-group>
 */
@customElement('hmi-toggle-group')
export class HmiToggleGroup extends LitElement {
    static override styles = [baseStyles, styles];

    /** The pressed toggle's value, or `''` for none; with `multiple`, the list of pressed values, set as a property. @default '' */
    @property() accessor value: string | readonly string[] = '';

    /** Each toggle turns on and off by itself, rather than one at a time. @default false */
    @property({ type: Boolean, reflect: true }) accessor multiple = false;

    /** The group's name, for assistive technology. @default undefined */
    @property() accessor label: string | undefined;

    /** Disables every toggle. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** A row or a column; with none, the toolbar's, else a row. @default undefined */
    @property({ reflect: true }) accessor orientation:
        | ToggleGroupOrientation
        | undefined;

    /* The toggles `disabled` disabled, and gives back when it is cleared. */
    readonly #disabledByGroup = new WeakSet<HmiButton>();

    constructor() {
        super();
        /* On the host, so a click on a toggle the group holds through a
           wrapper reaches it as well. */
        if (!isServer) this.addEventListener('click', this.#onClick);
    }

    /** The values pressed, as a list whatever `multiple` is. */
    get #pressed(): readonly string[] {
        const value = this.value;
        if (typeof value === 'string') return value ? [value] : [];
        return this.multiple ? value : value.slice(0, 1);
    }

    get #toggles(): HmiButton[] {
        const slot = this.renderRoot?.querySelector('slot');
        const children = slot?.assignedElements() ?? [];
        return children
            .filter((child) => !isSeparator(child))
            .map(toolOf)
            .filter(isButton);
    }

    #onClick = (event: MouseEvent): void => {
        if (this.disabled) return;
        const toggles = this.#toggles;
        const toggle = event
            .composedPath()
            .find((node): node is HmiButton =>
                toggles.includes(node as HmiButton),
            );
        if (!toggle || toggle.disabled) return;
        const key = toggle.value;
        const pressed = this.#pressed;
        if (!this.multiple) {
            if (pressed[0] !== key) this.#choose(key);
            return;
        }
        const next = pressed.includes(key)
            ? pressed.filter((value) => value !== key)
            : toggles
                  .map((t) => t.value)
                  .filter((value) => value === key || pressed.includes(value));
        this.#choose(next);
    };

    /* The value changes first, so a listener reads the new one; a listener
       that cancels puts the old one back, unless it has set `value` itself. */
    #choose(next: string | readonly string[]): void {
        const previous = this.value;
        this.value = next;
        const proceed = emit<ToggleGroupChangeDetail>(
            this,
            'hmi-change',
            { value: next },
            { cancelable: true },
        );
        if (!proceed && this.value === next) this.value = previous;
    }

    #sync = (): void => {
        const toggles = this.#toggles;
        if (!whenRendered(toggles, this.#sync)) return;
        const pressed = this.#pressed;
        for (const toggle of toggles) {
            toggle.setAttribute(
                'aria-pressed',
                pressed.includes(toggle.value) ? 'true' : 'false',
            );
            if (this.disabled && !toggle.disabled) {
                toggle.disabled = true;
                this.#disabledByGroup.add(toggle);
            } else if (!this.disabled && this.#disabledByGroup.has(toggle)) {
                toggle.disabled = false;
                this.#disabledByGroup.delete(toggle);
            }
        }
    };

    protected override updated(changed: PropertyValues<this>): void {
        if (
            changed.has('value') ||
            changed.has('multiple') ||
            changed.has('disabled')
        )
            this.#sync();
    }

    override render() {
        return html`<div
            part="base"
            class="base"
            role="group"
            aria-label=${this.label ?? nothing}
        >
            <slot @slotchange=${this.#sync}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-toggle-group': HmiToggleGroup;
    }
}
