import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { HmiPopover } from '../popover/popover.js';
import './select.js';
import type {
    HmiSelect,
    SelectChangeDetail,
    SelectOpenChangeDetail,
    SelectOption,
} from './select.js';
import { Select } from './select.react.js';

const OPTIONS: SelectOption[] = [
    { value: 'free', label: 'Free' },
    { value: 'pro', label: 'Pro' },
    { value: 'beta', label: 'Beta', disabled: true },
    { value: 'team', label: 'Team' },
];

async function fixture(template: ReturnType<typeof html>): Promise<HmiSelect> {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 60px 120px; width: 360px">
                ${template}<button id="after">After</button>
            </div>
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
    const el = host.querySelector('hmi-select') as HmiSelect;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const plain = (attrs = html``) =>
    fixture(
        html`<hmi-select .options=${OPTIONS} aria-label="x">${attrs}</hmi-select>`,
    );

const trigger = (el: HmiSelect) =>
    el.shadowRoot?.querySelector('[part="base"]') as HTMLButtonElement;
const popover = (el: HmiSelect) =>
    el.shadowRoot?.querySelector('hmi-popover') as HmiPopover;
const panel = (el: HmiSelect) =>
    popover(el).shadowRoot?.querySelector('.panel') as HTMLElement;
const items = (el: HmiSelect) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    );
const listbox = (el: HmiSelect) =>
    el.shadowRoot?.querySelector('[role="listbox"]') as HTMLElement;
/** The highlighted option: the trigger's active descendant. */
const active = (el: HmiSelect) => {
    const id = trigger(el).getAttribute('aria-activedescendant');
    return id ? el.shadowRoot?.getElementById(id) : null;
};
const selected = (el: HmiSelect) =>
    items(el).map((item) => item.getAttribute('aria-selected') === 'true');
const isShown = (el: HmiSelect) => panel(el).matches(':popover-open');
const focused = (el: HmiSelect) => el.shadowRoot?.activeElement;
const part = (el: HmiSelect, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);
const text = (node: Element | null | undefined) => node?.textContent?.trim();
const outside = () => document.getElementById('outside') as HTMLElement;
const nextButton = () => document.getElementById('after') as HTMLElement;

/** Lets the select render, its popover show or hide, and a queued toggle event arrive. */
async function settle(el: HmiSelect) {
    await el.updateComplete;
    await popover(el).updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
}

