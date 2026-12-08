import { html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { styles } from './accordion-item.styles.js';

/** Detail of `hmi-open-change`: whether the section is now open. */
export interface AccordionItemOpenChangeDetail {
    open: boolean;
}

/** A heading level an accordion's sections take: 2 to 6. */
export type AccordionLevel = 2 | 3 | 4 | 5 | 6;

/* What the item asks of the `hmi-accordion` around it, without importing it. */
interface ItemParent {
    itemOpened?(item: HmiAccordionItem, byUser: boolean): void;
}

const LEVELS = [2, 3, 4, 5, 6];

/**
 * One section of an `hmi-accordion`: a heading holding the trigger, a button
 * with `aria-expanded`, and a panel that shows the item's content while it is
 * open. The heading is an `<h3>` unless `level`, or the accordion's `level`,
 * says otherwise, so screen reader users move from section to section by
 * heading.
 *
 * The heading is the `heading` attribute, or the `heading` slot for inline
 * markup such as `<code>`. It sits inside the trigger button, so a link or a
 * button belongs in the body, never in the heading.
 *
 * A closed panel is `hidden="until-found"`, which keeps its content out of
 * sight, out of the Tab order and away from assistive technology, while the
 * browser's find in page, and a link to text in it, still reach it and open
 * the section, which fires `hmi-open-change` as a click does. A browser
 * without `until-found` treats the panel as hidden. While it shrinks, the
 * closing panel is `inert`.
 *
 * The item owns `open`. When the user toggles it, `open` changes, then
 * `hmi-open-change` fires with `{ open }`: cancel it, or set `open` back from
 * the listener, to veto the toggle. Setting `open` from code fires nothing.
 * Inside an accordion without `multiple`, opening one section closes the
 * others, and each of those fires `hmi-open-change` with `{ open: false }`,
 * which can't be cancelled.
 *
 * @tag hmi-accordion-item
 * @slot - The section's content, shown while it is open.
 * @slot heading - The heading's text and inline markup. Defaults to `heading`.
 * @fires {CustomEvent<AccordionItemOpenChangeDetail>} hmi-open-change - The user opened or closed the section, and `open` already holds the result. Cancelable when the user toggled this section: `preventDefault()` puts the old `open` back.
 * @csspart base - The section: its heading and its panel.
 * @csspart heading - The heading element, `<h2>` to `<h6>`.
 * @csspart trigger - The button that opens and closes the section.
 * @csspart title - The heading's text.
 * @csspart chevron - The chevron.
 * @csspart panel - The panel.
 * @csspart body - The panel's content.
 *
 * @example
 * <hmi-accordion-item heading="Shipping" open>Ships in two days.</hmi-accordion-item>
 */
@customElement('hmi-accordion-item')
export class HmiAccordionItem extends LitElement {
    static override styles = [baseStyles, styles];

    /** The section is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** The trigger can't be pressed, and the section stays as it is. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** The heading as plain text: the default of the `heading` slot. @default '' */
    @property() accessor heading = '';

    /** The heading's level, 2 to 6; any other value is 3. An accordion's `level` sets it when the item has no `level` attribute. @default 3 */
    @property({ type: Number }) accessor level: AccordionLevel = 3;

    @query('.panel-inner') private accessor inner!: HTMLElement | null;

    #byUser = false;

    /* The panel is still shrinking: it hides once the transition ends. */
    #closing = false;

    #toggle(): void {
        if (this.disabled) return;
        this.#change(!this.open, true);
    }

    #change(open: boolean, cancelable: boolean): void {
        this.#byUser = true;
        this.open = open;
        const proceed = emit<AccordionItemOpenChangeDetail>(
            this,
            'hmi-open-change',
            { open },
            { cancelable },
        );
        // A listener that cancels puts the old state back, unless it has set
        // `open` itself.
        if (!proceed && this.open === open) this.open = !open;
    }

    /** Closes the section for its accordion, after the user opened another. @internal */
    closeForSibling(): void {
        if (this.open) this.#change(false, false);
    }

    /* Find in page, or a link to text, is about to show the closed panel. */
    #beforeMatch = (): void => {
        if (!this.open && !this.disabled) this.#change(true, true);
    };

    #closed = (event?: TransitionEvent): void => {
        if (event && (event.target !== event.currentTarget || this.open))
            return;
        if (!this.#closing) return;
        this.#closing = false;
        this.requestUpdate();
    };

    protected override willUpdate(changed: PropertyValues<this>): void {
        if (changed.has('open')) {
            this.#closing =
                this.hasUpdated && !this.open && changed.get('open') === true;
        }
    }

    protected override updated(changed: PropertyValues<this>): void {
        const byUser = this.#byUser;
        this.#byUser = false;
        const panel = this.inner?.parentElement;
        if (
            this.#closing &&
            panel &&
            getComputedStyle(panel)
                .transitionDuration.split(',')
                .every((d) => parseFloat(d) === 0)
        ) {
            this.#closed();
        }
        // The browser takes `hidden` away when find in page reveals the panel;
        // a cancelled reveal puts it back.
        if (
            this.inner &&
            !this.open &&
            !this.#closing &&
            !this.inner.hasAttribute('hidden')
        ) {
            this.inner.setAttribute('hidden', 'until-found');
        }
        if (changed.has('open') && this.open) {
            (this.parentElement as ItemParent | null)?.itemOpened?.(
                this,
                byUser,
            );
        }
    }

    #heading(content: unknown) {
        const level = LEVELS.includes(this.level) ? this.level : 3;
        switch (level) {
            case 2:
                return html`<h2 part="heading" class="heading">${content}</h2>`;
            case 4:
                return html`<h4 part="heading" class="heading">${content}</h4>`;
            case 5:
                return html`<h5 part="heading" class="heading">${content}</h5>`;
            case 6:
                return html`<h6 part="heading" class="heading">${content}</h6>`;
            default:
                return html`<h3 part="heading" class="heading">${content}</h3>`;
        }
    }

    override render() {
        const trigger = html`<button
            part="trigger"
            class="trigger"
            type="button"
            aria-expanded=${this.open ? 'true' : 'false'}
            aria-controls="panel"
            ?disabled=${this.disabled}
            @click=${this.#toggle}
        >
            <span part="title" class="title"
                ><slot name="heading">${this.heading}</slot></span
            >
            <span part="chevron" class="chevron" aria-hidden="true"
                ><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 6l4 4 4-4" /></svg
            ></span>
        </button>`;
        return html`<div part="base" class="base">
            ${this.#heading(trigger)}
            <div
                part="panel"
                class="panel"
                id="panel"
                ?inert=${!this.open && this.#closing}
                @transitionend=${this.#closed}
                @transitioncancel=${this.#closed}
            >
                <div
                    class="panel-inner"
                    hidden=${this.open || this.#closing ? nothing : 'until-found'}
                    @beforematch=${this.#beforeMatch}
                >
                    <div part="body" class="body"><slot></slot></div>
                </div>
            </div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-accordion-item': HmiAccordionItem;
    }
}
