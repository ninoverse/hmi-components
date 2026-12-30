import { html, isServer, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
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
    syncValidity,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { applyTemplate } from '../shared/format.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './slider.styles.js';

/** The span a `range` slider reports: its two values. */
export interface SliderRange {
    start: number;
    end: number;
}

/** Detail of `hmi-input`: the value while a thumb moves, a number, or with `range` both values. */
export interface SliderInputDetail {
    value: number | SliderRange;
}

/** Detail of `hmi-change`: the value the user settled on, a number, or with `range` both values. */
export interface SliderChangeDetail {
    value: number | SliderRange;
}

/** A thumb of a `range` slider. */
type Thumb = 'start' | 'end';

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
 * With `range` the slider has two thumbs, for a span such as a price from 40
 * to 120: `value-start` and `value-end`, from `min` and `max` until set, each
 * sanitised as `value` is. The thumbs meet but never cross: each stops at the
 * other's value, which is its bound, and a `value-start` set above `value-end`
 * is held at it. Each thumb takes its own Tab stop and keys, and is read as
 * `label-start` and `label-end`, "Minimum" and "Maximum" until set, inside a
 * group the slider's name names. A press on the track moves the nearer thumb,
 * and a drag carries it; where both sit together, the drag's direction picks
 * one. `hmi-input` and `hmi-change` carry `{ value: { start, end } }`. The form gets two
 * entries, `<name>-start` and `<name>-end`, which `name-start` and `name-end`
 * rename; `show-value` shows both values, "40 – 120". The marks between the
 * thumbs are under the fill.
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
 * @fires {CustomEvent<SliderInputDetail>} hmi-input - The value changed (while moving): a number, or `{ start, end }` with `range`.
 * @fires {CustomEvent<SliderChangeDetail>} hmi-change - The value was committed (released): a number, or `{ start, end }` with `range`.
 * @csspart base - The track's row, around the range input; with `range`, the group of both thumbs.
 * @csspart control - The native range input, the 24px row the pointer hits; with `range`, each thumb's input, hidden from sight.
 * @csspart thumb - With `range`, a thumb.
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
 * <hmi-slider range name="price" label="Price" value-start="40" value-end="120" max="200" show-value format-value="€{value}"></hmi-slider>
 */
@customElement('hmi-slider')
export class HmiSlider extends HmiFormField {
    static override styles = [
        baseStyles,
        formStyles,
        visuallyHiddenStyles,
        styles,
    ];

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

    /** Two thumbs, for a span from `value-start` to `value-end`. @default false */
    @property({ type: Boolean }) accessor range = false;

    /** With `range`, the start of the span. The attribute is the initial value. @default `min` */
    @property({ attribute: 'value-start', converter: optionalNumber })
    accessor valueStart: number | undefined;

    /** With `range`, the end of the span. The attribute is the initial value. @default `max` */
    @property({ attribute: 'value-end', converter: optionalNumber })
    accessor valueEnd: number | undefined;

    /** Initial `value-start`, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value-start', converter: optionalNumber })
    accessor defaultValueStart: number | undefined;

    /** Initial `value-end`, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value-end', converter: optionalNumber })
    accessor defaultValueEnd: number | undefined;

    /** With `range`, the start thumb's name, read out. @default 'Minimum' */
    @property({ attribute: 'label-start' }) accessor labelStart = '';

    /** With `range`, the end thumb's name, read out. @default 'Maximum' */
    @property({ attribute: 'label-end' }) accessor labelEnd = '';

    /** With `range`, the name `value-start` is submitted under. @default `<name>-start` */
    @property({ attribute: 'name-start' }) accessor nameStart = '';

    /** With `range`, the name `value-end` is submitted under. @default `<name>-end` */
    @property({ attribute: 'name-end' }) accessor nameEnd = '';

    @query('input') private accessor input!: HTMLInputElement | null;

    @query('.base') private accessor base!: HTMLElement | null;

    /** With `range`, the thumb a pointer carries. */
    @state() private accessor active: Thumb | undefined;

    /** With `range`, focus came from the pointer, which draws no ring, until a key is pressed or focus leaves. */
    @state() private accessor pointerFocus = false;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    /* With `range`, the host's ARIA names and describes the group, and the
       hint or error describes each thumb. */
    readonly #aria = new HostAriaController(
        this,
        () => (this.range ? this.base : this.input),
        () => ({
            'aria-describedby': this.range ? [] : this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    #initialValue = 0;

    #initialEnds: [number, number] = [0, 100];

    /** With `range`, the pointer on the track: its id, the thumb it carries once one is picked, and the values it started from. */
    #press: { id: number; thumb?: Thumb; from: [number, number] } | undefined;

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

    /** With `range`, both values, sanitised, the start held at the end. */
    get #ends(): [number, number] {
        const [min, max] = this.#bounds;
        const end = this.#sanitize(
            this.valueEnd ?? this.defaultValueEnd ?? max,
        );
        const start = this.#sanitize(
            this.valueStart ?? this.defaultValueStart ?? min,
        );
        return [Math.min(start, end), end];
    }

    /** With `range`, the names the two values are submitted under. */
    get #names(): [string, string] {
        const name = this.name;
        return [
            this.nameStart || (name ? `${name}-start` : ''),
            this.nameEnd || (name ? `${name}-end` : ''),
        ];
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
        this.valueStart = this.defaultValueStart ?? this.#initialEnds[0];
        this.valueEnd = this.defaultValueEnd ?? this.#initialEnds[1];
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string' && state.trim() !== '') {
            this.value = Number(state);
        } else if (state instanceof FormData) {
            const [nameStart, nameEnd] = this.#names;
            const start = state.get(nameStart);
            const end = state.get(nameEnd);
            if (typeof start === 'string') this.valueStart = Number(start);
            if (typeof end === 'string') this.valueEnd = Number(end);
        }
    }

    /** With `range`, both values, each under its own name. */
    protected override syncForm(): void {
        if (!this.range) {
            super.syncForm();
            return;
        }
        const data = new FormData();
        const [nameStart, nameEnd] = this.#names;
        const [start, end] = this.#ends;
        if (nameStart) data.append(nameStart, String(start));
        if (nameEnd) data.append(nameEnd, String(end));
        this.internals.setFormValue(nameStart || nameEnd ? data : null);
        syncValidity(
            this.internals,
            this.control,
            this.hasError ? this.error : '',
        );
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
        const ends = this.#ends;
        if (this.valueStart !== ends[0]) this.valueStart = ends[0];
        if (this.valueEnd !== ends[1]) this.valueEnd = ends[1];
        if (!this.hasUpdated) {
            this.#initialValue = current;
            this.#initialEnds = ends;
        }
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (this.range) {
            const described = this.describedByElements;
            for (const input of this.renderRoot.querySelectorAll('input')) {
                input.ariaDescribedByElements = described.length
                    ? described
                    : null;
            }
        }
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

    /** What assistive technology reads for a value: formatted, with the label of a mark it sits on. */
    #valueText(value: number): string | undefined {
        const formatted = this.#formatted(value);
        const onMark = this.#marks.find((m) => m.value === value && m.label);
        return onMark ? `${formatted ?? value}, ${onMark.label}` : formatted;
    }

    /** The thumb an event's input belongs to, with `range`. */
    #thumbOf(event: Event): Thumb | undefined {
        if (!this.range) return undefined;
        return (event.target as HTMLElement).dataset.thumb === 'end'
            ? 'end'
            : 'start';
    }

    /** The value the thumb would take at `next`, held at the other thumb. */
    #heldAt(thumb: Thumb, next: number): [number, number] {
        const [start, end] = this.#ends;
        return thumb === 'start'
            ? [Math.min(next, end), end]
            : [start, Math.max(next, start)];
    }

    /** Moves a thumb of a `range` slider, firing `hmi-input` when a value changed. */
    #moveThumb(thumb: Thumb, next: number): boolean {
        const before = this.#ends;
        const [start, end] = this.#heldAt(thumb, next);
        if (start === before[0] && end === before[1]) return false;
        this.valueStart = start;
        this.valueEnd = end;
        emit<SliderInputDetail>(this, 'hmi-input', { value: { start, end } });
        return true;
    }

    #onInput(event: Event): void {
        const input = event.target as HTMLInputElement;
        const raw = Number(input.value);
        const thumb = this.#thumbOf(event);
        if (thumb) {
            const before = this.#ends[thumb === 'start' ? 0 : 1];
            let next = this.#sanitize(raw);
            if (this.#snapping && next === before && raw !== before) {
                next = this.#stepMark(before, raw > before ? 1 : -1);
            }
            const held = this.#heldAt(thumb, next)[thumb === 'start' ? 0 : 1];
            input.value = String(held);
            this.#moveThumb(thumb, held);
            return;
        }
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
        if (this.range) {
            const [start, end] = this.#ends;
            emit<SliderChangeDetail>(this, 'hmi-change', {
                value: { start, end },
            });
            return;
        }
        emit<SliderChangeDetail>(this, 'hmi-change', { value: this.#current });
    }

    /* Snapping, the native step can't follow uneven marks, so the keys move
       from mark to mark here, mirrored in right to left as a native range's
       are; Alt, Ctrl and Meta are left to the browser. */
    #onKeydown(event: KeyboardEvent): void {
        this.pointerFocus = false;
        if (!this.#snapping || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const forward = this.matches(':dir(rtl)') ? -1 : 1;
        const values = this.#marks.map((m) => m.value);
        const thumb = this.#thumbOf(event);
        const before = thumb
            ? this.#ends[thumb === 'start' ? 0 : 1]
            : this.#current;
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
        if (thumb) {
            if (this.#moveThumb(thumb, next)) this.#onChange();
            return;
        }
        if (next === before) return;
        this.value = next;
        emit<SliderInputDetail>(this, 'hmi-input', { value: next });
        emit<SliderChangeDetail>(this, 'hmi-change', { value: next });
    }

    #onPointerDown(): void {
        this.#dragging = true;
    }

    /** The value under a pointer on the track of a `range` slider, sanitised. */
    #valueAt(clientX: number): number {
        const [min, max] = this.#bounds;
        const box = this.base?.getBoundingClientRect();
        const thumb = this.renderRoot.querySelector('.thumb');
        if (!box || !thumb) return min;
        const r = thumb.getBoundingClientRect().width / 2;
        const travel = box.width - 2 * r;
        let share = travel > 0 ? (clientX - box.left - r) / travel : 0;
        if (this.matches(':dir(rtl)')) share = 1 - share;
        share = Math.min(1, Math.max(0, share));
        return this.#sanitize(min + share * (max - min));
    }

    #carry(thumb: Thumb, value: number): void {
        if (this.#press) this.#press.thumb = thumb;
        this.active = thumb;
        this.pointerFocus = true;
        this.renderRoot
            .querySelector<HTMLInputElement>(`input[data-thumb="${thumb}"]`)
            ?.focus({ preventScroll: true });
        this.#moveThumb(thumb, value);
    }

    /* The pointer is the track's: the inputs are hidden from sight, and a
       press anywhere on the row moves the nearer thumb. Where both thumbs sit
       together, the first move picks the one that can go that way. Cancelling
       the press keeps the browser from moving focus itself. */
    #onTrackDown(event: PointerEvent): void {
        if (this.isDisabled || event.button !== 0 || !this.base) return;
        event.preventDefault();
        this.base.setPointerCapture?.(event.pointerId);
        const value = this.#valueAt(event.clientX);
        const [start, end] = this.#ends;
        this.#press = { id: event.pointerId, from: [start, end] };
        if (start === end) {
            if (value === start) {
                this.pointerFocus = true;
                this.renderRoot
                    .querySelector<HTMLInputElement>('input[data-thumb="end"]')
                    ?.focus({ preventScroll: true });
                return;
            }
            this.#carry(value < start ? 'start' : 'end', value);
            return;
        }
        this.#carry(
            Math.abs(value - start) <= Math.abs(value - end) ? 'start' : 'end',
            value,
        );
    }

    /* Focus leaving for anything but the other thumb, which the pointer
       may move it to, ends the pointer's focus. */
    #onThumbBlur(event: FocusEvent): void {
        if (event.relatedTarget instanceof HTMLInputElement) return;
        this.pointerFocus = false;
    }

    #onTrackMove(event: PointerEvent): void {
        const press = this.#press;
        if (!press || press.id !== event.pointerId) return;
        const value = this.#valueAt(event.clientX);
        if (press.thumb) {
            this.#moveThumb(press.thumb, value);
            return;
        }
        const [start] = this.#ends;
        if (value !== start)
            this.#carry(value < start ? 'start' : 'end', value);
    }

    #onTrackUp(event: PointerEvent): void {
        const press = this.#press;
        if (!press || press.id !== event.pointerId) return;
        this.#press = undefined;
        this.active = undefined;
        const [start, end] = this.#ends;
        if (start !== press.from[0] || end !== press.from[1]) this.#onChange();
    }

    #renderRange() {
        const [start, end] = this.#ends;
        const [min, max] = this.#bounds;
        const at = (value: number) =>
            max === min
                ? 0
                : Math.min(1, Math.max(0, (value - min) / (max - min)));
        const shown = (v: number) => this.#formatted(v) ?? String(v);
        const marks = this.#marks;
        const dots = [
            ...marks.map((m) => m.value),
            ...(this.stopIndicator ? [max] : []),
        ];
        const labelled = marks.filter((m) => m.label);
        const classes = ['base', 'range'];
        if (this.pointerFocus) classes.push('pointer');
        if (this.hasError) classes.push('invalid');
        if (this.isDisabled) classes.push('disabled');
        const label = this.renderLabel();
        const thumb = (which: Thumb) => {
            const value = which === 'start' ? start : end;
            return html`<input
                    id=${which === 'start' ? 'control' : 'control-end'}
                    part="control"
                    class="visually-hidden"
                    data-thumb=${which}
                    type="range"
                    min=${which === 'start' ? min : start}
                    max=${which === 'start' ? end : max}
                    step=${this.#snapping ? 'any' : this.step}
                    .value=${live(String(value))}
                    ?disabled=${this.isDisabled}
                    aria-label=${
                        which === 'start'
                            ? this.labelStart || 'Minimum'
                            : this.labelEnd || 'Maximum'
                    }
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-valuetext=${ifDefined(this.#valueText(value))}
                    aria-invalid=${ifDefined(this.invalid)}
                    @input=${this.#onInput}
                    @change=${this.#onChange}
                    @keydown=${this.#onKeydown}
                    @focusout=${this.#onThumbBlur}
                /><span
                    part="thumb"
                    class=${this.active === which ? 'thumb active' : 'thumb'}
                    style=${styleMap({ '--_at': String(at(value)) })}
                    aria-hidden="true"
                ></span>`;
        };
        return html`
            ${
                label === nothing && !this.showValue
                    ? nothing
                    : html`<div class="header">
                          ${label}
                          ${
                              this.showValue
                                  ? html`<span part="value" class="value" aria-hidden="true">${shown(start)} – ${shown(end)}</span>`
                                  : nothing
}
                      </div>`
            }
            <div
                part="base"
                class=${classes.join(' ')}
                role="group"
                aria-label=${
                    this.#pageLabel.text ??
                    this.getAttribute('aria-label') ??
                    (this.label || nothing)
                }
                aria-description=${this.#aria.aria('aria-description')}
                style=${styleMap({
                    '--_p0': String(at(start)),
                    '--_p1': String(at(end)),
                })}
                @pointerdown=${this.#onTrackDown}
                @pointermove=${this.#onTrackMove}
                @pointerup=${this.#onTrackUp}
                @pointercancel=${this.#onTrackUp}
                @lostpointercapture=${this.#onTrackUp}
            >
                <div class="track" aria-hidden="true"></div>
                ${
                    dots.length
                        ? html`<div class="dots" aria-hidden="true">
                              ${dots.map(
                                  (v) =>
                                      html`<span
                                          part="mark"
                                          class=${v >= start && v <= end ? 'dot on' : 'dot'}
                                          style=${styleMap({ '--_at': String(at(v)) })}
                                      ></span>`,
                              )}
                          </div>`
                        : nothing
                }
                ${thumb('start')}${thumb('end')}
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

    override render() {
        if (this.range) return this.#renderRange();
        const current = this.#current;
        const [min, max] = this.#bounds;
        const at = (value: number) =>
            max === min
                ? 0
                : Math.min(1, Math.max(0, (value - min) / (max - min)));
        const formatted = this.#formatted(current);
        const marks = this.#marks;
        const valueText = this.#valueText(current);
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
