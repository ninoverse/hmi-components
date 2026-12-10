import { html, isServer, LitElement, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import '../stepper-item/stepper-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import type {
    HmiStepperItem,
    StepperVariant,
} from '../stepper-item/stepper-item.js';
import { styles } from './stepper.styles.js';

export type {
    StepperItemNavDetail,
    StepperItemStatus,
    StepperVariant,
} from '../stepper-item/stepper-item.js';

const VARIANTS: readonly StepperVariant[] = [
    'filled',
    'halo',
    'done-filled',
    'ring',
    'plain',
];

export type StepperOrientation = 'horizontal' | 'vertical';

/** Detail of `hmi-change`. */
export interface StepperChangeDetail {
    /** The `value` of the step that was chosen, which `current` already holds. */
    value: string;
}

const isItem = (node: unknown): node is HmiStepperItem =>
    node instanceof Element && node.localName === 'hmi-stepper-item';

/**
 * Step progress indicator: a named list of `hmi-stepper-item` steps, numbered
 * in order and joined by lines. The step whose `value` is `current` is
 * active, the steps before it are completed, and the rest are upcoming.
 *
 * The stepper remembers the furthest step reached, `reached`, which moves
 * forward with `current`. The user can go back to any step up to it, and
 * forward again to it: a completed step keeps its check while the user edits
 * an earlier one. Set `reached` back to the current step when an edit means
 * the later steps must be done again. `complete` shows a finished wizard:
 * every step completed and none current, and no step to choose.
 *
 * The element owns `current`: choosing a step sets it and fires the cancelable
 * `hmi-change`. Cancel the event, or set `current` back from the listener, to
 * keep the step that was active. A step with `href` is a link instead: it fires
 * `hmi-nav`, and the page sets `current` from the route. `readonly` makes every
 * step text, for a wizard that cannot go back.
 *
 * `variant` sets how the indicators mark the steps: the active step a solid
 * circle (`filled`, the default), the same with a soft ring (`halo`), the
 * completed steps solid and the active one outlined (`done-filled`), the
 * active circle inside a thin ring (`ring`), or no circles (`plain`).
 *
 * A horizontal stepper folds to the vertical layout when a step's title is
 * wider than its column, measured on its own width, so it fits any column.
 * Rendered on the server, it is horizontal until its script runs.
 *
 * @tag hmi-stepper
 * @cssprop --stepper-item-gap - The space between steps in the vertical layout. Set it on the host or an ancestor, or with `spacing`.
 * @slot - The `hmi-stepper-item` steps, in order.
 * @csspart base - The list of steps.
 * @fires {CustomEvent<StepperChangeDetail>} hmi-change - A step without `href` was chosen, and `current` already holds it. Cancelable: `preventDefault()` puts the old step back. `detail` is `{ value }`.
 *
 * @example
 * <hmi-stepper current="address" label="Checkout">
 *   <hmi-stepper-item value="cart">Cart</hmi-stepper-item>
 *   <hmi-stepper-item value="address">Address</hmi-stepper-item>
 *   <hmi-stepper-item value="pay">Payment</hmi-stepper-item>
 * </hmi-stepper>
 */
@customElement('hmi-stepper')
export class HmiStepper extends LitElement {
    static override styles = [baseStyles, styles];

    /** The `value` of the active step. Choosing a step sets it. With none, no step is active. @default undefined */
    @property() accessor current: string | undefined;

    /** The `value` of the furthest step reached. It moves forward with `current`; set it back to make the later steps upcoming again. @default undefined */
    @property() accessor reached: string | undefined;

    /** Every step is completed and none is current, as on a confirmation page. No step can be chosen. @default false */
    @property({ type: Boolean, reflect: true }) accessor complete = false;

    /** Layout direction. A horizontal stepper folds to vertical when its titles don't fit. @default 'horizontal' */
    @property({ reflect: true }) accessor orientation: StepperOrientation =
        'horizontal';

    /** The space between steps in the vertical layout, as a CSS length such as `3rem`. Sets `--stepper-item-gap`. @default undefined */
    @property() accessor spacing: string | undefined;

    /** How the indicators mark the steps: `filled`, `halo`, `done-filled`, `ring` or `plain`, as `StepperVariant` describes. An unknown value is `filled`. @default 'filled' */
    @property({ reflect: true }) accessor variant: StepperVariant = 'filled';

    /** Make every step text, so the user cannot go back. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** The name of the list. @default 'Progress steps' */
    @property() accessor label = 'Progress steps';

    /** The status read after a completed step's title. @default 'Completed' */
    @property({ attribute: 'completed-label' }) accessor completedLabel =
        'Completed';

    /** The status read after an upcoming step's title. @default 'Not completed' */
    @property({ attribute: 'upcoming-label' }) accessor upcomingLabel =
        'Not completed';

    @state() private accessor folded = false;

