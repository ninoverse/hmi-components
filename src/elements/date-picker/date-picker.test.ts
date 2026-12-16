import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../card/card.js';
import './date-picker.js';
import type {
    DatePickerChangeDetail,
    DatePickerOpenChangeDetail,
    HmiDatePicker,
} from './date-picker.js';
import { DatePicker } from './date-picker.react.js';

// May 2026 starts on a Friday, so a Monday-first grid begins on 27 April and
// ends on 7 June.
const TODAY = new Date(2026, 4, 15, 14, 30);

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiDatePicker> {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 40px 20px; width: 360px">${template}</div>
            <button
                id="elsewhere"
                style="position: fixed; right: 0; top: 0"
            >
                Elsewhere
            </button>
            <div
                id="outside"
                style="position: fixed; left: 0; bottom: 0; width: 60px; height: 40px"
            ></div>`,
        host,
    );
    const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

// The attributes are parsed from text, as a page's markup would give them.
const plain = async (attrs = ''): Promise<HmiDatePicker> => {
    const host = document.createElement('div');
    host.innerHTML = `<div style="padding: 40px 20px; width: 360px">
            <hmi-date-picker aria-label="x" ${attrs}></hmi-date-picker>
        </div>
        <button id="elsewhere" style="position: fixed; right: 0; top: 0">Elsewhere</button>
        <div id="outside" style="position: fixed; left: 0; bottom: 0; width: 60px; height: 40px"></div>`;
    document.body.append(host);
    const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
};

const trigger = (el: HmiDatePicker) =>
    el.shadowRoot?.querySelector('[part~="trigger"]') as HTMLButtonElement;
const panel = (el: HmiDatePicker) =>
    el.shadowRoot?.querySelector('[part~="panel"]') as HTMLElement;
const isShown = (el: HmiDatePicker) => panel(el).matches(':popover-open');
const calendar = (el: HmiDatePicker) =>
    el.shadowRoot?.querySelector<HTMLElement>('.calendar') ?? null;
const days = (el: HmiDatePicker) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[part="day"]') ?? [],
    );
const part = (el: HmiDatePicker, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);
const parts = (el: HmiDatePicker, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );
const focused = (el: HmiDatePicker) => el.shadowRoot?.activeElement;
const EMPTY = '––/––/––––';
const segments = (el: HmiDatePicker) => parts(el, 'segment');
/** What the field shows, its segments and separators, without spaces. */
const shown = (el: HmiDatePicker) =>
    el.shadowRoot?.querySelector('.dates')?.textContent?.replace(/\s+/g, '');
const text = (node: Element | null | undefined) => node?.textContent?.trim();
const outside = () => document.getElementById('outside') as HTMLElement;

/** The in-month day with this number. */
const day = (el: HmiDatePicker, n: number) =>
    days(el).find(
        (cell) => !cell.hasAttribute('data-outside') && text(cell) === `${n}`,
    ) as HTMLElement;
/** The month or year cell that shows this text. */
const cell = (el: HmiDatePicker, label: string) =>
    parts(el, 'cell').find((c) => text(c) === label) as HTMLElement;
/** The day cells that carry a data attribute, as their numbers. */
const marked = (el: HmiDatePicker, attr: string) =>
    days(el)
        .filter((cell) => cell.hasAttribute(attr))
        .map((cell) => Number(text(cell)));
const title = (el: HmiDatePicker) => text(part(el, 'title'));
const button = (el: HmiDatePicker, label: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLButtonElement>(
            '.calendar button',
        ) ?? [],
    ).find(
        (b) => b.getAttribute('aria-label') === label || text(b) === label,
    ) as HTMLButtonElement;
const full = (year: number, month: number, date: number) =>
    new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' }).format(
        new Date(year, month, date),
    );

/** Lets the picker render, its panel show or hide, and focus move. */
async function settle(el: HmiDatePicker) {
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
}

const open = async (el: HmiDatePicker) => {
    await userEvent.click(trigger(el));
    await settle(el);
};

const listen = <T>(el: HmiDatePicker, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};

beforeEach(() => {
    // The page's language is the picker's locale.
    document.documentElement.lang = 'en-GB';
    // Only the clock: timers and animation frames stay real.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
});

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its picker.
afterEach(async () => {
    vi.useRealTimers();
    document.documentElement.removeAttribute('lang');
    document.body.replaceChildren();
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-date-picker', () => {
    it('registers', () => {
        expect(customElements.get('hmi-date-picker')).toBeDefined();
    });

    it('renders a closed trigger, with no calendar built', async () => {
        const el = await plain();
        expect(el.mode).toBe('single');
        expect(el.value).toBe('');
        expect(el.open).toBe(false);
        expect(trigger(el).tagName).toBe('BUTTON');
        expect(calendar(el)).toBeNull();
        expect(isShown(el)).toBe(false);
    });

    describe('the field', () => {
        it('shows empty segments, day, month and year in the locale order, while nothing is chosen', async () => {
            const el = await plain();
            expect(shown(el)).toBe('––/––/––––');
            expect(
                segments(el).map((s) => s.getAttribute('aria-label')),
            ).toEqual(['Day', 'Month', 'Year']);
            expect(
                segments(el).map((s) => s.getAttribute('aria-valuetext')),
            ).toEqual(['Empty', 'Empty', 'Empty']);
        });

        it('shows the chosen day in its segments, as spin buttons', async () => {
            const el = await plain('value="2026-05-15"');
            expect(shown(el)).toBe('15/05/2026');
            const [d, m, y] = segments(el);
            expect(d?.getAttribute('role')).toBe('spinbutton');
            expect(d?.getAttribute('aria-valuenow')).toBe('15');
            expect(d?.getAttribute('aria-valuemax')).toBe('31');
            expect(m?.getAttribute('aria-valuetext')).toBe('May');
            expect(y?.getAttribute('aria-valuenow')).toBe('2026');
        });

        it('shows a range as its two ends, each a named group', async () => {
            const el = await fixture(
                html`<hmi-date-picker
                    mode="range"
                    .value=${{ start: '2026-05-15', end: '2026-05-20' }}
                ></hmi-date-picker>`,
            );
            expect(shown(el)).toBe('15/05/2026–20/05/2026');
            expect(
                Array.from(el.shadowRoot?.querySelectorAll('.date') ?? []).map(
                    (g) => g.getAttribute('aria-label'),
                ),
            ).toEqual(['Start date', 'End date']);
            el.value = { start: '2026-05-15', end: null };
            await el.updateComplete;
            expect(shown(el)).toBe(`15/05/2026–${EMPTY}`);
            el.value = { start: '2026-05-20', end: '2026-05-15' };
            await el.updateComplete;
            expect(shown(el)).toBe('15/05/2026–20/05/2026');
            el.value = null;
            await el.updateComplete;
            expect(shown(el)).toBe(`${EMPTY}–${EMPTY}`);
        });

        it('reads a Date, and a v5 ISO date-time, as its local day', async () => {
            const el = await plain();
            el.value = new Date(2026, 4, 15, 23, 59);
            await el.updateComplete;
            expect(shown(el)).toBe('15/05/2026');
            el.value = new Date(2026, 4, 16).toISOString();
            await el.updateComplete;
            expect(shown(el)).toBe('16/05/2026');
        });

        it('shows empty segments for text that is not a date', async () => {
            const el = await plain();
            for (const value of ['yesterday', '2026-02-30', '15/05/2026']) {
                el.value = value;
                await el.updateComplete;
                expect(shown(el)).toBe('––/––/––––');
            }
        });

        it('orders and writes the segments in the locale', async () => {
            const us = await plain('locale="en-US" value="2026-05-15"');
            expect(shown(us)).toBe('05/15/2026');
            const de = await plain('locale="de-DE" value="2026-05-15"');
            expect(shown(de)).toBe('15.05.2026');
            const ar = await plain('locale="ar-EG" value="2026-05-15"');
            // Arabic marks each separator right to left.
            expect(shown(ar)).toBe('١٥\u200f/٠٥\u200f/٢٠٢٦');
        });

        it('has the calendar button, with its icon', async () => {
            const el = await plain();
            expect(trigger(el).getAttribute('aria-label')).toBe('Choose date');
            expect(trigger(el).getAttribute('aria-haspopup')).toBe('dialog');
            const svg = part(el, 'icon')?.querySelector('svg');
            expect(svg?.getBoundingClientRect().width).toBeGreaterThan(0);
        });
    });

    describe('opening', () => {
        it('opens on a press on the trigger, and tells the consumer', async () => {
            const el = await plain();
            const events = listen<DatePickerOpenChangeDetail>(
                el,
                'hmi-open-change',
            );
            await open(el);
            expect(el.open).toBe(true);
            expect(el.hasAttribute('open')).toBe(true);
            expect(isShown(el)).toBe(true);
            expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
        });

        it('dispatches hmi-open-change from the picker and not the popover', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-open-change', listener);
            await open(el);
            document.removeEventListener('hmi-open-change', listener);
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<DatePickerOpenChangeDetail>;
            expect(event.target).toBe(el);
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(false);
        });

        it('builds the calendar on the month of the value, else of today', async () => {
            const el = await plain('value="2026-09-03"');
            await open(el);
            expect(title(el)).toBe('September 2026');
            document.body.replaceChildren();
            const empty = await plain();
            await open(empty);
            expect(title(empty)).toBe('May 2026');
        });

        it('builds it again on every open, from the value then', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await userEvent.click(button(el, 'Next month'));
            await settle(el);
            expect(title(el)).toBe('June 2026');
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(calendar(el)).toBeNull();
            await open(el);
            expect(title(el)).toBe('May 2026');
        });

        it('gives focus to the chosen day, else the start of a range, else today', async () => {
            const el = await plain('value="2026-05-20"');
            await open(el);
            expect(focused(el)).toBe(day(el, 20));
            document.body.replaceChildren();
            const range = await fixture(
                html`<hmi-date-picker
                    mode="range"
                    .value=${{ start: '2026-05-04', end: '2026-05-08' }}
                ></hmi-date-picker>`,
            );
            await open(range);
            expect(focused(range)).toBe(day(range, 4));
            document.body.replaceChildren();
            const empty = await plain();
            await open(empty);
            expect(focused(empty)).toBe(day(empty, 15));
        });

        it('opens on Enter and on Space from the trigger', async () => {
            for (const key of ['{Enter}', ' ']) {
                const el = await plain('value="2026-05-15"');
                trigger(el).focus();
                await userEvent.keyboard(key);
                await settle(el);
                expect(el.open).toBe(true);
                expect(focused(el)).toBe(day(el, 15));
                document.body.replaceChildren();
            }
        });

        it('closes on Escape, tells the consumer, and gives focus back to the trigger', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            const events = listen<DatePickerOpenChangeDetail>(
                el,
                'hmi-open-change',
            );
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(calendar(el)).toBeNull();
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
            expect(focused(el)).toBe(trigger(el));
        });

        it('closes on a click outside, without taking focus from what was clicked', async () => {
            const el = await plain();
            await open(el);
            await userEvent.click(outside());
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            const elsewhere = document.getElementById(
                'elsewhere',
            ) as HTMLElement;
            await open(el);
            await userEvent.click(elsewhere);
            await settle(el);
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(elsewhere);
        });

        it('tells nothing, and moves no focus, when open is set from code', async () => {
            const el = await plain('value="2026-05-15"');
            const opens = listen<DatePickerOpenChangeDetail>(
                el,
                'hmi-open-change',
            );
            el.open = true;
            await settle(el);
            expect(isShown(el)).toBe(true);
            expect(title(el)).toBe('May 2026');
            expect(focused(el)).toBeNull();
            el.open = false;
            await settle(el);
            expect(isShown(el)).toBe(false);
            expect(opens).toHaveLength(0);
        });

        it('reads open from the attribute', async () => {
            const el = await plain('open value="2026-05-15"');
            await settle(el);
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
        });

        it('exports the panel part, so a page can style the calendar', async () => {
            const style = document.createElement('style');
            style.textContent =
                'hmi-date-picker::part(panel) { padding: 37px }';
            document.head.append(style);
            try {
                const el = await plain();
                el.open = true;
                await settle(el);
                expect(getComputedStyle(panel(el)).paddingTop).toBe('37px');
            } finally {
                style.remove();
            }
        });
    });

    describe('the calendar', () => {
        it('is a dialog with a title, a grid of six weeks and a footer', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            expect(calendar(el)?.getAttribute('role')).toBe('dialog');
            expect(calendar(el)?.getAttribute('aria-modal')).toBe('true');
            expect(title(el)).toBe('May 2026');
            expect(part(el, 'title')?.tagName).toBe('BUTTON');
            expect(part(el, 'title')?.getAttribute('aria-live')).toBe('polite');
            expect(part(el, 'title')?.getAttribute('aria-expanded')).toBe(
                'false',
            );
            const grid = part(el, 'grid') as HTMLElement;
            expect(grid.getAttribute('role')).toBe('grid');
            expect(grid.getAttribute('aria-labelledby')).toBe('title');
            expect(days(el)).toHaveLength(42);
            expect(grid.querySelectorAll('[role="row"]')).toHaveLength(7);
            expect(parts(el, 'weekday')).toHaveLength(7);
            expect(parts(el, 'nav')).toHaveLength(2);
            expect(parts(el, 'action').map(text)).toEqual(['Today', 'Clear']);
            expect(part(el, 'header')).not.toBeNull();
            expect(part(el, 'footer')).not.toBeNull();
        });

        it('starts the grid on Monday, and shows the days of the neighbouring months as outside', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            const first = days(el)[0] as HTMLElement;
            expect(first.getAttribute('aria-label')).toBe(full(2026, 3, 27));
            expect(days(el)[41]?.getAttribute('aria-label')).toBe(
                full(2026, 5, 7),
            );
            expect(marked(el, 'data-outside')).toEqual([
                27, 28, 29, 30, 1, 2, 3, 4, 5, 6, 7,
            ]);
            expect(parts(el, 'weekday').map(text)).toEqual([
                'M',
                'T',
                'W',
                'T',
                'F',
                'S',
                'S',
            ]);
        });

        it('is a grid of cells that name their date, and say which is chosen and which is today', async () => {
            const el = await plain('value="2026-05-20"');
            await open(el);
            const cell = day(el, 20);
            expect(cell.getAttribute('role')).toBe('gridcell');
            expect(cell.getAttribute('aria-label')).toBe(full(2026, 4, 20));
            expect(cell.getAttribute('aria-selected')).toBe('true');
            expect(day(el, 21).getAttribute('aria-selected')).toBe('false');
            expect(day(el, 15).getAttribute('aria-current')).toBe('date');
            expect(day(el, 16).hasAttribute('aria-current')).toBe(false);
            expect(marked(el, 'data-today')).toEqual([15]);
            expect(marked(el, 'data-selected')).toEqual([20]);
            for (const weekday of parts(el, 'weekday')) {
                expect(weekday.getAttribute('role')).toBe('columnheader');
            }
        });

        it('puts one day in the Tab order, the one with focus', async () => {
            const el = await plain('value="2026-05-20"');
            await open(el);
            const tabbable = days(el).filter((cell) => cell.tabIndex === 0);
            expect(tabbable).toEqual([day(el, 20)]);
            expect(marked(el, 'data-focus')).toEqual([20]);
        });

        it('shows a day before min or after max as disabled, and keeps it focusable', async () => {
            const el = await plain(
                'value="2026-05-15" min="2026-05-10" max="2026-05-20"',
            );
            await open(el);
            const disabled = marked(el, 'data-disabled');
            expect(disabled).toContain(9);
            expect(disabled).toContain(21);
            expect(disabled).not.toContain(10);
            expect(disabled).not.toContain(20);
            expect(day(el, 9).getAttribute('aria-disabled')).toBe('true');
            expect(day(el, 10).hasAttribute('aria-disabled')).toBe(false);
            expect(day(el, 21).getAttribute('aria-disabled')).toBe('true');
            expect(day(el, 9).hasAttribute('disabled')).toBe(false);
        });

        it('takes min and max as a Date too', async () => {
            const el = await plain('value="2026-05-15"');
            el.min = new Date(2026, 4, 10, 18);
            el.max = new Date(2026, 4, 20, 6);
            await open(el);
            expect(day(el, 9).hasAttribute('data-disabled')).toBe(true);
            expect(day(el, 10).hasAttribute('data-disabled')).toBe(false);
            expect(day(el, 20).hasAttribute('data-disabled')).toBe(false);
            expect(day(el, 21).hasAttribute('data-disabled')).toBe(true);
        });

        it('starts the week where week-start says, and clamps a number out of range', async () => {
            const el = await plain('value="2026-05-15" week-start="0"');
            await open(el);
            expect(days(el)[0]?.getAttribute('aria-label')).toBe(
                full(2026, 3, 26),
            );
            expect(parts(el, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Sunday',
            );
            el.weekStart = 8;
            await settle(el);
            expect(parts(el, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Monday',
            );
            el.weekStart = -1;
            await settle(el);
            expect(parts(el, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Saturday',
            );
        });

        it('writes month and weekday names in the locale, and falls back for a tag Intl does not take', async () => {
            const el = await plain('value="2026-05-15" locale="it-IT"');
            await open(el);
            expect(title(el)).toBe('maggio 2026');
            expect(parts(el, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'lunedì',
            );
            el.locale = 'not a locale';
            await settle(el);
            expect(title(el)).toBe('May 2026');
        });

        it('takes the names of its buttons from properties', async () => {
            const el = await plain('value="2026-05-15"');
            Object.assign(el, {
                prevYearLabel: 'Anno prima',
                prevMonthLabel: 'Mese prima',
                nextMonthLabel: 'Mese dopo',
                nextYearLabel: 'Anno dopo',
                todayLabel: 'Oggi',
                clearLabel: 'Cancella',
            });
            await open(el);
            expect(
                parts(el, 'nav').map((nav) => nav.getAttribute('aria-label')),
            ).toEqual(['Mese prima', 'Mese dopo']);
            expect(parts(el, 'action').map(text)).toEqual(['Oggi', 'Cancella']);
            // The month view steps by years.
            await userEvent.click(part(el, 'title') as HTMLElement);
            await settle(el);
            await userEvent.click(cell(el, '2026'));
            await settle(el);
            expect(
                parts(el, 'nav').map((nav) => nav.getAttribute('aria-label')),
            ).toEqual(['Anno prima', 'Anno dopo']);
        });

        it('reads the names from their attributes', async () => {
            const el = await plain(
                'value="2026-05-15" prev-year-label="A" prev-month-label="B" next-month-label="C" next-year-label="D" today-label="E" clear-label="F"',
            );
            await open(el);
            expect(
                parts(el, 'nav').map((nav) => nav.getAttribute('aria-label')),
            ).toEqual(['B', 'C']);
            expect(parts(el, 'action').map(text)).toEqual(['E', 'F']);
        });
    });

    describe('the month buttons', () => {
        it('move the month and the year, and take the day with focus along', async () => {
            const el = await plain('value="2026-05-31"');
            await open(el);
            await userEvent.click(button(el, 'Next month'));
            await settle(el);
            expect(title(el)).toBe('June 2026');
            // 31 May clamps to the last day of June.
            expect(marked(el, 'data-focus')).toEqual([30]);
            await userEvent.click(button(el, 'Previous month'));
            await userEvent.click(button(el, 'Previous month'));
            await settle(el);
            expect(title(el)).toBe('April 2026');
        });

        it('stop at the months of min and max', async () => {
            const el = await plain(
                'value="2026-05-15" min="2026-04-10" max="2026-06-20"',
            );
            await open(el);
            await userEvent.click(button(el, 'Previous month'));
            await settle(el);
            expect(title(el)).toBe('April 2026');
            expect(button(el, 'Previous month').disabled).toBe(true);
            await userEvent.click(button(el, 'Next month'));
            await userEvent.click(button(el, 'Next month'));
            await settle(el);
            expect(title(el)).toBe('June 2026');
            expect(button(el, 'Next month').disabled).toBe(true);
        });

        it('choose nothing, and leave the picker open', async () => {
            const el = await plain('value="2026-05-15"');
            const changes = listen(el, 'hmi-change');
            await open(el);
            await userEvent.click(button(el, 'Next month'));
            await settle(el);
            expect(changes).toHaveLength(0);
            expect(el.value).toBe('2026-05-15');
            expect(el.open).toBe(true);
        });
    });

    describe('from the keyboard', () => {
        const press = async (el: HmiDatePicker, key: string) => {
            await userEvent.keyboard(key);
            await settle(el);
        };

        it('moves focus by a day with the left and right arrows, and by a week with up and down', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await press(el, '{ArrowRight}');
            expect(focused(el)).toBe(day(el, 16));
            await press(el, '{ArrowLeft}');
            await press(el, '{ArrowLeft}');
            expect(focused(el)).toBe(day(el, 14));
            await press(el, '{ArrowDown}');
            expect(focused(el)).toBe(day(el, 21));
            await press(el, '{ArrowUp}');
            await press(el, '{ArrowUp}');
            expect(focused(el)).toBe(day(el, 7));
        });

        it('crosses into the next month and the one before, and shows it', async () => {
            const el = await plain('value="2026-05-31"');
            await open(el);
            await press(el, '{ArrowRight}');
            expect(title(el)).toBe('June 2026');
            expect(focused(el)).toBe(day(el, 1));
            await press(el, '{ArrowLeft}');
            expect(title(el)).toBe('May 2026');
            expect(focused(el)).toBe(day(el, 31));
        });

        it('moves to the start and the end of the week with Home and End', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await press(el, '{Home}');
            expect(focused(el)).toBe(day(el, 11));
            await press(el, '{End}');
            expect(focused(el)).toBe(day(el, 17));
        });

        it('moves by a month with PageUp and PageDown, and by a year with Shift', async () => {
            const el = await plain('value="2026-05-31"');
            await open(el);
            await press(el, '{PageDown}');
            expect(title(el)).toBe('June 2026');
            expect(focused(el)).toBe(day(el, 30));
            await press(el, '{PageUp}');
            await press(el, '{PageUp}');
            expect(title(el)).toBe('April 2026');
            await press(el, '{Shift>}{PageDown}{/Shift}');
            expect(title(el)).toBe('April 2027');
            await press(el, '{Shift>}{PageUp}{PageUp}{/Shift}');
            expect(title(el)).toBe('April 2025');
        });

        it('leaves a key with a modifier to the browser', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await press(el, '{Control>}{ArrowRight}{/Control}');
            expect(focused(el)).toBe(day(el, 15));
        });

        it('chooses the focused day on Enter and on Space, and gives focus back', async () => {
            for (const key of ['{Enter}', ' ']) {
                const el = await plain('value="2026-05-15"');
                const changes = listen<DatePickerChangeDetail>(
                    el,
                    'hmi-change',
                );
                await open(el);
                await press(el, '{ArrowRight}');
                await press(el, key);
                expect(el.value).toBe('2026-05-16');
                expect(changes.map((e) => e.detail)).toEqual([
                    { value: '2026-05-16' },
                ]);
                expect(el.open).toBe(false);
                expect(focused(el)).toBe(trigger(el));
                document.body.replaceChildren();
            }
        });

        it('lets an arrow key cross min, and does not choose a day out of bounds', async () => {
            const el = await plain('value="2026-05-10" min="2026-05-10"');
            await open(el);
            await press(el, '{ArrowLeft}');
            expect(focused(el)).toBe(day(el, 9));
            await press(el, '{Enter}');
            expect(el.value).toBe('2026-05-10');
            expect(el.open).toBe(true);
        });
    });

    describe('choosing a date', () => {
        it('chooses a day on click: value, hmi-change, closed, focus back on the trigger', async () => {
            const el = await plain('value="2026-05-15"');
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(day(el, 20));
            await settle(el);
            expect(el.value).toBe('2026-05-20');
            expect(changes.map((e) => e.detail)).toEqual([
                { value: '2026-05-20' },
            ]);
            expect(el.open).toBe(false);
            expect(calendar(el)).toBeNull();
            expect(shown(el)).toBe('20/05/2026');
            expect(focused(el)).toBe(trigger(el));
        });

        it('dispatches hmi-change that bubbles, crosses the shadow root, and cannot be cancelled', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-change', listener);
            await open(el);
            await userEvent.click(day(el, 20));
            await settle(el);
            document.removeEventListener('hmi-change', listener);
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<DatePickerChangeDetail>;
            expect(event.target).toBe(el);
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(false);
        });

        it('tells nothing for the day that is already chosen, and closes', async () => {
            const el = await plain('value="2026-05-15"');
            const changes = listen(el, 'hmi-change');
            await open(el);
            await userEvent.click(day(el, 15));
            await settle(el);
            expect(changes).toHaveLength(0);
            expect(el.open).toBe(false);
        });

        it('chooses a day of a neighbouring month, and shows that month', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            const outsideDay = days(el).find(
                (cell) => cell.getAttribute('aria-label') === full(2026, 5, 2),
            ) as HTMLElement;
            await userEvent.click(outsideDay);
            await settle(el);
            expect(el.value).toBe('2026-06-02');
            await open(el);
            expect(title(el)).toBe('June 2026');
        });

        it('does not choose a day out of bounds, and stays open', async () => {
            const el = await plain('value="2026-05-15" min="2026-05-10"');
            const changes = listen(el, 'hmi-change');
            await open(el);
            // Playwright will not click what is aria-disabled: press it as a script.
            day(el, 3).click();
            await settle(el);
            expect(el.value).toBe('2026-05-15');
            expect(changes).toHaveLength(0);
            expect(el.open).toBe(true);
        });

        it('lets a listener veto a choice by setting value back', async () => {
            const el = await plain('value="2026-05-15"');
            el.addEventListener('hmi-change', () => {
                el.value = '2026-05-15';
            });
            await open(el);
            await userEvent.click(day(el, 20));
            await settle(el);
            expect(el.value).toBe('2026-05-15');
            expect(shown(el)).toBe('15/05/2026');
        });

        it('chooses today with the Today button, on a calendar that shows another month', async () => {
            const el = await plain('value="2026-09-03"');
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(button(el, 'Today'));
            await settle(el);
            expect(el.value).toBe('2026-05-15');
            expect(changes.map((e) => e.detail)).toEqual([
                { value: '2026-05-15' },
            ]);
            expect(el.open).toBe(false);
        });

        it('clears with the Clear button, tells the consumer, and stays open', async () => {
            const el = await plain('value="2026-05-15"');
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(button(el, 'Clear'));
            await settle(el);
            expect(el.value).toBe('');
            expect(changes.map((e) => e.detail)).toEqual([{ value: '' }]);
            expect(el.open).toBe(true);
            expect(shown(el)).toBe('––/––/––––');
            expect(marked(el, 'data-selected')).toEqual([]);
            expect(button(el, 'Clear').disabled).toBe(true);
        });

        it('disables Clear while nothing is chosen, and Today while today is out of bounds', async () => {
            const el = await plain();
            await open(el);
            expect(button(el, 'Clear').disabled).toBe(true);
            expect(button(el, 'Today').disabled).toBe(false);
            document.body.replaceChildren();
            const bounded = await plain('min="2026-06-01"');
            await open(bounded);
            expect(button(bounded, 'Today').disabled).toBe(true);
            expect(title(bounded)).toBe('June 2026');
        });
    });

    describe('choosing a range', () => {
        const rangePicker = (value?: unknown) =>
            fixture(
                html`<hmi-date-picker
                    mode="range"
                    aria-label="x"
                    .value=${value ?? null}
                ></hmi-date-picker>`,
            );

        it('takes a start and an end: the first keeps the calendar open, the second closes it', async () => {
            const el = await rangePicker();
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(day(el, 12));
            await settle(el);
            // The start waits for its end: the value does not change yet.
            expect(el.value).toBeNull();
            expect(changes).toHaveLength(0);
            expect(marked(el, 'data-selected')).toEqual([12]);
            expect(el.open).toBe(true);
            await userEvent.click(day(el, 18));
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            expect(el.open).toBe(false);
            expect(changes.map((e) => e.detail)).toEqual([
                { value: { start: '2026-05-12', end: '2026-05-18' } },
            ]);
            expect(shown(el)).toBe('12/05/2026–18/05/2026');
        });

        it('makes the earlier of the two dates the start', async () => {
            const el = await rangePicker();
            await open(el);
            await userEvent.click(day(el, 18));
            await userEvent.click(day(el, 12));
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
        });

        it('keeps the chosen range while a new one has only its start', async () => {
            const el = await rangePicker({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            await open(el);
            await userEvent.click(day(el, 3));
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            expect(marked(el, 'data-selected')).toEqual([3]);
            expect(el.open).toBe(true);
        });

        it('drops a start without an end when the calendar closes', async () => {
            const el = await rangePicker({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            const changes = listen(el, 'hmi-change');
            await open(el);
            await userEvent.click(day(el, 3));
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            expect(changes).toHaveLength(0);
            await open(el);
            expect(marked(el, 'data-selected')).toEqual([12, 18]);
        });

        it('chooses a one-day range with the same date twice', async () => {
            const el = await rangePicker();
            await open(el);
            await userEvent.click(day(el, 12));
            await userEvent.click(day(el, 12));
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-12',
            });
            expect(el.open).toBe(false);
        });

        it('marks the start, the end and the days between them', async () => {
            const el = await rangePicker({
                start: '2026-05-12',
                end: '2026-05-16',
            });
            await open(el);
            expect(marked(el, 'data-selected')).toEqual([12, 16]);
            expect(marked(el, 'data-in-range')).toEqual([12, 13, 14, 15, 16]);
            expect(day(el, 14).getAttribute('aria-selected')).toBe('true');
            expect(day(el, 17).getAttribute('aria-selected')).toBe('false');
        });

        it('previews the range to the day under the pointer while only the start is chosen', async () => {
            const el = await rangePicker();
            await open(el);
            await userEvent.click(day(el, 12));
            await settle(el);
            await userEvent.hover(day(el, 16));
            await el.updateComplete;
            expect(marked(el, 'data-in-range')).toEqual([12, 13, 14, 15, 16]);
            await userEvent.hover(day(el, 10));
            await el.updateComplete;
            expect(marked(el, 'data-in-range')).toEqual([10, 11, 12]);
        });

        it('previews the range to the focused day, from the keyboard', async () => {
            const el = await rangePicker();
            await open(el);
            // Today, 15 May, has focus.
            await userEvent.keyboard('{Enter}');
            await settle(el);
            await userEvent.keyboard('{ArrowRight}{ArrowRight}');
            await settle(el);
            expect(marked(el, 'data-in-range')).toEqual([15, 16, 17]);
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(el.value).toEqual({
                start: '2026-05-15',
                end: '2026-05-17',
            });
        });

        it('clears to null', async () => {
            const el = await rangePicker({
                start: '2026-05-12',
                end: '2026-05-16',
            });
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(button(el, 'Clear'));
            await settle(el);
            expect(el.value).toBeNull();
            expect(changes.map((e) => e.detail)).toEqual([{ value: null }]);
        });

        it('chooses today as the start of a range', async () => {
            const el = await rangePicker();
            await open(el);
            await userEvent.click(button(el, 'Today'));
            await settle(el);
            expect(el.value).toBeNull();
            expect(marked(el, 'data-selected')).toEqual([15]);
            expect(el.open).toBe(true);
        });

        it('takes Dates as the ends, and reports text', async () => {
            const el = await rangePicker({
                start: new Date(2026, 4, 12, 9),
                end: new Date(2026, 4, 16, 22),
            });
            expect(shown(el)).toBe('12/05/2026–16/05/2026');
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await open(el);
            await userEvent.click(button(el, 'Clear'));
            await settle(el);
            expect(changes).toHaveLength(1);
        });

        it('shows no choice for a text value in range mode, and for a range in single mode', async () => {
            const el = await rangePicker('2026-05-15');
            expect(shown(el)).toBe(`${EMPTY}–${EMPTY}`);
            const single = await plain();
            single.value = { start: '2026-05-15', end: null };
            await single.updateComplete;
            expect(shown(single)).toBe('––/––/––––');
        });
    });

    describe('typing a date', () => {
        const typeIn = async (el: HmiDatePicker, keys: string, at = 0) => {
            (segments(el)[at] as HTMLElement).focus();
            await userEvent.keyboard(keys);
            await settle(el);
        };

        it('takes day, month and year from the keyboard, moving on by itself', async () => {
            const el = await plain();
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await typeIn(el, '15052026');
            expect(el.value).toBe('2026-05-15');
            expect(shown(el)).toBe('15/05/2026');
            expect(changes.map((e) => e.detail)).toEqual([
                { value: '2026-05-15' },
            ]);
            expect(focused(el)).toBe(segments(el)[2]);
        });

        it('moves on after one digit that no second digit could follow', async () => {
            const el = await plain();
            await typeIn(el, '492026');
            expect(el.value).toBe('2026-09-04');
        });

        it('steps a segment with the arrows, wrapping, and starts an empty one from today', async () => {
            const el = await plain('value="2026-05-01"');
            await typeIn(el, '{ArrowDown}');
            expect(el.value).toBe('2026-05-31');
            await typeIn(el, '{ArrowUp}');
            expect(el.value).toBe('2026-05-01');
            const empty = await plain();
            await typeIn(empty, '{ArrowUp}', 1);
            expect(segments(empty)[1]?.getAttribute('aria-valuetext')).toBe(
                'May',
            );
            expect(empty.value).toBe('');
        });

        it('clears a segment with Backspace: no value, and an incomplete date', async () => {
            const el = await plain('value="2026-05-15"');
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await typeIn(el, '{Backspace}');
            expect(el.value).toBe('');
            expect(shown(el)).toBe('––/05/2026');
            expect(changes.map((e) => e.detail)).toEqual([{ value: '' }]);
            expect(el.validity.badInput).toBe(true);
            expect(el.validationMessage).toBe('Please enter a complete date.');
        });

        it('keeps a day the month does not have out of the value', async () => {
            const el = await plain();
            await typeIn(el, '31022026');
            expect(el.value).toBe('');
            expect(el.validity.badInput).toBe(true);
            await typeIn(el, '03', 1);
            expect(el.value).toBe('2026-03-31');
        });

        it('moves between segments with the arrows and a separator', async () => {
            const el = await plain('value="2026-05-15"');
            await typeIn(el, '{ArrowRight}');
            expect(focused(el)).toBe(segments(el)[1]);
            await userEvent.keyboard('{ArrowLeft}');
            expect(focused(el)).toBe(segments(el)[0]);
            await userEvent.keyboard('/');
            expect(focused(el)).toBe(segments(el)[1]);
        });

        it('takes a pasted date', async () => {
            const el = await plain();
            const data = new DataTransfer();
            data.setData('text/plain', '2026-05-15');
            (segments(el)[0] as HTMLElement).focus();
            segments(el)[0]?.dispatchEvent(
                new ClipboardEvent('paste', {
                    clipboardData: data,
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                }),
            );
            await settle(el);
            expect(el.value).toBe('2026-05-15');
        });

        it('opens the calendar with Alt+ArrowDown, and the button with Enter', async () => {
            const el = await plain('value="2026-05-15"');
            await typeIn(el, '{Alt>}{ArrowDown}{/Alt}');
            expect(el.open).toBe(true);
            expect(focused(el)).toBe(day(el, 15));
        });

        it('fills a range end by end, and changes the value once both are whole', async () => {
            const el = await fixture(
                html`<hmi-date-picker mode="range"></hmi-date-picker>`,
            );
            const changes = listen<DatePickerChangeDetail>(el, 'hmi-change');
            await typeIn(el, '12052026');
            expect(el.value).toBeNull();
            await typeIn(el, '18052026', 3);
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            expect(changes).toHaveLength(1);
        });

        it('turns the segments off while disabled', async () => {
            const el = await plain('disabled value="2026-05-15"');
            for (const segment of segments(el)) {
                expect(segment.getAttribute('contenteditable')).toBe('false');
                expect(segment.tabIndex).toBe(-1);
            }
        });
    });

    describe('the year and month view', () => {
        it('opens from the title, on the year in view, and leads back to the days by month', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await userEvent.click(part(el, 'title') as HTMLElement);
            await settle(el);
            expect(calendar(el)?.dataset.view).toBe('years');
            expect(part(el, 'title')?.getAttribute('aria-expanded')).toBe(
                'true',
            );
            expect(focused(el)).toBe(cell(el, '2026'));
            expect(cell(el, '2026').getAttribute('aria-selected')).toBe('true');
            await userEvent.click(cell(el, '2028'));
            await settle(el);
            expect(calendar(el)?.dataset.view).toBe('months');
            expect(title(el)).toBe('2028');
            expect(parts(el, 'cell')).toHaveLength(12);
            await userEvent.click(cell(el, 'March'));
            await settle(el);
            expect(calendar(el)?.dataset.view).toBe('days');
            expect(title(el)).toBe('March 2028');
            expect(el.value).toBe('2026-05-15');
            expect(el.open).toBe(true);
        });

        it('moves through the years from the keyboard', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            await userEvent.click(part(el, 'title') as HTMLElement);
            await settle(el);
            await userEvent.keyboard('{ArrowRight}{ArrowDown}');
            await settle(el);
            expect(focused(el)).toBe(cell(el, '2031'));
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(title(el)).toBe('2031');
            expect(focused(el)).toBe(cell(el, 'May'));
            // Three months to a row.
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(focused(el)).toBe(cell(el, 'August'));
        });

        it('offers only the years and months between min and max', async () => {
            const el = await plain(
                'value="2026-05-15" min="2025-03-01" max="2027-08-31"',
            );
            await open(el);
            await userEvent.click(part(el, 'title') as HTMLElement);
            await settle(el);
            expect(parts(el, 'cell').map(text)).toEqual([
                '2025',
                '2026',
                '2027',
            ]);
            await userEvent.click(cell(el, '2025'));
            await settle(el);
            expect(cell(el, 'February').getAttribute('aria-disabled')).toBe(
                'true',
            );
            expect(cell(el, 'March').hasAttribute('aria-disabled')).toBe(false);
        });
    });

    describe('keeping focus in the calendar', () => {
        it('wraps Tab and Shift+Tab inside it, as a modal dialog', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            const clear = button(el, 'Clear');
            clear.focus();
            await userEvent.keyboard('{Tab}');
            await settle(el);
            expect(focused(el)).toBe(button(el, 'Previous month'));
            await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
            await settle(el);
            expect(focused(el)).toBe(clear);
            expect(el.open).toBe(true);
        });
    });

    describe('locale', () => {
        const inLang = async (lang: string, attrs = '') => {
            const host = document.createElement('div');
            host.lang = lang;
            host.innerHTML = `<hmi-date-picker aria-label="x" value="2026-05-15" ${attrs}></hmi-date-picker>`;
            document.body.append(host);
            const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
            await el.updateComplete;
            return el;
        };

        it('takes the language of the page, and its first day of the week', async () => {
            const de = await inLang('de-DE');
            expect(shown(de)).toBe('15.05.2026');
            await open(de);
            expect(title(de)).toBe('Mai 2026');
            expect(parts(de, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Montag',
            );
            document.body.replaceChildren();
            const us = await inLang('en-US');
            expect(shown(us)).toBe('05/15/2026');
            await open(us);
            expect(parts(us, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Sunday',
            );
        });

        it('lets locale override the page', async () => {
            const el = await inLang('de-DE', 'locale="en-US"');
            expect(shown(el)).toBe('05/15/2026');
        });

        it('lets week-start override the locale’s first day', async () => {
            const el = await inLang('en-US', 'week-start="1"');
            await open(el);
            expect(parts(el, 'weekday')[0]?.getAttribute('aria-label')).toBe(
                'Monday',
            );
        });

        it('writes the digits of the locale’s numbering system, and lets numbering-system change it', async () => {
            const ar = await inLang('ar-EG');
            await open(ar);
            expect(
                text(days(ar).find((c) => c.hasAttribute('data-focus'))),
            ).toBe('١٥');
            document.body.replaceChildren();
            const latn = await inLang('ar-EG', 'numbering-system="latn"');
            expect(shown(latn)).toBe('15‏/05‏/2026');
            await open(latn);
            expect(
                text(days(latn).find((c) => c.hasAttribute('data-focus'))),
            ).toBe('15');
            document.body.replaceChildren();
            const thai = await inLang('en-GB', 'numbering-system="thai"');
            expect(shown(thai)).toBe('๑๕/๐๕/๒๐๒๖');
        });

        it('lets date-order change the order of the segments', async () => {
            const mdy = await inLang('en-GB', 'date-order="mdy"');
            expect(shown(mdy)).toBe('05/15/2026');
            expect(segments(mdy)[0]?.getAttribute('aria-label')).toBe('Month');
            document.body.replaceChildren();
            const ymd = await inLang('en-GB', 'date-order="ymd"');
            expect(shown(ymd)).toBe('2026-05-15');
            expect(segments(ymd)[0]?.getAttribute('aria-label')).toBe('Year');
        });
    });

    describe('right to left', () => {
        const rtl = async () => {
            const host = document.createElement('div');
            host.dir = 'rtl';
            host.innerHTML =
                '<hmi-date-picker aria-label="x" value="2026-05-15"></hmi-date-picker>';
            document.body.append(host);
            const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
            await el.updateComplete;
            return el;
        };

        it('moves to the next day with ArrowLeft, as the screen reads', async () => {
            const el = await rtl();
            await open(el);
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(focused(el)).toBe(day(el, 16));
            await userEvent.keyboard('{ArrowRight}{ArrowRight}');
            await settle(el);
            expect(focused(el)).toBe(day(el, 14));
        });

        it('moves to the next segment with ArrowLeft', async () => {
            const el = await rtl();
            (segments(el)[0] as HTMLElement).focus();
            await userEvent.keyboard('{ArrowLeft}');
            expect(focused(el)).toBe(segments(el)[1]);
        });

        it('mirrors the month chevrons', async () => {
            const el = await rtl();
            await open(el);
            const prev = button(el, 'Previous month').querySelector(
                'svg',
            ) as SVGElement;
            const next = button(el, 'Next month').querySelector(
                'svg',
            ) as SVGElement;
            expect(getComputedStyle(prev).transform).toBe(
                'matrix(-1, 0, 0, 1, 0, 0)',
            );
            expect(getComputedStyle(next).transform).toBe('none');
        });
    });

    describe('drawing', () => {
        const forcedRules = (el: HmiDatePicker) =>
            (el.shadowRoot?.adoptedStyleSheets ?? [])
                .flatMap((s) => Array.from(s.cssRules))
                .filter(
                    (r): r is CSSMediaRule =>
                        r instanceof CSSMediaRule &&
                        r.conditionText.includes('forced-colors'),
                )
                .flatMap((r) => Array.from(r.cssRules) as CSSStyleRule[]);

        it('rings the focused day with the shared outline', async () => {
            const el = await plain('value="2026-05-15"');
            // No theme is loaded here: the ring's colour comes from this.
            el.style.setProperty('--focus-ring', 'red');
            await open(el);
            day(el, 16).focus({ focusVisible: true } as FocusOptions);
            expect(getComputedStyle(day(el, 16)).outlineStyle).toBe('solid');
        });

        it('draws the chosen days in system colours under forced colours', async () => {
            const el = await plain();
            const selected = forcedRules(el).find((r) =>
                r.selectorText.includes('.day[data-selected]::before'),
            );
            expect(selected?.style.backgroundColor).toBe('highlight');
            const chosen = forcedRules(el).find((r) =>
                r.selectorText.includes('.segment:focus'),
            );
            expect(chosen?.style.color).toBe('highlighttext');
            expect(
                forcedRules(el).some(
                    (r) =>
                        r.selectorText.includes('data-in-range') &&
                        /solid highlight/i.test(r.style.cssText),
                ),
            ).toBe(true);
        });

        it('joins a range into one band', async () => {
            const el = await fixture(
                html`<hmi-date-picker
                    mode="range"
                    .value=${{ start: '2026-05-12', end: '2026-05-14' }}
                ></hmi-date-picker>`,
            );
            await open(el);
            const a = day(el, 12).getBoundingClientRect();
            const b = day(el, 13).getBoundingClientRect();
            expect(Math.round(b.left - a.right)).toBe(0);
            expect(day(el, 12).hasAttribute('data-range-start')).toBe(true);
            expect(day(el, 14).hasAttribute('data-range-end')).toBe(true);
        });

        it('paints the calendar in the page’s colours inside an ink card', async () => {
            const roles =
                '--on-surface: rgb(2, 0, 0); --on-surface-variant: rgb(3, 0, 0); --focus-ring: rgb(4, 0, 0); --inverse-on-surface: rgb(0, 2, 0); --inverse-primary: rgb(0, 3, 0)';
            const host = document.createElement('div');
            host.style.cssText = roles;
            document.body.append(host);
            render(
                html`<hmi-date-picker id="page" aria-label="x" value="2026-05-15"></hmi-date-picker>
                    <hmi-card variant="ink"
                        ><hmi-date-picker id="ink" aria-label="y" value="2026-05-15"></hmi-date-picker
                    ></hmi-card>`,
                host,
            );
            const paint = async (id: string) => {
                const el = host.querySelector(`#${id}`) as HmiDatePicker;
                await el.updateComplete;
                el.open = true;
                await settle(el);
                const cell = day(el, 16);
                cell.focus({ focusVisible: true } as FocusOptions);
                const colours = [
                    getComputedStyle(part(el, 'title') as HTMLElement).color,
                    getComputedStyle(cell).color,
                    getComputedStyle(cell).outlineColor,
                    getComputedStyle(parts(el, 'weekday')[0] as HTMLElement)
                        .color,
                ];
                el.open = false;
                await settle(el);
                return colours;
            };
            const page = await paint('page');
            expect(page).toEqual([
                'rgb(2, 0, 0)',
                'rgb(2, 0, 0)',
                'rgb(4, 0, 0)',
                'rgb(3, 0, 0)',
            ]);
            expect(await paint('ink')).toEqual(page);
        });

        it('makes the calendar as wide as the field, but no narrower than 35 base units', async () => {
            const wide = await fixture(
                html`<hmi-date-picker
                    aria-label="x"
                    value="2026-05-15"
                    style="display: block; width: 320px"
                ></hmi-date-picker>`,
            );
            await open(wide);
            const field = (
                part(wide, 'base') as HTMLElement
            ).getBoundingClientRect();
            const box = panel(wide).getBoundingClientRect();
            expect(Math.round(box.width)).toBe(Math.round(field.width));
            expect(Math.round(box.left)).toBe(Math.round(field.left));
            // A wide field gives wide days, not a taller calendar.
            expect(day(wide, 16).getBoundingClientRect().height).toBe(40);
            document.body.replaceChildren();
            const narrow = await fixture(
                html`<hmi-date-picker
                    aria-label="x"
                    value="2026-05-15"
                    style="display: block; width: 200px"
                ></hmi-date-picker>`,
            );
            await open(narrow);
            expect(panel(narrow).getBoundingClientRect().width).toBe(280);
        });

        it('fits the calendar on a narrow screen', async () => {
            const [width, height] = [innerWidth, innerHeight];
            await page.viewport(320, 640);
            try {
                const el = await plain('value="2026-05-15"');
                await open(el);
                const box = panel(el).getBoundingClientRect();
                expect(box.left).toBeGreaterThanOrEqual(0);
                expect(box.right).toBeLessThanOrEqual(320);
            } finally {
                await page.viewport(width, height);
            }
        });
    });

    describe('disabled', () => {
        it('boolean attribute presence', async () => {
            const el = await plain('disabled');
            expect(el.disabled).toBe(true);
            expect(trigger(el).disabled).toBe(true);
        });

        it('does not open, and closes a calendar that is open', async () => {
            const el = await plain('value="2026-05-15"');
            await open(el);
            el.disabled = true;
            await settle(el);
            expect(el.open).toBe(false);
            expect(calendar(el)).toBeNull();
            el.open = true;
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            el.disabled = false;
            await settle(el);
            expect(trigger(el).disabled).toBe(false);
            await open(el);
            expect(el.open).toBe(true);
        });
    });

    describe('roles', () => {
        type Labelled = HTMLElement & {
            ariaLabelledByElements: Element[] | null;
            ariaDescribedByElements: Element[] | null;
        };
        const group = (el: HmiDatePicker) =>
            el.shadowRoot?.querySelector('.dates') as Labelled;

        it('names the field, a group of segments, by the label, and the button by what it does', async () => {
            const el = await fixture(
                html`<hmi-date-picker
                    label="Start"
                    hint="When it begins"
                    value="2026-05-15"
                ></hmi-date-picker>`,
            );
            const dates = group(el);
            expect(dates.getAttribute('role')).toBe('group');
            expect(dates.id).toBe('control');
            expect(dates.ariaLabelledByElements).toEqual([part(el, 'label')]);
            expect(dates.ariaDescribedByElements).toEqual([part(el, 'hint')]);
            expect(trigger(el).getAttribute('aria-label')).toBe('Choose date');
            expect(trigger(el).getAttribute('aria-expanded')).toBe('false');
            for (const segment of segments(el)) {
                expect(segment.hasAttribute('aria-invalid')).toBe(false);
                expect(segment.hasAttribute('aria-required')).toBe(false);
            }
        });

        it('is named by the host’s aria-label, a <label for>, a <label> around it, or aria-labelledby', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-date-picker id="a" aria-label="Due"></hmi-date-picker>
                    <label for="b">Due (for)</label><hmi-date-picker id="b"></hmi-date-picker>
                    <label>Due (around) <hmi-date-picker id="c"></hmi-date-picker></label>
                    <span id="lb">Due (labelledby)</span
                    ><hmi-date-picker id="d" aria-labelledby="lb"></hmi-date-picker>`,
                host,
            );
            const get = (id: string) =>
                host.querySelector(`#${id}`) as HmiDatePicker;
            for (const id of ['a', 'b', 'c', 'd']) await get(id).updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 0));
            for (const id of ['a', 'b', 'c', 'd']) await get(id).updateComplete;
            expect(group(get('a')).getAttribute('aria-label')).toBe('Due');
            expect(group(get('b')).ariaLabelledByElements).toEqual([
                host.querySelector('label[for="b"]'),
            ]);
            expect(group(get('c')).getAttribute('aria-label')).toBe(
                'Due (around)',
            );
            expect(group(get('d')).ariaLabelledByElements).toEqual([
                host.querySelector('#lb'),
            ]);
            // No made-up name: without any, the field has none of its own.
            const bare = await fixture(
                html`<hmi-date-picker></hmi-date-picker>`,
            );
            expect(group(bare).hasAttribute('aria-label')).toBe(false);
        });

        it('focuses the first segment on a click on its label, without opening the calendar', async () => {
            const el = await fixture(
                html`<hmi-date-picker label="Start"></hmi-date-picker>`,
            );
            await userEvent.click(part(el, 'label') as HTMLElement);
            await settle(el);
            expect(focused(el)).toBe(segments(el)[0]);
            expect(el.open).toBe(false);
            document.body.replaceChildren();
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<label for="p">Due</label><hmi-date-picker id="p"></hmi-date-picker>`,
                host,
            );
            const paged = host.querySelector(
                'hmi-date-picker',
            ) as HmiDatePicker;
            await paged.updateComplete;
            await userEvent.click(host.querySelector('label') as HTMLElement);
            await settle(paged);
            expect(focused(paged)).toBe(segments(paged)[0]);
            expect(paged.open).toBe(false);
        });

        it('names the calendar by what names the field', async () => {
            const labelled = await fixture(
                html`<hmi-date-picker label="Start"></hmi-date-picker>`,
            );
            await open(labelled);
            expect(calendar(labelled)?.getAttribute('aria-label')).toBe(
                'Start',
            );
            document.body.replaceChildren();
            const bare = await plain();
            await open(bare);
            expect(calendar(bare)?.getAttribute('aria-label')).toBe('x');
            document.body.replaceChildren();
            const unnamed = await fixture(
                html`<hmi-date-picker></hmi-date-picker>`,
            );
            await open(unnamed);
            expect(calendar(unnamed)?.getAttribute('aria-label')).toBe(
                'Choose date',
            );
        });

        it('marks an error on the segments, as an alert', async () => {
            const el = await fixture(
                html`<hmi-date-picker error="Required"></hmi-date-picker>`,
            );
            for (const segment of segments(el)) {
                expect(segment.getAttribute('aria-invalid')).toBe('true');
            }
            expect(group(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
            expect(part(el, 'error')?.getAttribute('role')).toBe('alert');
            expect(part(el, 'base')?.classList.contains('invalid')).toBe(true);
        });

        it('shows the required marker on the label, and marks the segments required', async () => {
            const el = await fixture(
                html`<hmi-date-picker label="Start" required></hmi-date-picker>`,
            );
            expect(
                part(el, 'label')?.querySelector('.required'),
            ).not.toBeNull();
            for (const segment of segments(el)) {
                expect(segment.getAttribute('aria-required')).toBe('true');
            }
        });
    });

    describe('as a form control', () => {
        async function inForm(template: ReturnType<typeof html>) {
            const form = document.createElement('form');
            document.body.append(form);
            render(template, form);
            const el = form.querySelector('hmi-date-picker') as HmiDatePicker;
            await el.updateComplete;
            return { form, el };
        }

        it('submits the chosen day under its name, and nothing while none is chosen', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start"></hmi-date-picker>`,
            );
            expect(new FormData(form).has('start')).toBe(false);
            el.value = '2026-05-15';
            await el.updateComplete;
            expect(new FormData(form).get('start')).toBe('2026-05-15');
        });

        it('submits the day of a Date, as the plain text', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start"></hmi-date-picker>`,
            );
            el.value = new Date(2026, 4, 15, 23, 59);
            await el.updateComplete;
            expect(new FormData(form).get('start')).toBe('2026-05-15');
        });

        it('submits what the user chose', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start"></hmi-date-picker>`,
            );
            await open(el);
            await userEvent.click(day(el, 20));
            await settle(el);
            expect(new FormData(form).get('start')).toBe('2026-05-20');
        });

        it('submits a range as JSON', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="stay" mode="range"></hmi-date-picker>`,
            );
            expect(new FormData(form).has('stay')).toBe(false);
            el.value = { start: '2026-05-12', end: '2026-05-18' };
            await el.updateComplete;
            expect(
                JSON.parse(new FormData(form).get('stay') as string),
            ).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
        });

        it('submits its value and resets', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start" value="2026-05-15"></hmi-date-picker>`,
            );
            expect(new FormData(form).get('start')).toBe('2026-05-15');
            el.value = '2026-06-01';
            await el.updateComplete;
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('2026-05-15');
            expect(shown(el)).toBe('15/05/2026');
        });

        it('restores default-value on reset, and starts from it', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start" default-value="2026-05-15"></hmi-date-picker>`,
            );
            expect(el.value).toBe('2026-05-15');
            el.value = '2026-06-01';
            await el.updateComplete;
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('2026-05-15');
        });

        it('resets a range to its default', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker
                    name="stay"
                    mode="range"
                    .defaultValue=${{ start: '2026-05-12', end: '2026-05-18' }}
                ></hmi-date-picker>`,
            );
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            el.value = null;
            await el.updateComplete;
            form.reset();
            await el.updateComplete;
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
        });

        it('restores its state, a range from JSON', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker name="stay" mode="range"></hmi-date-picker>`,
            );
            el.formStateRestoreCallback(
                '{"start":"2026-05-12","end":"2026-05-18"}',
            );
            await el.updateComplete;
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            el.formStateRestoreCallback('not json');
            expect(el.value).toEqual({
                start: '2026-05-12',
                end: '2026-05-18',
            });
            const single = await inForm(
                html`<hmi-date-picker name="start"></hmi-date-picker>`,
            );
            single.el.formStateRestoreCallback('2026-05-15');
            await single.el.updateComplete;
            expect(single.el.value).toBe('2026-05-15');
        });

        it('is invalid while required and nothing is chosen, with required-message as the text', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start" required></hmi-date-picker>`,
            );
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe('Please pick a date.');
            expect(form.checkValidity()).toBe(false);
            el.requiredMessage = 'Choose a day.';
            await el.updateComplete;
            expect(el.validationMessage).toBe('Choose a day.');
            el.value = '2026-05-15';
            await el.updateComplete;
            expect(el.validity.valid).toBe(true);
            expect(form.checkValidity()).toBe(true);
        });

        it('needs both ends of a required range', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker name="stay" mode="range" required></hmi-date-picker>`,
            );
            expect(el.validity.valueMissing).toBe(true);
            // Half a range is an incomplete date, as a half-typed one.
            el.value = { start: '2026-05-12', end: null };
            await el.updateComplete;
            expect(el.validity.badInput).toBe(true);
            expect(el.validationMessage).toBe('Please enter a complete date.');
            el.value = { start: '2026-05-12', end: '2026-05-18' };
            await el.updateComplete;
            expect(el.validity.valid).toBe(true);
        });

        it('reports a required miss on the first segment', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker name="start" required></hmi-date-picker>`,
            );
            el.reportValidity();
            expect(focused(el)).toBe(segments(el)[0]);
        });

        it('is out of range before min and after max, with their messages', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker
                    name="start"
                    min="2026-05-10"
                    max="2026-05-20"
                    value="2026-05-09"
                ></hmi-date-picker>`,
            );
            expect(el.validity.rangeUnderflow).toBe(true);
            expect(el.validationMessage).toBe(
                `Please pick ${full(2026, 4, 10)} or later.`,
            );
            el.value = '2026-05-21';
            await el.updateComplete;
            expect(el.validity.rangeOverflow).toBe(true);
            expect(el.validationMessage).toBe(
                `Please pick ${full(2026, 4, 20)} or earlier.`,
            );
            el.maxMessage = 'Too late: {date}.';
            await el.updateComplete;
            expect(el.validationMessage).toBe(
                `Too late: ${full(2026, 4, 20)}.`,
            );
            el.value = '2026-05-20';
            await el.updateComplete;
            expect(el.validity.valid).toBe(true);
        });

        it('checks both ends of a range against min and max', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker
                    name="stay"
                    mode="range"
                    min="2026-05-10"
                    max="2026-05-20"
                    .value=${{ start: '2026-05-12', end: '2026-05-22' }}
                ></hmi-date-picker>`,
            );
            expect(el.validity.rangeOverflow).toBe(true);
            el.value = { start: '2026-05-08', end: '2026-05-12' };
            await el.updateComplete;
            expect(el.validity.rangeUnderflow).toBe(true);
        });

        it('shows itself invalid once the user tried to submit, as a native field', async () => {
            const { form, el } = await inForm(
                html`<hmi-date-picker name="start" required></hmi-date-picker>`,
            );
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(part(el, 'base')?.classList.contains('invalid')).toBe(false);
            form.requestSubmit();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(part(el, 'base')?.classList.contains('invalid')).toBe(true);
            expect(segments(el)[0]?.getAttribute('aria-invalid')).toBe('true');
            el.value = '2026-05-15';
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.reset();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('is invalid with the message of a non-empty error', async () => {
            const { el } = await inForm(
                html`<hmi-date-picker name="start" value="2026-05-15" error="Not allowed"></hmi-date-picker>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Not allowed');
            expect(text(part(el, 'error'))).toBe('Not allowed');
        });

        it('is not submitted, and the trigger is disabled, inside a disabled fieldset', async () => {
            const fieldset = document.createElement('fieldset');
            fieldset.disabled = true;
            document.body.append(fieldset);
            render(
                html`<hmi-date-picker name="start" value="2026-05-15"></hmi-date-picker>`,
                fieldset,
            );
            const el = fieldset.querySelector(
                'hmi-date-picker',
            ) as HmiDatePicker;
            await el.updateComplete;
            await el.updateComplete;
            expect(trigger(el).disabled).toBe(true);
            expect(segments(el)[0]?.getAttribute('contenteditable')).toBe(
                'false',
            );
        });

        it('closes when a fieldset disables it', async () => {
            const fieldset = document.createElement('fieldset');
            document.body.append(fieldset);
            render(html`<hmi-date-picker></hmi-date-picker>`, fieldset);
            const el = fieldset.querySelector(
                'hmi-date-picker',
            ) as HmiDatePicker;
            await el.updateComplete;
            await open(el);
            fieldset.disabled = true;
            await settle(el);
            expect(el.open).toBe(false);
            expect(calendar(el)).toBeNull();
        });
    });
});

describe('DatePicker (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onChange = vi.fn();
        const onOpenChange = vi.fn();
        await act(async () => {
            root.render(
                createElement(DatePicker, {
                    value: '2026-05-15',
                    name: 'start',
                    label: 'Start',
                    required: true,
                    onChange,
                    onOpenChange,
                }),
            );
        });
        const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
        await el.updateComplete;
        expect(el.value).toBe('2026-05-15');
        expect(el.name).toBe('start');
        expect(el.required).toBe(true);
        expect(shown(el)).toBe('15/05/2026');
        await open(el);
        expect(onOpenChange).toHaveBeenCalledOnce();
        expect(onOpenChange.mock.calls[0]?.[0].detail).toEqual({ open: true });
        await userEvent.click(day(el, 20));
        await settle(el);
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0]?.[0].detail).toEqual({
            value: '2026-05-20',
        });
        expect(el.value).toBe('2026-05-20');
        await act(async () => root.unmount());
    });

    it('takes a range, and a Date, as properties', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(DatePicker, {
                    mode: 'range',
                    value: { start: new Date(2026, 4, 12), end: '2026-05-18' },
                }),
            );
        });
        const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
        await el.updateComplete;
        expect(el.mode).toBe('range');
        expect(shown(el)).toBe('12/05/2026–18/05/2026');
        await act(async () => root.unmount());
    });
});

describe('hmi-date-picker, its trigger scrolled out of view', () => {
    it('closes the calendar as the user, and gives focus back without scrolling the trigger into view', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<div id="box" style="height: 120px; overflow: auto"><hmi-date-picker label="Start" value="2026-05-15"></hmi-date-picker><div style="height: 800px"></div></div>`,
            host,
        );
        const el = host.querySelector('hmi-date-picker') as HmiDatePicker;
        await el.updateComplete;
        const events = listen<DatePickerOpenChangeDetail>(
            el,
            'hmi-open-change',
        );
        await open(el);
        await vi.waitFor(() =>
            expect(focused(el)?.getAttribute('part')).toContain('day'),
        );
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() => expect(el.open).toBe(false));
        await vi.waitFor(() => expect(isShown(el)).toBe(false));
        expect(events.map((e) => e.detail.open)).toEqual([true, false]);
        expect(focused(el)).toBe(trigger(el));
        expect(box.scrollTop).toBe(500);
    });
});
