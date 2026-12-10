import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../card/card.js';
import type { HmiStepperItem } from '../stepper-item/stepper-item.js';
import { StepperItem } from '../stepper-item/stepper-item.react.js';
import './stepper.js';
import type { HmiStepper, StepperChangeDetail } from './stepper.js';
import { Stepper } from './stepper.react.js';

const steps = html`<hmi-stepper-item value="cart"
        >Cart<span slot="description">Review items</span></hmi-stepper-item
    ><hmi-stepper-item value="address">Address</hmi-stepper-item
    ><hmi-stepper-item value="pay">Payment</hmi-stepper-item
    ><hmi-stepper-item value="done">Done</hmi-stepper-item>`;

const settle = () =>
    new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function fixture(template: ReturnType<typeof html>, width = 900) {
    const host = document.createElement('div');
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-stepper') as HmiStepper;
    await el.updateComplete;
    await settle();
    await el.updateComplete;
    for (const item of items(el)) await item.updateComplete;
    return el;
}

const items = (el: HmiStepper) =>
    Array.from(el.querySelectorAll('hmi-stepper-item'));

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const statuses = (el: HmiStepper) => items(el).map((i) => i.status);

/** Each step as its status, with `*` for one the user can choose. */
const map = (el: HmiStepper) =>
    items(el)
        .map((i) => i.status[0] + (i.choosable ? '*' : ''))
        .join(' ');

const control = (item: HmiStepperItem) => part(item, 'control');

async function choose(el: HmiStepper, index: number) {
    control(items(el)[index] as HmiStepperItem).click();
    await el.updateComplete;
    for (const item of items(el)) await item.updateComplete;
}

/** The element with focus, through shadow roots. */
function focused(): Element | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
}

function onChange(el: HmiStepper) {
    const seen: string[] = [];
    el.addEventListener('hmi-change', (e) =>
        seen.push((e as CustomEvent<StepperChangeDetail>).detail.value),
    );
    return seen;
}

/* The theme's tokens, which the ink card's colours resolve from. */
const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;

beforeAll(async () => {
    document.head.append(theme);
    await page.viewport(1000, 800);
});

