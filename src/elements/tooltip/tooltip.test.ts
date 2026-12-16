// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import '../button/button.js';
import '../modal/modal.js';
import '../popover/popover.js';
import type { HmiModal } from '../modal/modal.js';
import type { HmiPopover } from '../popover/popover.js';
import './tooltip.js';
import type { HmiTooltip, TooltipOpenChangeDetail } from './tooltip.js';
import { Tooltip } from './tooltip.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 160px 240px">${template}</div>
            <div id="outside" style="position: absolute; left: 0; top: 700px; width: 60px; height: 40px"></div>
            <div style="height: 3000px"></div>`,
        host,
    );
    const el = host.querySelector('hmi-tooltip') as HmiTooltip;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const panel = (el: HmiTooltip) =>
    el.shadowRoot?.querySelector('.panel') as HTMLElement;
const trigger = (el: HmiTooltip) =>
    el.querySelector('[slot="trigger"]') as HTMLElement;
const isShown = (el: HmiTooltip) => panel(el).matches(':popover-open');
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/* The pointer and the clock, driven from the test: the wrapper and the bubble
   hear mouseenter and mouseleave, which don't bubble, and fake timers run the
   delays. A real pointer is a round trip to Playwright per move, and under
   CI's load two of them took longer than a 300 ms delay. Date is faked too,
   for the warm-up after a tooltip closes, and moved a second on, past any a
   test before left behind. */
const clock = () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.advanceTimersByTime(1000);
};
const wrapper = (el: HmiTooltip) =>
    el.shadowRoot?.querySelector('.trigger') as HTMLElement;
const pointer = (node: HTMLElement, type: 'mouseenter' | 'mouseleave') =>
    node.dispatchEvent(new MouseEvent(type));
const tick = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
};

const listen = (el: HmiTooltip) => {
    const events: CustomEvent<TooltipOpenChangeDetail>[] = [];
    el.addEventListener('hmi-open-change', (e) =>
        events.push(e as CustomEvent<TooltipOpenChangeDetail>),
    );
    return events;
};

const BASIC = html`<hmi-tooltip label="Copy" delay="0">
    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