    #observer: ResizeObserver | undefined;
    #abort: AbortController | undefined;
    #width = -1;
    #synced: Promise<void> | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#abort = new AbortController();
        this.#observer = new ResizeObserver(() => this.#measure());
        this.#observer.observe(this);
        document.fonts?.addEventListener(
            'loadingdone',
            () => this.#measure(true),
            { signal: this.#abort.signal },
        );
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
        this.#abort?.abort();
    }

    #items(): HmiStepperItem[] {
        return Array.from(this.children).filter(isItem);
    }

    /* Hands each step its number, status, whether it can be chosen, its line,
       its status in words and the variant. */
    #sync = (): void => {
        const items = this.#items();
        const keys = items.map((item) => item.key);
        const at = (value: string | undefined) =>
            value === undefined ? -1 : keys.indexOf(value);
        const current = this.complete ? -1 : at(this.current);
        let reached = at(this.reached);
        if (current > reached) {
            reached = current;
            this.reached = this.current;
        }
        const last = items.length - 1;
        const variant = VARIANTS.includes(this.variant)
            ? this.variant
            : 'filled';
        items.forEach((item, i) => {
            item.variant = variant;
            const status = this.complete
                ? 'completed'
                : i === current
                  ? 'active'
                  : i < reached
                    ? 'completed'
                    : 'upcoming';
            item.status = status;
            item.position = i + 1;
            item.choosable =
                !this.readonly &&
                !this.complete &&
                i !== current &&
                i <= reached;
            item.line =
                i === last
                    ? ''
                    : this.complete || i < reached
                      ? 'filled'
                      : 'empty';
            item.statusLabel =
                status === 'completed'
                    ? this.completedLabel
                    : status === 'upcoming'
                      ? this.upcomingLabel
                      : '';
        });
    };

    #layOut(vertical: boolean): void {
        const base = this.renderRoot.querySelector<HTMLElement>('.base');
        if (base) base.dataset.layout = vertical ? 'vertical' : 'horizontal';
        for (const item of this.#items()) item.vertical = vertical;
        this.folded = vertical && this.orientation !== 'vertical';
    }

    /* Lays a horizontal stepper out as a row and checks whether every step's
       title fits its column: it folds to the vertical layout when one doesn't.
       The row is measured whatever is shown, so the answer never depends on
       the layout it replaces. */
    #measure(force = false): void {
        if (this.orientation === 'vertical') {
            this.#layOut(true);
            return;
        }
        const width = this.clientWidth;
        if (!force && width === this.#width) return;
        this.#width = width;
        this.#layOut(false);
        this.#layOut(this.#items().some((item) => item.overflows));
    }

    #onSlotChange = (): void => {
        this.#sync();
        this.#measure(true);
    };

    /* A click on a step's button chooses it; a link navigates by itself. */
    #onClick = (event: MouseEvent): void => {
        if (this.readonly || this.complete) return;
        const path = event.composedPath();
        const item = path.find(isItem);
        const button = path.find(
            (node) =>
                node instanceof HTMLButtonElement &&
                node.classList.contains('control'),
        );
        if (item && button) this.#choose(item.key);
    };

    // The step changes first, so a listener reads the new one; a listener that
    // cancels puts the old one back, unless it has set `current` itself.
    #choose(value: string): void {
        if (value === this.current) return;
        const previous = this.current;
        this.current = value;
        const proceed = emit<StepperChangeDetail>(
            this,
            'hmi-change',
            { value },
            { cancelable: true },
        );
        if (!proceed && this.current === value) this.current = previous;
    }

    protected override updated(changed: PropertyValues<this>): void {
        if (
            changed.has('current') ||
            changed.has('reached') ||
            changed.has('complete') ||
            changed.has('readonly') ||
            changed.has('variant') ||
            changed.has('completedLabel') ||
            changed.has('upcomingLabel')
        )
            this.#sync();
        if (changed.has('orientation') && this.hasUpdated) this.#measure(true);
    }

    /* After the steps' own first render, so hydrating steps keep the
       server's DOM; a hydrated root fires no slotchange either. */
    protected override firstUpdated(): void {
        this.#synced = Promise.all(
            this.#items().map((item) => item.updateComplete),
        ).then(() => {
            this.#sync();
            this.#measure(true);
        });
    }

    /* Resolves once the steps show the stepper's state too. */
    protected override async getUpdateComplete(): Promise<boolean> {
        const result = await super.getUpdateComplete();
        await this.#synced;
        await Promise.all(this.#items().map((item) => item.updateComplete));
        return result;
    }

    override render() {
        const vertical = this.orientation === 'vertical' || this.folded;
        return html`<div
            part="base"
            class="base"
            role="list"
            aria-label=${this.label}
            data-layout=${vertical ? 'vertical' : 'horizontal'}
            style=${styleMap(
                this.spacing === undefined
                    ? {}
                    : { '--stepper-item-gap': this.spacing },
            )}
            @click=${this.#onClick}
        >
            <slot @slotchange=${this.#onSlotChange}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-stepper': HmiStepper;
    }
}