afterAll(async () => {
    theme.remove();
    await page.viewport(414, 896);
});

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-stepper', () => {
    it('registers', () => {
        expect(customElements.get('hmi-stepper')).toBeDefined();
    });

    it('renders a named list of its steps, numbered in order', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        const base = part(el, 'base');
        expect(base.getAttribute('role')).toBe('list');
        expect(base.getAttribute('aria-label')).toBe('Progress steps');
        expect(items(el).map((i) => i.position)).toEqual([1, 2, 3, 4]);
        expect(
            items(el).map((i) => part(i, 'indicator').textContent?.trim()),
        ).toEqual(['', '2', '3', '4']);
        const box = base.getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('names the list from label', async () => {
        const el = await fixture(
            html`<hmi-stepper label="Checkout">${steps}</hmi-stepper>`,
        );
        expect(part(el, 'base').getAttribute('aria-label')).toBe('Checkout');
    });

    it('marks steps before current completed, the current active, the rest upcoming', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        expect(statuses(el)).toEqual([
            'completed',
            'completed',
            'active',
            'upcoming',
        ]);
        expect(
            items(el).map((i) => control(i).getAttribute('aria-current')),
        ).toEqual([null, null, 'step', null]);
        expect(items(el).map((i) => i.matches(':state(active)'))).toEqual([
            false,
            false,
            true,
            false,
        ]);
    });

    it('matches a step without value by its text', async () => {
        const el = await fixture(
            html`<hmi-stepper current="Two"
                ><hmi-stepper-item>One</hmi-stepper-item
                ><hmi-stepper-item>Two</hmi-stepper-item></hmi-stepper
            >`,
        );
        expect(statuses(el)).toEqual(['completed', 'active']);
    });

    it('treats every step as upcoming when current matches none', async () => {
        const el = await fixture(html`<hmi-stepper>${steps}</hmi-stepper>`);
        expect(map(el)).toBe('u u u u');
    });

    it('fills the line up to the active step, not past it', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        expect(items(el).map((i) => i.line)).toEqual([
            'filled',
            'empty',
            'empty',
            '',
        ]);
        expect(part(items(el)[3] as HmiStepperItem, 'connector')).toBeNull();
    });

    it('marks every step completed and none current when complete', async () => {
        const el = await fixture(
            html`<hmi-stepper complete current="address">${steps}</hmi-stepper>`,
        );
        expect(map(el)).toBe('c c c c');
        expect(items(el).map((i) => i.line)).toEqual([
            'filled',
            'filled',
            'filled',
            '',
        ]);
        expect(el.hasAttribute('complete')).toBe(true);
    });

    it('reads each status in words after the title, from its labels', async () => {
        const el = await fixture(
            html`<hmi-stepper
                current="address"
                completed-label="Done"
                upcoming-label="To do"
                >${steps}</hmi-stepper
            >`,
        );
        const words = items(el).map((i) =>
            part(i, 'label')
                .querySelector('.visually-hidden')
                ?.textContent?.trim(),
        );
        expect(words).toEqual([', Done', undefined, ', To do', ', To do']);
        el.completedLabel = 'Finished';
        await el.updateComplete;
        await (items(el)[0] as HmiStepperItem).updateComplete;
        expect(
            part(items(el)[0] as HmiStepperItem, 'label').textContent,
        ).toContain('Finished');
    });

    it('sets the gap between vertical steps from spacing', async () => {
        const el = await fixture(
            html`<hmi-stepper orientation="vertical" spacing="30px"
                >${steps}</hmi-stepper
            >`,
        );
        const all = items(el);
        expect(getComputedStyle(all[0] as Element).paddingBottom).toBe('30px');
        expect(getComputedStyle(all[3] as Element).paddingBottom).toBe('0px');
    });

    it('also takes the gap from a --stepper-item-gap set on the host', async () => {
        const el = await fixture(
            html`<hmi-stepper
                style="--stepper-item-gap: 40px"
                orientation="vertical"
                >${steps}</hmi-stepper
            >`,
        );
        expect(getComputedStyle(items(el)[0] as Element).paddingBottom).toBe(
            '40px',
        );
    });

    it('defaults to horizontal and takes vertical, reflected', async () => {
        const el = await fixture(html`<hmi-stepper>${steps}</hmi-stepper>`);
        expect(el.getAttribute('orientation')).toBe('horizontal');
        const base = part(el, 'base');
        expect(getComputedStyle(base).flexDirection).toBe('row');
        el.orientation = 'vertical';
        await el.updateComplete;
        expect(getComputedStyle(base).flexDirection).toBe('column');
        expect(items(el).every((i) => i.matches(':state(vertical)'))).toBe(
            true,
        );
    });

    it('marks a step added later', async () => {
        const el = await fixture(
            html`<hmi-stepper current="extra">${steps}</hmi-stepper>`,
        );
        const extra = document.createElement('hmi-stepper-item');
        extra.value = 'extra';
        extra.textContent = 'Extra';
        el.append(extra);
        await settle();
        await extra.updateComplete;
        expect(extra.status).toBe('active');
        expect(extra.position).toBe(5);
        expect((items(el)[3] as HmiStepperItem).line).toBe('filled');
    });
});