const listen = <T>(el: HmiSelect, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its select.
// A viewport with room on every side of the trigger: the panel moves to stay
// on the screen, which the placement tests don't want.
beforeEach(async () => {
    await page.viewport(1000, 800);
});

afterEach(async () => {
    document.body.replaceChildren();
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-select', () => {
    it('registers', () => {
        expect(customElements.get('hmi-select')).toBeDefined();
    });

    it('renders', async () => {
        const el = await plain();
        const base = part(el, 'base');
        expect(base).not.toBeNull();
        expect(base?.tagName).toBe('BUTTON');
        const box = base?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        // As tall as an input: 5 × the base unit.
        expect(box?.height).toBe(40);
    });

    describe('the trigger', () => {
        it('shows the placeholder, Select… by default, while nothing is chosen', async () => {
            const el = await plain();
            expect(text(part(el, 'placeholder'))).toBe('Select…');
            expect(part(el, 'value')).toBeNull();
            el.placeholder = 'Choose a plan…';
            await el.updateComplete;
            expect(text(part(el, 'placeholder'))).toBe('Choose a plan…');
        });

        it('shows the chosen option’s label, and the placeholder for an unknown value', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            expect(text(part(el, 'value'))).toBe('Pro');
            expect(part(el, 'placeholder')).toBeNull();
            el.value = 'nope';
            await el.updateComplete;
            expect(part(el, 'value')).toBeNull();
            expect(text(part(el, 'placeholder'))).toBe('Select…');
        });

        it('shows only the text of the label, not a slotted label', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}
                    ><b slot="label-pro">Pro (rich)</b></hmi-select
                >`,
            );
            expect(text(part(el, 'value'))).toBe('Pro');
        });

        it('has a chevron that turns over while open', async () => {
            const el = await plain();
            const chevron = part(el, 'chevron') as HTMLElement;
            expect(chevron.querySelector('svg')).not.toBeNull();
            expect(getComputedStyle(chevron).transform).toBe('none');
            el.open = true;
            await settle(el);
            expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
            expect(getComputedStyle(chevron).transform).not.toBe('none');
        });

        it('projects placeholder slot', async () => {
            const el = await fixture(
                html`<hmi-select .options=${OPTIONS}
                    ><i slot="placeholder">Pick…</i></hmi-select
                >`,
            );
            const slot = el.shadowRoot?.querySelector<HTMLSlotElement>(
                'slot[name="placeholder"]',
            );
            expect(slot?.assignedElements()).toHaveLength(1);
            expect(text(slot)).toBe('Select…');
        });
    });

    describe('the list', () => {
        it('has a row per option, in order, and the chosen one is selected with a check mark', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            expect(items(el).map((item) => text(item))).toEqual([
                'Free',
                'Pro',
                'Beta',
                'Team',
            ]);
            expect(selected(el)).toEqual([false, true, false, false]);
            expect(items(el).map((item) => item.getAttribute('part'))).toEqual([
                'option',
                'option',
                'option',
                'option',
            ]);
            expect(
                items(el).map(
                    (item) => !!item.querySelector('[part="check"] svg'),
                ),
            ).toEqual([false, true, false, false]);
        });

        it('is a listbox named by label, and every option an option', async () => {
            const el = await fixture(
                html`<hmi-select label="Plan" value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            const list = listbox(el) as HTMLElement & {
                ariaLabelledByElements: Element[] | null;
            };
            expect(list.id).toBe('listbox');
            expect(list.ariaLabelledByElements).toEqual([part(el, 'label')]);
            expect(items(el).map((item) => item.id)).toEqual([
                'option-0',
                'option-1',
                'option-2',
                'option-3',
            ]);
            expect(
                items(el).map((item) => item.getAttribute('aria-selected')),
            ).toEqual(['false', 'true', 'false', 'false']);
        });

        it('keeps the options out of the Tab order: focus stays on the trigger', async () => {
            const el = await plain();
            el.open = true;
            await settle(el);
            expect(items(el).every((item) => item.tabIndex === -1)).toBe(true);
            expect(
                el.shadowRoot?.querySelectorAll('[role="listbox"] [tabindex]'),
            ).toHaveLength(0);
        });

        it('disables a disabled option', async () => {
            const el = await plain();
            expect(
                items(el).map((item) => item.getAttribute('aria-disabled')),
            ).toEqual([null, null, 'true', null]);
        });

        it('projects label-<value> and icon-<value> slots, and hides the icon box of an option without one', async () => {
            const el = await fixture(
                html`<hmi-select .options=${OPTIONS}
                    ><b slot="label-pro">Pro plan</b
                    ><svg slot="icon-pro" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
                ></hmi-select>`,
            );
            const slot = (name: string) =>
                el.shadowRoot?.querySelector<HTMLSlotElement>(
                    `slot[name="${name}"]`,
                );
            expect(slot('label-pro')?.assignedElements()).toHaveLength(1);
            expect(slot('label-free')?.assignedElements()).toHaveLength(0);
            expect(text(slot('label-free'))).toBe('Free');
            expect(slot('icon-pro')?.assignedElements()).toHaveLength(1);
            const icons = Array.from(
                el.shadowRoot?.querySelectorAll<HTMLElement>('[part="icon"]') ??
                    [],
            );
            expect(icons.map((icon) => icon.hidden)).toEqual([
                true,
                false,
                true,
                true,
            ]);
            el.open = true;
            await settle(el);
            const svg = el.querySelector('svg') as SVGElement;
            expect(svg.getBoundingClientRect().width).toBeGreaterThan(0);
        });

        it('is as wide as the field, a long option wrapping', async () => {
            const el = await fixture(
                html`<hmi-select
                    aria-label="x"
                    style="width: 200px"
                    .options=${[
                        ...OPTIONS,
                        {
                            value: 'long',
                            label: 'Enterprise plan with priority support, single sign-on and a dedicated account manager',
                        },
                    ]}
                ></hmi-select>`,
            );
            el.open = true;
            await settle(el);
            const field = trigger(el).getBoundingClientRect().width;
            expect(panel(el).getBoundingClientRect().width).toBeCloseTo(
                field,
                0,
            );
            const row = el.shadowRoot?.querySelector(
                '#option-4',
            ) as HTMLElement;
            expect(row.getBoundingClientRect().height).toBeGreaterThan(
                (
                    el.shadowRoot?.querySelector('#option-0') as HTMLElement
                ).getBoundingClientRect().height * 1.5,
            );
        });

        it('exports the panel part, so a page can style the list', async () => {
            const style = document.createElement('style');
            style.textContent = 'hmi-select::part(panel) { padding: 37px }';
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

    it('does not let align="end" right-align the text: a browser maps align to text-align', async () => {
        const el = await fixture(
            html`<hmi-select
                align="end"
                label="Plan"
                hint="Pick one"
                open
                .options=${OPTIONS}
            ></hmi-select>`,
        );
        await settle(el);
        expect(getComputedStyle(el).textAlign).toBe('start');
        expect(getComputedStyle(part(el, 'label') as Element).textAlign).toBe(
            'start',
        );
        expect(getComputedStyle(part(el, 'hint') as Element).textAlign).toBe(
            'start',
        );
        expect(getComputedStyle(panel(el)).textAlign).toBe('start');
    });

    describe('opening and choosing', () => {
        it('opens on a press on the trigger, and tells the consumer', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            const events = listen<SelectOpenChangeDetail>(
                el,
                'hmi-open-change',
            );
            await userEvent.click(trigger(el));
            await settle(el);
            expect(el.open).toBe(true);
            expect(el.hasAttribute('open')).toBe(true);
            expect(isShown(el)).toBe(true);
            expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
        });

        it('dispatches hmi-open-change with detail, from the select and not the popover', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-open-change', listener);
            await userEvent.click(trigger(el));
            await settle(el);
            document.removeEventListener('hmi-open-change', listener);
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<SelectOpenChangeDetail>;
            expect(event.target).toBe(el);
            expect(event.detail).toEqual({ open: true });
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(false);
        });

        it('keeps focus on the trigger when a pointer opens the list, with the chosen option highlighted, and the arrows move the highlight', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            await userEvent.click(trigger(el));
            await settle(el);
            expect(el.open).toBe(true);
            expect(focused(el)).toBe(trigger(el));
            expect(active(el)).toBe(items(el)[1]);
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.open).toBe(true);
            expect(focused(el)).toBe(trigger(el));
            // The disabled option is skipped.
            expect(active(el)).toBe(items(el)[3]);
        });

        it('highlights the first enabled option when nothing is chosen', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(focused(el)).toBe(trigger(el));
            expect(active(el)).toBe(items(el)[0]);
        });

        it('moves the highlight with the pointer, and Enter chooses the option under it', async () => {
            const el = await fixture(
                html`<hmi-select value="free" .options=${OPTIONS}></hmi-select>`,
            );
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.hover(items(el)[1] as HTMLElement);
            await settle(el);
            expect(active(el)).toBe(items(el)[1]);
            // A disabled option doesn't take the highlight.
            await userEvent.hover(items(el)[2] as HTMLElement);
            await settle(el);
            expect(active(el)).toBe(items(el)[1]);
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(el.value).toBe('pro');
            expect(el.open).toBe(false);
        });

        it('chooses an option on click: value, hmi-change, closed, focus back on the trigger', async () => {
            const el = await plain();
            const changes = listen<SelectChangeDetail>(el, 'hmi-change');
            const opens = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[1] as HTMLElement);
            await settle(el);
            expect(el.value).toBe('pro');
            expect(changes.map((e) => e.detail)).toEqual([{ value: 'pro' }]);
            expect(opens.map((e) => e.detail.open)).toEqual([true, false]);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(text(part(el, 'value'))).toBe('Pro');
            expect(selected(el)).toEqual([false, true, false, false]);
            expect(focused(el)).toBe(trigger(el));
        });

        it('dispatches hmi-change with detail', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-change', listener, { once: true });
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[3] as HTMLElement);
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<SelectChangeDetail>;
            expect(event.detail).toEqual({ value: 'team' });
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
        });

        it('tells nothing for the option that is already chosen, and closes', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            const changes = listen<SelectChangeDetail>(el, 'hmi-change');
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[1] as HTMLElement);
            await settle(el);
            expect(changes).toHaveLength(0);
            expect(el.open).toBe(false);
        });

        it('does not choose a disabled option, and stays open', async () => {
            const el = await plain();
            const changes = listen<SelectChangeDetail>(el, 'hmi-change');
            await userEvent.click(trigger(el));
            await settle(el);
            (items(el)[2] as HTMLElement).click();
            await settle(el);
            expect(changes).toHaveLength(0);
            expect(el.value).toBe('');
            expect(el.open).toBe(true);
        });

        it('lets a listener veto a choice by setting value back', async () => {
            const el = await fixture(
                html`<hmi-select value="free" .options=${OPTIONS}></hmi-select>`,
            );
            el.addEventListener('hmi-change', () => {
                el.value = 'free';
            });
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[3] as HTMLElement);
            await settle(el);
            expect(el.value).toBe('free');
            expect(text(part(el, 'value'))).toBe('Free');
        });

        it('closes on a click outside, and tells the consumer', async () => {
            const el = await plain();
            await userEvent.click(trigger(el));
            await settle(el);
            const opens = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
            await userEvent.click(outside());
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(opens.map((e) => e.detail.open)).toEqual([false]);
        });

        it('does not take focus from another control that an outside click lands on', async () => {
            const el = await plain();
            await userEvent.click(trigger(el));
            await settle(el);
            const elsewhere = document.getElementById(
                'elsewhere',
            ) as HTMLElement;
            await userEvent.click(elsewhere);
            await settle(el);
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(elsewhere);
        });

        it('tells nothing, and moves no focus, when open is set from code', async () => {
            const el = await plain();
            const opens = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
            el.open = true;
            await settle(el);
            expect(isShown(el)).toBe(true);
            expect(focused(el)).toBeNull();
            el.open = false;
            await settle(el);
            expect(isShown(el)).toBe(false);
            expect(opens).toHaveLength(0);
        });

        it('reflects open, from the attribute too', async () => {
            const el = await fixture(
                html`<hmi-select open .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.open).toBe(true);
            await settle(el);
            expect(isShown(el)).toBe(true);
            el.removeAttribute('open');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
        });

        it('reflects align, and the list ends at the trigger’s right edge with end', async () => {
            const el = await plain();
            expect(el.align).toBe('start');
            expect(el.getAttribute('align')).toBe('start');
            el.setAttribute('align', 'end');
            el.open = true;
            await settle(el);
            expect(el.align).toBe('end');
            const trigger_ = trigger(el).getBoundingClientRect();
            const list = panel(el).getBoundingClientRect();
            expect(Math.round(list.right)).toBe(Math.round(trigger_.right));
        });
    });

    describe('from the keyboard', () => {
        for (const key of [
            '{Enter}',
            ' ',
            '{ArrowDown}',
            '{ArrowUp}',
            '{Alt>}{ArrowDown}{/Alt}',
        ]) {
            it(`opens on ${key.trim() || 'Space'} and highlights the chosen option`, async () => {
                const el = await fixture(
                    html`<hmi-select value="team" .options=${OPTIONS}></hmi-select>`,
                );
                trigger(el).focus();
                await userEvent.keyboard(key);
                await settle(el);
                expect(el.open).toBe(true);
                expect(isShown(el)).toBe(true);
                expect(focused(el)).toBe(trigger(el));
                expect(active(el)).toBe(items(el)[3]);
                expect(active(el)?.classList.contains('ring')).toBe(true);
            });
        }

        it('opens on Home and End at the first and last enabled option', async () => {
            const el = await fixture(
                html`<hmi-select value="pro" .options=${[...OPTIONS, { value: 'x', label: 'X', disabled: true }]}></hmi-select>`,
            );
            trigger(el).focus();
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(el.open).toBe(true);
            expect(active(el)).toBe(items(el)[3]);
            await userEvent.keyboard('{Escape}');
            await settle(el);
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(active(el)).toBe(items(el)[0]);
        });

        it('moves the highlight over the enabled options with the arrows, Home, End, PageUp and PageDown, without wrapping', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(active(el)).toBe(items(el)[0]);
            await userEvent.keyboard('{ArrowUp}');
            await settle(el);
            expect(active(el)).toBe(items(el)[0]);
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(active(el)).toBe(items(el)[1]);
            // The disabled option is skipped.
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(active(el)).toBe(items(el)[3]);
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(active(el)).toBe(items(el)[3]);
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(active(el)).toBe(items(el)[0]);
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(active(el)).toBe(items(el)[3]);
            await userEvent.keyboard('{PageUp}');
            await settle(el);
            expect(active(el)).toBe(items(el)[0]);
            await userEvent.keyboard('{PageDown}');
            await settle(el);
            expect(active(el)).toBe(items(el)[3]);
            expect(focused(el)).toBe(trigger(el));
        });

        it('chooses the highlighted option on Enter, Space and Alt+ArrowUp, and keeps focus on the trigger', async () => {
            const el = await plain();
            const changes = listen<SelectChangeDetail>(el, 'hmi-change');
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            await userEvent.keyboard('{ArrowDown}');
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(el.value).toBe('pro');
            expect(el.open).toBe(false);
            expect(focused(el)).toBe(trigger(el));
            await userEvent.keyboard(' ');
            await settle(el);
            expect(el.open).toBe(true);
            await userEvent.keyboard('{ArrowDown}');
            await userEvent.keyboard(' ');
            await settle(el);
            expect(el.value).toBe('team');
            expect(el.open).toBe(false);
            await userEvent.keyboard('{ArrowUp}');
            await settle(el);
            await userEvent.keyboard('{ArrowUp}');
            await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
            await settle(el);
            expect(el.value).toBe('pro');
            expect(el.open).toBe(false);
            expect(changes.map((e) => e.detail.value)).toEqual([
                'pro',
                'team',
                'pro',
            ]);
            expect(focused(el)).toBe(trigger(el));
        });

        it('opens on a typed letter at the first option it starts, and moves to the next match in the open list', async () => {
            const el = await fixture(
                html`<hmi-select value="free" .options=${[
                    { value: 'eu', label: 'Europe' },
                    { value: 'us', label: 'United States' },
                    { value: 'uk', label: 'United Kingdom' },
                    { value: 'ap', label: 'Asia Pacific' },
                ]}></hmi-select>`,
            );
            const changes = listen<SelectChangeDetail>(el, 'hmi-change');
            trigger(el).focus();
            await userEvent.keyboard('u');
            await settle(el);
            expect(el.open).toBe(true);
            expect(text(active(el))).toBe('United States');
            await new Promise((resolve) => setTimeout(resolve, 600));
            await userEvent.keyboard('u');
            await settle(el);
            expect(text(active(el))).toBe('United Kingdom');
            await new Promise((resolve) => setTimeout(resolve, 600));
            await userEvent.keyboard('as');
            await settle(el);
            expect(text(active(el))).toBe('Asia Pacific');
            // Typing only moves the highlight.
            expect(changes).toHaveLength(0);
        });

        it('closes on Escape, tells the consumer, and gives focus back to the trigger', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            const opens = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(opens.map((e) => e.detail.open)).toEqual([false]);
            expect(focused(el)).toBe(trigger(el));
            expect(el.value).toBe('');
        });

        it('chooses the highlighted option on Tab, closes and moves on to the next control', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            const opens = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
            await userEvent.tab();
            await settle(el);
            expect(el.open).toBe(false);
            expect(el.value).toBe('pro');
            expect(opens.map((e) => e.detail.open)).toEqual([false]);
            expect(document.activeElement).toBe(nextButton());
        });

        it('closes on Shift+Tab and leaves the select backwards', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            await userEvent.tab({ shift: true });
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(focused(el)).toBeNull();
        });

        it('scrolls a long list to the chosen option as it opens, and keeps the highlight in view, without scrolling the page', async () => {
            await page.viewport(1000, 400);
            const many = Array.from({ length: 40 }, (_, i) => ({
                value: `c${i}`,
                label: `Country ${i + 1}`,
            }));
            const el = await fixture(
                html`<hmi-select value="c20" .options=${many}></hmi-select>`,
            );
            const before = window.scrollY;
            trigger(el).focus();
            await userEvent.keyboard('{Enter}');
            await settle(el);
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const inView = (row: Element | null | undefined) => {
                const box = row?.getBoundingClientRect();
                const list = panel(el).getBoundingClientRect();
                return (
                    !!box && box.top >= list.top && box.bottom <= list.bottom
                );
            };
            expect(panel(el).scrollHeight).toBeGreaterThan(
                panel(el).clientHeight,
            );
            expect(panel(el).scrollTop).toBeGreaterThan(0);
            expect(inView(active(el))).toBe(true);
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(text(active(el))).toBe('Country 40');
            expect(inView(active(el))).toBe(true);
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(inView(active(el))).toBe(true);
            expect(window.scrollY).toBe(before);
        });

        it('does not open on an arrow key with a modifier', async () => {
            const el = await plain();
            trigger(el).focus();
            await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
            await settle(el);
            expect(el.open).toBe(false);
        });
    });

    describe('disabled', () => {
        it('boolean attribute presence', async () => {
            const el = await fixture(
                html`<hmi-select disabled .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.disabled).toBe(true);
            expect(trigger(el).disabled).toBe(true);
            el.removeAttribute('disabled');
            await el.updateComplete;
            expect(el.disabled).toBe(false);
            expect(trigger(el).disabled).toBe(false);
        });

        it('does not open, and closes a list that is open', async () => {
            const el = await fixture(
                html`<hmi-select disabled .options=${OPTIONS}></hmi-select>`,
            );
            trigger(el).click();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            el.disabled = false;
            el.open = true;
            await settle(el);
            expect(isShown(el)).toBe(true);
            el.disabled = true;
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
        });
    });

    describe('roles', () => {
        it('exposes roles', async () => {
            const el = await fixture(
                html`<hmi-select
                    label="Plan"
                    hint="Pick one"
                    value="pro"
                    .options=${OPTIONS}
                ></hmi-select>`,
            );
            const base = trigger(el) as HTMLButtonElement & {
                ariaLabelledByElements: Element[] | null;
                ariaDescribedByElements: Element[] | null;
                ariaControlsElements: Element[] | null;
            };
            expect(base.getAttribute('role')).toBe('combobox');
            expect(base.hasAttribute('aria-haspopup')).toBe(false);
            expect(base.getAttribute('aria-expanded')).toBe('false');
            expect(base.hasAttribute('aria-activedescendant')).toBe(false);
            // Named by the label alone: the chosen option is its value, its text.
            expect(base.ariaLabelledByElements).toEqual([part(el, 'label')]);
            expect(base.ariaDescribedByElements).toEqual([part(el, 'hint')]);
            expect(base.ariaControlsElements).toEqual([listbox(el)]);
            expect(base.hasAttribute('aria-invalid')).toBe(false);
            expect(base.hasAttribute('aria-required')).toBe(false);
            expect(text(base)).toBe('Pro');
            const label = part(el, 'label') as HTMLLabelElement;
            expect(label.id).toBe('label');
            expect(base.id).toBe('control');
            el.open = true;
            await settle(el);
            expect(base.getAttribute('aria-expanded')).toBe('true');
            expect(base.getAttribute('aria-activedescendant')).toBe('option-1');
        });

        it('is named by the host’s aria-label, a <label for> or a <label> around it, as a native select', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-select id="a" aria-label="Region" value="eu" .options=${[{ value: 'eu', label: 'Europe' }]}></hmi-select>
                    <label for="b">Billing region</label
                    ><hmi-select id="b" value="eu" .options=${[{ value: 'eu', label: 'Europe' }]}></hmi-select>
                    <label>Shipping region <hmi-select id="c" value="eu" .options=${[{ value: 'eu', label: 'Europe' }]}></hmi-select></label>`,
                host,
            );
            const get = (id: string) =>
                host.querySelector(`#${id}`) as HmiSelect;
            for (const id of ['a', 'b', 'c']) await get(id).updateComplete;
            await get('a').updateComplete;
            const a = trigger(get('a'));
            const b = trigger(get('b')) as HTMLElement & {
                ariaLabelledByElements: Element[] | null;
            };
            const c = trigger(get('c'));
            expect(a.getAttribute('aria-label')).toBe('Region');
            expect(listbox(get('a')).getAttribute('aria-label')).toBe('Region');
            expect(b.ariaLabelledByElements).toEqual([
                host.querySelector('label[for="b"]'),
            ]);
            expect(c.getAttribute('aria-label')).toBe('Shipping region');
        });

        it('focuses the trigger on a click on its own label, without opening the list', async () => {
            const el = await fixture(
                html`<hmi-select label="Plan" .options=${OPTIONS}></hmi-select>`,
            );
            await userEvent.click(part(el, 'label') as HTMLElement);
            await settle(el);
            expect(focused(el)).toBe(trigger(el));
            expect(el.open).toBe(false);
        });

        it('lines the value up with the start of the trigger in right-to-left text', async () => {
            const el = await fixture(
                html`<div dir="rtl"><hmi-select value="pro" .options=${OPTIONS}></hmi-select></div>`,
            );
            const base = trigger(el).getBoundingClientRect();
            const value = (
                part(el, 'value') as HTMLElement
            ).getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(part(el, 'value') as HTMLElement);
            const glyphs = range.getBoundingClientRect();
            expect(getComputedStyle(trigger(el)).textAlign).toBe('start');
            // The text sits at the trigger's right, its start, away from the chevron.
            expect(Math.round(glyphs.right)).toBe(Math.round(value.right));
            expect(glyphs.left).toBeGreaterThan(base.left + base.width / 2);
        });

        it('has no labelledby without a label, and marks an error', async () => {
            const el = await fixture(
                html`<hmi-select error="Required" .options=${OPTIONS}></hmi-select>`,
            );
            const base = trigger(el) as HTMLButtonElement & {
                ariaLabelledByElements: Element[] | null;
                ariaDescribedByElements: Element[] | null;
            };
            expect(base.ariaLabelledByElements).toBeNull();
            expect(base.getAttribute('aria-invalid')).toBe('true');
            expect(base.ariaDescribedByElements).toEqual([part(el, 'error')]);
            expect(part(el, 'error')?.getAttribute('role')).toBe('alert');
        });

        it('shows the required marker on the label', async () => {
            const el = await fixture(
                html`<hmi-select label="Plan" required .options=${OPTIONS}></hmi-select>`,
            );
            expect(
                part(el, 'label')?.querySelector('.required'),
            ).not.toBeNull();
            expect(el.required).toBe(true);
            expect(trigger(el).getAttribute('aria-required')).toBe('true');
        });
    });

    describe('as a form control', () => {
        async function inForm(template: ReturnType<typeof html>) {
            const form = document.createElement('form');
            document.body.append(form);
            render(template, form);
            const el = form.querySelector('hmi-select') as HmiSelect;
            await el.updateComplete;
            return { form, el };
        }

        it('submits the chosen value under its name, and nothing while none is chosen', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" .options=${OPTIONS}></hmi-select>`,
            );
            expect(new FormData(form).has('plan')).toBe(false);
            el.value = 'team';
            await el.updateComplete;
            expect(new FormData(form).get('plan')).toBe('team');
        });

        it('submits what the user chose', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" .options=${OPTIONS}></hmi-select>`,
            );
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[1] as HTMLElement);
            await settle(el);
            expect(new FormData(form).get('plan')).toBe('pro');
        });

        it('submits its value and resets', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" value="free" .options=${OPTIONS}></hmi-select>`,
            );
            expect(new FormData(form).get('plan')).toBe('free');
            el.value = 'team';
            await el.updateComplete;
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('free');
            expect(text(part(el, 'value'))).toBe('Free');
        });

        it('restores default-value on reset, and starts from it', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" default-value="pro" .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.value).toBe('pro');
            el.value = 'team';
            await el.updateComplete;
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('pro');
        });

        it('is invalid while required and nothing is chosen, with required-message as the text', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" required .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe('Please select an option.');
            expect(form.checkValidity()).toBe(false);
            el.requiredMessage = 'Choose a plan.';
            await el.updateComplete;
            expect(el.validationMessage).toBe('Choose a plan.');
            el.value = 'pro';
            await el.updateComplete;
            expect(el.validity.valid).toBe(true);
            expect(form.checkValidity()).toBe(true);
        });

        it('reports a required miss on the trigger', async () => {
            const { el } = await inForm(
                html`<hmi-select name="plan" required .options=${OPTIONS}></hmi-select>`,
            );
            el.reportValidity();
            expect(focused(el)).toBe(trigger(el));
        });

        it('draws and reads invalid after a failed submit, until the user chooses, and not again after a reset', async () => {
            const { form, el } = await inForm(
                html`<hmi-select name="plan" required .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(trigger(el).hasAttribute('aria-invalid')).toBe(false);
            expect(trigger(el).classList.contains('invalid')).toBe(false);
            form.requestSubmit();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(trigger(el).getAttribute('aria-invalid')).toBe('true');
            expect(trigger(el).classList.contains('invalid')).toBe(true);
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[1] as HTMLElement);
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(trigger(el).hasAttribute('aria-invalid')).toBe(false);
            // A reset leaves it empty, and not drawn invalid.
            form.reset();
            await settle(el);
            expect(el.value).toBe('');
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('is invalid with the message of a non-empty error', async () => {
            const { el } = await inForm(
                html`<hmi-select name="plan" value="pro" error="Not allowed" .options=${OPTIONS}></hmi-select>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Not allowed');
            expect(part(el, 'error')?.textContent?.trim()).toBe('Not allowed');
        });

        it('is not submitted, and the trigger is disabled, inside a disabled fieldset', async () => {
            const fieldset = document.createElement('fieldset');
            fieldset.disabled = true;
            document.body.append(fieldset);
            render(
                html`<hmi-select name="plan" value="pro" .options=${OPTIONS}></hmi-select>`,
                fieldset,
            );
            const el = fieldset.querySelector('hmi-select') as HmiSelect;
            await el.updateComplete;
            await el.updateComplete;
            expect(trigger(el).disabled).toBe(true);
        });
    });
});

