import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots } from '../shared/dom.js';
import { handleNavClick } from '../shared/nav.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './stepper-item.styles.js';

/** A step's place in the stepper's progress. */
export type StepperItemStatus = 'completed' | 'active' | 'upcoming';

/**
 * How a stepper's indicators mark the steps: `filled`, the active step a
 * solid circle; `halo`, that circle with a soft ring; `done-filled`, the
 * completed steps solid and the active one outlined; `ring`, the active
 * circle inside a thin ring; `plain`, the numbers and checks with no circle.
 */
export type StepperVariant =
    | 'filled'
    | 'halo'
    | 'done-filled'
    | 'ring'
    | 'plain';

/** Detail of `hmi-nav`, fired by a step that links. */
export interface StepperItemNavDetail {
    /** The step's `value`, or its text. */
    value: string;
    /** The step's `href`. For a router that navigates itself. */
    href: string | undefined;
}

const STATUSES: readonly StepperItemStatus[] = [
    'completed',
    'active',
    'upcoming',
];

const checkIcon = html`<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M5 12l4.5 4.5L19 7" />
</svg>`;

/**
 * One step of an `hmi-stepper`. Its content is the step's title, with any
 * inline markup; an element slotted as `description` is a secondary line
 * under it.
 *
 * The stepper decides each step's status from its `current`, `reached` and
 * `complete`, and numbers the steps. A step the user can go back to is a
 * button, which moves the stepper's `current`; with `href` it is a link
 * instead, which fires the cancelable `hmi-nav` and leaves `current` to the
 * page, as a route does. A modified click (ctrl, cmd, shift, alt or a
 * non-primary button) fires nothing, so the browser can open it in a new tab.
 *
 * Each step is read as a list item: its title, its status in words (the
 * stepper's `completed-label` or `upcoming-label`), then its description,
 * which describes the link or button the title names. The active step is the
 * current step.
 *
 * Style a step by its status with `:state(completed)`, `:state(active)` and
 * `:state(upcoming)`, such as `hmi-stepper-item:state(active)::part(label)`.
 *
 * @tag hmi-stepper-item
 * @slot - The step's title and inline markup.
 * @slot description - A secondary line under the title.
 * @csspart base - The step: its control, its description and the line to the next step.
 * @csspart control - The step's indicator and title: a link or a button for a step the user can choose, else text.
 * @csspart indicator - The circle with the number, or the check of a completed step.
 * @csspart label - The step's title.
 * @csspart description - The secondary line.
 * @csspart connector - The line to the next step.
 * @fires {CustomEvent<StepperItemNavDetail>} hmi-nav - A step with `href` was chosen. Cancelable: cancel it to keep the browser from following `href`. `detail` is `{ value, href }`. Bubbles out of the stepper.
 *
 * @example
 * <hmi-stepper-item value="address" href="/checkout/address">
 *   Address<span slot="description">Where it goes</span>
 * </hmi-stepper-item>
 */
@customElement('hmi-stepper-item')
export class HmiStepperItem extends LitElement {
    static override styles = [baseStyles, visuallyHiddenStyles, styles];

    /** The step's identity: what the stepper's `current` and `reached` match, and what its events report. Empty uses the step's text. @default '' */
    @property() accessor value = '';

    /** The page of the step. With it, a step the user can choose is a link firing `hmi-nav`, and the page sets the stepper's `current`. @default undefined */
    @property() accessor href: string | undefined;

    /** The step's status. The stepper sets it. @internal */
    @property({ attribute: false }) accessor status: StepperItemStatus =
        'upcoming';

    /** The step's number, from 1; 0 draws none. The stepper sets it. @internal */
    @property({ type: Number, attribute: false }) accessor position = 0;

    /** The user can choose the step. The stepper sets it. @internal */
    @property({ type: Boolean, attribute: false }) accessor choosable = false;

    /** The line to the next step is filled; unset, there is none. The stepper sets it. @internal */
    @property({ attribute: false }) accessor line: 'filled' | 'empty' | '' = '';

    /** How the indicator marks the steps: the stepper's `variant`. The stepper sets it. @internal */
    @property({ attribute: false }) accessor variant: StepperVariant = 'filled';