describe('hmi-stepper choices', () => {
    it('makes only the steps up to the furthest reached choosable', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        expect(map(el)).toBe('c* c* a u');
        expect(items(el).map((i) => control(i).localName)).toEqual([
            'button',
            'button',
            'span',
            'span',
        ]);
    });

    it('owns current: a choice sets it, then fires a cancelable hmi-change that leaves the shadow root', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        let event: CustomEvent<StepperChangeDetail> | undefined;
        let currentDuring: string | undefined;
        document.addEventListener(
            'hmi-change',
            (e) => {
                event = e as CustomEvent<StepperChangeDetail>;
                currentDuring = el.current;
            },
            { once: true },
        );
        await choose(el, 0);
        expect(event?.detail).toEqual({ value: 'cart' });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(currentDuring).toBe('cart');
    });

    it('keeps the steps ahead when the user goes back, and lets them go forward again', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        expect(el.reached).toBe('pay');
        await choose(el, 0);
        expect(el.current).toBe('cart');
        expect(el.reached).toBe('pay');
        expect(map(el)).toBe('a c* u* u');
        expect(items(el).map((i) => i.line)).toEqual([
            'filled',
            'filled',
            'empty',
            '',
        ]);
        await choose(el, 2);
        expect(el.current).toBe('pay');
        expect(map(el)).toBe('c* c* a u');
    });

    it('moves reached forward with current, and back only when the page sets it', async () => {
        const el = await fixture(
            html`<hmi-stepper current="cart">${steps}</hmi-stepper>`,
        );
        el.current = 'pay';
        await el.updateComplete;
        expect(el.reached).toBe('pay');
        el.current = 'address';
        await el.updateComplete;
        expect(el.reached).toBe('pay');
        el.reached = 'address';
        await el.updateComplete;
        expect(map(el)).toBe('c* a u u');
    });

    it('keeps the old step when a listener cancels, or the one a listener sets', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        const cancel = (e: Event) => e.preventDefault();
        el.addEventListener('hmi-change', cancel);
        await choose(el, 0);
        expect(el.current).toBe('pay');
        el.removeEventListener('hmi-change', cancel);
        el.addEventListener('hmi-change', () => {
            el.current = 'pay';
        });
        await choose(el, 1);
        expect(el.current).toBe('pay');
    });

    it('fires nothing from the active or an upcoming step, or from code', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        const seen = onChange(el);
        control(items(el)[1] as HmiStepperItem).click();
        control(items(el)[2] as HmiStepperItem).click();
        el.current = 'pay';
        await el.updateComplete;
        expect(seen).toEqual([]);
    });

    it('makes every step text when readonly or complete', async () => {
        const el = await fixture(
            html`<hmi-stepper readonly current="pay">${steps}</hmi-stepper>`,
        );
        expect(map(el)).toBe('c c a u');
        expect(el.hasAttribute('readonly')).toBe(true);
        el.readonly = false;
        el.complete = true;
        await el.updateComplete;
        expect(map(el)).toBe('c c c c');
        expect(items(el).every((i) => control(i).localName === 'span')).toBe(
            true,
        );
    });

    it('moves focus to the step it makes current, as a keyboard choice drops it otherwise', async () => {
        const el = await fixture(
            html`<button>before</button
                ><hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        const address = items(el)[1] as HmiStepperItem;
        control(address).focus();
        await choose(el, 1);
        await address.updateComplete;
        expect(focused()).toBe(control(address));
        expect(control(address).getAttribute('tabindex')).toBe('-1');
    });

    it('leaves focus where a listener moved it', async () => {
        const el = await fixture(
            html`<button id="away">away</button
                ><hmi-stepper current="pay">${steps}</hmi-stepper>`,
        );
        const away = document.getElementById('away') as HTMLButtonElement;
        el.addEventListener('hmi-change', () => away.focus());
        control(items(el)[0] as HmiStepperItem).focus();
        await choose(el, 0);
        expect(focused()).toBe(away);
    });
});

describe('hmi-stepper links', () => {
    const linked = html`<hmi-stepper-item value="cart" href="#cart">Cart</hmi-stepper-item
        ><hmi-stepper-item value="pay" href="#pay">Payment</hmi-stepper-item
        ><hmi-stepper-item value="done" href="#done">Done</hmi-stepper-item>`;

    it('makes a choosable step with href a link that fires hmi-nav, and leaves current to the page', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${linked}</hmi-stepper>`,
        );
        const [cart, pay, done] = items(el) as HmiStepperItem[];
        expect(control(cart as HmiStepperItem).localName).toBe('a');
        expect(control(cart as HmiStepperItem).getAttribute('href')).toBe(
            '#cart',
        );
        expect(control(pay as HmiStepperItem).localName).toBe('span');
        expect(control(done as HmiStepperItem).localName).toBe('span');
        const seen = onChange(el);
        let nav: CustomEvent | undefined;
        el.addEventListener('hmi-nav', (e) => {
            nav = e as CustomEvent;
            e.preventDefault();
        });
        const event = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            composed: true,
        });
        control(cart as HmiStepperItem).dispatchEvent(event);
        expect(nav?.detail).toEqual({ value: 'cart', href: '#cart' });
        expect(nav?.cancelable).toBe(true);
        expect(event.defaultPrevented).toBe(true);
        expect(seen).toEqual([]);
        expect(el.current).toBe('pay');
    });

    it('fires nothing on a modified click, so the browser opens a new tab', async () => {
        const el = await fixture(
            html`<hmi-stepper current="pay">${linked}</hmi-stepper>`,
        );
        let navs = 0;
        el.addEventListener('hmi-nav', () => navs++);
        const event = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            composed: true,
            ctrlKey: true,
        });
        control(items(el)[0] as HmiStepperItem).dispatchEvent(event);
        expect(navs).toBe(0);
        expect(event.defaultPrevented).toBe(false);
    });
});