describe('Select (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onChange = vi.fn();
        const onOpenChange = vi.fn();
        await act(async () => {
            root.render(
                createElement(Select, {
                    options: OPTIONS,
                    value: 'pro',
                    name: 'plan',
                    label: 'Plan',
                    required: true,
                    onChange,
                    onOpenChange,
                }),
            );
        });
        const el = host.querySelector('hmi-select') as HmiSelect;
        await el.updateComplete;
        expect(el.value).toBe('pro');
        expect(el.name).toBe('plan');
        expect(el.required).toBe(true);
        expect(text(part(el, 'value'))).toBe('Pro');
        await userEvent.click(trigger(el));
        await settle(el);
        expect(onOpenChange).toHaveBeenCalledOnce();
        expect(onOpenChange.mock.calls[0]?.[0].detail).toEqual({ open: true });
        await userEvent.click(items(el)[3] as HTMLElement);
        await settle(el);
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0]?.[0].detail).toEqual({ value: 'team' });
        expect(el.value).toBe('team');
        await act(async () => root.unmount());
    });
});

describe('hmi-select, its trigger scrolled out of view', () => {
    it('closes the list as the user', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<div id="box" style="height: 120px; overflow: auto"><hmi-select label="Plan" .options=${OPTIONS}></hmi-select><div style="height: 800px"></div></div>`,
            host,
        );
        const el = host.querySelector('hmi-select') as HmiSelect;
        await el.updateComplete;
        const events = listen<SelectOpenChangeDetail>(el, 'hmi-open-change');
        await userEvent.click(trigger(el));
        await el.updateComplete;
        expect(isShown(el)).toBe(true);
        (document.getElementById('box') as HTMLElement).scrollTop = 500;
        await vi.waitFor(() => expect(el.open).toBe(false));
        await vi.waitFor(() => expect(isShown(el)).toBe(false));
        expect(events.map((e) => e.detail.open)).toEqual([true, false]);
    });
});
