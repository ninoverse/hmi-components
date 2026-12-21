import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import './popover.js';
import type { HmiMenu } from '../menu/menu.js';
import type { HmiPopover, PopoverOpenChangeDetail } from './popover.js';
import { Popover } from './popover.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        html`<div style="padding: 100px 200px">${template}</div>
            <div id="outside" style="position: absolute; left: 0; top: 700px; width: 60px; height: 40px"></div>
            <div style="height: 3000px"></div>`,
        host,
    );
    const el = host.querySelector('hmi-popover') as HmiPopover;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const panel = (el: HmiPopover) =>
    el.shadowRoot?.querySelector('.panel') as HTMLElement;
const trigger = (el: HmiPopover) =>
    el.querySelector('[slot="trigger"]') as HTMLElement;
const isShown = (el: HmiPopover) => panel(el).matches(':popover-open');
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const outside = () => document.getElementById('outside') as HTMLElement;

const listen = (el: HmiPopover) => {
    const events: CustomEvent<PopoverOpenChangeDetail>[] = [];
    el.addEventListener('hmi-open-change', (e) =>
        events.push(e as CustomEvent<PopoverOpenChangeDetail>),
    );
    return events;
};

const BASIC = html`<hmi-popover>
    <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>
    <p id="content" style="margin: 0">Content</p>