</hmi-tooltip>`;

// A viewport with room on every side of the trigger: the bubble moves to stay
// on the screen, and the test frame is narrower than the fixture.
beforeEach(async () => {
    await page.viewport(1000, 800);
});

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its trigger, or it would enter the new trigger by itself.
afterEach(async () => {
    vi.useRealTimers();
    document.body.replaceChildren();
    window.scrollTo(0, 0);
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; left: 0; bottom: 0; width: 60px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-tooltip', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tooltip')).toBeDefined();
    });

    it('reflects side, defaulting to top', async () => {
        const el = await fixture(BASIC);
        expect(el.side).toBe('top');
        expect(el.getAttribute('side')).toBe('top');
        el.side = 'left';
        await el.updateComplete;
        expect(el.getAttribute('side')).toBe('left');
    });

    it('reflects open, and is closed by default', async () => {
        const el = await fixture(BASIC);
        expect(el.open).toBe(false);
        expect(isShown(el)).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(true);
        expect(isShown(el)).toBe(true);
        el.open = false;
        await el.updateComplete;
        expect(isShown(el)).toBe(false);
        expect(el.hasAttribute('open')).toBe(false);
    });

    it('has a delay of 200 ms by default', async () => {
        const el = await fixture(
            html`<hmi-tooltip label="Copy"><button slot="trigger">Hover</button></hmi-tooltip>`,
        );
        expect(el.delay).toBe(200);
    });

    it('exposes the trigger wrapper and the bubble as trigger and base, and the bubble as a tooltip', async () => {
        const el = await fixture(BASIC);
        expect(el.shadowRoot?.querySelector('[part="trigger"]')).not.toBeNull();
        expect(panel(el).getAttribute('part')).toBe('base');
        expect(panel(el).getAttribute('role')).toBe('tooltip');
        expect(panel(el).getAttribute('popover')).toBe('hint');
    });

    it('paints the bubble from the inverse tokens, takes the pointer, and wraps', async () => {
        const el = await fixture(
            html`<hmi-tooltip
                open
                label="Copy"
                style="--inverse-surface: rgb(1, 2, 3); --inverse-on-surface: rgb(4, 5, 6)"
            ><button slot="trigger">Hover</button></hmi-tooltip>`,
        );
        const style = getComputedStyle(panel(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.color).toBe('rgb(4, 5, 6)');
        expect(style.pointerEvents).toBe('auto');
        expect(style.whiteSpace).toBe('normal');
    });

    it('wraps a long label at 40 base units', async () => {
        const el = await fixture(
            html`<hmi-tooltip
                open
                label="Stops the press at the end of the current stroke. The ram returns to the top and the clutch lets go."
                style="--hmi-base: 8px"
                ><button slot="trigger">Stop</button></hmi-tooltip
            >`,
        );
        const box = panel(el).getBoundingClientRect();
        expect(box.width).toBeLessThanOrEqual(320);
        const line = Number.parseFloat(getComputedStyle(panel(el)).lineHeight);
        expect(box.height).toBeGreaterThanOrEqual(line * 2 - 1);
    });

    it('wraps at the screen’s width, less its margins, on a narrow screen', async () => {
        await page.viewport(300, 800);
        const el = await fixture(
            html`<hmi-tooltip
                open
                label="Stops the press at the end of the current stroke. The ram returns to the top and the clutch lets go."
                ><button slot="trigger">Stop</button></hmi-tooltip
            >`,
        );
        const box = panel(el).getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(8);
        expect(box.right).toBeLessThanOrEqual(
            document.documentElement.clientWidth - 8 + 0.5,
        );
    });

    it('gives rich content the ink card’s colours, on its inverse surface', async () => {
        const el = await fixture(
            html`<hmi-tooltip
                open
                style="--inverse-surface: rgb(0, 1, 0); --inverse-on-surface: rgb(0, 2, 0); --inverse-primary: rgb(0, 3, 0)"
                ><button slot="trigger">Save</button
                ><span slot="label">Saves the file</span></hmi-tooltip
            >`,
        );
        const label = el.querySelector('[slot="label"]') as HTMLElement;
        const read = (name: string) =>
            getComputedStyle(label).getPropertyValue(name).trim();
        expect(read('--on-panel')).toBe('rgb(0, 2, 0)');
        expect(read('--on-panel-link')).toBe('rgb(0, 3, 0)');
    });

    it('renders the label, and the label slot in its place', async () => {
        const el = await fixture(BASIC);
        const slot = el.shadowRoot?.querySelector(
            'slot[name="label"]',
        ) as HTMLSlotElement;
        expect(slot.textContent).toBe('Copy');
        const rich = await fixture(
            html`<hmi-tooltip delay="0">
                <button slot="trigger">Hover</button>
                <strong slot="label" id="rich">Rich</strong>
            </hmi-tooltip>`,
        );
        const richSlot = rich.shadowRoot?.querySelector(
            'slot[name="label"]',
        ) as HTMLSlotElement;
        expect(richSlot.assignedElements().map((e) => e.id)).toEqual(['rich']);
    });

    describe('placement', () => {
        const place = async (side: string) => {
            const el = await fixture(
                html`<hmi-tooltip open label="Copy" side=${side}>
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                </hmi-tooltip>`,
            );
            return {
                t: trigger(el).getBoundingClientRect(),
                p: panel(el).getBoundingClientRect(),
            };
        };

        it('sits above the trigger, centred, with a gap of 8px', async () => {
            const { t, p } = await place('top');
            expect(p.bottom).toBeCloseTo(t.top - 8, 1);
            expect(p.left + p.width / 2).toBeCloseTo(t.left + t.width / 2, 1);
        });

        it('sits below the trigger, centred', async () => {
            const { t, p } = await place('bottom');
            expect(p.top).toBeCloseTo(t.bottom + 8, 1);
            expect(p.left + p.width / 2).toBeCloseTo(t.left + t.width / 2, 1);
        });

        it('sits left of the trigger, centred on it', async () => {
            const { t, p } = await place('left');
            expect(p.right).toBeCloseTo(t.left - 8, 1);
            expect(p.top + p.height / 2).toBeCloseTo(t.top + t.height / 2, 1);
        });

        it('sits right of the trigger, centred on it', async () => {
            const { t, p } = await place('right');
            expect(p.left).toBeCloseTo(t.right + 8, 1);
            expect(p.top + p.height / 2).toBeCloseTo(t.top + t.height / 2, 1);
        });
    });

    // The arrow's middle, from its computed insets in the bubble.
    const arrowAt = (el: HmiTooltip) => {
        const box = panel(el).getBoundingClientRect();
        const arrow = getComputedStyle(panel(el), '::after');
        const size = Number.parseFloat(arrow.width);
        return {
            x: box.left + Number.parseFloat(arrow.left) + size / 2,
            y: box.top + Number.parseFloat(arrow.top) + size / 2,
            box,
        };
    };

    it('points its arrow at the trigger', async () => {
        const el = await fixture(
            html`<hmi-tooltip open label="Copy" side="bottom">
                <button slot="trigger">Hover</button>
            </hmi-tooltip>`,
        );
        const arrow = getComputedStyle(panel(el), '::after');
        expect(arrow.transform).not.toBe('none');
        expect(Number.parseFloat(arrow.top)).toBeLessThan(0);
        const t = trigger(el).getBoundingClientRect();
        expect(arrowAt(el).x).toBeCloseTo(t.left + t.width / 2, 0);
    });

    it('turns its arrow and its entry to the side it flipped to', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'position: fixed; left: 300px; top: 2px';
        document.body.append(host);
        render(
            html`<hmi-tooltip open label="Copy" side="top"
                ><button slot="trigger">Hover</button></hmi-tooltip
            >`,
            host,
        );
        const el = host.querySelector('hmi-tooltip') as HmiTooltip;
        await el.updateComplete;
        expect(panel(el).dataset.side).toBe('bottom');
        const { y, box } = arrowAt(el);
        expect(y).toBeLessThan(box.top + 2);
        expect(
            getComputedStyle(panel(el)).getPropertyValue('--_from').trim(),
        ).toMatch(/^0, calc\(/);
        expect(
            getComputedStyle(panel(el)).getPropertyValue('--_from'),
        ).toContain('-0.5');
    });

    it('points its arrow at the trigger’s middle when it slides along the edge', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'position: fixed; right: 4px; top: 200px';
        document.body.append(host);
        render(
            html`<hmi-tooltip open label="Slides left along the edge"
                ><button slot="trigger" style="width: 28px; height: 28px">i</button></hmi-tooltip
            >`,
            host,
        );
        const el = host.querySelector('hmi-tooltip') as HmiTooltip;
        await el.updateComplete;
        const t = trigger(el).getBoundingClientRect();
        const { x, box } = arrowAt(el);
        expect(box.left + box.width / 2).toBeLessThan(t.left);
        expect(x).toBeCloseTo(t.left + t.width / 2, 0);
    });

    it('draws an edge and its arrow in the text colour in forced colours', async () => {
        const el = await fixture(
            html`<hmi-tooltip open label="Copy"><button slot="trigger">Hover</button></hmi-tooltip>`,
        );
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            const style = getComputedStyle(panel(el));
            expect(style.borderTopStyle).toBe('solid');
            expect(style.borderTopColor).toBe(style.color);
            expect(getComputedStyle(panel(el), '::after').backgroundColor).toBe(
                style.color,
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('follows the trigger when the page scrolls', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        const before = panel(el).getBoundingClientRect().top;
        window.scrollTo(0, 40);
        await frame();
        await frame();
        expect(panel(el).getBoundingClientRect().top).toBeCloseTo(
            before - 40,
            1,
        );
    });

    describe('hover', () => {
        const SLOW = html`<hmi-tooltip label="Copy" delay="300">
            <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
        </hmi-tooltip>`;

        it('opens when the pointer rests on the trigger, after the delay, and tells the consumer', async () => {
            const el = await fixture(SLOW);
            clock();
            const events = listen(el);
            pointer(wrapper(el), 'mouseenter');
            await tick(299);
            expect(el.open).toBe(false);
            await tick(1);
            await el.updateComplete;
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            expect(events[0]?.cancelable).toBe(false);
        });

        it('opens at once with a delay of 0', async () => {
            const el = await fixture(BASIC);
            await userEvent.hover(trigger(el));
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
        });

        it('does not open when the pointer leaves before the delay', async () => {
            const el = await fixture(SLOW);
            clock();
            const events = listen(el);
            pointer(wrapper(el), 'mouseenter');
            await tick(150);
            pointer(wrapper(el), 'mouseleave');
            await tick(1000);
            expect(el.open).toBe(false);
            expect(events).toHaveLength(0);
        });

        it('closes 100 ms after the pointer leaves, and tells the consumer', async () => {
            const el = await fixture(BASIC);
            clock();
            pointer(wrapper(el), 'mouseenter');
            await el.updateComplete;
            const events = listen(el);
            pointer(wrapper(el), 'mouseleave');
            await tick(99);
            expect(el.open).toBe(true);
            await tick(1);
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('stays open while the pointer is on the bubble, and closes when it leaves it', async () => {
            const el = await fixture(BASIC);
            clock();
            pointer(wrapper(el), 'mouseenter');
            await el.updateComplete;
            pointer(wrapper(el), 'mouseleave');
            await tick(60);
            pointer(panel(el), 'mouseenter');
            await tick(1000);
            expect(el.open).toBe(true);
            pointer(panel(el), 'mouseleave');
            await tick(100);
            expect(el.open).toBe(false);
        });

        it('opens the next tooltip at once for 300 ms after one closes', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`${[1, 2, 3].map(
                    (n) =>
                        html`<hmi-tooltip id=${`w${n}`} label=${`Tip ${n}`}
                            ><button slot="trigger">Tool ${n}</button></hmi-tooltip
                        >`,
                )}`,
                host,
            );
            const [a, b, c] = [1, 2, 3].map(
                (n) => host.querySelector(`#w${n}`) as HmiTooltip,
            ) as [HmiTooltip, HmiTooltip, HmiTooltip];
            await a.updateComplete;
            clock();
            pointer(wrapper(a), 'mouseenter');
            await tick(200);
            await a.updateComplete;
            expect(a.open).toBe(true);
            // Along the toolbar: the next opens with no delay, while one is
            // open and for 300 ms after.
            pointer(wrapper(a), 'mouseleave');
            pointer(wrapper(b), 'mouseenter');
            await tick(0);
            await b.updateComplete;
            expect(b.open).toBe(true);
            pointer(wrapper(b), 'mouseleave');
            await tick(100);
            await b.updateComplete;
            expect(b.open).toBe(false);
            await tick(250);
            pointer(wrapper(c), 'mouseenter');
            await tick(0);
            await c.updateComplete;
            expect(c.open).toBe(true);
            pointer(wrapper(c), 'mouseleave');
            await tick(100);
            await c.updateComplete;
            // Cold again: the full delay.
            await tick(400);
            pointer(wrapper(a), 'mouseenter');
            await tick(199);
            expect(a.open).toBe(false);
            await tick(1);
            expect(a.open).toBe(true);
        });

        it('opens nothing when it has nothing to show', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="  " delay="0"
                    ><button slot="trigger">Hover</button></hmi-tooltip
                >`,
            );
            const events = listen(el);
            pointer(wrapper(el), 'mouseenter');
            trigger(el).focus();
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(events).toHaveLength(0);
        });
    });

    describe('focus', () => {
        it('opens when keyboard focus reaches the trigger, after the delay, and closes after it leaves', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Copy" delay="200">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                </hmi-tooltip>`,
            );
            clock();
            const events = listen(el);
            trigger(el).focus();
            await tick(199);
            expect(el.open).toBe(false);
            await tick(1);
            expect(el.open).toBe(true);
            trigger(el).blur();
            await tick(100);
            expect(el.open).toBe(false);
            expect(events.map((e) => e.detail.open)).toEqual([true, false]);
        });

        it('stays open while keyboard focus holds it, whatever the pointer does', async () => {
            const el = await fixture(BASIC);
            clock();
            trigger(el).focus();
            await el.updateComplete;
            expect(el.open).toBe(true);
            pointer(wrapper(el), 'mouseenter');
            pointer(wrapper(el), 'mouseleave');
            await tick(1000);
            expect(el.open).toBe(true);
            trigger(el).blur();
            await tick(100);
            expect(el.open).toBe(false);
        });

        it('lets the pointer close it after a press gave the trigger focus', async () => {
            const el = await fixture(BASIC);
            await userEvent.click(trigger(el));
            await userEvent.unhover(trigger(el));
            await userEvent.hover(trigger(el));
            expect(el.open).toBe(true);
            expect(document.activeElement).toBe(trigger(el));
            await userEvent.unhover(trigger(el));
            // Asserts only what must be true once the close delay has run,
            // however long the round trips take.
            await wait(150);
            expect(el.open).toBe(false);
        });
    });

    describe('dismissal', () => {
        it('closes on Escape, and tells the consumer', async () => {
            const el = await fixture(BASIC);
            await userEvent.hover(trigger(el));
            const events = listen(el);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('stays closed after Escape until the pointer comes back', async () => {
            const el = await fixture(BASIC);
            await userEvent.hover(trigger(el));
            await userEvent.keyboard('{Escape}');
            await wait(40);
            expect(el.open).toBe(false);
            await userEvent.unhover(trigger(el));
            await userEvent.hover(trigger(el));
            expect(el.open).toBe(true);
        });

        it('tells the consumer when the browser closes the bubble itself', async () => {
            const el = await fixture(BASIC);
            el.open = true;
            await el.updateComplete;
            // The browser coalesces the toggle of a popover shown and hidden in one task.
            await wait(20);
            const events = listen(el);
            panel(el).hidePopover();
            await wait(20);
            expect(el.open).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('tells nothing when open is set from code', async () => {
            const el = await fixture(BASIC);
            const events = listen(el);
            el.open = true;
            await el.updateComplete;
            el.open = false;
            await el.updateComplete;
            await wait(20);
            expect(events).toHaveLength(0);
        });

        it('opens nothing after it is taken out of the document while a show is pending', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Copy" delay="200">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                </hmi-tooltip>`,
            );
            clock();
            const events = listen(el);
            pointer(wrapper(el), 'mouseenter');
            await tick(100);
            el.remove();
            await tick(1000);
            expect(el.open).toBe(false);
            expect(events).toHaveLength(0);
        });

        it('takes Escape for itself, so the modal around it stays open', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-modal heading="Shift" open
                    ><hmi-tooltip label="Copy" delay="0"
                        ><button slot="trigger">Copy</button></hmi-tooltip
                    ></hmi-modal
                >`,
                host,
            );
            const modal = host.querySelector('hmi-modal') as HmiModal;
            const el = host.querySelector('hmi-tooltip') as HmiTooltip;
            await modal.updateComplete;
            el.open = true;
            await el.updateComplete;
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(modal.open).toBe(true);
            await userEvent.keyboard('{Escape}');
            await modal.updateComplete;
            expect(modal.open).toBe(false);
        });

        it('takes Escape for itself, so the popover around it stays open', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-popover
                    ><button slot="trigger">Open</button
                    ><hmi-tooltip label="Copy" delay="0"
                        ><button slot="trigger">Copy</button></hmi-tooltip
                    ></hmi-popover
                >`,
                host,
            );
            const popover = host.querySelector('hmi-popover') as HmiPopover;
            const el = host.querySelector('hmi-tooltip') as HmiTooltip;
            popover.open = true;
            await popover.updateComplete;
            el.open = true;
            await el.updateComplete;
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(popover.open).toBe(true);
        });

        it('shows its bubble again when taken out of the document and put back while open', async () => {
            const el = await fixture(BASIC);
            el.open = true;
            await el.updateComplete;
            const other = document.createElement('div');
            document.body.append(other);
            el.remove();
            other.append(el);
            await el.updateComplete;
            expect(isShown(el)).toBe(true);
        });
    });

    describe('the trigger’s name and description', () => {
        it('gives the trigger an aria-description with the label', async () => {
            const el = await fixture(BASIC);
            expect(trigger(el).getAttribute('aria-description')).toBe('Copy');
            el.label = 'Copy to clipboard';
            await el.updateComplete;
            expect(trigger(el).getAttribute('aria-description')).toBe(
                'Copy to clipboard',
            );
        });

        it('removes it when the label is cleared, and sets it again', async () => {
            const el = await fixture(BASIC);
            el.label = '';
            await el.updateComplete;
            expect(trigger(el).hasAttribute('aria-description')).toBe(false);
            el.label = 'Back';
            await el.updateComplete;
            expect(trigger(el).getAttribute('aria-description')).toBe('Back');
        });

        it('leaves a description the trigger has of its own', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Copy" delay="0">
                    <button slot="trigger" aria-description="Mine">Hover</button>
                </hmi-tooltip>`,
            );
            expect(trigger(el).getAttribute('aria-description')).toBe('Mine');
            el.label = 'Other';
            await el.updateComplete;
            expect(trigger(el).getAttribute('aria-description')).toBe('Mine');
        });

        it('names a trigger that has no name of its own', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Settings">
                    <button slot="trigger"><svg aria-hidden="true" width="16" height="16"></svg></button>
                </hmi-tooltip>`,
            );
            expect(trigger(el).getAttribute('aria-label')).toBe('Settings');
            expect(trigger(el).hasAttribute('aria-description')).toBe(false);
            el.label = 'Preferences';
            await el.updateComplete;
            expect(trigger(el).getAttribute('aria-label')).toBe('Preferences');
        });

        it('names an icon-only hmi-button, which passes the name to its inner button', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Settings">
                    <hmi-button slot="trigger" variant="ghost"><svg aria-hidden="true" width="16" height="16"></svg></hmi-button>
                </hmi-tooltip>`,
            );
            const button = trigger(el) as HTMLElement & {
                updateComplete: Promise<boolean>;
            };
            await button.updateComplete;
            expect(
                button.shadowRoot
                    ?.querySelector('button')
                    ?.getAttribute('aria-label'),
            ).toBe('Settings');
        });

        it('describes the trigger instead once it has text, and leaves it clean', async () => {
            const el = await fixture(
                html`<hmi-tooltip label="Settings">
                    <button slot="trigger"></button>
                </hmi-tooltip>`,
            );
            expect(trigger(el).getAttribute('aria-label')).toBe('Settings');
            trigger(el).textContent = 'Gear';
            await wait(0);
            await el.updateComplete;
            expect(trigger(el).hasAttribute('aria-label')).toBe(false);
            expect(trigger(el).getAttribute('aria-description')).toBe(
                'Settings',
            );
        });

        it('adds nothing when the label is the trigger’s name already', async () => {
            const labelled = await fixture(
                html`<hmi-tooltip label="Settings">
                    <button slot="trigger" aria-label="Settings">⚙</button>
                </hmi-tooltip>`,
            );
            expect(trigger(labelled).getAttribute('aria-label')).toBe(
                'Settings',
            );
            expect(trigger(labelled).hasAttribute('aria-description')).toBe(
                false,
            );
            const text = await fixture(
                html`<hmi-tooltip label="copy"><button slot="trigger">Copy</button></hmi-tooltip>`,
            );
            expect(trigger(text).hasAttribute('aria-description')).toBe(false);
            expect(trigger(text).hasAttribute('aria-label')).toBe(false);
        });

        it('takes the label slot’s text, and follows it as it changes', async () => {
            const el = await fixture(
                html`<hmi-tooltip delay="0">
                    <button slot="trigger">Save</button>
                    <span slot="label">Saves the file, <kbd>Ctrl</kbd> + <kbd>S</kbd></span>
                </hmi-tooltip>`,
            );
            expect(trigger(el).getAttribute('aria-description')).toBe(
                'Saves the file, Ctrl + S',
            );
            const label = el.querySelector('[slot="label"]') as HTMLElement;
            label.textContent = 'Saves every file';
            await wait(0);
            await el.updateComplete;
            expect(trigger(el).getAttribute('aria-description')).toBe(
                'Saves every file',
            );
        });

        it('moves to a new trigger and leaves the old one clean', async () => {
            const el = await fixture(BASIC);
            const first = trigger(el);
            const second = document.createElement('button');
            second.slot = 'trigger';
            second.textContent = 'New';
            first.replaceWith(second);
            await wait(20);
            expect(second.getAttribute('aria-description')).toBe('Copy');
            expect(first.hasAttribute('aria-description')).toBe(false);
        });
    });

    describe('where the browser has no Popover API', () => {
        const withoutPopoverApi = async (run: () => Promise<void>) => {
            const proto = HTMLElement.prototype;
            const descriptor = Object.getOwnPropertyDescriptor(
                proto,
                'popover',
            );
            Reflect.deleteProperty(proto, 'popover');
            try {
                await run();
            } finally {
                if (descriptor)
                    Object.defineProperty(proto, 'popover', descriptor);
            }
        };

        it('opens and closes on hover without showing a popover, and places the bubble', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                const events = listen(el);
                await userEvent.hover(trigger(el));
                expect(el.open).toBe(true);
                expect(isShown(el)).toBe(false);
                expect(panel(el).style.bottom).not.toBe('');
                await userEvent.unhover(trigger(el));
                await wait(150);
                expect(el.open).toBe(false);
                expect(events.map((e) => e.detail.open)).toEqual([true, false]);
            });
        });

        it('closes on Escape', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                el.open = true;
                await el.updateComplete;
                document.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape' }),
                );
                await el.updateComplete;
                expect(el.open).toBe(false);
            });
        });
    });

    it('slides in only while shown', async () => {
        const el = await fixture(
            html`<hmi-tooltip label="Copy" style="--duration-short-4: 200ms; --easing-spring: ease">
                <button slot="trigger">Hover</button>
            </hmi-tooltip>`,
        );
        expect(getComputedStyle(panel(el)).animationName).toBe('none');
        el.open = true;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).animationName).toContain(
            'tooltip-in',
        );
    });
});

describe('Tooltip (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        host.style.padding = '160px 240px';
        document.body.append(host);
        const root = createRoot(host);
        const changes: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Tooltip,
                    {
                        label: 'Copy',
                        side: 'right',
                        delay: 0,
                        onOpenChange: (e) => changes.push(e.detail.open),
                    },
                    createElement(
                        'button',
                        { slot: 'trigger', id: 'rt', type: 'button' },
                        'Hover',
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-tooltip') as HmiTooltip;
        await el.updateComplete;
        expect(el.label).toBe('Copy');
        expect(el.side).toBe('right');
        expect(el.delay).toBe(0);
        await userEvent.hover(host.querySelector('#rt') as HTMLElement);
        expect(changes).toEqual([true]);
        expect(isShown(el)).toBe(true);
        await act(async () => root.unmount());
    });
});

describe('hmi-tooltip, its trigger scrolled out of view', () => {
    it('hides, still open, and shows again when the trigger is back', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<div id="box" style="height: 120px; overflow: auto"><hmi-tooltip label="Copy">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Copy</button>
                </hmi-tooltip><div style="height: 800px"></div></div>`,
            host,
        );
        const el = host.querySelector('hmi-tooltip') as HmiTooltip;
        await el.updateComplete;
        const events = listen(el);
        el.open = true;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).visibility).toBe('visible');
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() =>
            expect(getComputedStyle(panel(el)).visibility).toBe('hidden'),
        );
        expect(el.open).toBe(true);
        expect(isShown(el)).toBe(true);
        box.scrollTop = 0;
        await vi.waitFor(() =>
            expect(getComputedStyle(panel(el)).visibility).toBe('visible'),
        );
        expect(events).toEqual([]);
    });
});
