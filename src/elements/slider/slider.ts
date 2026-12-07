import { html, isServer, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { styleMap } from 'lit/directives/style-map.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { applyTemplate } from '../shared/format.js';
import { styles } from './slider.styles.js';

/** Detail of `hmi-input`: the value while the thumb moves. */
export interface SliderInputDetail {
    value: number;
}

/** Detail of `hmi-change`: the value the user settled on. */
export interface SliderChangeDetail {
    value: number;
}

/** A point marked on the track: a value, or a value with a label shown under it. */
export type SliderMark = number | { value: number; label?: string };

/* An empty or non-numeric attribute is unset, not 0 as Lit's own Number
   converter would make it. */
const optionalNumber = {
    fromAttribute: (raw: string | null) => {
        if (raw === null || raw.trim() === '') return undefined;
        const n = Number(raw);
        return Number.isNaN(n) ? undefined : n;
    },
};

/* A step is a positive number or `any`, as a native range's; anything else
   is the default, 1. */
const stepConverter = {
    fromAttribute: (raw: string | null): number | 'any' => {
        if (raw?.trim().toLowerCase() === 'any') return 'any';
        const n = Number(raw);
        return Number.isFinite(n) && n > 0 ? n : 1;
    },
};

/** The number of decimals a number is written with. */
const decimals = (n: number) => (String(n).split('.')[1] ?? '').length;

/**
 * Range slider over a native `range` input, with an optional value display,
 * formatting and marks. A native form control: `name` plus `value` reach
 * `FormData`, `form.reset()` restores the initial value, and a non-empty
 * `error` marks it invalid with that message. `required` doesn't apply, as on
 * a native range: a slider always has a value, so it draws no `*`.
 *
 * `value` is sanitised as a native range's is: kept within `min` and `max`
 * and on the `step` grid from `min`, and it reads back that way. It is `min`
 * until set. `hmi-input` fires with `{ value }` while the thumb moves and
 * `hmi-change` when it is released or a key press settles; nothing fires for a
 * value set from code. The element owns its value: to veto a change, set
 * `value` back from a listener.
 *
 * `formatValue` is a `{value}` template string such as `"{value}%"`, or, set
 * as a property, a function `(value) => string`: one property that plain HTML
 * and script both use, the one function-valued property with an attribute.
 * It formats the shown value and the `aria-valuetext` assistive technology
 * reads. With `show-value` the value sits at the end of the label row, so
 * every track spans its row.
 *
 * `marks` draws a dot on the track at each value, and a mark's `label` under
 * the track; a label that would touch the one before is hidden. On a labelled
 * mark the value is read with its label: "70%, High". The marks are guides;
 * with `snap-to-marks` they are the only values: `value` snaps to the nearest,
 * a drag jumps from mark to mark, and the arrow and Page keys move to the next
 * mark, Home and End to the first and last. `stop-indicator` draws a dot at
 * the track's end, which shows where the range ends.
 *
 * The slider is named as a native field is: by `label`, by `aria-label` or
 * `aria-labelledby` on the host, which win over `label`, or by a
 * `<label for>` naming the host or a `<label>` around it. `aria-describedby`
 * and `aria-description` on the host describe it, after its hint or error.
 * The keyboard is the native range's, mirrored in right-to-left text, where
 * the fill runs from the right too. In forced colours the track keeps an edge
 * and the fill takes `Highlight`, `GrayText` when disabled.
 *
 * @tag hmi-slider
 * @fires {CustomEvent<SliderInputDetail>} hmi-input - The value changed (while moving).
 * @fires {CustomEvent<SliderChangeDetail>} hmi-change - The value was committed (released).
 * @csspart base - The track's row, around the range input.
 * @csspart control - The native range input, the 24px row the pointer hits.
 * @csspart value - The shown value, at the end of the label row.
 * @csspart mark - A dot on the track: a mark, or the stop indicator.
 * @csspart mark-labels - The row of mark labels under the track.
 * @csspart mark-label - A mark's label.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-slider name="volume" label="Volume" value="40" show-value format-value="{value}%"></hmi-slider>
 */
@customElement('hmi-slider')
export class HmiSlider extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected readonly formKind: FormKind = 'numeric';

    /** The current value, sanitised to the range and step. The attribute is the initial value. @default `min` */
    @property({ converter: optionalNumber }) accessor value: number | undefined;

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value', converter: optionalNumber })
    accessor defaultValue: number | undefined;

    /** Smallest value. @default 0 */
    @property({ type: Number }) accessor min = 0;

    /** Largest value; one below `min` is `min`. @default 100 */
    @property({ type: Number }) accessor max = 100;

    /** Step between values, or `'any'` for none. @default 1 */
    @property({ converter: stepConverter }) accessor step: number | 'any' = 1;

    /** Show the current value at the end of the label row. @default false */
    @property({ type: Boolean, attribute: 'show-value' }) accessor showValue =
        false;

    /**
     * Formats the shown value and the value read out: a `{value}` template
     * string, or a function `(value) => string` set as a property.
     */
    @property({ attribute: 'format-value' }) accessor formatValue:
        | string
        | ((value: number) => string)
        | undefined;

    /**
     * Points marked on the track, each a value or `{ value, label }`. Set as a
     * property; marks outside the range are left out.
     * @default []
     */
    @property({ type: Array, attribute: false })
    accessor marks: readonly SliderMark[] = [];

    /** The marks are the only values the slider takes. @default false */
    @property({ type: Boolean, attribute: 'snap-to-marks' })
    accessor snapToMarks = false;

    /** A dot at the track's end, showing where the range ends. @default false */
    @property({ type: Boolean, attribute: 'stop-indicator' })
    accessor stopIndicator = false;

    @query('input') private accessor input!: HTMLInputElement | null;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.input,
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    #initialValue = 0;

    /** A pointer is down on the slider: input comes from dragging. */
    #dragging = false;

    #abort: AbortController | undefined;

    #resize: ResizeObserver | undefined;

    /** `min` and `max` as a native range reads them. */
    get #bounds(): [number, number] {
        const min = Number.isFinite(this.min) ? this.min : 0;
        const max = Number.isFinite(this.max) ? this.max : 100;
        return [min, Math.max(min, max)];
    }

    /** The marks within the range, in order. */
    get #marks(): { value: number; label: string }[] {
        const [min, max] = this.#bounds;
        return (Array.isArray(this.marks) ? this.marks : [])
            .map((m) =>
                typeof m === 'number'
                    ? { value: m, label: '' }
                    : { value: Number(m?.value), label: m?.label ?? '' },
            )
            .filter(
                (m) =>
                    Number.isFinite(m.value) &&
                    m.value >= min &&
                    m.value <= max,
            )
            .sort((a, b) => a.value - b.value);
    }

    get #snapping(): boolean {
        return this.snapToMarks && this.#marks.length > 0;
    }

    get #current(): number {
        return this.#sanitize(this.value ?? this.defaultValue ?? this.min);
    }

    /* A native range's sanitisation: within min and max, and on the step grid
       from min, where a max off the grid gives way to the last step below it.
       Snapping to marks, the nearest mark. */
    #sanitize(value: number): number {
        const [min, top] = this.#bounds;
        let max = top;
        const v = Math.min(
            max,
            Math.max(min, Number.isFinite(value) ? value : min),
        );
        if (this.#snapping) {
            return this.#marks.reduce(
                (best, { value: m }) =>
                    Math.abs(m - v) < Math.abs(best - v) ? m : best,
                this.#marks[0]?.value ?? v,
            );
        }
        const step = this.step;
        if (step === 'any' || !(step > 0)) return v;
        const places = Math.max(decimals(step), decimals(min));
        const round = (n: number) => Number(n.toFixed(places));
        max = round(min + Math.floor((max - min) / step) * step);
        return Math.min(max, round(min + Math.round((v - min) / step) * step));
    }

    /** The mark `by` places from `from`, held at the first and last. */
    #stepMark(from: number, by: 1 | -1): number {
        const values = this.#marks.map((m) => m.value);
        const i = Math.max(0, values.indexOf(from));
        return values[Math.min(values.length - 1, Math.max(0, i + by))] ?? from;
    }

    protected override get marksRequired(): boolean {
        return false;
    }

    protected get formValue(): number {
        return this.#current;
    }

    protected get control(): HTMLInputElement | null {
        return this.input;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string' && state.trim() !== '') {
            this.value = Number(state);
        }
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#abort = new AbortController();
        const up = () => {
            this.#dragging = false;
        };
        addEventListener('pointerup', up, { signal: this.#abort.signal });
        addEventListener('pointercancel', up, { signal: this.#abort.signal });
        this.#resize ??= new ResizeObserver(() => this.#thinLabels());
        this.#resize.observe(this);
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#abort?.abort();
        this.#resize?.disconnect();
    }

    override willUpdate(changed: PropertyValues<this>): void {
        const current = this.#current;
        if (this.value !== current) this.value = current;
        if (!this.hasUpdated) this.#initialValue = current;
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        for (const label of this.renderRoot.querySelectorAll('.mark-label')) {
            this.#resize?.observe(label);
        }
        this.#thinLabels();
    }

    /* A label that would touch the one before is hidden, as a chart thins
       its axis; the last is kept over the one before it. Labels are only
       drawn: the value read out carries a mark's label. */
    #thinLabels(): void {
        const labels = [
            ...this.renderRoot.querySelectorAll<HTMLElement>('.mark-label'),
        ];
        for (const label of labels) label.classList.remove('crowded');
        const gap = 4;
        const touch = (a: DOMRect, b: DOMRect) =>
            a.left < b.right + gap && b.left < a.right + gap;
        const kept: { el: HTMLElement; box: DOMRect }[] = [];
        labels.forEach((el, i) => {
            const box = el.getBoundingClientRect();
            if (i === labels.length - 1) {
                while (kept.length > 1) {
                    const top = kept.at(-1);
                    if (!top || !touch(top.box, box)) break;
                    top.el.classList.add('crowded');
                    kept.pop();
                }
            }
            const before = kept.at(-1);
            if (before && touch(before.box, box)) el.classList.add('crowded');
            else kept.push({ el, box });
        });
    }

    #formatted(value: number): string | undefined {
        if (typeof this.formatValue === 'function') {
            return this.formatValue(value);
        }
        return this.formatValue
            ? applyTemplate(this.formatValue, { value })
            : undefined;
    }

    #onInput(event: Event): void {
        const input = event.target as HTMLInputElement;
        const raw = Number(input.value);
        const before = this.#current;
        let next = this.#sanitize(raw);
        /* A step from neither a key nor a pointer, such as a screen reader's
           swipe, nudges the native value: it goes to the next mark that way
           rather than back to the same one. */
        if (
            this.#snapping &&
            !this.#dragging &&
            next === before &&
            raw !== before
        ) {
            next = this.#stepMark(before, raw > before ? 1 : -1);
        }
        input.value = String(next);
        if (next === before) return;
        this.value = next;
        emit<SliderInputDetail>(this, 'hmi-input', { value: next });
    }

    #onChange(): void {
        emit<SliderChangeDetail>(this, 'hmi-change', { value: this.#current });
    }

    /* Snapping, the native step can't follow uneven marks, so the keys move
       from mark to mark here, mirrored in right to left as a native range's
       are; Alt, Ctrl and Meta are left to the browser. */
    #onKeydown(event: KeyboardEvent): void {
        if (!this.#snapping || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const forward = this.matches(':dir(rtl)') ? -1 : 1;
        const values = this.#marks.map((m) => m.value);
        const before = this.#current;
        const next = {
            ArrowUp: this.#stepMark(before, 1),
            PageUp: this.#stepMark(before, 1),
            ArrowDown: this.#stepMark(before, -1),
            PageDown: this.#stepMark(before, -1),
            ArrowRight: this.#stepMark(before, forward),
            ArrowLeft: this.#stepMark(before, forward === 1 ? -1 : 1),
            Home: values[0],
            End: values.at(-1),
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        if (next === before) return;
        this.value = next;
        emit<SliderInputDetail>(this, 'hmi-input', { value: next });
        emit<SliderChangeDetail>(this, 'hmi-change', { value: next });
    }

    #onPointerDown(): void {
        this.#dragging = true;
    }

    override render() {
        const current = this.#current;
        const [min, max] = this.#bounds;
        const at = (value: number) =>
            max === min
                ? 0
                : Math.min(1, Math.max(0, (value - min) / (max - min)));
        const formatted = this.#formatted(current);
        const marks = this.#marks;
        const onMark = marks.find((m) => m.value === current && m.label);
        const valueText = onMark
            ? `${formatted ?? current}, ${onMark.label}`
            : formatted;
        const dots = [
            ...marks.map((m) => m.value),
            ...(this.stopIndicator ? [max] : []),
        ];
        const labelled = marks.filter((m) => m.label);
        const classes = ['base'];
        if (this.hasError) classes.push('invalid');
        if (this.isDisabled) classes.push('disabled');
        const label = this.renderLabel();
        return html`
            ${
                label === nothing && !this.showValue
                    ? nothing
                    : html`<div class="header">
                          ${label}
                          ${
                              this.showValue
                                  ? html`<span part="value" class="value" aria-hidden="true">${formatted ?? current}</span>`
                                  : nothing
}
                      </div>`
            }
            <div
                part="base"
                class=${classes.join(' ')}
                style=${styleMap({ '--_p': String(at(current)) })}
            >
                <input
                    id="control"
                    part="control"
                    class="control"
                    type="range"
                    min=${min}
                    max=${max}
                    step=${this.#snapping ? 'any' : this.step}
                    .value=${live(String(current))}
                    ?disabled=${this.isDisabled}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-valuetext=${ifDefined(valueText)}
                    aria-invalid=${ifDefined(this.invalid)}
                    @input=${this.#onInput}
                    @change=${this.#onChange}
                    @keydown=${this.#onKeydown}
                    @pointerdown=${this.#onPointerDown}
                />
                ${
                    dots.length
                        ? html`<div class="dots" aria-hidden="true">
                              ${dots.map(
                                  (v) =>
                                      html`<span
                                          part="mark"
                                          class=${v <= current ? 'dot on' : 'dot'}
                                          style=${styleMap({ '--_at': String(at(v)) })}
                                      ></span>`,
                              )}
                          </div>`
                        : nothing
                }
            </div>
            ${
                labelled.length
                    ? html`<div part="mark-labels" class="mark-labels" aria-hidden="true">
                          ${labelled.map(
                              (m) =>
                                  html`<span
                                      part="mark-label"
                                      class="mark-label"
                                      style=${styleMap({ '--_at': String(at(m.value)) })}
                                      >${m.label}</span
                                  >`,
                          )}
                      </div>`
                    : nothing
            }
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-slider': HmiSlider;
    }
}