describe('hmi-stepper layout', () => {
    afterAll(async () => {
        await page.viewport(1000, 800);
    });

    const seven = html`<hmi-stepper current="s4"
        >${[
            'Account details',
            'Shipping address',
            'Delivery options',
            'Payment method',
            'Gift wrapping',
            'Order review',
            'Confirmation',
        ].map(
            (label, i) =>
                html`<hmi-stepper-item value=${`s${i + 1}`}
                    >${label}</hmi-stepper-item
                >`,
        )}</hmi-stepper
    >`;

    it('stays horizontal while its titles fit, whatever the viewport', async () => {
        await page.viewport(400, 800);
        const el = await fixture(
            html`<hmi-stepper current="pay"
                ><hmi-stepper-item value="cart">Cart</hmi-stepper-item
                ><hmi-stepper-item value="pay">Pay</hmi-stepper-item
                ><hmi-stepper-item value="done">Done</hmi-stepper-item></hmi-stepper
            >`,
            360,
        );
        expect(getComputedStyle(part(el, 'base')).flexDirection).toBe('row');
        await page.viewport(1000, 800);
    });

    it('folds to the vertical layout when a title is wider than its column', async () => {
        const el = await fixture(seven, 400);
        expect(getComputedStyle(part(el, 'base')).flexDirection).toBe('column');
        expect(items(el).every((i) => i.matches(':state(vertical)'))).toBe(
            true,
        );
        expect(el.orientation).toBe('horizontal');
    });

    it('unfolds when it widens, and folds again when it narrows', async () => {
        const el = await fixture(seven, 400);
        const column = el.parentElement as HTMLElement;
        column.style.width = '1200px';
        await settle();
        await settle();
        expect(getComputedStyle(part(el, 'base')).flexDirection).toBe('row');
        column.style.width = '400px';
        await settle();
        await settle();
        expect(getComputedStyle(part(el, 'base')).flexDirection).toBe('column');
    });

    it('wraps long text instead of running out of a narrow vertical stepper', async () => {
        const el = await fixture(
            html`<hmi-stepper orientation="vertical" current="b"
                ><hmi-stepper-item value="a"
                    >Create the project<span slot="description"
                        >Name it, choose a template and invite the people who will work on it with you.</span
                    ></hmi-stepper-item
                ><hmi-stepper-item value="b"
                    >Supercalifragilisticexpialidocious</hmi-stepper-item
                ></hmi-stepper
            >`,
            200,
        );
        const right = (el.parentElement as HTMLElement).getBoundingClientRect()
            .right;
        for (const item of items(el))
            for (const name of ['label', 'description']) {
                const box = part(item, name).getBoundingClientRect();
                expect(box.right).toBeLessThanOrEqual(right + 0.5);
            }
    });

    it('keeps the horizontal columns clear of each other', async () => {
        const el = await fixture(seven, 1000);
        expect(getComputedStyle(part(el, 'base')).flexDirection).toBe('row');
        const boxes = items(el).map((i) =>
            part(i, 'label').getBoundingClientRect(),
        );
        for (let i = 1; i < boxes.length; i++)
            expect(
                (boxes[i] as DOMRect).left - (boxes[i - 1] as DOMRect).right,
            ).toBeGreaterThanOrEqual(12);
    });

    for (const orientation of ['horizontal', 'vertical'] as const)
        it(`runs each ${orientation} line from its indicator to the next one, in right to left too`, async () => {
            for (const dir of ['ltr', 'rtl']) {
                const el = await fixture(
                    html`<div dir=${dir}>
                        <hmi-stepper orientation=${orientation} current="pay"
                            >${steps}</hmi-stepper
                        >
                    </div>`,
                    600,
                );
                const all = items(el) as HmiStepperItem[];
                for (let i = 0; i < all.length - 1; i++) {
                    const line = part(
                        all[i] as HmiStepperItem,
                        'connector',
                    ).getBoundingClientRect();
                    const from = part(
                        all[i] as HmiStepperItem,
                        'indicator',
                    ).getBoundingClientRect();
                    const to = part(
                        all[i + 1] as HmiStepperItem,
                        'indicator',
                    ).getBoundingClientRect();
                    const where = `${dir} ${orientation} line ${i}`;
                    if (orientation === 'horizontal') {
                        const [a, b] =
                            dir === 'rtl'
                                ? [from.left, to.right]
                                : [from.right, to.left];
                        expect(
                            Math.abs(line.left - Math.min(a, b)),
                            where,
                        ).toBeLessThanOrEqual(1);
                        expect(
                            Math.abs(line.right - Math.max(a, b)),
                            where,
                        ).toBeLessThanOrEqual(1);
                    } else {
                        const middle = (from.left + from.right) / 2;
                        expect(
                            Math.abs((line.left + line.right) / 2 - middle),
                            where,
                        ).toBeLessThanOrEqual(1);
                        expect(
                            Math.abs(line.top - from.bottom),
                            where,
                        ).toBeLessThanOrEqual(1);
                        expect(
                            Math.abs(line.bottom - to.top),
                            where,
                        ).toBeLessThanOrEqual(1);
                    }
                }
                document.body.replaceChildren();
            }
        });

    it('puts a vertical title on the start side in right to left', async () => {
        const el = await fixture(
            html`<div dir="rtl">
                <hmi-stepper orientation="vertical" current="pay"
                    >${steps}</hmi-stepper
                >
            </div>`,
            300,
        );
        const item = items(el)[0] as HmiStepperItem;
        const indicator = part(item, 'indicator').getBoundingClientRect();
        const label = part(item, 'label').getBoundingClientRect();
        expect(indicator.left).toBeGreaterThan(label.right);
        expect(getComputedStyle(part(item, 'label')).textAlign).toBe('start');
    });
});

