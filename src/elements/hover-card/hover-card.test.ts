import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../button/button.js';
import '../link/link.js';
import './hover-card.js';
import type { HmiHoverCard, HoverCardOpenChangeDetail } from './hover-card.js';
import { HoverCard } from './hover-card.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 200px 300px">${template}</div>
            <div style="height: 3000px"></div>`,
        host,
    );
    const el = host.querySelector('hmi-hover-card') as HmiHoverCard;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const panel = (el: HmiHoverCard) =>
    el.shadowRoot?.querySelector('.panel') as HTMLElement;
const trigger = (el: HmiHoverCard) =>
    el.querySelector('[slot="trigger"]') as HTMLElement;
const content = (el: HmiHoverCard) =>
    el.querySelector('#content') as HTMLElement;
const isShown = (el: HmiHoverCard) => panel(el).matches(':popover-open');
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const active = () => {
    let at = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    return at;
};

/* The pointer and the clock, driven from the test: the wrapper and the card
   hear mouseenter and mouseleave, which don't bubble, and fake timers run the
   delays. A real pointer is a round trip to Playwright per move, and under
   CI's load a hover and an unhover took longer than a 300 ms delay. */
const clock = () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
};
const wrapper = (el: HmiHoverCard) =>
    el.shadowRoot?.querySelector('.trigger') as HTMLElement;
const pointer = (node: HTMLElement, type: 'mouseenter' | 'mouseleave') =>
    node.dispatchEvent(new MouseEvent(type));
const tick = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
};

const listen = (el: HmiHoverCard) => {
    const events: CustomEvent<HoverCardOpenChangeDetail>[] = [];
    el.addEventListener('hmi-open-change', (e) =>
        events.push(e as CustomEvent<HoverCardOpenChangeDetail>),
    );
    return events;
};

const BASIC = html`<hmi-hover-card open-delay="0" close-delay="0">
    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
    <p id="content" style="margin: 0; width: 160px">Content <a id="link" href="#x">link</a></p>
