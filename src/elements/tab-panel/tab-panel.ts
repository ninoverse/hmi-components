import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './tab-panel.styles.js';

/** What a panel asks of the `hmi-tabs` it sits in. */
type PanelParent = { panelFound?: (panel: HmiTabPanel) => void };

/**
 * One panel of an `hmi-tabs`, in its `panel` slot: the content of the
 * `hmi-tab` with the same `value`. The tabs show the chosen tab's panel and
 * hide the others, and link each tab and panel, so a screen reader reads the
 * panel as the tab's and Tab moves from the chosen tab into its panel.
 *
 * A hidden panel is `hidden="until-found"`: out of sight, out of the Tab order
 * and away from assistive technology, while the browser's find in page, and a
 * link to text in it, still reach it and choose its tab, which fires the tabs'
 * `hmi-change` as a click does. A browser without `until-found` treats the
 * panel as hidden.
 *
 * @tag hmi-tab-panel
 * @slot - The panel's content.
 * @csspart base - The panel's box, which takes the focus when its content has none to take.
 *
 * @example
 * <hmi-tab-panel slot="panel" value="inbox">…</hmi-tab-panel>
 */
@customElement('hmi-tab-panel')
export class HmiTabPanel extends LitElement {
    static override styles = [baseStyles, styles];

    /** The `value` of the tab whose content this is. @default '' */
    @property() accessor value = '';

    /** The panel is shown. The tabs set it. @internal */
    @property({ type: Boolean, attribute: false }) accessor active = false;

    /** The tab that names the panel. The tabs set it. @internal */
    @property({ attribute: false }) accessor tab: HTMLElement | null = null;

    readonly #internals = isServer ? undefined : this.attachInternals();

    /** What the tabs match against their tabs' values. */
    get key(): string {
        return this.value;
    }

    /* The shown panel is the tabpanel, named by its tab; a hidden one is
       nothing to assistive technology. */
    protected override willUpdate(changed: PropertyValues<this>): void {
        const internals = this.#internals as
            | (ElementInternals & { ariaLabelledByElements?: Element[] | null })
            | undefined;
        if (!internals) return;
        if (changed.has('active')) {
            const states = internals.states as CustomStateSet | undefined;
            if (this.active) states?.add('active');
            else states?.delete('active');
            internals.role = this.active ? 'tabpanel' : null;
        }
        if ('ariaLabelledByElements' in internals)
            internals.ariaLabelledByElements =
                this.active && this.tab ? [this.tab] : null;
    }

    // The browser takes `hidden` away when find in page reveals the panel;
    // a reveal the tabs refuse puts it back.
    protected override updated(): void {
        const base = this.renderRoot.querySelector('.base');
        if (base && !this.active && !base.hasAttribute('hidden'))
            base.setAttribute('hidden', 'until-found');
    }

    #onBeforeMatch = (): void => {
        (this.parentElement as PanelParent | null)?.panelFound?.(this);
    };

    override render() {
        return html`<div
            part="base"
            class="base"
            tabindex=${this.active ? '0' : nothing}
            hidden=${this.active ? nothing : 'until-found'}
            @beforematch=${this.#onBeforeMatch}
        >
            <slot></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-tab-panel': HmiTabPanel;
    }
}