describe('Stepper (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        host.style.width = '900px';
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[] = [];
        const navs: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Stepper,
                    {
                        current: 'pay',
                        orientation: 'vertical',
                        onChange: (e) => seen.push(e.detail.value),
                        onNav: (e) => {
                            e.preventDefault();
                            navs.push(e.detail.value);
                        },
                    },
                    createElement(StepperItem, { value: 'cart' }, 'Cart'),
                    createElement(
                        StepperItem,
                        { value: 'address', href: '#address' },
                        'Address',
                    ),
                    createElement(StepperItem, { value: 'pay' }, 'Payment'),
                ),
            );
        });
        const el = host.querySelector('hmi-stepper') as HmiStepper;
        await el.updateComplete;
        await settle();
        for (const item of items(el)) await item.updateComplete;
        expect(el.current).toBe('pay');
        expect(el.getAttribute('orientation')).toBe('vertical');
        expect(statuses(el)).toEqual(['completed', 'completed', 'active']);
        control(items(el)[0] as HmiStepperItem).click();
        expect(seen).toEqual(['cart']);
        await el.updateComplete;
        for (const item of items(el)) await item.updateComplete;
        control(items(el)[1] as HmiStepperItem).click();
        expect(navs).toEqual(['address']);
        await act(async () => root.unmount());
    });
});