</hmi-hover-card>`;

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its trigger, or it would enter the new trigger by itself.
// A viewport with room on every side of the trigger: the panel moves to stay
// on the screen, which the placement tests don't want.
beforeEach(async () => {
    await page.viewport(1000, 800);
});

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

describe('hmi-hover-card', () => {
    it('registers', () => {
        expect(customElements.get('hmi-hover-card')).toBeDefined();
    });

    it('defaults to the bottom, centred, with an open delay of 300 ms and a close delay of 150 ms', async () => {
        const el = await fixture(
            html`<hmi-hover-card><button slot="trigger">Hover</button>x</hmi-hover-card>`,
        );
        expect(el.side).toBe('bottom');
        expect(el.align).toBe('center');
        expect(el.openDelay).toBe(300);
        expect(el.closeDelay).toBe(150);
        expect(el.getAttribute('side')).toBe('bottom');
        expect(el.getAttribute('align')).toBe('center');
    });

    it('takes its delays from open-delay and close-delay', async () => {
        const el = await fixture(
            html`<hmi-hover-card open-delay="10" close-delay="20"><button slot="trigger">Hover</button>x</hmi-hover-card>`,
        );
        expect(el.openDelay).toBe(10);
        expect(el.closeDelay).toBe(20);
    });

    it('is closed by default, reflects open, and shows its card in the top layer from open', async () => {
        const el = await fixture(BASIC);
        expect(isShown(el)).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(true);
        expect(isShown(el)).toBe(true);
        expect(panel(el).getAttribute('popover')).toBe('hint');
        el.open = false;
        await el.updateComplete;
        expect(isShown(el)).toBe(false);
    });

    it('exposes the trigger wrapper and the card as base and panel', async () => {
        const el = await fixture(BASIC);
        expect(el.shadowRoot?.querySelector('[part="trigger"]')).not.toBeNull();
        expect(panel(el).getAttribute('part')).toBe('base panel');
    });

    it('paints the card from the panel tokens, and embeds the liquid filter', async () => {
        const el = await fixture(
            html`<hmi-hover-card
                open
                style="--panel-bg: rgb(1, 2, 3); --panel-border: rgb(4, 5, 6); --on-background: rgb(7, 8, 9)"
            ><button slot="trigger">Hover</button>x</hmi-hover-card>`,
        );
        const style = getComputedStyle(panel(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.borderTopColor).toBe('rgb(4, 5, 6)');
        expect(style.color).toBe('rgb(7, 8, 9)');
        expect(panel(el).querySelector('filter#liquid-glass')).not.toBeNull();
    });

    it('does not let align="end" right-align the text: a browser maps align to text-align', async () => {
        const el = await fixture(
            html`<hmi-hover-card align="end" open>
                <button slot="trigger">Hover</button>
                <p id="content">Content</p>
            </hmi-hover-card>`,
        );
        expect(getComputedStyle(panel(el)).textAlign).toBe('start');
        expect(getComputedStyle(content(el)).textAlign).toBe('start');
        expect(getComputedStyle(trigger(el)).textAlign).not.toBe('end');
    });

    describe('placement', () => {
        const place = async (side: string, align: string) => {
            const el = await fixture(
                html`<hmi-hover-card open side=${side} align=${align}>
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                    <p style="margin: 0; width: 160px; height: 60px">Content</p>
                </hmi-hover-card>`,
            );
            return {
                t: trigger(el).getBoundingClientRect(),
                p: panel(el).getBoundingClientRect(),
            };
        };

        it('opens below the trigger, centred on it, with a gap of 6px', async () => {
            const { t, p } = await place('bottom', 'center');
            expect(p.top).toBeCloseTo(t.bottom + 6, 1);
            expect(p.left + p.width / 2).toBeCloseTo(t.left + t.width / 2, 1);
        });

        it('opens above the trigger, from its left edge', async () => {
            const { t, p } = await place('top', 'start');
            expect(p.bottom).toBeCloseTo(t.top - 6, 1);
            expect(p.left).toBeCloseTo(t.left, 1);
        });

        it('opens right of the trigger, centred on it', async () => {
            const { t, p } = await place('right', 'center');
            expect(p.left).toBeCloseTo(t.right + 6, 1);
            expect(p.top + p.height / 2).toBeCloseTo(t.top + t.height / 2, 1);
        });

        it('opens left of the trigger, ending at its bottom edge', async () => {
            const { t, p } = await place('left', 'end');
            expect(p.right).toBeCloseTo(t.left - 6, 1);
            expect(p.bottom).toBeCloseTo(t.bottom, 1);
        });

        it('moves with side and align', async () => {
            const el = await fixture(BASIC);
            el.open = true;
            await el.updateComplete;
            el.side = 'top';
            el.align = 'end';
            await el.updateComplete;
            const t = trigger(el).getBoundingClientRect();
            const p = panel(el).getBoundingClientRect();
            expect(p.bottom).toBeCloseTo(t.top - 6, 1);
            expect(p.right).toBeCloseTo(t.right, 1);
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
    });

    describe('width', () => {
        it('is the card’s width: a number of px, or any CSS length', async () => {
            const el = await fixture(BASIC);
            el.open = true;
            await el.updateComplete;
            expect(getComputedStyle(panel(el)).width).not.toBe('280px');
            el.width = 280;
            await el.updateComplete;
            expect(getComputedStyle(panel(el)).width).toBe('280px');
            el.width = '20em';
            await el.updateComplete;
            expect(getComputedStyle(panel(el)).width).toBe('320px');
            el.width = undefined;
            await el.updateComplete;
            expect(getComputedStyle(panel(el)).width).not.toBe('320px');
        });

        it('takes a plain number in the attribute as px', async () => {
            const el = await fixture(
                html`<hmi-hover-card open width="250"><button slot="trigger">Hover</button>x</hmi-hover-card>`,
            );
            expect(getComputedStyle(panel(el)).width).toBe('250px');
        });
    });

    describe('hover', () => {
        const HOVER = (open: number, close: number) => html`<hmi-hover-card
            open-delay=${open}
            close-delay=${close}
        >
            <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
            <p id="content" style="margin: 0; width: 160px; height: 60px">Content</p>
        </hmi-hover-card>`;

        it('opens after the open delay, and tells the consumer', async () => {
            const el = await fixture(HOVER(300, 0));
            const events = listen(el);
            clock();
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

        it('closes after the close delay when the pointer leaves, and not before', async () => {
            const el = await fixture(HOVER(0, 300));
            clock();
            pointer(wrapper(el), 'mouseenter');
            expect(el.open).toBe(true);
            await el.updateComplete;
            const events = listen(el);
            pointer(wrapper(el), 'mouseleave');
            await tick(299);
            expect(el.open).toBe(true);
            await tick(1);
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('stays open while the pointer is over the card, and closes after it leaves it', async () => {
            const el = await fixture(HOVER(0, 250));
            clock();
            pointer(wrapper(el), 'mouseenter');
            pointer(wrapper(el), 'mouseleave');
            await tick(50);
            pointer(panel(el), 'mouseenter');
            await tick(1000);
            expect(el.open).toBe(true);
            pointer(panel(el), 'mouseleave');
            await tick(249);
            expect(el.open).toBe(true);
            await tick(1);
            expect(el.open).toBe(false);
        });

        it('does not open when the pointer leaves before the open delay', async () => {
            const el = await fixture(HOVER(300, 0));
            const events = listen(el);
            clock();
            pointer(wrapper(el), 'mouseenter');
            await tick(299);
            pointer(wrapper(el), 'mouseleave');
            await tick(1000);
            expect(el.open).toBe(false);
            expect(events).toHaveLength(0);
        });

        it('leaves the pointer 100 ms to cross from the trigger onto the card, even with no close delay', async () => {
            const el = await fixture(HOVER(0, 0));
            clock();
            pointer(wrapper(el), 'mouseenter');
            pointer(wrapper(el), 'mouseleave');
            await tick(99);
            expect(el.open).toBe(true);
            pointer(panel(el), 'mouseenter');
            await tick(1000);
            expect(el.open).toBe(true);
            pointer(panel(el), 'mouseleave');
            expect(el.open).toBe(false);
        });

        it('closes 100 ms after the pointer leaves the trigger for elsewhere, with no close delay', async () => {
            const el = await fixture(HOVER(0, 0));
            clock();
            pointer(wrapper(el), 'mouseenter');
            pointer(wrapper(el), 'mouseleave');
            await tick(99);
            expect(el.open).toBe(true);
            await tick(1);
            expect(el.open).toBe(false);
        });

        it('opens nothing when the card is empty, or holds only white space', async () => {
            for (const content of [html``, html`  `]) {
                const el = await fixture(
                    html`<hmi-hover-card open-delay="0"
                        ><button slot="trigger">Hover</button>${content}</hmi-hover-card
                    >`,
                );
                const events = listen(el);
                pointer(wrapper(el), 'mouseenter');
                await el.updateComplete;
                expect(el.open).toBe(false);
                expect(events).toHaveLength(0);
                document.body.replaceChildren();
            }
        });
    });

    describe('focus', () => {
        it('opens when focus reaches the trigger, and closes after the delay when it leaves', async () => {
            const el = await fixture(
                html`<hmi-hover-card open-delay="0" close-delay="150">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                    <p id="content">Content</p>
                </hmi-hover-card>`,
            );
            clock();
            trigger(el).focus();
            expect(el.open).toBe(true);
            trigger(el).blur();
            await tick(149);
            expect(el.open).toBe(true);
            await tick(1);
            expect(el.open).toBe(false);
        });

        it('gives focus back to the trigger when Escape closes the card with focus inside, and opens nothing for it', async () => {
            const el = await fixture(BASIC);
            await userEvent.keyboard('{Tab}');
            trigger(el).focus();
            expect(el.open).toBe(true);
            await el.updateComplete;
            await userEvent.keyboard('{Tab}');
            expect(active()?.id).toBe('link');
            await userEvent.keyboard('{Escape}');
            await wait(20);
            expect(el.open).toBe(false);
            expect(active()).toBe(trigger(el));
            await wait(50);
            expect(el.open).toBe(false);
        });

        it('gives focus back to the trigger from a control with a shadow root of its own, such as hmi-button', async () => {
            const el = await fixture(
                html`<hmi-hover-card open-delay="0" close-delay="0">
                    <button slot="trigger">Hover</button>
                    <div><hmi-button id="follow">Follow</hmi-button></div>
                </hmi-hover-card>`,
            );
            el.open = true;
            await el.updateComplete;
            const follow = el.querySelector('#follow') as HTMLElement;
            follow.focus();
            expect(document.activeElement).toBe(follow);
            await userEvent.keyboard('{Escape}');
            await wait(20);
            expect(el.open).toBe(false);
            expect(active()).toBe(trigger(el));
        });

        it('gives focus back to the trigger when the card closes from code with focus inside', async () => {
            const el = await fixture(BASIC);
            el.open = true;
            await el.updateComplete;
            const link = el.querySelector('#link') as HTMLElement;
            link.focus();
            el.open = false;
            await el.updateComplete;
            await wait(20);
            expect(active()).toBe(trigger(el));
        });

        it('stays open while focus moves from the trigger into the card, and closes when it leaves the card', async () => {
            const el = await fixture(BASIC);
            trigger(el).focus();
            expect(el.open).toBe(true);
            (el.querySelector('#link') as HTMLElement).focus();
            expect(el.open).toBe(true);
            await el.updateComplete;
            expect(isShown(el)).toBe(true);
            trigger(el).focus();
            expect(el.open).toBe(true);
            (el.querySelector('#link') as HTMLElement).focus();
            (el.querySelector('#link') as HTMLElement).blur();
            expect(el.open).toBe(false);
        });

        it('stays open after a press inside the card once the pointer has left, until focus leaves it', async () => {
            const el = await fixture(
                html`<hmi-hover-card open-delay="0" close-delay="0">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                    <div id="content"><button id="inside" style="width: 120px; height: 32px">Follow</button></div>
                </hmi-hover-card>`,
            );
            await userEvent.hover(trigger(el));
            await el.updateComplete;
            const inside = el.querySelector('#inside') as HTMLElement;
            await userEvent.click(inside);
            expect(active()).toBe(inside);
            pointer(panel(el), 'mouseleave');
            await wait(250);
            expect(el.open).toBe(true);
            inside.blur();
            expect(el.open).toBe(false);
        });
    });

    describe('dismissal', () => {
        it('closes at once on Escape, whatever the close delay, and tells the consumer', async () => {
            const el = await fixture(
                html`<hmi-hover-card open-delay="0" close-delay="2000">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                    <p id="content">Content</p>
                </hmi-hover-card>`,
            );
            await userEvent.hover(trigger(el));
            const events = listen(el);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('tells the consumer when the browser closes the card itself', async () => {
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

        it('closes when another hint opens, and tells the consumer', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-hover-card id="one"><button slot="trigger" id="t1">One</button>1</hmi-hover-card>
                    <hmi-hover-card id="two"><button slot="trigger" id="t2">Two</button>2</hmi-hover-card>`,
                host,
            );
            const one = host.querySelector('#one') as HmiHoverCard;
            const two = host.querySelector('#two') as HmiHoverCard;
            await Promise.all([one.updateComplete, two.updateComplete]);
            one.open = true;
            await one.updateComplete;
            await wait(20);
            const events = listen(one);
            two.open = true;
            await two.updateComplete;
            await wait(20);
            expect(two.open).toBe(true);
            expect(one.open).toBe(false);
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

        it('opens nothing after it is taken out of the document while an open is pending', async () => {
            const el = await fixture(
                html`<hmi-hover-card open-delay="200" close-delay="0">
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                    <p id="content">Content</p>
                </hmi-hover-card>`,
            );
            const events = listen(el);
            clock();
            pointer(wrapper(el), 'mouseenter');
            el.remove();
            await tick(1000);
            expect(el.open).toBe(false);
            expect(events).toHaveLength(0);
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

        it('opens and closes on hover without showing a popover, and places the card', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                const events = listen(el);
                await userEvent.hover(trigger(el));
                expect(el.open).toBe(true);
                expect(isShown(el)).toBe(false);
                expect(panel(el).style.top).not.toBe('');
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

    it('grows from the trigger’s side, and fades out as well as in', async () => {
        const el = await fixture(
            html`<hmi-hover-card
                style="--duration-short-2: 100ms; --duration-short-4: 200ms; --easing-spring: ease; --easing-standard-accelerate: ease"
            >
                <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
                <p style="margin: 0; width: 160px">Content</p>
            </hmi-hover-card>`,
        );
        const style = getComputedStyle(panel(el));
        expect(style.transitionProperty).toContain('opacity');
        expect(style.transitionProperty).toContain('display');
        expect(style.opacity).toBe('0');
        el.open = true;
        await el.updateComplete;
        await frame();
        const origin = panel(el).style.getPropertyValue('--_origin');
        expect(origin).toMatch(/px top$/);
        const [x] = getComputedStyle(panel(el)).transformOrigin.split(' ');
        expect(x).toBe(origin.split(' ')[0]);
        el.open = false;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).display).not.toBe('none');
    });

    describe('size', () => {
        it('takes a width wider than its own cap, up to the screen’s', async () => {
            const el = await fixture(
                html`<hmi-hover-card open width="480"><button slot="trigger">Hover</button><p>x</p></hmi-hover-card>`,
            );
            expect(getComputedStyle(panel(el)).width).toBe('480px');
            el.width = 5000;
            await el.updateComplete;
            expect(panel(el).getBoundingClientRect().width).toBeLessThanOrEqual(
                document.documentElement.clientWidth,
            );
        });

        it('is capped at 40 base units without a width', async () => {
            const el = await fixture(
                html`<hmi-hover-card open><button slot="trigger">Hover</button><p>${'word '.repeat(200)}</p></hmi-hover-card>`,
            );
            expect(getComputedStyle(panel(el)).width).toBe('320px');
        });

        it('scrolls inside rather than leave the screen when it is taller than its room', async () => {
            await page.viewport(1000, 400);
            const el = await fixture(
                html`<hmi-hover-card open
                    ><button slot="trigger">Hover</button
                    ><div style="height: 900px">Tall</div></hmi-hover-card
                >`,
            );
            await frame();
            const r = panel(el).getBoundingClientRect();
            expect(r.top).toBeGreaterThanOrEqual(0);
            expect(r.bottom).toBeLessThanOrEqual(400);
            expect(panel(el).scrollHeight).toBeGreaterThan(
                panel(el).clientHeight,
            );
        });

        it('goes below the trigger when neither side has room for it', async () => {
            await page.viewport(390, 760);
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<div style="padding: 200px 0 0 120px">
                    <hmi-hover-card open side="right" width="280"
                        ><button slot="trigger" style="display: block; width: 150px; height: 32px">Hover</button
                        ><p>Content</p></hmi-hover-card
                    >
                </div>`,
                host,
            );
            const el = host.querySelector('hmi-hover-card') as HmiHoverCard;
            await el.updateComplete;
            await frame();
            const t = trigger(el).getBoundingClientRect();
            const p = panel(el).getBoundingClientRect();
            expect(p.right).toBeLessThanOrEqual(390);
            expect(p.top).toBeCloseTo(t.bottom + 6, 1);
        });
    });

    describe('aria-details', () => {
        const details = (node: Element) =>
            (node as Element & { ariaDetailsElements: Element[] | null })
                .ariaDetailsElements;

        it('points the trigger at the card’s content, keeping the content’s own id', async () => {
            const el = await fixture(BASIC);
            expect(details(trigger(el))).toEqual([content(el)]);
            expect(content(el).id).toBe('content');
            expect(content(el).getAttributeNames()).toEqual(['id', 'style']);
        });

        it('gives content without an id one, and takes it off when it lets the content go', async () => {
            const el = await fixture(
                html`<hmi-hover-card
                    ><button slot="trigger">Hover</button
                    ><div class="card"><p>Ada</p></div></hmi-hover-card
                >`,
            );
            const card = el.querySelector('.card') as HTMLElement;
            expect(card.id).toMatch(/^hmi-hover-card-content-\d+$/);
            expect(details(trigger(el))).toEqual([card]);
            card.slot = 'elsewhere';
            await wait(0);
            await el.updateComplete;
            expect(card.hasAttribute('id')).toBe(false);
        });

        it('skips an id the page already uses, as a second copy of the library might', async () => {
            const card = html`<hmi-hover-card
                ><button slot="trigger">Hover</button
                ><div class="card">Ada</div></hmi-hover-card
            >`;
            const first = await fixture(card);
            const n = Number(
                (first.querySelector('.card') as HTMLElement).id
                    .split('-')
                    .pop(),
            );
            const taken = [n + 1, n + 2].map((i) => {
                const other = document.createElement('div');
                other.id = `hmi-hover-card-content-${i}`;
                document.body.append(other);
                return other;
            });
            const second = await fixture(card);
            const id = (second.querySelector('.card') as HTMLElement).id;
            for (const other of taken) other.remove();
            expect(id).toBe(`hmi-hover-card-content-${n + 3}`);
        });

        it('reaches the anchor inside an hmi-link trigger', async () => {
            const el = await fixture(
                html`<hmi-hover-card
                    ><hmi-link slot="trigger" href="#ada">@ada</hmi-link
                    ><div id="content">Ada</div></hmi-hover-card
                >`,
            );
            const link = trigger(el) as HTMLElement & {
                updateComplete: Promise<unknown>;
            };
            await link.updateComplete;
            await link.updateComplete;
            const a = link.shadowRoot?.querySelector('a') as HTMLElement;
            expect(details(a)).toEqual([content(el)]);
        });

        it('reaches the inner button of an hmi-button trigger', async () => {
            const el = await fixture(
                html`<hmi-hover-card
                    ><hmi-button slot="trigger">Press 4</hmi-button
                    ><div id="content">Running</div></hmi-hover-card
                >`,
            );
            const button = trigger(el) as HTMLElement & {
                updateComplete: Promise<unknown>;
            };
            await wait(0);
            await button.updateComplete;
            const inner = button.shadowRoot?.querySelector(
                'button',
            ) as HTMLElement;
            expect(details(inner)).toEqual([content(el)]);
        });

        it('follows the content, and leaves a trigger that has none', async () => {
            const el = await fixture(BASIC);
            const extra = document.createElement('p');
            el.append(extra);
            await wait(0);
            await el.updateComplete;
            expect(details(trigger(el))).toEqual([content(el), extra]);
            content(el).remove();
            extra.remove();
            await wait(0);
            await el.updateComplete;
            expect(details(trigger(el))).toBeNull();
            expect(trigger(el).hasAttribute('aria-details')).toBe(false);
        });

        it('keeps a trigger’s own aria-details, and gives none for bare text', async () => {
            const own = await fixture(
                html`<div id="elsewhere"></div><hmi-hover-card
                    ><button slot="trigger" aria-details="elsewhere">Hover</button
                    ><p id="content">Card</p></hmi-hover-card
                >`,
            );
            expect(trigger(own).getAttribute('aria-details')).toBe('elsewhere');
            expect(details(trigger(own))?.map((n) => n.id)).toEqual([
                'elsewhere',
            ]);
            document.body.replaceChildren();
            const bare = await fixture(
                html`<hmi-hover-card><button slot="trigger">Hover</button>Bare text</hmi-hover-card>`,
            );
            expect(details(trigger(bare))).toBeNull();
        });

        it('takes it off a trigger that leaves the slot', async () => {
            const el = await fixture(BASIC);
            const old = trigger(el);
            const next = document.createElement('button');
            next.slot = 'trigger';
            next.textContent = 'Next';
            old.replaceWith(next);
            await wait(0);
            await el.updateComplete;
            expect(details(old)).toBeNull();
            expect(details(next)).toEqual([content(el)]);
        });
    });
});

describe('HoverCard (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        host.style.padding = '200px 300px';
        document.body.append(host);
        const root = createRoot(host);
        const changes: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    HoverCard,
                    {
                        side: 'right',
                        align: 'start',
                        openDelay: 0,
                        closeDelay: 0,
                        width: 280,
                        onOpenChange: (e) => changes.push(e.detail.open),
                    },
                    createElement(
                        'button',
                        { slot: 'trigger', id: 'rt', type: 'button' },
                        'Hover',
                    ),
                    createElement('p', null, 'Content'),
                ),
            );
        });
        const el = host.querySelector('hmi-hover-card') as HmiHoverCard;
        await el.updateComplete;
        expect(el.side).toBe('right');
        expect(el.align).toBe('start');
        expect(el.openDelay).toBe(0);
        expect(el.closeDelay).toBe(0);
        expect(el.width).toBe(280);
        await userEvent.hover(host.querySelector('#rt') as HTMLElement);
        expect(changes).toEqual([true]);
        expect(isShown(el)).toBe(true);
        await act(async () => root.unmount());
    });
});

describe('hmi-hover-card, its trigger scrolled out of view', () => {
    const SCROLLED = html`<div id="box" style="height: 120px; overflow: auto"><hmi-hover-card open-delay="0" close-delay="0">
            <button slot="trigger" style="display: block; width: 120px; height: 32px">Hover</button>
            <p id="content" style="margin: 0; width: 160px">Content <a id="link" href="#x">link</a></p>
        </hmi-hover-card><div style="height: 800px"></div></div>`;

    it('hides, still open, and shows again when the trigger is back', async () => {
        const el = await fixture(SCROLLED);
        const events = listen(el);
        el.open = true;
        await el.updateComplete;
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() =>
            expect(getComputedStyle(panel(el)).visibility).toBe('hidden'),
        );
        expect(el.open).toBe(true);
        box.scrollTop = 0;
        await vi.waitFor(() =>
            expect(getComputedStyle(panel(el)).visibility).toBe('visible'),
        );
        expect(events).toEqual([]);
    });

    it('closes as the user when focus is inside, giving it back without scrolling the trigger into view', async () => {
        const el = await fixture(SCROLLED);
        const events = listen(el);
        el.open = true;
        await el.updateComplete;
        (document.getElementById('link') as HTMLElement).focus();
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() => expect(el.open).toBe(false));
        await vi.waitFor(() => expect(active()).toBe(trigger(el)));
        expect(events.map((e) => e.detail.open)).toEqual([false]);
        expect(box.scrollTop).toBe(500);
    });
});
