import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    addDays,
    addMonths,
    compareDays,
    type DateInput,
    daysInMonth,
    endOfWeek,
    fromParts,
    monthGrid,
    sameDay,
    startOfMonth,
    startOfWeek,
    toDate,
    toISODate,
} from '../shared/dates.js';
import { activeElementDeep, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    coerceFormValue,
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { PositionController } from '../shared/positioning.js';
import { styles } from './date-picker.styles.js';

export type { DateInput } from '../shared/dates.js';

/** Whether the picker takes one date or a start and an end. */
export type DatePickerMode = 'single' | 'range';

/** The order of the day, month and year in the field: `dmy`, `mdy` or `ymd`. */
export type DatePickerDateOrder = 'dmy' | 'mdy' | 'ymd';

/** A range as the picker reports it: `YYYY-MM-DD` text for each end. */
export interface DatePickerRange {
    start: string;
    end: string | null;
}

/** A range as `value` accepts it: each end text or a `Date`. */
export interface DatePickerRangeInput {
    start: DateInput;
    end: DateInput | null;
}

/** What `value` accepts: a date, a range, or nothing. */
export type DatePickerValueInput = DateInput | DatePickerRangeInput | null;

/** What the picker reports: `YYYY-MM-DD` text (`''` for none) in single mode, a range (`null` for none) in range mode. */
export type DatePickerValue = string | DatePickerRange | null;

/** Detail of `hmi-change`: the value the picker now holds. */
export interface DatePickerChangeDetail {
    value: DatePickerValue;
}

/** Detail of `hmi-open-change`. */
export interface DatePickerOpenChangeDetail {
    /** Whether the calendar is open now. */
    open: boolean;
}

// A chosen date, or a range of them, as days at local midnight.
interface Selection {
    start: Date;
    end: Date | null;
}

// What the field holds for one date, typed or not: each part a number or empty.
// `month` runs from 1 to 12.
interface Draft {
    day: number | null;
    month: number | null;
    year: number | null;
}

type Segment = keyof Draft;

// The calendar's three views: the days of a month, the months of a year, and
// the years.
type View = 'days' | 'months' | 'years';

const EMPTY: Draft = { day: null, month: null, year: null };

// The years the year view lists without `min` or `max`.
const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;
// The cells in a row of the month view, with each month's whole name, and of
// the year view.
const ACROSS = { months: 3, years: 4 } as const;

const isRangeInput = (value: unknown): value is DatePickerRangeInput =>
    typeof value === 'object' && value !== null && !(value instanceof Date);

const draftOf = (day: Date | null | undefined): Draft =>
    day
        ? {
              day: day.getDate(),
              month: day.getMonth() + 1,
              year: day.getFullYear(),
          }
        : { ...EMPTY };

const isEmpty = (draft: Draft) =>
    draft.day === null && draft.month === null && draft.year === null;

const dayOf = (draft: Draft): Date | null =>
    draft.day === null || draft.month === null || draft.year === null
        ? null
        : fromParts(draft.year, draft.month, draft.day);

const sameDraft = (a: Draft, b: Draft) =>
    a.day === b.day && a.month === b.month && a.year === b.year;

/* Pressing a button in the calendar must not take focus to it from a day. */
const keepFocus = (event: Event) => event.preventDefault();

const calendarIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <rect x="2" y="3.5" width="12" height="10" rx="1.2" />
    <path d="M2 6.5h12M5.5 2v3M10.5 2v3" />
</svg>`;

/* Points to the inline start; mirrored for the next button and in right to left. */
const chevron = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M10 3.5 5.5 8l4.5 4.5" />
</svg>`;

const caret = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M4.5 6.5 8 10l3.5-3.5" />
</svg>`;

interface Formats {
    key: string;
    locale: string;
    title: Intl.DateTimeFormat;
    year: Intl.DateTimeFormat;
    monthLong: Intl.DateTimeFormat;
    narrow: Intl.DateTimeFormat;
    weekday: Intl.DateTimeFormat;
    full: Intl.DateTimeFormat;
    day: Intl.DateTimeFormat;
    number: Intl.NumberFormat;
    /** The digits 0 to 9 as the numbering system writes them. */
    digits: string[];
    /** The order of the parts, from the locale. */
    order: Segment[];
    /** What goes between the parts, from the locale. */
    separator: string;
}

function makeFormats(locale: string, numberingSystem?: string): Formats {
    // The calendar maths is Gregorian: the names must be too, whatever calendar
    // the locale prefers.
    const base: Intl.DateTimeFormatOptions = {
        calendar: 'gregory',
        ...(numberingSystem ? { numberingSystem } : {}),
    };
    const format = (options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, { ...base, ...options });
    const number = new Intl.NumberFormat(locale, {
        useGrouping: false,
        ...(numberingSystem ? { numberingSystem } : {}),
    });
    const parts = format({
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).formatToParts(new Date(2026, 10, 22));
    const order = parts
        .map((part) => part.type)
        .filter(
            (type): type is Segment =>
                type === 'day' || type === 'month' || type === 'year',
        );
    const literal = parts.find((part) => part.type === 'literal')?.value.trim();
    return {
        key: `${locale}|${numberingSystem ?? ''}`,
        locale,
        title: format({ month: 'long', year: 'numeric' }),
        year: format({ year: 'numeric' }),
        monthLong: format({ month: 'long' }),
        narrow: format({ weekday: 'narrow' }),
        weekday: format({ weekday: 'long' }),
        full: format({ dateStyle: 'full' }),
        day: format({ day: 'numeric' }),
        number,
        digits: Array.from({ length: 10 }, (_, n) => number.format(n)),
        order: order.length === 3 ? order : ['day', 'month', 'year'],
        separator: literal || '/',
    };
}

/** The first day of a locale's week, 0 for Sunday, where the browser knows it. */
function localeWeekStart(locale: string): number | undefined {
    try {
        const tag = new Intl.Locale(locale) as Intl.Locale & {
            getWeekInfo?: () => { firstDay: number };
            weekInfo?: { firstDay: number };
        };
        const first = (tag.getWeekInfo?.() ?? tag.weekInfo)?.firstDay;
        return typeof first === 'number' ? first % 7 : undefined;
    } catch {
        return undefined;
    }
}

const ORDERS: Record<DatePickerDateOrder, Segment[]> = {
    dmy: ['day', 'month', 'year'],
    mdy: ['month', 'day', 'year'],
    ymd: ['year', 'month', 'day'],
};

/**
 * Date picker: a field to type a date into, day, month and year, with a button
 * that opens a month calendar under it. `mode` is `single` (one date, the
 * default) or `range` (a start and an end, two dates in one field).
 *
 * A date is its calendar day, never a moment: `value` is the plain `YYYY-MM-DD`
 * text of a native `<input type="date">`, in the user's own calendar, so it does
 * not move with a time zone and a server reads the day the user chose. `value`,
 * `min` and `max` also take a `Date` (set as a property) or an ISO date-time, each
 * read as its local day. In `range` mode `value` is a property, `{ start, end }`,
 * and `null` for none; in `single` mode it is a string, `''` for none.
 *
 * The field is a group of segments, each a `spinbutton`, in the locale's order,
 * as a native date input's are: type the digits (a day of 4 or more, or a month of
 * 2 or more, moves on by itself), or use ArrowUp and ArrowDown; ArrowLeft and
 * ArrowRight, and a separator such as `/`, move between them; Backspace empties
 * one; Home and End go to its first and last value. The value changes as soon
 * as every segment holds a real date, and becomes empty while one doesn't, as a
 * native input's does; Enter submits the form. Alt+ArrowDown, or the button,
 * opens the calendar. A paste of `YYYY-MM-DD` fills a whole date.
 *
 * A native form control: it submits `name=value` (a single date, or a range as JSON,
 * `{"start":"2026-05-15","end":"2026-05-20"}`; nothing while none is chosen),
 * `form.reset()` restores `default-value`, and `required` makes an empty field
 * invalid, with `required-message`. A field typed only in part, or holding a day
 * that doesn't exist, is `badInput`, with `incomplete-message`; a date before
 * `min` is `rangeUnderflow` and one after `max` is `rangeOverflow`, with
 * `min-message` and `max-message`, where `{date}` stands for the bound. A
 * non-empty `error` makes it invalid with that message. After a failed submit, or
 * once the user leaves it invalid, it matches `:state(user-invalid)` and draws as
 * invalid until it is valid again.
 *
 * The element owns `value`: typing or choosing a date or a range fires
 * `hmi-change` with `{ value }`, in the shape of `value`, only when it differs from
 * what it held. In `single` mode choosing a date in the calendar closes it. In
 * `range` mode the first date chosen in the calendar is only a pending start, and
 * nothing changes; the second chooses the range (the earlier of the two is the
 * start) and closes it. Closing the calendar with only a start puts nothing in.
 * To veto a choice, set `value` back from a listener. It owns `open` too, which
 * follows the user; setting it from code opens or closes the calendar and fires
 * nothing.
 *
 * The calendar is a modal `dialog`: Tab and Shift+Tab stay inside it, and
 * Escape, an outside press or focus moving out closes it, giving focus back to
 * the button. It holds the month with previous and next buttons, a `grid` of days
 * and Today and Clear buttons. It opens on the month of the value (else today),
 * with focus on the chosen day, else today. The arrow keys move focus by a day or
 * a week (mirrored in right to left), Home and End to the start and end of the
 * week, PageUp and PageDown by a month, and Shift with either by a year; Enter
 * and Space choose. While a range has only its start, the days up to the one
 * under the pointer, or with focus, show as the range. The month title is a
 * button to the years, then the months, each a grid that the same keys move
 * through. A day before `min` or after `max` is `aria-disabled`: it takes focus,
 * so the arrow keys cross the bound, and cannot be chosen; the buttons that would
 * show only such days are disabled, and so are Today when today is out of bounds
 * and Clear while nothing is chosen. Today is `aria-current="date"`. Scrolling the
 * field out of view closes the calendar.
 *
 * The language is `locale` (a BCP 47 tag), else the nearest `lang` on the page,
 * else the browser's. It sets the month and weekday names, the order of the
 * segments and the first day of the week, through `Intl`. Three properties
 * override what the locale gives: `week-start` (0 for Sunday to 6), where the
 * browser doesn't know the locale's first day Monday; `numbering-system` (such
 * as `latn` or `arab`), the digits; and `date-order` (`dmy`, `mdy` or `ymd`).
 * The names of the segments and the buttons are properties.
 *
 * Named by `label`, else by the host's `aria-label` or `aria-labelledby`, else by
 * a `<label for>` or a `<label>` around it, as a native field. A press on the
 * label focuses the first segment.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-date-picker
 * @csspart base - The field: the segments and the button.
 * @csspart segment - A day, month or year segment. `data-placeholder` marks an empty one.
 * @csspart separator - What goes between two segments, or between the two dates of a range.
 * @csspart trigger - The button that opens the calendar.
 * @csspart icon - The calendar icon in the button.
 * @csspart panel - The floating calendar panel.
 * @csspart header - The row of the previous and next buttons and the title.
 * @csspart nav - The previous or next button.
 * @csspart title - The button that shows the month and year, and switches to the years.
 * @csspart weekday - A weekday heading.
 * @csspart grid - The grid of days, months or years.
 * @csspart day - One day. `data-selected`, `data-in-range`, `data-range-start`, `data-range-end`, `data-today`, `data-outside`, `data-disabled` and `data-focus` mark it.
 * @csspart cell - One month or year in their views. `data-selected`, `data-disabled` and `data-focus` mark it.
 * @csspart footer - The row of Today and Clear.
 * @csspart action - The Today and Clear buttons.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @fires {CustomEvent<DatePickerChangeDetail>} hmi-change - The user typed, chose or cleared a different date or range. Not cancelable.
 * @fires {CustomEvent<DatePickerOpenChangeDetail>} hmi-open-change - The user opened or closed the calendar. Not cancelable, and not fired when `open` is set from code.
 *
 * @example
 * <hmi-date-picker name="start" label="Start date" value="2026-05-15" min="2026-05-01"></hmi-date-picker>
 */
@customElement('hmi-date-picker')
export class HmiDatePicker extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'text';

    /** One date, or a start and an end. @default 'single' */
    @property({ reflect: true }) accessor mode: DatePickerMode = 'single';

    /** The chosen date as `YYYY-MM-DD` (`''` for none), or in `range` mode a `{ start, end }` property (`null` for none). Also a `Date` or an ISO date-time, as a property. The attribute is the initial value. @default '' */
    @property() accessor value: DatePickerValueInput = '';

    /** Initial value, and what `form.reset()` restores. Defaults to the value at first render. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | DatePickerValueInput
        | undefined;

    /** The earliest day that can be chosen: `YYYY-MM-DD`, or a `Date` as a property. */
    @property() accessor min: DateInput | undefined;

    /** The latest day that can be chosen: `YYYY-MM-DD`, or a `Date` as a property. */
    @property() accessor max: DateInput | undefined;

    /** The language of the names, the order of the segments and the first weekday: a BCP 47 tag. Empty for the nearest `lang`, else the browser's. @default '' */
    @property() accessor locale = '';

    /** The first day of the week, 0 for Sunday to 6 for Saturday, over the locale's. */
    @property({ type: Number, attribute: 'week-start' }) accessor weekStart:
        | number
        | null
        | undefined;

    /** The digits, such as `latn` or `arab`, over the locale's. */
    @property({ attribute: 'numbering-system' }) accessor numberingSystem:
        | string
        | undefined;

    /** The order of the segments, `dmy`, `mdy` or `ymd`, over the locale's. */
    @property({ attribute: 'date-order' }) accessor dateOrder:
        | DatePickerDateOrder
        | undefined;

    /** Whether the calendar is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** Text of the error a `required` picker reports while nothing is chosen. @default 'Please pick a date.' */
    @property({ attribute: 'required-message' }) accessor requiredMessage =
        'Please pick a date.';

    /** Text of the error while the field holds part of a date, or a day that doesn't exist. @default 'Please enter a complete date.' */
    @property({ attribute: 'incomplete-message' }) accessor incompleteMessage =
        'Please enter a complete date.';

    /** Text of the error for a date before `min`; `{date}` stands for `min`. @default 'Please pick {date} or later.' */
    @property({ attribute: 'min-message' }) accessor minMessage =
        'Please pick {date} or later.';

    /** Text of the error for a date after `max`; `{date}` stands for `max`. @default 'Please pick {date} or earlier.' */
    @property({ attribute: 'max-message' }) accessor maxMessage =
        'Please pick {date} or earlier.';

    /** Accessible name of the day segment. @default 'Day' */
    @property({ attribute: 'day-label' }) accessor dayLabel = 'Day';

    /** Accessible name of the month segment. @default 'Month' */
    @property({ attribute: 'month-label' }) accessor monthLabel = 'Month';

    /** Accessible name of the year segment. @default 'Year' */
    @property({ attribute: 'year-label' }) accessor yearLabel = 'Year';

    /** What an empty segment reads as. @default 'Empty' */
    @property({ attribute: 'empty-label' }) accessor emptyLabel = 'Empty';

    /** Accessible name of the first date of a range. @default 'Start date' */
    @property({ attribute: 'start-label' }) accessor startLabel = 'Start date';

    /** Accessible name of the second date of a range. @default 'End date' */
    @property({ attribute: 'end-label' }) accessor endLabel = 'End date';

    /** Accessible name of the button that opens the calendar. @default 'Choose date' */
    @property({ attribute: 'calendar-label' }) accessor calendarLabel =
        'Choose date';

    /** What the month title button does, read after its text. @default 'Choose month and year' */
    @property({ attribute: 'view-label' }) accessor viewLabel =
        'Choose month and year';

    /** Accessible name of the previous-year button, in the month view. @default 'Previous year' */
    @property({ attribute: 'prev-year-label' }) accessor prevYearLabel =
        'Previous year';

    /** Accessible name of the previous-month button. @default 'Previous month' */
    @property({ attribute: 'prev-month-label' }) accessor prevMonthLabel =
        'Previous month';

    /** Accessible name of the next-month button. @default 'Next month' */
    @property({ attribute: 'next-month-label' }) accessor nextMonthLabel =
        'Next month';

    /** Accessible name of the next-year button, in the month view. @default 'Next year' */
    @property({ attribute: 'next-year-label' }) accessor nextYearLabel =
        'Next year';

    /** Text of the button that chooses today. @default 'Today' */
    @property({ attribute: 'today-label' }) accessor todayLabel = 'Today';

    /** Text of the button that clears the choice. @default 'Clear' */
    @property({ attribute: 'clear-label' }) accessor clearLabel = 'Clear';

    // The month the calendar shows, the day that has the focus, today, the day
    // under the pointer and the pending start of a range. They are read in the
    // browser as the calendar opens: the first render depends on properties alone.
    @state() private accessor viewMonth: Date | undefined;
    @state() private accessor focusDate: Date | undefined;
    @state() private accessor today: Date | undefined;
    @state() private accessor hoverEnd: Date | undefined;
    @state() private accessor pending: Date | undefined;
    @state() private accessor view: View = 'days';
    // What the field holds, a draft for each date, typed or not.
    @state() private accessor drafts: [Draft, Draft] = [
        { ...EMPTY },
        { ...EMPTY },
    ];
    // The language of the page around the picker, read in the browser.
    @state() private accessor pageLang = '';

    @query('.base') private accessor field!: HTMLElement;
    @query('.trigger') private accessor trigger!: HTMLButtonElement;
    @query('.panel') private accessor panel!: HTMLElement;

    readonly #position = new PositionController(this, {
        anchor: () => this.field,
        panel: () => this.panel,
        offset: 6,
        matchWidth: true,
        onAnchorHidden: (hidden) => {
            if (hidden) this.#setOpen(false);
        },
    });

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.renderRoot?.querySelector('.dates'),
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#ownLabels,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.internals,
        () => Boolean(this.invalid),
    );

    #initialValue: DatePickerValueInput = '';
    #formats: Formats | undefined;
    // The value the field last wrote itself: one set from outside rewrites the field.
    #written: DatePickerValueInput | typeof EMPTY = EMPTY;
    // The segment being typed into, and the digits typed so far.
    #typing: { key: string; digits: string } | undefined;
    // The document listeners while the calendar is open.
    #listeners: AbortController | undefined;
    // A view the next update gives focus to its focused cell.
    #focusView = false;
    #drawnInvalid: 'true' | undefined;

    /* The visible label names the field, unless the host's own ARIA does;
       without one, a <label> on the page. */
    get #ownLabels(): Element[] {
        if (
            this.hasAttribute('aria-label') ||
            this.hasAttribute('aria-labelledby')
        )
            return [];
        const label = this.label
            ? this.renderRoot?.querySelector('#label')
            : null;
        return label ? [label] : this.#pageLabel.references;
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected get formValue(): DatePickerValue {
        const selection = this.#selection();
        return selection ? this.#output(selection) : null;
    }

    /* The field is not a native control that validates: `syncForm` reports validity itself. */
    protected get control(): null {
        return null;
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state !== 'string') return;
        if (this.mode !== 'range') {
            this.value = state;
            return;
        }
        try {
            const range: unknown = JSON.parse(state);
            if (isRangeInput(range)) this.value = range;
        } catch {
            // A state that is not a range is ignored.
        }
    }

    // The first broken rule, with its flag and message, or none.
    #failure(): [ValidityStateFlags, string] | undefined {
        if (this.hasError) return [{ customError: true }, this.error];
        const drafts = this.#shownDrafts();
        const typed = drafts.some((draft) => !isEmpty(draft));
        const complete = drafts.every((draft) => dayOf(draft) !== null);
        if (typed && !complete && this.incompleteMessage) {
            return [{ badInput: true }, this.incompleteMessage];
        }
        const selection = this.#selection();
        const chosen =
            selection !== undefined &&
            (this.mode !== 'range' || selection.end !== null);
        if (!chosen) {
            return this.required && this.requiredMessage
                ? [{ valueMissing: true }, this.requiredMessage]
                : undefined;
        }
        const { min, max } = this.#bounds();
        const last = selection.end ?? selection.start;
        if (min && compareDays(selection.start, min) < 0) {
            return [
                { rangeUnderflow: true },
                this.#boundMessage(this.minMessage, min),
            ];
        }
        if (max && compareDays(last, max) > 0) {
            return [
                { rangeOverflow: true },
                this.#boundMessage(this.maxMessage, max),
            ];
        }
        return undefined;
    }

    #boundMessage(template: string, day: Date): string {
        return template.replaceAll('{date}', this.#intl().full.format(day));
    }

    /** Reports the chosen value, and a missing, partial or out-of-bounds date or an error, anchored on the first segment. */
    protected override syncForm(): void {
        this.internals.setFormValue(
            coerceFormValue(this.formKind, this.formValue, this),
        );
        const failure = this.#failure();
        if (failure) {
            const anchor =
                this.renderRoot?.querySelector<HTMLElement>('.segment') ??
                undefined;
            this.internals.setValidity(failure[0], failure[1], anchor);
        } else {
            this.internals.setValidity({});
        }
    }

    /** A fieldset that disables the picker closes the calendar too. */
    override formDisabledCallback(disabled: boolean): void {
        super.formDisabledCallback(disabled);
        if (disabled) this.open = false;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.pageLang =
            (this.parentElement?.closest('[lang]') as HTMLElement | null)
                ?.lang ||
            globalThis.navigator?.language ||
            '';
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
        this.#position.stop();
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
        }
        // A value set from outside, or a new mode, rewrites the field.
        if (
            !this.hasUpdated ||
            changed.has('mode') ||
            (changed.has('value') && this.value !== this.#written)
        ) {
            this.#writeDrafts();
        }
        // A disabled picker is closed, and cannot be opened from code. Only
        // `disabled` itself is read here: `isDisabled` still says disabled for one
        // update after it is set to false.
        if (this.disabled && this.open) this.open = false;
        if (changed.has('open') && !isServer) {
            if (this.open) this.#initCalendar();
            else {
                // Read before the calendar goes: focus in it goes back to the button.
                this.#restoreFocus = this.#focusInCalendar();
                this.hoverEnd = undefined;
                this.pending = undefined;
            }
        }
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (changed.has('open') && !isServer) this.#sync();
        // Typing that makes the field valid draws it valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
        if (this.#focusView) {
            this.#focusView = false;
            this.#focusCell();
        }
    }

    // Brings the panel in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        const native = supportsPopover();
        if (this.open) {
            if (native && !panel.matches(':popover-open')) panel.showPopover();
            this.#position.start();
            this.#listen();
        } else {
            if (native && panel.matches(':popover-open')) panel.hidePopover();
            this.#position.stop();
            this.#listeners?.abort();
            this.#listeners = undefined;
            if (this.#restoreFocus)
                this.trigger?.focus({ preventScroll: true });
            this.#restoreFocus = false;
        }
    }

    // An outside press, Escape and focus moving out close the calendar.
    #listen(): void {
        this.#listeners?.abort();
        this.#listeners = new AbortController();
        const { signal } = this.#listeners;
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (!event.composedPath().includes(this)) this.#setOpen(false);
            },
            { capture: true, signal },
        );
        document.addEventListener(
            'focusin',
            (event) => {
                const path = event.composedPath();
                if (path.includes(this.panel) || path.includes(this.trigger)) {
                    return;
                }
                this.#setOpen(false);
            },
            { signal },
        );
        document.addEventListener(
            'keydown',
            (event) => {
                if (event.key !== 'Escape') return;
                // One Escape closes the calendar only, not a dialog around it.
                event.preventDefault();
                event.stopPropagation();
                this.#setOpen(false);
            },
            { capture: true, signal },
        );
    }

    #restoreFocus = false;

    #focusInCalendar(): boolean {
        const active = activeElementDeep(document);
        return !!active && !!this.panel?.contains(active);
    }

    // The chosen day, or the days of the chosen range, from `value`: undefined when
    // it holds none. Whatever the user set is read, not stored, so a `Date` works.
    #selection(): Selection | undefined {
        const value = this.value;
        if (this.mode === 'range') {
            if (!isRangeInput(value)) return undefined;
            const start = toDate(value.start);
            if (!start) return undefined;
            const end = value.end == null ? null : toDate(value.end);
            return end && compareDays(end, start) < 0
                ? { start: end, end: start }
                : { start, end };
        }
        const day = isRangeInput(value) ? null : toDate(value);
        return day ? { start: day, end: null } : undefined;
    }

    #output(selection: Selection): DatePickerValue {
        return this.mode === 'range'
            ? {
                  start: toISODate(selection.start),
                  end: selection.end ? toISODate(selection.end) : null,
              }
            : toISODate(selection.start);
    }

    // The drafts the field shows: one, or two in range mode.
    #shownDrafts(): Draft[] {
        return this.mode === 'range' ? this.drafts : [this.drafts[0]];
    }

    // The field shows the value.
    #writeDrafts(): void {
        const selection = this.#selection();
        this.drafts = [draftOf(selection?.start), draftOf(selection?.end)];
        this.#typing = undefined;
    }

    #bounds(): { min: Date | null; max: Date | null } {
        return { min: toDate(this.min), max: toDate(this.max) };
    }

    #outOfBounds(day: Date): boolean {
        const { min, max } = this.#bounds();
        return (
            (min !== null && compareDays(day, min) < 0) ||
            (max !== null && compareDays(day, max) > 0)
        );
    }

    #lang(): string {
        return this.locale || this.pageLang || 'en-GB';
    }

    // The formats of the locale, made once; a tag or a numbering system `Intl`
    // does not accept gives en-GB's.
    #intl(): Formats {
        const lang = this.#lang();
        const key = `${lang}|${this.numberingSystem ?? ''}`;
        if (this.#formats?.key === key) return this.#formats;
        let formats: Formats;
        try {
            formats = makeFormats(lang, this.numberingSystem || undefined);
        } catch {
            formats = makeFormats('en-GB');
        }
        this.#formats = { ...formats, key };
        return this.#formats;
    }

    #week(): number {
        const start = Math.trunc(Number(this.weekStart));
        if (this.weekStart != null && Number.isFinite(start)) {
            return ((start % 7) + 7) % 7;
        }
        return localeWeekStart(this.#intl().locale) ?? 1;
    }

    #order(): Segment[] {
        return (this.dateOrder && ORDERS[this.dateOrder]) || this.#intl().order;
    }

    #rtl(): boolean {
        return !isServer && this.matches(':dir(rtl)');
    }

    // As the calendar opens: the days of the month of the chosen day, else of
    // today, and focus on that day.
    #initCalendar(): void {
        const today = toDate(new Date()) as Date;
        const { min, max } = this.#bounds();
        let focus = this.#selection()?.start ?? today;
        if (min && compareDays(focus, min) < 0) focus = min;
        else if (max && compareDays(focus, max) > 0) focus = max;
        this.today = today;
        this.focusDate = focus;
        this.viewMonth = startOfMonth(focus);
        this.view = 'days';
        this.hoverEnd = undefined;
        this.pending = undefined;
    }

    #sameSelection(a: Selection | undefined, b: Selection | undefined) {
        if (!a || !b) return a === b;
        const end = (s: Selection) => s.end?.getTime();
        return sameDay(a.start, b.start) && end(a) === end(b);
    }

    // Puts a value in, written by the element, and tells the consumer when it
    // differs from the one held.
    #put(next: DatePickerValueInput): void {
        const previous = this.#selection();
        this.value = next;
        this.#written = next;
        if (this.#sameSelection(previous, this.#selection())) return;
        emit<DatePickerChangeDetail>(this, 'hmi-change', {
            value: this.value as DatePickerValue,
        });
    }

    // A choice in the calendar: the field shows it.
    #choose(next: Selection | undefined): void {
        this.#put(
            next ? this.#output(next) : this.mode === 'range' ? null : '',
        );
        this.#writeDrafts();
        this.#userInvalid.commit();
    }

    #pick(day: Date): void {
        this.focusDate = day;
        this.#show(day);
        if (this.#outOfBounds(day)) return;
        if (this.mode !== 'range') {
            this.#choose({ start: day, end: null });
            this.#setOpen(false);
            return;
        }
        const start = this.pending;
        if (!start) {
            this.pending = day;
            return;
        }
        this.pending = undefined;
        this.#choose(
            compareDays(day, start) < 0
                ? { start: day, end: start }
                : { start, end: day },
        );
        this.#setOpen(false);
    }

    #clear(): void {
        this.pending = undefined;
        this.#choose(undefined);
    }

    // A change the user made: it is told to the consumer, and focus follows it.
    // Nothing is told for a change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<DatePickerOpenChangeDetail>(this, 'hmi-open-change', { open });
        if (open) this.#focusView = true;
    }

    // The focused cell of the view takes focus, once it has rendered.
    #focusCell(): void {
        this.renderRoot
            .querySelector<HTMLElement>('.calendar [data-focus]')
            ?.focus({ preventScroll: true });
        this.renderRoot
            .querySelector<HTMLElement>('.years [data-focus]')
            ?.scrollIntoView({ block: 'nearest' });
    }

    // The month that holds a day is the one on view.
    #show(day: Date): void {
        const view = this.viewMonth as Date;
        if (
            day.getMonth() !== view.getMonth() ||
            day.getFullYear() !== view.getFullYear()
        ) {
            const grid = monthGrid(view, this.#week());
            if (
                this.view !== 'days' ||
                !grid.some((cell) => sameDay(cell, day))
            ) {
                this.viewMonth = startOfMonth(day);
            }
        }
    }

    // Moves to a day, showing its month, and gives it focus.
    #moveTo(day: Date): void {
        this.focusDate = day;
        const view = this.viewMonth as Date;
        if (
            day.getMonth() !== view.getMonth() ||
            day.getFullYear() !== view.getFullYear()
        ) {
            this.viewMonth = startOfMonth(day);
        }
        this.#focusView = true;
    }

    // The previous and next buttons move the view and the focus date with it, so
    // the cell that takes Tab is always in the view.
    #navigate(step: number): void {
        const months = this.view === 'months' ? 12 * step : step;
        const target = addMonths(this.focusDate as Date, months);
        this.focusDate = target;
        this.viewMonth = startOfMonth(target);
    }

    // Whether the previous or next button would show only days out of bounds.
    #navDisabled(step: number): boolean {
        const { min, max } = this.#bounds();
        const view = this.viewMonth as Date;
        if (this.view === 'months') {
            const year = view.getFullYear() + step;
            return step < 0
                ? min !== null && year < min.getFullYear()
                : max !== null && year > max.getFullYear();
        }
        const month = addMonths(view, step);
        return step < 0
            ? min !== null && compareDays(addMonths(month, 1), min) <= 0
            : max !== null && compareDays(month, max) > 0;
    }

    #years(): [number, number] {
        const { min, max } = this.#bounds();
        const seen = [this.focusDate, this.today].flatMap((day) =>
            day ? [day.getFullYear()] : [],
        );
        return [
            min?.getFullYear() ?? Math.min(FIRST_YEAR, ...seen),
            max?.getFullYear() ?? Math.max(LAST_YEAR, ...seen),
        ];
    }

    #monthOut(year: number, month: number): boolean {
        const { min, max } = this.#bounds();
        const first = new Date(year, month, 1);
        const last = new Date(year, month + 1, 0);
        return (
            (min !== null && compareDays(last, min) < 0) ||
            (max !== null && compareDays(first, max) > 0)
        );
    }

    #onTitle(): void {
        this.view = this.view === 'days' ? 'years' : 'days';
        this.#focusView = true;
    }

    #onGridKeydown(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const focus = this.focusDate;
        if (!focus) return;
        // The arrows follow the screen: in right to left, left is later.
        const back = this.#rtl() ? 1 : -1;
        const key = event.key;
        if (key === 'Enter' || key === ' ') {
            event.preventDefault();
            this.#choosePart(focus);
            return;
        }
        let target: Date | undefined;
        if (this.view === 'days') {
            const week = this.#week();
            const moves: Record<string, () => Date> = {
                ArrowLeft: () => addDays(focus, back),
                ArrowRight: () => addDays(focus, -back),
                ArrowUp: () => addDays(focus, -7),
                ArrowDown: () => addDays(focus, 7),
                Home: () => startOfWeek(focus, week),
                End: () => endOfWeek(focus, week),
                PageUp: () => addMonths(focus, event.shiftKey ? -12 : -1),
                PageDown: () => addMonths(focus, event.shiftKey ? 12 : 1),
            };
            target = moves[key]?.();
        } else {
            // A month is a step of one month, a year one of twelve.
            const months = this.view === 'months';
            const unit = months ? 1 : 12;
            const across = months ? ACROSS.months : ACROSS.years;
            const [first, last] = this.#years();
            const steps: Record<string, number> = {
                ArrowLeft: back,
                ArrowRight: -back,
                ArrowUp: -across,
                ArrowDown: across,
                PageUp: -across * 4,
                PageDown: across * 4,
            };
            if (key in steps) {
                target = addMonths(focus, (steps[key] as number) * unit);
            } else if (key === 'Home' || key === 'End') {
                const home = key === 'Home';
                target =
                    this.view === 'months'
                        ? addMonths(focus, (home ? 0 : 11) - focus.getMonth())
                        : addMonths(
                              focus,
                              ((home ? first : last) - focus.getFullYear()) *
                                  12,
                          );
            }
            if (target && this.view === 'years') {
                const year = target.getFullYear();
                if (year < first || year > last) target = undefined;
            }
        }
        if (!target) return;
        event.preventDefault();
        if (this.view === 'days') {
            this.#moveTo(target);
        } else {
            this.focusDate = target;
            this.viewMonth = startOfMonth(target);
            this.#focusView = true;
        }
    }

    // Enter, Space or a click on a cell: a day is chosen; a year opens its
    // months, a month its days.
    #choosePart(day: Date): void {
        if (this.view === 'days') {
            this.#pick(day);
            return;
        }
        const { min, max } = this.#bounds();
        let focus = day;
        if (min && compareDays(focus, min) < 0) focus = min;
        if (max && compareDays(focus, max) > 0) focus = max;
        if (this.view === 'years') {
            this.view = 'months';
            this.focusDate = day;
        } else {
            if (this.#monthOut(day.getFullYear(), day.getMonth())) return;
            this.view = 'days';
            this.focusDate = focus;
        }
        this.viewMonth = startOfMonth(this.focusDate as Date);
        this.#focusView = true;
    }

    // Tab and Shift+Tab go round the calendar, a modal dialog.
    #onCalendarKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Tab') return;
        const stops = [
            ...this.renderRoot.querySelectorAll<HTMLElement>(
                '.calendar button:not(:disabled), .calendar [tabindex="0"]',
            ),
        ];
        const active = this.shadowRoot?.activeElement;
        const first = stops[0];
        const last = stops[stops.length - 1];
        if (event.shiftKey && active === first) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first?.focus();
        }
    }

    // Whether a day is inside the range, with a pending start reaching to the
    // day under the pointer, else the one with focus.
    #range(selection: Selection | undefined): [Date, Date] | undefined {
        if (this.mode !== 'range') return undefined;
        if (this.pending) {
            const end = this.hoverEnd ?? this.focusDate;
            if (!end) return undefined;
            return compareDays(end, this.pending) < 0
                ? [end, this.pending]
                : [this.pending, end];
        }
        return selection?.end ? [selection.start, selection.end] : undefined;
    }

    /* ---- The field ---- */

    // Typing stops: a year cut short, such as 98, is the year it says.
    #stopTyping(): void {
        const typing = this.#typing;
        this.#typing = undefined;
        if (!typing?.key.endsWith('-year')) return;
        const index = Number.parseInt(typing.key, 10);
        this.#edit(index, this.drafts[index] as Draft);
    }

    #segmentKey(index: number, type: Segment) {
        return `${index}-${type}`;
    }

    // The segments in the order Tab and the arrows take them.
    #segments(): HTMLElement[] {
        return [...this.renderRoot.querySelectorAll<HTMLElement>('.segment')];
    }

    #focusSegment(from: HTMLElement, step: number): void {
        const all = this.#segments();
        const next = all[all.indexOf(from) + step];
        next?.focus();
    }

    #limits(draft: Draft, type: Segment): [number, number] {
        if (type === 'month') return [1, 12];
        if (type === 'year') return [1, 9999];
        const days =
            draft.month !== null
                ? daysInMonth(draft.year ?? 2000, draft.month - 1)
                : 31;
        return [1, days];
    }

    // The field's drafts changed: the value follows, as a native input's does.
    #edit(index: number, draft: Draft): void {
        const drafts: [Draft, Draft] = [...this.drafts];
        drafts[index] = draft;
        this.drafts = drafts;
        // A year still being typed is not a year yet: 2 is not the year 0002.
        const [start, end] = drafts.map((d, i) =>
            this.#typing?.key === this.#segmentKey(i, 'year') ? null : dayOf(d),
        );
        let next: DatePickerValueInput;
        if (this.mode === 'range') {
            next =
                start && end
                    ? (this.#output(
                          compareDays(end, start) < 0
                              ? { start: end, end: start }
                              : { start, end },
                      ) as DatePickerRange)
                    : null;
        } else {
            next = start ? toISODate(start) : '';
        }
        this.#put(next);
    }

    #setSegment(index: number, type: Segment, n: number | null): void {
        const draft = { ...(this.drafts[index] as Draft), [type]: n };
        if (!sameDraft(draft, this.drafts[index] as Draft)) {
            this.#edit(index, draft);
        }
    }

    // A digit of any numbering system the field writes, or a Latin one.
    #digit(char: string): number | undefined {
        if (/^[0-9]$/.test(char)) return Number(char);
        const n = this.#intl().digits.indexOf(char);
        return n >= 0 ? n : undefined;
    }

    #type(target: HTMLElement, index: number, type: Segment, n: number): void {
        const key = this.#segmentKey(index, type);
        const digits =
            (this.#typing?.key === key ? this.#typing.digits : '') + n;
        const draft = this.drafts[index] as Draft;
        const [, top] = this.#limits({ ...draft, day: null }, type);
        const length = type === 'year' ? 4 : 2;
        let value = Number(digits);
        let kept = digits;
        if (value > top) {
            // Too big for the segment: the digit starts it again.
            value = n;
            kept = String(n);
        }
        const done = kept.length >= length || value * 10 > top;
        this.#typing = done ? undefined : { key, digits: kept };
        this.#setSegment(index, type, value === 0 && !done ? null : value);
        if (value === 0 && !done) {
            // A leading zero shows while the next digit is awaited.
            this.requestUpdate();
        }
        if (done) this.#focusSegment(target, 1);
    }

    #onSegmentKeydown(event: KeyboardEvent): void {
        const target = event.currentTarget as HTMLElement;
        const index = Number(target.dataset.index);
        const type = target.dataset.type as Segment;
        const draft = this.drafts[index] as Draft;
        const value = draft[type];
        const [low, high] = this.#limits(draft, type);
        const key = event.key;
        if (event.altKey && (key === 'ArrowDown' || key === 'ArrowUp')) {
            event.preventDefault();
            this.#setOpen(key === 'ArrowDown');
            return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const back = this.#rtl() ? 1 : -1;
        const today = toDate(new Date()) as Date;
        const fresh = draftOf(today)[type] as number;
        switch (key) {
            case 'ArrowUp':
            case 'ArrowDown': {
                const step = key === 'ArrowUp' ? 1 : -1;
                let next =
                    value === null
                        ? fresh
                        : type === 'year'
                          ? value + step
                          : value + step > high
                            ? low
                            : value + step < low
                              ? high
                              : value + step;
                next = Math.min(Math.max(next, low), high);
                this.#typing = undefined;
                this.#setSegment(index, type, next);
                break;
            }
            case 'Home':
            case 'End':
                if (type === 'year') return;
                this.#typing = undefined;
                this.#setSegment(index, type, key === 'Home' ? low : high);
                break;
            case 'PageUp':
            case 'PageDown': {
                const step =
                    (key === 'PageUp' ? 1 : -1) *
                    (type === 'year' ? 10 : type === 'month' ? 3 : 7);
                if (value === null) return;
                this.#typing = undefined;
                this.#setSegment(
                    index,
                    type,
                    Math.min(Math.max(value + step, low), high),
                );
                break;
            }
            case 'ArrowLeft':
            case 'ArrowRight':
                this.#stopTyping();
                this.#focusSegment(target, key === 'ArrowLeft' ? back : -back);
                break;
            case 'Backspace':
            case 'Delete': {
                const typing = this.#typing;
                if (
                    key === 'Backspace' &&
                    typing?.key === this.#segmentKey(index, type) &&
                    typing.digits.length > 1
                ) {
                    const digits = typing.digits.slice(0, -1);
                    this.#typing = { key: typing.key, digits };
                    this.#setSegment(index, type, Number(digits) || null);
                } else if (value === null && key === 'Backspace') {
                    this.#focusSegment(target, -1);
                } else {
                    this.#typing = undefined;
                    this.#setSegment(index, type, null);
                }
                break;
            }
            case 'Enter':
                submitOnEnter(this, event);
                return;
            case 'Tab':
            case 'Escape':
                return;
            default: {
                const n = this.#digit(key);
                if (n !== undefined) {
                    this.#type(target, index, type, n);
                } else if (
                    key.length === 1 &&
                    /[\s\p{P}]/u.test(key) &&
                    (value !== null || this.#typing)
                ) {
                    // A separator moves on.
                    this.#stopTyping();
                    this.#focusSegment(target, 1);
                } else if (key.length !== 1) {
                    return;
                }
            }
        }
        event.preventDefault();
    }

    // What a soft keyboard types arrives here, with no key: the field takes it
    // the same way, and the browser never edits a segment itself.
    #onSegmentInput(event: InputEvent): void {
        event.preventDefault();
        const target = event.currentTarget as HTMLElement;
        const index = Number(target.dataset.index);
        const type = target.dataset.type as Segment;
        if (event.inputType === 'insertFromPaste') {
            const text = event.dataTransfer?.getData('text/plain') ?? '';
            const day = toDate(text.trim());
            if (day) {
                this.#typing = undefined;
                this.#edit(index, draftOf(day));
            }
            return;
        }
        if (event.inputType.startsWith('delete')) {
            this.#typing = undefined;
            this.#setSegment(index, type, null);
            return;
        }
        for (const char of event.data ?? '') {
            const n = this.#digit(char);
            if (n !== undefined) this.#type(target, index, type, n);
        }
    }

    #onPaste(event: ClipboardEvent): void {
        // Handled as `beforeinput`, where a browser gives it; nothing is inserted.
        event.preventDefault();
        const target = event.currentTarget as HTMLElement;
        const day = toDate(event.clipboardData?.getData('text/plain').trim());
        if (day) {
            this.#typing = undefined;
            this.#edit(Number(target.dataset.index), draftOf(day));
        }
    }

    #onFieldFocusout(event: FocusEvent): void {
        this.#stopTyping();
        const next = event.relatedTarget as Node | null;
        if (next && this.field?.contains(next)) return;
        // Left with what the user typed: a broken rule now shows.
        this.#userInvalid.commit();
        this.requestUpdate();
    }

    #onLabelClick(event: MouseEvent): void {
        event.preventDefault();
        this.#segments()[0]?.focus();
    }

    #onTriggerClick(): void {
        this.#setOpen(!this.open);
    }

    #segmentText(index: number, type: Segment): string {
        const typing = this.#typing;
        const { number } = this.#intl();
        if (typing?.key === this.#segmentKey(index, type)) {
            return [...typing.digits]
                .map((d) => number.format(Number(d)))
                .join('');
        }
        const value = (this.drafts[index] as Draft)[type];
        if (value === null) return type === 'year' ? '––––' : '––';
        const text = number.format(value);
        const zero = number.format(0);
        const width = type === 'year' ? 4 : 2;
        return zero.repeat(Math.max(0, width - [...text].length)) + text;
    }

    #segmentValueText(draft: Draft, type: Segment): string {
        const value = draft[type];
        if (value === null) return this.emptyLabel;
        const intl = this.#intl();
        if (type === 'month') {
            return intl.monthLong.format(new Date(2000, value - 1, 1));
        }
        return intl.number.format(value);
    }

    #renderDate(index: number): TemplateResult {
        const draft = this.drafts[index] as Draft;
        const order = this.#order();
        const separator =
            this.dateOrder === 'ymd' &&
            !this.#intl().order.join().startsWith('year')
                ? '-'
                : this.#intl().separator;
        const disabled = this.isDisabled;
        const label = (type: Segment) =>
            ({
                day: this.dayLabel,
                month: this.monthLabel,
                year: this.yearLabel,
            })[type];
        return html`<span
            class="date"
            role=${ifDefined(this.mode === 'range' ? 'group' : undefined)}
            aria-label=${ifDefined(
                this.mode === 'range'
                    ? index
                        ? this.endLabel
                        : this.startLabel
                    : undefined,
            )}
            >${order.map((type, k) => {
                const value = draft[type];
                const [low, high] = this.#limits(draft, type);
                return html`${
                    k
                        ? html`<span part="separator" class="separator" aria-hidden="true"
                              >${separator}</span
                          >`
                        : nothing
                }<span
                    part="segment"
                    class="segment"
                    role="spinbutton"
                    data-index=${index}
                    data-type=${type}
                    ?data-placeholder=${
                        value === null &&
                        this.#typing?.key !== this.#segmentKey(index, type)
                    }
                    tabindex=${disabled ? '-1' : '0'}
                    contenteditable=${disabled ? 'false' : 'true'}
                    inputmode="numeric"
                    spellcheck="false"
                    autocorrect="off"
                    enterkeyhint="done"
                    aria-label=${label(type)}
                    aria-valuemin=${low}
                    aria-valuemax=${high}
                    aria-valuenow=${ifDefined(value ?? undefined)}
                    aria-valuetext=${this.#segmentValueText(draft, type)}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-required=${ifDefined(this.required ? 'true' : undefined)}
                    aria-disabled=${ifDefined(disabled ? 'true' : undefined)}
                    @keydown=${this.#onSegmentKeydown}
                    @beforeinput=${this.#onSegmentInput}
                    @paste=${this.#onPaste}
                    @drop=${keepFocus}
                    >${this.#segmentText(index, type)}</span
                >`;
            })}</span
        >`;
    }

    /** The label names the field; a press on it focuses the first segment. */
    protected override renderLabel(): TemplateResult | typeof nothing {
        return this.label
            ? html`<label
                  id="label"
                  part="label"
                  class="label"
                  @click=${this.#onLabelClick}
                  >${this.label}${
                      this.required
                          ? html`<span class="required" aria-hidden="true">*</span>`
                          : nothing
}</label
              >`
            : nothing;
    }

    /* ---- The calendar ---- */

    #renderDay(
        day: Date,
        selection: Selection | undefined,
        range: [Date, Date] | undefined,
        view: Date,
    ): TemplateResult {
        const intl = this.#intl();
        const ends = this.pending
            ? [this.pending]
            : selection
              ? [selection.start, ...(selection.end ? [selection.end] : [])]
              : [];
        const selected = ends.some((end) => sameDay(day, end));
        const inRange =
            range !== undefined &&
            compareDays(day, range[0]) >= 0 &&
            compareDays(day, range[1]) <= 0;
        const band = range !== undefined && compareDays(range[0], range[1]) < 0;
        const focus = this.focusDate;
        const isFocus = focus !== undefined && sameDay(day, focus);
        const disabled = this.#outOfBounds(day);
        const today = this.today;
        const isToday = today !== undefined && sameDay(day, today);
        const complete = !this.pending && !!selection?.end;
        return html`<div
            part="day"
            class="day"
            role="gridcell"
            tabindex=${isFocus ? 0 : -1}
            aria-label=${intl.full.format(day)}
            aria-selected=${selected || (inRange && complete) ? 'true' : 'false'}
            aria-disabled=${ifDefined(disabled ? 'true' : undefined)}
            aria-current=${ifDefined(isToday ? 'date' : undefined)}
            ?data-outside=${day.getMonth() !== view.getMonth()}
            ?data-today=${isToday}
            ?data-selected=${selected}
            ?data-in-range=${inRange}
            ?data-range-start=${band && sameDay(day, range[0])}
            ?data-range-end=${band && sameDay(day, range[1])}
            ?data-focus=${isFocus}
            ?data-disabled=${disabled}
            @click=${() => this.#pick(day)}
            @mouseenter=${() => {
                if (this.pending) this.hoverEnd = day;
            }}
            >${intl.day.format(day)}</div
        >`;
    }

    #renderDays(): TemplateResult {
        const intl = this.#intl();
        const view = this.viewMonth as Date;
        const days = monthGrid(view, this.#week());
        const rows = Array.from({ length: 6 }, (_, row) =>
            days.slice(row * 7, row * 7 + 7),
        );
        const selection = this.#selection();
        const range = this.#range(selection);
        return html`<div
            part="grid"
            class="grid days"
            role="grid"
            aria-labelledby="title"
            @keydown=${this.#onGridKeydown}
            @mouseleave=${() => {
                this.hoverEnd = undefined;
            }}
        >
            <div class="row head" role="row">
                ${(rows[0] ?? []).map(
                    (day) => html`<div
                        part="weekday"
                        class="weekday"
                        role="columnheader"
                        aria-label=${intl.weekday.format(day)}
                        >${intl.narrow.format(day)}</div
                    >`,
                )}
            </div>
            ${rows.map(
                (row) => html`<div class="row" role="row">
                    ${row.map((day) => this.#renderDay(day, selection, range, view))}
                </div>`,
            )}
        </div>`;
    }

    #renderCell(
        day: Date,
        text: string,
        label: string,
        selected: boolean,
        disabled: boolean,
    ): TemplateResult {
        const focus = this.focusDate as Date;
        const isFocus =
            this.view === 'years'
                ? day.getFullYear() === focus.getFullYear()
                : day.getMonth() === focus.getMonth();
        return html`<div
            part="cell"
            class="cell"
            role="gridcell"
            tabindex=${isFocus ? 0 : -1}
            aria-label=${label}
            aria-selected=${selected ? 'true' : 'false'}
            aria-disabled=${ifDefined(disabled ? 'true' : undefined)}
            ?data-selected=${selected}
            ?data-focus=${isFocus}
            ?data-disabled=${disabled}
            @click=${() => {
                this.focusDate = day;
                this.#choosePart(day);
            }}
            >${text}</div
        >`;
    }

    #renderCells(): TemplateResult {
        const intl = this.#intl();
        const focus = this.focusDate as Date;
        const chosen = this.#selection()?.start;
        let cells: TemplateResult[];
        if (this.view === 'months') {
            const year = focus.getFullYear();
            cells = Array.from({ length: 12 }, (_, month) => {
                const day = addMonths(focus, month - focus.getMonth());
                return this.#renderCell(
                    day,
                    intl.monthLong.format(day),
                    intl.monthLong.format(day),
                    chosen !== undefined &&
                        chosen.getFullYear() === year &&
                        chosen.getMonth() === month,
                    this.#monthOut(year, month),
                );
            });
        } else {
            const [first, last] = this.#years();
            cells = Array.from({ length: last - first + 1 }, (_, n) => {
                const day = addMonths(
                    focus,
                    (first + n - focus.getFullYear()) * 12,
                );
                return this.#renderCell(
                    day,
                    intl.year.format(day),
                    intl.year.format(day),
                    chosen?.getFullYear() === first + n,
                    false,
                );
            });
        }
        const across = this.view === 'months' ? ACROSS.months : ACROSS.years;
        const rows = Array.from(
            { length: Math.ceil(cells.length / across) },
            (_, row) => cells.slice(row * across, row * across + across),
        );
        return html`<div
            part="grid"
            class=${`grid ${this.view}`}
            role="grid"
            aria-labelledby="title"
            @keydown=${this.#onGridKeydown}
        >
            ${rows.map((row) => html`<div class="row" role="row">${row}</div>`)}
        </div>`;
    }

    #renderCalendar(name: string): TemplateResult {
        const intl = this.#intl();
        const view = this.viewMonth as Date;
        const months = this.view === 'months';
        const nav = (step: number) => {
            const label =
                step < 0
                    ? months
                        ? this.prevYearLabel
                        : this.prevMonthLabel
                    : months
                      ? this.nextYearLabel
                      : this.nextMonthLabel;
            return html`<button
                part="nav"
                class=${step < 0 ? 'nav prev' : 'nav next'}
                type="button"
                aria-label=${label}
                ?disabled=${this.#navDisabled(step)}
                @click=${() => this.#navigate(step)}
            >
                ${chevron}
            </button>`;
        };
        const title =
            this.view === 'days'
                ? intl.title.format(view)
                : this.view === 'months'
                  ? intl.year.format(view)
                  : intl.year.format(this.focusDate as Date);
        const todayOut = this.today ? this.#outOfBounds(this.today) : true;
        const nothingChosen = !this.pending && !this.#selection();
        return html`<div
            class="calendar"
            role="dialog"
            aria-modal="true"
            aria-label=${name}
            data-view=${this.view}
            @keydown=${this.#onCalendarKeydown}
        >
            <div part="header" class="header">
                ${this.view === 'years' ? nothing : nav(-1)}
                <button
                    id="title"
                    part="title"
                    class="title"
                    type="button"
                    aria-live="polite"
                    aria-description=${this.viewLabel}
                    aria-expanded=${this.view === 'days' ? 'false' : 'true'}
                    @click=${this.#onTitle}
                >
                    <span>${title}</span>${caret}
                </button>
                ${this.view === 'years' ? nothing : nav(1)}
            </div>
            ${this.view === 'days' ? this.#renderDays() : this.#renderCells()}
            <div part="footer" class="footer">
                <button
                    part="action"
                    class="action"
                    type="button"
                    ?disabled=${todayOut}
                    @click=${() => {
                        this.view = 'days';
                        this.#pick(this.today as Date);
                        if (this.open) this.#focusView = true;
                    }}
                >
                    ${this.todayLabel}
                </button>
                <button
                    part="action"
                    class="action"
                    type="button"
                    ?disabled=${nothingChosen}
                    @click=${() => {
                        this.#clear();
                        this.#focusView = true;
                    }}
                >
                    ${this.clearLabel}
                </button>
            </div>
        </div>`;
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const showing = this.open && !this.isDisabled;
        const label = this.#pageLabel.text ?? this.#aria.aria('aria-label');
        const name =
            this.label ||
            this.#pageLabel.text ||
            this.getAttribute('aria-label') ||
            this.calendarLabel;
        const classes = [
            'base',
            this.invalid ? 'invalid' : '',
            this.isDisabled ? 'disabled' : '',
        ]
            .filter(Boolean)
            .join(' ');
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classes}
                @focusout=${this.#onFieldFocusout}
            >
                <span
                    id="control"
                    class="dates"
                    role="group"
                    aria-labelledby=${ifDefined(isServer && this.label ? 'label' : undefined)}
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-label=${label}
                    aria-description=${this.#aria.aria('aria-description')}
                >
                    ${this.#renderDate(0)}${
                        this.mode === 'range'
                            ? html`<span part="separator" class="separator to" aria-hidden="true"
                                      >–</span
                                  >${this.#renderDate(1)}`
                            : nothing
                    }
                </span>
                <button
                    part="trigger"
                    class="trigger"
                    type="button"
                    aria-label=${this.calendarLabel}
                    aria-haspopup="dialog"
                    aria-expanded=${showing ? 'true' : 'false'}
                    ?disabled=${this.isDisabled}
                    @click=${this.#onTriggerClick}
                >
                    <span part="icon" class="icon">${calendarIcon}</span>
                </button>
            </div>
            <div part="panel" class="panel" popover="manual">
                ${renderLiquidFilter()}
                ${
                    showing && this.viewMonth && this.focusDate
                        ? this.#renderCalendar(name)
                        : nothing
                }
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-date-picker': HmiDatePicker;
    }
}
