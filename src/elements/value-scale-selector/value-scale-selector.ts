import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { applyTemplate } from '../shared/format.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './value-scale-selector.styles.js';

export type ValueScaleSelectorSize = 'small' | 'medium' | 'large';

/** Detail of `hmi-change`: the value the selector now holds, 0 when cleared. */
export interface ValueScaleSelectorChangeDetail {
    value: number;
}

/* An empty or non-numeric attribute is unset, not 0 as Lit's own Number
   converter would make it. */
const optionalNumber = {
    fromAttribute: (raw: string | null) => {
        if (raw === null || raw.trim() === '') return undefined;
        const n = Number(raw);
        return Number.isNaN(n) ? undefined : n;
    },
};

/* No `fill` of its own: it takes the fill of its row, solid or hollow. */
const defaultIcon = () => html`<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5l2.94 6.5 7.06.6-5.34 4.76 1.63 6.94L12 17.6 5.71 21.3 7.34 14.36 2 9.6l7.06-.6L12 2.5z" />
</svg>`;

/**
 * Icon-based rating or scale selector, such as a star rating. Each value is a
 * native radio, so the browser runs it as a radio group: one tab stop, on the
 * chosen value or, while unrated, the first; the arrow keys move to the next
 * or previous value, wrapping, and choose it, with Left and Right swapped in
 * right-to-left text. With `allow-half` each icon holds two values, its halves.
 * A click or tap on an icon picks it, and on the chosen icon clears the
 * rating. Hovering with a mouse previews a value, until the pointer leaves or
 * a key is pressed.
 *
 * A native form control: it submits `name=value`, and nothing while unrated
 * (`value` 0); `form.reset()` restores `default-value`; `required` makes an
 * unrated selector invalid, with the browser's own message, and a non-empty
 * `error` makes it invalid with that message. After a failed submit it draws
 * and reads as invalid, matching `:state(user-invalid)`, until the user picks
 * or the form resets. `value` is kept within 0 and `max`, on the step, 1 or
 * 0.5, and `max` is a whole number of at least 1.
 *
 * `readonly` makes it a display, such as an average: an image, out of the tab
 * order, named by its label and its value text, that draws `value` at any
 * precision ("4.3 out of 5") and still submits it, as a readonly field does.
 *
 * `hmi-change` fires with `{ value }` when the user picks a different value,
 * or clears it, never for `value` set from code. The element owns its value:
 * to veto a change, set `value` back from a listener.
 *
 * Filled icons are solid, in `--primary`; empty ones hollow, an outline in
 * `--outline`; inside a panel, such as an ink card, `--on-panel-fill` and
 * `--on-panel-outline` take over. In forced colours filled icons are
 * `Highlight`, empty ones `CanvasText`, both `GrayText` while disabled. Each
 * icon is a target of at least 24px; a half is half of that, and the arrow
 * keys reach every half. The row wraps when it doesn't fit.
 *
 * The icon is one element in the `icon` slot, such as an inline `<svg>`; the
 * element hides it and copies it into every position, again whenever it
 * changes, keeping its `id`s, so a gradient's `url(#id)` still resolves inside
 * the copies; the copies carry no event listeners. An `<svg>` without a
 * `fill` of its own is drawn solid when filled and as an outline when empty;
 * one with `fill="none"`, a line icon, keeps its own fill and draws its
 * strokes in `currentColor`. Without one, the icon is a star.
 *
 * `valueText` is a `{value}` and `{max}` template string, or, set as a
 * property, a function `(value, max) => string`: an attribute that takes a
 * template and a property that also takes a function, the one exception to
 * hmi's functions as properties only, kept so plain HTML can set it. It names
 * each value ("3 out of 5"), and a readonly display's value.
 *
 * The selector is named by `label`, which carries the required `*`, or as a
 * native field is: by a host `aria-label` or `aria-labelledby`, which win over
 * `label`, or by a `<label for>` or a wrapping `<label>`; a host
 * `aria-describedby` or `aria-description` describes it.
 *
 * @tag hmi-value-scale-selector
 * @slot icon - One icon element, repeated for every position.
 * @fires {CustomEvent<ValueScaleSelectorChangeDetail>} hmi-change - The user picked a different value, or cleared it.
 * @csspart base - The row of icons: the radio group, or the image when readonly.
 * @csspart icon - One icon position.
 * @csspart fill - The filled part of one icon position.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-value-scale-selector name="rating" label="Rating" max="5" allow-half></hmi-value-scale-selector>
 */