</hmi-popover>`;

// A viewport with room on every side of the trigger: the panel moves to stay
// on the screen, which the placement tests don't want.
beforeEach(async () => {
    await page.viewport(1000, 800);
});

afterEach(() => {
    document.body.replaceChildren();
    window.scrollTo(0, 0);
});

describe('hmi-popover', () => {
    it('registers', () => {
        expect(customElements.get('hmi-popover')).toBeDefined();
    });

    it('is closed by default, and shows its panel in the top layer from open', async () => {
        const el = await fixture(BASIC);
        expect(isShown(el)).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(isShown(el)).toBe(true);
        expect(panel(el).getAttribute('popover')).toBe('auto');
        el.open = false;
        await el.updateComplete;
        expect(isShown(el)).toBe(false);
        expect(el.hasAttribute('open')).toBe(false);
    });

    it('opens from the open attribute, and reflects open', async () => {
        const el = await fixture(
            html`<hmi-popover open><button slot="trigger">Open</button>x</hmi-popover>`,
        );
        expect(isShown(el)).toBe(true);
        expect(el.hasAttribute('open')).toBe(true);
    });

    it('exposes the trigger wrapper and the panel as base and panel', async () => {
        const el = await fixture(BASIC);
        expect(el.shadowRoot?.querySelector('[part="trigger"]')).not.toBeNull();
        expect(panel(el).getAttribute('part')).toBe('base panel');
    });

    it('paints the panel from the panel tokens', async () => {
        const el = await fixture(
            html`<hmi-popover
                open
                style="--panel-bg: rgb(1, 2, 3); --panel-border: rgb(4, 5, 6); --on-background: rgb(7, 8, 9)"
            ><button slot="trigger">Open</button>x</hmi-popover>`,
        );
        const style = getComputedStyle(panel(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.borderTopColor).toBe('rgb(4, 5, 6)');
        expect(style.color).toBe('rgb(7, 8, 9)');
    });

    it('opens under the trigger, from its start edge, with a gap of 6px', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        const t = trigger(el).getBoundingClientRect();
        const p = panel(el).getBoundingClientRect();
        expect(p.top).toBeCloseTo(t.bottom + 6, 1);
        expect(p.left).toBeCloseTo(t.left, 1);
    });

    it('ends at the trigger’s end edge with align="end"', async () => {
        const el = await fixture(
            html`<hmi-popover align="end" width="320" style="display: block; margin-left: 300px">
                <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>x
            </hmi-popover>`,
        );
        el.open = true;
        await el.updateComplete;
        const t = trigger(el).getBoundingClientRect();
        const p = panel(el).getBoundingClientRect();
        expect(p.right).toBeCloseTo(t.right, 1);
        expect(p.width).toBeGreaterThanOrEqual(320);
        el.align = 'start';
        await el.updateComplete;
        expect(panel(el).getBoundingClientRect().left).toBeCloseTo(t.left, 1);
    });

    it('is at least as wide as the trigger, and takes a minimum width from width', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).minWidth).toBe('120px');
        el.width = 300;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).minWidth).toBe('300px');
        el.width = '20em';
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).minWidth).toBe('320px');
        el.width = undefined;
        await el.updateComplete;
        expect(getComputedStyle(panel(el)).minWidth).toBe('120px');
        const attr = await fixture(
            html`<hmi-popover open width="250"><button slot="trigger">Open</button>x</hmi-popover>`,
        );
        expect(getComputedStyle(panel(attr)).minWidth).toBe('250px');
    });

    describe('holding a menu', () => {
        const menu = (width: number) =>
            fixture(
                html`<hmi-popover open>
                    <button slot="trigger" style="display: block; width: ${width}px; height: 32px">Open</button>
                    <hmi-menu label="File">
                        <hmi-menu-item>Rename</hmi-menu-item>
                        <hmi-menu-item>Move to “Quarterly planning notes for the design system, final, really final (2).md”</hmi-menu-item>
                    </hmi-menu>
                </hmi-popover>`,
            );

        it('grows no wider than 40 base units, a long item wrapping', async () => {
            const el = await menu(120);
            await frame();
            expect(panel(el).getBoundingClientRect().width).toBeCloseTo(320, 0);
        });

        it('is still as wide as a wider trigger', async () => {
            const el = await menu(400);
            await frame();
            expect(panel(el).getBoundingClientRect().width).toBeCloseTo(400, 0);
        });

        it('leaves other content to grow, up to the screen', async () => {
            const el = await fixture(
                html`<hmi-popover open>
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>
                    <p style="margin: 0; white-space: nowrap">Move to “Quarterly planning notes for the design system, final, really final (2).md”</p>
                </hmi-popover>`,
            );
            await frame();
            expect(panel(el).getBoundingClientRect().width).toBeGreaterThan(
                400,
            );
        });
    });

    it('does not let align="end" right-align the text: a browser maps align to text-align', async () => {
        const el = await fixture(
            html`<hmi-popover align="end" open>
                <button slot="trigger">Open</button>
                <p id="c">Content</p>
            </hmi-popover>`,
        );
        expect(getComputedStyle(panel(el)).textAlign).toBe('start');
        expect(
            getComputedStyle(el.querySelector('#c') as Element).textAlign,
        ).toBe('start');
        expect(getComputedStyle(trigger(el)).textAlign).not.toBe('end');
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

    it('stops following the trigger once closed', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        el.open = false;
        await el.updateComplete;
        const before = panel(el).style.top;
        window.scrollTo(0, 40);
        await frame();
        await frame();
        expect(panel(el).style.top).toBe(before);
    });

    it('gives the trigger aria-expanded, and no aria-haspopup: a menu or dialog trigger says so itself', async () => {
        const el = await fixture(BASIC);
        expect(trigger(el).getAttribute('aria-expanded')).toBe('false');
        expect(trigger(el).hasAttribute('aria-haspopup')).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
        const menu = await fixture(
            html`<hmi-popover><button slot="trigger" aria-haspopup="menu">Open</button>x</hmi-popover>`,
        );
        expect(trigger(menu).getAttribute('aria-haspopup')).toBe('menu');
    });

    it('lets go of a replaced trigger: its aria-expanded goes, and the panel follows the new one', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        const old = trigger(el);
        const next = document.createElement('button');
        next.slot = 'trigger';
        next.textContent = 'New';
        next.style.cssText =
            'display: block; width: 80px; height: 32px; margin-top: 60px';
        old.replaceWith(next);
        await frame();
        await frame();
        expect(old.hasAttribute('aria-expanded')).toBe(false);
        expect(next.getAttribute('aria-expanded')).toBe('true');
        expect(panel(el).getBoundingClientRect().top).toBeCloseTo(
            next.getBoundingClientRect().bottom + 6,
            1,
        );
    });

    it('opens on a press on the trigger, and tells the consumer', async () => {
        const el = await fixture(BASIC);
        const events = listen(el);
        await userEvent.click(trigger(el));
        expect(el.open).toBe(true);
        expect(isShown(el)).toBe(true);
        expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
        expect(events[0]?.bubbles).toBe(true);
        expect(events[0]?.composed).toBe(true);
        expect(events[0]?.cancelable).toBe(false);
    });

    it('closes on a second press on the trigger, once: it does not reopen', async () => {
        const el = await fixture(BASIC);
        await userEvent.click(trigger(el));
        const events = listen(el);
        await userEvent.click(trigger(el));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(el.open).toBe(false);
        expect(isShown(el)).toBe(false);
        expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
    });

    it('opens and closes from the keyboard on the trigger', async () => {
        const el = await fixture(BASIC);
        const events = listen(el);
        trigger(el).focus();
        await userEvent.keyboard('{Enter}');
        expect(el.open).toBe(true);
        await userEvent.keyboard('{Enter}');
        expect(el.open).toBe(false);
        expect(events.map((e) => e.detail.open)).toEqual([true, false]);
    });

    it('closes on Escape, and tells the consumer', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        const events = listen(el);
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.open).toBe(false);
        expect(isShown(el)).toBe(false);
        expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
    });

    it('closes on a click outside, and stays open on a click inside the panel', async () => {
        const el = await fixture(BASIC);
        el.open = true;
        await el.updateComplete;
        const events = listen(el);
        await userEvent.click(el.querySelector('#content') as HTMLElement);
        expect(el.open).toBe(true);
        expect(events).toHaveLength(0);
        await userEvent.click(outside());
        await el.updateComplete;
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
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(events).toHaveLength(0);
    });

    it('closes when another popover opens, and tells the consumer', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-popover id="one"><button slot="trigger" id="t1">One</button>1</hmi-popover>
                <hmi-popover id="two"><button slot="trigger" id="t2">Two</button>2</hmi-popover>`,
            host,
        );
        const one = host.querySelector('#one') as HmiPopover;
        const two = host.querySelector('#two') as HmiPopover;
        await Promise.all([one.updateComplete, two.updateComplete]);
        await userEvent.click(host.querySelector('#t1') as HTMLElement);
        const events = listen(one);
        await userEvent.click(host.querySelector('#t2') as HTMLElement);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(two.open).toBe(true);
        expect(one.open).toBe(false);
        expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
    });

    it('shows its panel again when taken out of the document and put back while open', async () => {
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

    it('scales in from the trigger and out again, staying in the top layer while it leaves', async () => {
        const el = await fixture(
            html`<hmi-popover style="--duration-short-2: 100ms; --duration-short-4: 200ms; --easing-standard-accelerate: ease-in; --easing-spring: ease">
                <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>Content
            </hmi-popover>`,
        );
        const style = getComputedStyle(panel(el));
        expect(style.transitionProperty).toContain('overlay');
        expect(style.transitionProperty).toContain('display');
        el.open = true;
        await el.updateComplete;
        await frame();
        // It grows from the middle of the trigger, at the panel's top edge.
        expect(panel(el).style.getPropertyValue('--_origin')).toBe('60px top');
    });

    describe('focus', () => {
        const FORM = html`<hmi-popover>
            <button slot="trigger" id="t">Filters</button>
            <input id="field" />
            <button id="apply">Apply</button>
        </hmi-popover>
        <button id="after">After</button>`;

        it('goes back to the trigger when Escape closes the panel with focus inside it', async () => {
            const el = await fixture(FORM);
            await userEvent.click(trigger(el));
            (el.querySelector('#field') as HTMLElement).focus();
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(trigger(el));
        });

        it('goes back to the trigger when the page closes the panel with focus inside it', async () => {
            const el = await fixture(FORM);
            el.open = true;
            await el.updateComplete;
            (el.querySelector('#apply') as HTMLElement).focus();
            el.open = false;
            await el.updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(document.activeElement).toBe(trigger(el));
        });

        it('stays where it went when the panel closes with focus outside it', async () => {
            const el = await fixture(FORM);
            await userEvent.click(trigger(el));
            const after = el.ownerDocument.getElementById(
                'after',
            ) as HTMLElement;
            await userEvent.click(after);
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(after);
        });

        it('goes to an element with autofocus in the panel on open, a custom one too, and is not taken back by a popover that closes', async () => {
            const el = await fixture(html`<hmi-popover>
                <button slot="trigger">Open</button>
                <input id="first" /><input id="auto" autofocus />
            </hmi-popover>`);
            await userEvent.click(trigger(el));
            expect(document.activeElement?.id).toBe('auto');
            await import('../input/input.js');
            const custom = await fixture(html`<hmi-popover>
                <button slot="trigger">Open</button>
                <hmi-input label="Name" autofocus></hmi-input>
            </hmi-popover>`);
            custom.open = true;
            await custom.updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(document.activeElement?.tagName).toBe('HMI-INPUT');
        });

        it('closes the panel when it leaves the trigger and the panel, and tells the consumer', async () => {
            const el = await fixture(FORM);
            trigger(el).focus();
            await userEvent.keyboard('{Enter}');
            const events = listen(el);
            await userEvent.tab();
            await userEvent.tab();
            expect(el.open).toBe(true);
            await userEvent.tab();
            await el.updateComplete;
            expect(document.activeElement?.id).toBe('after');
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail)).toEqual([{ open: false }]);
        });

        it('keeps the panel open when it moves into a popover inside it', async () => {
            const el = await fixture(html`<hmi-popover id="outer">
                <button slot="trigger">Outer</button>
                <hmi-popover id="inner"><button slot="trigger" id="it">Inner</button><input id="deep" /></hmi-popover>
            </hmi-popover>`);
            await userEvent.click(trigger(el));
            await userEvent.click(el.querySelector('#it') as HTMLElement);
            (el.querySelector('#deep') as HTMLElement).focus();
            await el.updateComplete;
            expect(el.open).toBe(true);
            expect((el.querySelector('#inner') as HmiPopover).open).toBe(true);
        });
    });

    describe('holding a menu', () => {
        const MENU = html`<hmi-popover>
            <button slot="trigger" aria-haspopup="menu">Actions</button>
            <hmi-menu label="Actions">
                <hmi-menu-item value="new">New</hmi-menu-item>
                <hmi-menu-item value="open">Open</hmi-menu-item>
                <hmi-menu-item value="save">Save</hmi-menu-item>
            </hmi-menu>
        </hmi-popover>`;
        const items = (el: HmiPopover) =>
            Array.from(el.querySelectorAll('hmi-menu-item'));
        const settle = async (el: HmiPopover) => {
            await el.updateComplete;
            await el.querySelector<HmiMenu>('hmi-menu')?.updateComplete;
            await frame();
        };

        it('opens on Enter or Space with focus on the first item', async () => {
            for (const key of ['{Enter}', ' ']) {
                const el = await fixture(MENU);
                trigger(el).focus();
                await userEvent.keyboard(key);
                await settle(el);
                expect(el.open).toBe(true);
                expect(document.activeElement).toBe(items(el)[0]);
                document.body.replaceChildren();
            }
        });

        it('opens on ArrowDown on the first item and on ArrowUp on the last, and moves into an open menu', async () => {
            const el = await fixture(MENU);
            const events = listen(el);
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.open).toBe(true);
            expect(events.map((e) => e.detail.open)).toEqual([true]);
            expect(document.activeElement).toBe(items(el)[0]);
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(document.activeElement).toBe(trigger(el));
            await userEvent.keyboard('{ArrowUp}');
            await settle(el);
            expect(document.activeElement).toBe(items(el)[2]);
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(document.activeElement).toBe(items(el)[0]);
        });

        it('leaves focus on the trigger when a pointer opens it', async () => {
            const el = await fixture(MENU);
            await userEvent.click(trigger(el));
            await settle(el);
            expect(el.open).toBe(true);
            expect(document.activeElement).toBe(trigger(el));
        });

        it('closes when an item is chosen, tells the consumer, and gives focus back to the trigger', async () => {
            const el = await fixture(MENU);
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            const events = listen(el);
            await userEvent.keyboard('{ArrowDown}');
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(events.map((e) => e.detail.open)).toEqual([false]);
            expect(document.activeElement).toBe(trigger(el));
            await userEvent.click(trigger(el));
            await settle(el);
            await userEvent.click(items(el)[2] as HTMLElement);
            await settle(el);
            expect(el.open).toBe(false);
        });

        it('stays open for an hmi-action that does not come from a menu', async () => {
            const el = await fixture(html`<hmi-popover open>
                <button slot="trigger">Open</button>
                <button id="act">Act</button>
            </hmi-popover>`);
            const button = el.querySelector('#act') as HTMLElement;
            button.addEventListener('click', () =>
                button.dispatchEvent(
                    new CustomEvent('hmi-action', {
                        detail: { value: 'x' },
                        bubbles: true,
                        composed: true,
                    }),
                ),
            );
            await userEvent.click(button);
            await el.updateComplete;
            expect(el.open).toBe(true);
        });

        it('leaves the keys of a trigger without a menu alone', async () => {
            const el = await fixture(BASIC);
            trigger(el).focus();
            await userEvent.keyboard('{ArrowDown}');
            await el.updateComplete;
            expect(el.open).toBe(false);
        });
    });

    describe('on the screen', () => {
        const at = (style: string, content = 'Content', attrs = '') => {
            const host = document.createElement('div');
            document.body.append(host);
            host.innerHTML = `<div style="position: fixed; ${style}"><hmi-popover ${attrs}><button slot="trigger" style="display: block; width: 100px; height: 32px">Open</button>${content}</hmi-popover></div>`;
            const el = host.querySelector('hmi-popover') as HmiPopover;
            return el.updateComplete.then(async () => {
                el.open = true;
                await el.updateComplete;
                return el;
            });
        };
        const view = () => ({
            width: document.documentElement.clientWidth,
            height: document.documentElement.clientHeight,
        });

        it('slides in from the right edge of the screen, 8px from it', async () => {
            const el = await at(
                'right: 4px; top: 100px',
                'Content',
                'width="320"',
            );
            const p = panel(el).getBoundingClientRect();
            expect(p.right).toBeCloseTo(view().width - 8, 1);
            expect(p.top).toBeCloseTo(
                trigger(el).getBoundingClientRect().bottom + 6,
                1,
            );
        });

        it('opens above the trigger at the bottom of the screen, and grows from there', async () => {
            const el = await at(
                'left: 100px; bottom: 4px',
                '<div style="height: 120px">Content</div>',
            );
            const t = trigger(el).getBoundingClientRect();
            const p = panel(el).getBoundingClientRect();
            expect(p.bottom).toBeCloseTo(t.top - 6, 1);
            expect(panel(el).dataset.side).toBe('top');
            expect(panel(el).style.getPropertyValue('--_origin')).toMatch(
                / bottom$/,
            );
        });

        it('takes the height it has room for, and scrolls inside', async () => {
            const lines = Array.from(
                { length: 80 },
                (_, i) => `<div>Line ${i}</div>`,
            ).join('');
            const el = await at('left: 100px; top: 100px', lines);
            const p = panel(el).getBoundingClientRect();
            expect(p.bottom).toBeLessThanOrEqual(view().height - 8 + 0.5);
            expect(panel(el).scrollHeight).toBeGreaterThan(
                panel(el).clientHeight,
            );
        });

        it('lines up with the trigger’s start edge in right-to-left text, and its end edge with end', async () => {
            const start = await at(
                'left: 400px; top: 100px',
                'Content',
                'dir="rtl" width="240"',
            );
            expect(panel(start).getBoundingClientRect().right).toBeCloseTo(
                trigger(start).getBoundingClientRect().right,
                1,
            );
            const end = await at(
                'left: 400px; top: 300px',
                'Content',
                'dir="rtl" align="end" width="240"',
            );
            expect(panel(end).getBoundingClientRect().left).toBeCloseTo(
                trigger(end).getBoundingClientRect().left,
                1,
            );
        });

        it('stays against the trigger under CSS zoom', async () => {
            document.body.style.zoom = '2';
            try {
                const el = await at('left: 50px; top: 50px');
                const t = trigger(el).getBoundingClientRect();
                const p = panel(el).getBoundingClientRect();
                expect(p.left).toBeCloseTo(t.left, 0);
                expect(p.top).toBeCloseTo(t.bottom + 12, 0);
            } finally {
                document.body.style.zoom = '';
            }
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

        it('opens and closes on the trigger without showing a popover', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                const events = listen(el);
                trigger(el).click();
                await el.updateComplete;
                expect(el.open).toBe(true);
                expect(isShown(el)).toBe(false);
                // It is placed anyway.
                expect(panel(el).style.top).not.toBe('');
                trigger(el).click();
                await el.updateComplete;
                expect(el.open).toBe(false);
                expect(events.map((e) => e.detail.open)).toEqual([true, false]);
            });
        });

        it('closes itself on an outside press and on Escape, and not on a press inside', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                el.open = true;
                await el.updateComplete;
                const events = listen(el);
                trigger(el).dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                el.querySelector('#content')?.dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                expect(el.open).toBe(true);
                outside().dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                await el.updateComplete;
                expect(el.open).toBe(false);
                el.open = true;
                await el.updateComplete;
                document.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape' }),
                );
                await el.updateComplete;
                expect(el.open).toBe(false);
                expect(events.map((e) => e.detail.open)).toEqual([
                    false,
                    false,
                ]);
            });
        });

        it('stops listening for dismissal once closed', async () => {
            await withoutPopoverApi(async () => {
                const el = await fixture(BASIC);
                el.open = true;
                await el.updateComplete;
                el.open = false;
                await el.updateComplete;
                const events = listen(el);
                outside().dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        composed: true,
                    }),
                );
                expect(events).toHaveLength(0);
            });
        });
    });
});