describe('hmi-stepper in a card', () => {
    it('reads the panel tokens in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-stepper current="address">${steps}</hmi-stepper></hmi-card
            >`,
        );
        const card = el.closest('hmi-card') as HTMLElement;
        const surface = part(card, 'panel') ?? part(card, 'base');
        const resolve = (token: string) => {
            const probe = document.createElement('span');
            card.append(probe);
            probe.style.color = getComputedStyle(surface)
                .getPropertyValue(token)
                .trim();
            const color = getComputedStyle(probe).color;
            probe.remove();
            return color;
        };
        const [cart, address, pay] = items(el) as HmiStepperItem[];
        expect(
            getComputedStyle(part(cart as HmiStepperItem, 'label')).color,
        ).toBe(resolve('--on-panel'));
        expect(
            getComputedStyle(part(pay as HmiStepperItem, 'label')).color,
        ).toBe(resolve('--on-panel-variant'));
        expect(
            getComputedStyle(part(cart as HmiStepperItem, 'description')).color,
        ).toBe(resolve('--on-panel-variant'));
        const active = getComputedStyle(
            part(address as HmiStepperItem, 'indicator'),
        );
        expect(active.backgroundColor).toBe(resolve('--on-panel-fill'));
        expect(active.color).toBe(resolve('--on-panel-on-fill'));
        expect(
            getComputedStyle(part(address as HmiStepperItem, 'connector'))
                .borderTopColor,
        ).toBe(resolve('--on-panel-outline'));
    });

    it('draws the line to an upcoming step in --outline outside a card, which keeps 3:1 on glass and liquid', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        const probe = document.createElement('span');
        probe.style.color = 'var(--outline)';
        document.body.append(probe);
        const outline = getComputedStyle(probe).color;
        probe.remove();
        const [, address] = items(el) as HmiStepperItem[];
        expect(
            getComputedStyle(part(address as HmiStepperItem, 'connector'))
                .borderTopColor,
        ).toBe(outline);
    });
});

describe('hmi-stepper variants', () => {
    const resolve = (token: string) => {
        const probe = document.createElement('span');
        probe.style.color = `var(${token})`;
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
    };
    const indicators = async (variant: string) => {
        const el = await fixture(
            html`<hmi-stepper current="address" variant=${variant}
                >${steps}</hmi-stepper
            >`,
        );
        const [cart, address, pay] = items(el) as HmiStepperItem[];
        return {
            el,
            completed: getComputedStyle(
                part(cart as HmiStepperItem, 'indicator'),
            ),
            active: getComputedStyle(
                part(address as HmiStepperItem, 'indicator'),
            ),
            upcoming: getComputedStyle(
                part(pay as HmiStepperItem, 'indicator'),
            ),
        };
    };
    const transparent = 'rgba(0, 0, 0, 0)';

    it('defaults to filled, reflected: the active step a solid circle, nothing around it', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        expect(el.variant).toBe('filled');
        expect(el.getAttribute('variant')).toBe('filled');
        const active = getComputedStyle(
            part(items(el)[1] as HmiStepperItem, 'indicator'),
        );
        expect(active.backgroundColor).toBe(resolve('--primary'));
        expect(active.boxShadow).toBe('none');
    });

    it('draws a soft ring round the active step with halo', async () => {
        const { active, completed } = await indicators('halo');
        expect(active.backgroundColor).toBe(resolve('--primary'));
        expect(active.boxShadow).toMatch(/0px 0px 0px 4px$/);
        expect(completed.boxShadow).toBe('none');
    });

    it('fills the completed steps and outlines the active one with done-filled', async () => {
        const { active, completed } = await indicators('done-filled');
        expect(completed.backgroundColor).toBe(resolve('--primary'));
        expect(completed.color).toBe(resolve('--on-primary'));
        expect(active.backgroundColor).toBe(transparent);
        expect(active.borderTopColor).toBe(resolve('--primary'));
        expect(active.borderTopWidth).toBe('2px');
        expect(active.color).toBe(resolve('--primary'));
    });

    it('rings the active circle with a see-through gap with ring', async () => {
        const { active } = await indicators('ring');
        expect(active.backgroundColor).toBe(resolve('--primary'));
        expect(active.backgroundClip).toBe('padding-box');
        expect(active.borderTopColor).toBe(transparent);
        expect(active.boxShadow).toBe(
            `${resolve('--primary')} 0px 0px 0px 2px`,
        );
    });

    it('draws no circle with plain, the active number in the fill colour', async () => {
        const { active, completed, upcoming } = await indicators('plain');
        for (const style of [active, completed, upcoming]) {
            expect(style.backgroundColor).toBe(transparent);
            expect(style.borderTopColor).toBe(transparent);
        }
        expect(active.color).toBe(resolve('--primary'));
    });

    it('treats an unknown variant as filled, and restyles when the variant changes', async () => {
        const { el, active } = await indicators('bogus');
        expect(active.backgroundColor).toBe(resolve('--primary'));
        el.variant = 'plain';
        await el.updateComplete;
        const indicator = part(items(el)[1] as HmiStepperItem, 'indicator');
        await Promise.all(indicator.getAnimations().map((a) => a.finished));
        expect(getComputedStyle(indicator).backgroundColor).toBe(transparent);
    });

    it('keeps every variant readable under forced colours', async () => {
        const el = await fixture(
            html`<hmi-stepper current="address">${steps}</hmi-stepper>`,
        );
        const item = items(el)[0] as HmiStepperItem;
        const forced = (item.shadowRoot?.adoptedStyleSheets ?? [])
            .flatMap((sheet) => Array.from(sheet.cssRules))
            .filter(
                (r): r is CSSMediaRule =>
                    r instanceof CSSMediaRule &&
                    r.conditionText.includes('forced-colors'),
            )
            .flatMap((r) => Array.from(r.cssRules) as CSSStyleRule[]);
        const rule = (selector: string) =>
            forced.find((r) => r.selectorText.includes(selector))?.style;
        expect(rule('[data-variant="halo"]')?.boxShadow).toBe('none');
        expect(rule('[data-variant="ring"]')?.boxShadow).toBe('none');
        expect(
            rule('[data-variant="done-filled"][data-status="completed"]')
                ?.backgroundColor,
        ).toBe('canvastext');
        expect(
            rule('[data-variant="plain"][data-status="active"]')?.color,
        ).toBe('highlight');
    });
});