@customElement('hmi-value-scale-selector')
export class HmiValueScaleSelector extends HmiFormField {
    static override styles = [
        baseStyles,
        formStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected readonly formKind: FormKind = 'numeric';

    /** The current value, from 0, unrated, to `max`. The attribute is the initial value. @default 0 */
    @property({ type: Number }) accessor value = 0;

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value', converter: optionalNumber })
    accessor defaultValue: number | undefined;

    /** Number of icons, and the largest value: a whole number of at least 1. @default 5 */
    @property({ type: Number }) accessor max = 5;

    /** Allow half steps, such as 3.5. @default false */
    @property({ type: Boolean, attribute: 'allow-half' }) accessor allowHalf =
        false;

    /** A display of the value, at any precision: no interaction. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** Icon size. @default 'medium' */
    @property({ reflect: true }) accessor size: ValueScaleSelectorSize =
        'medium';

    /**
     * Names each value, and a readonly display's value: a template with
     * `{value}` and `{max}`, or a function `(value, max) => string` set as a
     * property. @default '{value} out of {max}'
     */
    @property({ attribute: 'value-text' }) accessor valueText:
        | string
        | ((value: number, max: number) => string)
        | undefined;

    @state() private accessor hover: number | null = null;
    @state() private accessor iconSource: Element | null = null;
    /* Bumped when the slotted icon changes, so the copies are made again. */
    @state() private accessor iconVersion = 0;

    #initialValue = 0;
    #copies: { source: Element | null; version: number; nodes: Element[] } = {
        source: null,
        version: 0,
        nodes: [],
    };
    #iconObserver: MutationObserver | undefined;