describe('Popover (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const changes: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Popover,
                    {
                        align: 'end',
                        width: 320,
                        onOpenChange: (e) => changes.push(e.detail.open),
                    },
                    createElement(
                        'button',
                        { slot: 'trigger', id: 'rt', type: 'button' },
                        'Open',
                    ),
                    createElement('p', null, 'Content'),
                ),
            );
        });
        const el = host.querySelector('hmi-popover') as HmiPopover;
        await el.updateComplete;
        expect(el.align).toBe('end');
        expect(el.width).toBe(320);
        await userEvent.click(host.querySelector('#rt') as HTMLElement);
        expect(changes).toEqual([true]);
        expect(isShown(el)).toBe(true);
        await act(async () => root.unmount());
    });
});

describe('hmi-popover, its trigger scrolled out of view', () => {
    it('closes as the user, and gives focus back without scrolling the trigger into view', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<div id="box" style="height: 120px; overflow: auto"><hmi-popover>
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>
                    <button id="inside" autofocus>Inside</button>
                </hmi-popover><div style="height: 800px"></div></div>`,
            host,
        );
        const el = host.querySelector('hmi-popover') as HmiPopover;
        await el.updateComplete;
        const events = listen(el);
        await userEvent.click(trigger(el));
        await el.updateComplete;
        expect(document.activeElement?.id).toBe('inside');
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() => expect(el.open).toBe(false));
        await vi.waitFor(() => expect(isShown(el)).toBe(false));
        expect(events.map((e) => e.detail.open)).toEqual([true, false]);
        expect(document.activeElement).toBe(trigger(el));
        expect(box.scrollTop).toBe(500);
    });

    it('stays open while a part of the trigger shows', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<div id="box" style="height: 120px; overflow: auto"><hmi-popover>
                    <button slot="trigger" style="display: block; width: 120px; height: 32px">Open</button>
                    Content
                </hmi-popover><div style="height: 800px"></div></div>`,
            host,
        );
        const el = host.querySelector('hmi-popover') as HmiPopover;
        await el.updateComplete;
        await userEvent.click(trigger(el));
        (document.getElementById('box') as HTMLElement).scrollTop = 20;
        await frame();
        await frame();
        await frame();
        expect(el.open).toBe(true);
        expect(isShown(el)).toBe(true);
    });
});