    /** The status in words, read after the title. The stepper sets it. @internal */
    @property({ attribute: false }) accessor statusLabel = '';

    @state() private accessor hasDescription = false;

    readonly #internals = isServer ? undefined : this.attachInternals();

    #hadFocus = false;

    /** What the stepper's `current` and `reached` match: `value`, or the step's text. */
    get key(): string {
        return this.value || (this.textContent ?? '').trim();
    }

    /**
     * Lays the step out beside its line rather than under it. The stepper sets
     * it while it measures, so it takes effect at once. @internal
     */
    set vertical(on: boolean) {
        const states = this.#internals?.states as CustomStateSet | undefined;
        if (on) states?.add('vertical');
        else states?.delete('vertical');
    }

    /** A word of the step's title or description is wider than its column. The stepper reads it to fold. @internal */
    get overflows(): boolean {
        return Array.from(
            this.renderRoot.querySelectorAll<HTMLElement>(
                '.control, .description',
            ),
        ).some((node) => node.scrollWidth > node.clientWidth + 1);
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'listitem';
    }

    protected override willUpdate(changed: PropertyValues<this>): void {
        this.#hadFocus = !!this.shadowRoot?.activeElement;
        if (!this.#internals) return;
        if (changed.has('status')) {
            const states = this.#internals.states as CustomStateSet | undefined;
            for (const s of STATUSES) {
                if (s === this.status) states?.add(s);
                else states?.delete(s);
            }
        }
    }

    /* A choice turns the chosen step into text: focus moves to the step that
       is now current, unless a listener has put it somewhere else. */
    protected override updated(): void {
        if (!this.#hadFocus || this.shadowRoot?.activeElement) return;
        const active = document.activeElement;
        if (active && active !== document.body) return;
        const siblings = Array.from(this.parentElement?.children ?? []);
        const current = siblings.find(
            (s): s is HmiStepperItem =>
                s instanceof HmiStepperItem && s.status === 'active',
        );
        current?.renderRoot
            .querySelector<HTMLElement>('.control[tabindex]')
            ?.focus();
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    #onDescription = (event: Event): void => {
        this.hasDescription =
            (event.target as HTMLSlotElement).assignedNodes().length > 0;
    };

    #onClick = (event: MouseEvent): void => {
        handleNavClick<StepperItemNavDetail>(this, event, {
            value: this.key,
            href: this.href,
        });
    };

    #renderControl() {
        const content = html`<span
                part="indicator"
                class="indicator"
                aria-hidden="true"
                >${
                    this.status === 'completed'
                        ? checkIcon
                        : this.position || nothing
                }</span
            ><span part="label" class="label"
                ><slot></slot>${
                    this.statusLabel
                        ? html`<span class="visually-hidden"
                              >, ${this.statusLabel}</span
                          >`
                        : nothing
                }</span
            >`;
        if (!this.choosable)
            return html`<span
                part="control"
                class="control"
                tabindex=${this.status === 'active' ? '-1' : nothing}
                aria-current=${this.status === 'active' ? 'step' : nothing}
                >${content}</span
            >`;
        const described = this.hasDescription ? 'description' : nothing;
        return this.href
            ? html`<a
                  part="control"
                  class="control"
                  href=${this.href}
                  aria-describedby=${described}
                  @click=${this.#onClick}
                  >${content}</a
              >`
            : html`<button
                  part="control"
                  class="control"
                  type="button"
                  aria-describedby=${described}
              >
                  ${content}
              </button>`;
    }

    /* The description sits outside the link or button, which the title alone
       names, and describes it. */
    override render() {
        return html`<div
            part="base"
            class="base"
            data-status=${this.status}
            data-variant=${this.variant}
        >
            ${this.#renderControl()}<span
                part="description"
                class="description"
                id="description"
                ?hidden=${!this.hasDescription}
                ><slot
                    name="description"
                    @slotchange=${this.#onDescription}
                ></slot></span
            >${
                this.line
                    ? html`<span
                          part="connector"
                          class="connector ${this.line}"
                          aria-hidden="true"
                      ></span>`
                    : nothing
            }
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-stepper-item': HmiStepperItem;
    }
}