    /* Whether the last render drew the control invalid. */
    #drawnInvalid: 'true' | undefined;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('[part~="base"]'),
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#ownLabels,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.#inputs.find((input) => !input.validity.valid) ?? null,
        () => Boolean(this.invalid),
    );

    /* The visible label names the group, unless the host's own ARIA does;
       without one, a <label> on the page. A readonly display adds its value
       text. On the server, which has no element references, ids name it. */
    get #ownLabels(): Element[] {
        const valueText = this.readonly
            ? this.renderRoot?.querySelector('#value-text')
            : null;
        const extra = valueText ? [valueText] : [];
        if (
            this.hasAttribute('aria-label') ||
            this.hasAttribute('aria-labelledby')
        )
            return extra;
        const label = this.label
            ? this.renderRoot?.querySelector('#label')
            : null;
        return [...(label ? [label] : this.#pageLabel.references), ...extra];
    }

    get #inputs(): HTMLInputElement[] {
        return Array.from(
            this.shadowRoot?.querySelectorAll<HTMLInputElement>('.input') ?? [],
        );
    }

    /** The radio the keyboard reaches first: the chosen one, else the first. */
    get #tabStop(): HTMLInputElement | undefined {
        const inputs = this.#inputs;
        return inputs.find((input) => input.checked) ?? inputs[0];
    }

    get #step(): number {
        return this.allowHalf ? 0.5 : 1;
    }

    /** `max` as a whole number of at least 1. */
    get #max(): number {
        const max = Math.floor(this.max);
        return Number.isFinite(max) && max >= 1 ? max : 5;
    }

    /** `value` within 0 and `max`, on the step unless readonly. */
    #sanitize(value: number): number {
        if (!Number.isFinite(value)) return 0;
        const clamped = Math.min(this.#max, Math.max(0, value));
        if (this.readonly) return clamped;
        return Math.round(clamped / this.#step) * this.#step;
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    /** The value, or nothing while unrated. */
    protected get formValue(): number | null {
        return this.value > 0 ? this.value : null;
    }

    /** The radio the keyboard reaches first, which validates the choice and takes focus from `reportValidity()`. */
    protected get control(): HTMLInputElement | null {
        return this.#tabStop ?? null;
    }

    /** A readonly display can't fail `required`, as a readonly field can't: no `*`. */
    protected override get marksRequired(): boolean {
        return !this.readonly;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string' && state.trim() !== '') {
            this.value = Number(state);
        }
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#iconObserver?.disconnect();
        this.#iconObserver = undefined;
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === 0) {
                this.value = this.defaultValue;
            }
        }
        const value = this.#sanitize(this.value);
        if (value !== this.value) this.value = value;
        if (!this.hasUpdated) this.#initialValue = this.value;
        if (changed.has('value')) this.hover = null;
        super.willUpdate(changed);
    }

    override updated(changed: Map<PropertyKey, unknown>): void {
        // The radios show the value, whatever the user last clicked.
        for (const input of this.#inputs)
            input.checked = Number(input.value) === this.value;
        super.updated(changed);
        /* Focus delegated to the control, from focus(), a label or a failed
           submit, goes to the radio the keyboard reaches first: the browser's
           autofocus delegate, set after the radios are in the page, never in
           the template, so it is no page autofocus. */
        const stop = this.#tabStop;
        for (const input of this.#inputs)
            input.toggleAttribute('autofocus', input === stop);
        // A choice that makes the control valid draws it valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
    }

    #commit(next: number): void {
        if (next === this.value) return;
        this.value = next;
        this.#userInvalid.commit();
        emit<ValueScaleSelectorChangeDetail>(this, 'hmi-change', {
            value: this.value,
        });
    }

    #onChange(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.checked) this.#commit(Number(input.value));
    }

    /* A click on the chosen icon clears the rating. The label's click comes
       before the click it passes to its radio, so `value` is still the old
       one; the keyboard's clicks land on the radio itself, and never clear. */
    #onClick(event: Event): void {
        const target = event.target as Element;
        if (!target.classList?.contains('target')) return;
        const input = target.querySelector('input');
        if (!input || input.disabled) return;
        if (Number(input.value) === this.value) {
            event.preventDefault();
            this.#commit(0);
        }
    }

    #onPointerOver(event: PointerEvent): void {
        if (event.pointerType !== 'mouse') return;
        const input = (event.target as Element)
            .closest('.target')
            ?.querySelector('input');
        if (input && !input.disabled) this.hover = Number(input.value);
    }

    #onIconSlot(event: Event): void {
        const source =
            (event.target as HTMLSlotElement).assignedElements({
                flatten: true,
            })[0] ?? null;
        this.#iconObserver?.disconnect();
        if (source) {
            this.#iconObserver ??= new MutationObserver(() => {
                this.iconVersion++;
            });
            this.#iconObserver.observe(source, {
                subtree: true,
                childList: true,
                attributes: true,
                characterData: true,
            });
        }
        this.iconSource = source;
    }

    /** One icon for position `index` of 2 × max: a copy of the slotted element, else the star. */
    #icon(index: number, max: number): TemplateResult | Element {
        const source = this.iconSource;
        if (!source) return defaultIcon();
        const needed = max * 2;
        if (
            this.#copies.source !== source ||
            this.#copies.version !== this.iconVersion ||
            this.#copies.nodes.length !== needed
        ) {
            this.#copies = {
                source,
                version: this.iconVersion,
                nodes: Array.from({ length: needed }, () => {
                    const copy = source.cloneNode(true) as Element;
                    copy.removeAttribute('slot');
                    copy.setAttribute('aria-hidden', 'true');
                    return copy;
                }),
            };
        }
        return this.#copies.nodes[index] as Element;
    }

    #text(value: number): string {
        const max = this.#max;
        if (typeof this.valueText === 'function') {
            return this.valueText(value, max);
        }
        return applyTemplate(this.valueText ?? '{value} out of {max}', {
            value,
            max,
        });
    }

    /** The label names the group. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<div id="label" part="label" class="label"
                  >${this.label}${
                      this.required && this.marksRequired
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</div
              >`
            : nothing;
    }

    #renderTarget(value: number, half: string): TemplateResult {
        return html`<label class=${`target ${half}`}
            ><input
                class="input visually-hidden"
                type="radio"
                name="value"
                value=${value}
                aria-label=${this.#text(value)}
                ?checked=${value === this.value}
                ?required=${this.required}
                ?disabled=${this.isDisabled}
        /></label>`;
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const max = this.#max;
        const shown = this.hover ?? this.value;
        const interactive = !this.readonly;
        const classes = ['base', `size-${this.size}`];
        if (this.isDisabled) classes.push('disabled');
        if (this.readonly) classes.push('readonly');
        if (this.invalid) classes.push('invalid');
        const ids = isServer
            ? [this.label ? 'label' : '', this.readonly ? 'value-text' : '']
                  .filter(Boolean)
                  .join(' ')
            : '';
        return html`
            ${this.renderLabel()}
            <slot name="icon" class="icon-source" @slotchange=${this.#onIconSlot}></slot>
            <div
                part="base"
                class=${classes.join(' ')}
                role=${interactive ? 'radiogroup' : 'img'}
                aria-labelledby=${ifDefined(ids || undefined)}
                aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                aria-description=${this.#aria.aria('aria-description')}
                aria-invalid=${ifDefined(interactive ? this.invalid : undefined)}
                aria-required=${ifDefined(interactive && this.required ? 'true' : undefined)}
                @change=${this.#onChange}
                @click=${this.#onClick}
                @pointerover=${this.#onPointerOver}
                @pointerleave=${() => (this.hover = null)}
                @keydown=${() => (this.hover = null)}
            >
                ${Array.from({ length: max }, (_, i) => {
                    const part = Math.max(0, Math.min(1, shown - i));
                    return html`<span
                        part="icon"
                        class="item"
                        style=${styleMap({ '--_part': String(part) })}
                        ><span class="glyph empty" aria-hidden="true">${this.#icon(i, max)}</span
                        ><span part="fill" class="glyph fill" aria-hidden="true"
                            ><span class="fill-icon">${this.#icon(max + i, max)}</span></span
                        >${
                            !interactive
                                ? nothing
                                : this.allowHalf
                                  ? html`${this.#renderTarget(i + 0.5, 'half')}${this.#renderTarget(i + 1, 'half')}`
                                  : this.#renderTarget(i + 1, 'whole')
                        }</span
                    >`;
                })}
                ${
                    this.readonly
                        ? html`<span id="value-text" class="visually-hidden">${this.#text(this.value)}</span>`
                        : nothing
                }
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-value-scale-selector': HmiValueScaleSelector;
    }
}
