import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import './value-scale-selector.js';
import type {
    HmiValueScaleSelector,
    ValueScaleSelectorChangeDetail,
} from './value-scale-selector.js';
import { ValueScaleSelector } from './value-scale-selector.react.js';

async function settle(el: HmiValueScaleSelector) {
    await el.updateComplete;
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector(
        'hmi-value-scale-selector',
    ) as HmiValueScaleSelector;
    await settle(el);
    return el;
}

const part = (el: HmiValueScaleSelector, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const items = (el: HmiValueScaleSelector) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(
            '[part~="base"] > [part~="icon"]',
        ) ?? [],
    );
const radios = (el: HmiValueScaleSelector) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLInputElement>(
            'input[type="radio"]',
        ) ?? [],
    );
const targets = (el: HmiValueScaleSelector) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLLabelElement>('label.target') ?? [],
    );
/* The filled share of each icon, 0 to 1. */
const shares = (el: HmiValueScaleSelector) =>
    items(el).map((item) => {
        const clip = item.querySelector('.fill-icon') as HTMLElement;
        const glyph = item.querySelector('.empty') as HTMLElement;
        return (
            Math.round(
                (clip.getBoundingClientRect().width /
                    glyph.getBoundingClientRect().width) *
                    100,
            ) / 100
        );
    });
const focused = (el: HmiValueScaleSelector) =>
    (el.shadowRoot?.activeElement as HTMLInputElement | null)?.value;
const changes = (el: HmiValueScaleSelector) => {
    const seen: number[] = [];
    el.addEventListener('hmi-change', (e) =>
        seen.push(
            (e as CustomEvent<ValueScaleSelectorChangeDetail>).detail.value,
        ),
    );
    return seen;
};

async function withMedia(
    features: { name: string; value: string }[],
    check: () => void | Promise<void>,
) {
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', { features });
    try {
        await check();
    } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
}

/** The computed form of a colour, such as a system colour. */
function colour(value: string): string {
    const probe = document.createElement('div');
    probe.style.color = value;
    document.body.append(probe);
    const out = getComputedStyle(probe).color;
    probe.remove();
    return out;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-value-scale-selector', () => {
    it('registers', () => {
        expect(customElements.get('hmi-value-scale-selector')).toBeDefined();
    });

    it('renders a native radio per value inside a radiogroup, two per icon with allow-half', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector></hmi-value-scale-selector>`,
        );
        expect(el.value).toBe(0);
        expect(el.max).toBe(5);
        expect(part(el, 'base').getAttribute('role')).toBe('radiogroup');
        expect(items(el)).toHaveLength(5);
        expect(radios(el).map((r) => r.value)).toEqual([
            '1',
            '2',
            '3',
            '4',
            '5',
        ]);
        expect(radios(el).some((r) => r.checked)).toBe(false);
        expect(el.shadowRoot?.querySelector('button')).toBeNull();
        const half = await fixture(
            html`<hmi-value-scale-selector max="2" allow-half value="1.5"></hmi-value-scale-selector>`,
        );
        expect(radios(half).map((r) => [r.value, r.checked])).toEqual([
            ['0.5', false],
            ['1', false],
            ['1.5', true],
            ['2', false],
        ]);
    });

    it('sizes the icons, and keeps every icon a 24px target', async () => {
        for (const [size, icon] of [
            ['small', 16],
            ['medium', 24],
            ['large', 32],
        ] as const) {
            const el = await fixture(
                html`<hmi-value-scale-selector size=${size}></hmi-value-scale-selector>`,
            );
            const svg = el.shadowRoot?.querySelector('.empty svg') as Element;
            expect(svg.getBoundingClientRect().width).toBe(icon);
            const target = targets(el)[0]?.getBoundingClientRect() as DOMRect;
            expect(target.width).toBeGreaterThanOrEqual(24);
            expect(target.height).toBeGreaterThanOrEqual(24);
        }
    });

    it('fills each icon by its share of the value, and mirrors the fill in right-to-left text', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector value="2.5" allow-half></hmi-value-scale-selector>`,
        );
        expect(shares(el)).toEqual([1, 1, 0.5, 0, 0]);
        const third = (e: HmiValueScaleSelector) => {
            const item = items(e)[2] as HTMLElement;
            return {
                clip: (
                    item.querySelector('.fill-icon') as HTMLElement
                ).getBoundingClientRect(),
                glyph: (
                    item.querySelector('.empty') as HTMLElement
                ).getBoundingClientRect(),
            };
        };
        const ltr = third(el);
        expect(ltr.clip.left).toBeCloseTo(ltr.glyph.left, 1);
        const rtl = await fixture(
            html`<hmi-value-scale-selector dir="rtl" value="2.5" allow-half></hmi-value-scale-selector>`,
        );
        // The first icon is on the right, and the half fills from the right.
        const [first, second] = items(rtl).map((i) =>
            i.getBoundingClientRect(),
        ) as [DOMRect, DOMRect];
        expect(first.left).toBeGreaterThan(second.left);
        const r = third(rtl);
        expect(r.clip.right).toBeCloseTo(r.glyph.right, 1);
        expect(r.clip.width).toBeCloseTo(r.glyph.width / 2, 1);
    });

    it('draws filled icons solid in --primary and empty ones hollow, edged in --outline', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector value="1" style="--primary: rgb(10, 20, 30); --outline: rgb(40, 50, 60)"></hmi-value-scale-selector>`,
        );
        const empty = getComputedStyle(
            el.shadowRoot?.querySelector('.empty svg') as Element,
        );
        const filled = getComputedStyle(
            el.shadowRoot?.querySelector('.fill svg') as Element,
        );
        expect(empty.fill).toBe('rgba(0, 0, 0, 0)');
        expect(empty.stroke).toBe('rgb(40, 50, 60)');
        expect(filled.fill).toBe('rgb(10, 20, 30)');
    });

    it('reads the panel colours inside one, such as an ink card', async () => {
        const host = document.createElement('div');
        host.style.setProperty('--on-panel-fill', 'rgb(250, 200, 180)');
        host.style.setProperty('--on-panel-outline', 'rgb(150, 150, 150)');
        document.body.append(host);
        render(
            html`<hmi-value-scale-selector value="1"></hmi-value-scale-selector>`,
            host,
        );
        const el = host.querySelector(
            'hmi-value-scale-selector',
        ) as HmiValueScaleSelector;
        await settle(el);
        expect(
            getComputedStyle(
                el.shadowRoot?.querySelector('.fill svg') as Element,
            ).fill,
        ).toBe('rgb(250, 200, 180)');
        expect(
            getComputedStyle(
                el.shadowRoot?.querySelector('.empty svg') as Element,
            ).stroke,
        ).toBe('rgb(150, 150, 150)');
    });

    it('wraps its icons in a narrow container rather than overflowing it', async () => {
        const host = document.createElement('div');
        host.style.width = '120px';
        document.body.append(host);
        render(
            html`<hmi-value-scale-selector max="10" size="large"></hmi-value-scale-selector>`,
            host,
        );
        const el = host.querySelector(
            'hmi-value-scale-selector',
        ) as HmiValueScaleSelector;
        await settle(el);
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.right).toBeLessThanOrEqual(
            host.getBoundingClientRect().right + 0.5,
        );
        const tops = new Set(
            items(el).map((i) => Math.round(i.getBoundingClientRect().top)),
        );
        expect(tops.size).toBeGreaterThan(1);
    });

    it('picks a value on a click and fires hmi-change once; a click on the chosen icon clears it', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector name="r"></hmi-value-scale-selector>`,
        );
        const seen = changes(el);
        targets(el)[3]?.click();
        await settle(el);
        expect(el.value).toBe(4);
        expect(radios(el)[3]?.checked).toBe(true);
        targets(el)[3]?.click();
        await settle(el);
        expect(el.value).toBe(0);
        expect(radios(el).some((r) => r.checked)).toBe(false);
        expect(seen).toEqual([4, 0]);
    });

    it('picks a half on the start half of an icon with allow-half', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector allow-half></hmi-value-scale-selector>`,
        );
        targets(el)[4]?.click();
        await settle(el);
        expect(el.value).toBe(2.5);
    });

    it('fires nothing for a value set from code', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector value="2"></hmi-value-scale-selector>`,
        );
        const seen = changes(el);
        el.value = 4;
        await settle(el);
        expect(radios(el)[3]?.checked).toBe(true);
        expect(seen).toEqual([]);
    });

    it('previews a hovered value with a mouse, until the pointer leaves or a key is pressed', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector value="2"></hmi-value-scale-selector>`,
        );
        const over = (pointerType: string) =>
            targets(el)[3]?.dispatchEvent(
                new PointerEvent('pointerover', { bubbles: true, pointerType }),
            );
        over('touch');
        await settle(el);
        expect(shares(el)).toEqual([1, 1, 0, 0, 0]);
        over('mouse');
        await settle(el);
        expect(shares(el)).toEqual([1, 1, 1, 1, 0]);
        part(el, 'base').dispatchEvent(new PointerEvent('pointerleave'));
        await settle(el);
        expect(shares(el)).toEqual([1, 1, 0, 0, 0]);
        over('mouse');
        await settle(el);
        el.focus();
        await userEvent.keyboard('{ArrowLeft}');
        await settle(el);
        expect(el.value).toBe(1);
        expect(shares(el)).toEqual([1, 0, 0, 0, 0]);
    });

    describe('keyboard, as native radios', () => {
        it('moves and chooses with the arrow keys, wrapping', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector value="4"></hmi-value-scale-selector>`,
            );
            const seen = changes(el);
            el.focus();
            expect(focused(el)).toBe('4');
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe(5);
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe(1);
            await userEvent.keyboard('{ArrowUp}');
            await settle(el);
            expect(el.value).toBe(5);
            expect(seen).toEqual([5, 1, 5]);
        });

        it('steps by a half with allow-half', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector value="2" allow-half></hmi-value-scale-selector>`,
            );
            el.focus();
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe(2.5);
        });

        it('swaps Left and Right in right-to-left text', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector dir="rtl" value="2"></hmi-value-scale-selector>`,
            );
            el.focus();
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(el.value).toBe(3);
        });

        it('never clears on Space, which only checks the focused value', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector value="3"></hmi-value-scale-selector>`,
            );
            el.focus();
            await userEvent.keyboard(' ');
            await settle(el);
            expect(el.value).toBe(3);
        });

        it('keeps one tab stop: the chosen value, else the first', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<button>before</button><hmi-value-scale-selector id="a" value="3"></hmi-value-scale-selector><hmi-value-scale-selector id="b"></hmi-value-scale-selector><button>after</button>`,
                host,
            );
            const a = host.querySelector('#a') as HmiValueScaleSelector;
            const b = host.querySelector('#b') as HmiValueScaleSelector;
            await settle(a);
            await settle(b);
            (host.querySelector('button') as HTMLButtonElement).focus();
            await userEvent.tab();
            expect(focused(a)).toBe('3');
            await userEvent.tab();
            expect(focused(b)).toBe('1');
            await userEvent.tab();
            expect(document.activeElement?.textContent).toBe('after');
        });
    });

    it('gives focus to the chosen value, else the first, from focus() and from a label; nothing while disabled or readonly', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<label for="v-focus">Taste</label><hmi-value-scale-selector id="v-focus" value="4"></hmi-value-scale-selector>
                <hmi-value-scale-selector id="v-off" disabled value="2"></hmi-value-scale-selector>
                <hmi-value-scale-selector id="v-ro" readonly value="2"></hmi-value-scale-selector>`,
            host,
        );
        const get = (id: string) =>
            host.querySelector(`#${id}`) as HmiValueScaleSelector;
        for (const id of ['v-focus', 'v-off', 'v-ro']) await settle(get(id));
        expect(document.activeElement).toBe(document.body);
        (host.querySelector('label') as HTMLLabelElement).click();
        expect(focused(get('v-focus'))).toBe('4');
        (document.activeElement as HTMLElement).blur();
        get('v-off').focus();
        get('v-ro').focus();
        expect(document.activeElement).toBe(document.body);
    });

    it('keeps value within 0 and max, on the step, and max a whole number of at least 1', async () => {
        const cases: [string, number, number][] = [
            ['value="7"', 7, 5],
            ['value="-1"', -1, 0],
            ['value="2.3"', 2.3, 2],
            ['value="2.6"', 2.6, 3],
        ];
        for (const [, set, expected] of cases) {
            const el = await fixture(
                html`<hmi-value-scale-selector .value=${set}></hmi-value-scale-selector>`,
            );
            expect(el.value).toBe(expected);
        }
        const half = await fixture(
            html`<hmi-value-scale-selector allow-half value="2.3"></hmi-value-scale-selector>`,
        );
        expect(half.value).toBe(2.5);
        const fractional = await fixture(
            html`<hmi-value-scale-selector max="3.5" value="3"></hmi-value-scale-selector>`,
        );
        expect(items(fractional)).toHaveLength(3);
        const none = await fixture(
            html`<hmi-value-scale-selector max="0"></hmi-value-scale-selector>`,
        );
        expect(items(none)).toHaveLength(5);
        const seen = changes(fractional);
        fractional.value = 9;
        await settle(fractional);
        expect(fractional.value).toBe(3);
        expect(seen).toEqual([]);
    });

    it('names each value from value-text, a template or a function', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector max="3" value-text="{value} of {max} stars"></hmi-value-scale-selector>`,
        );
        expect(radios(el).map((r) => r.getAttribute('aria-label'))).toEqual([
            '1 of 3 stars',
            '2 of 3 stars',
            '3 of 3 stars',
        ]);
        el.valueText = (v, m) => `rated ${v}/${m}`;
        await settle(el);
        expect(radios(el)[0]?.getAttribute('aria-label')).toBe('rated 1/3');
        const plain = await fixture(
            html`<hmi-value-scale-selector max="2"></hmi-value-scale-selector>`,
        );
        expect(radios(plain)[1]?.getAttribute('aria-label')).toBe('2 out of 2');
    });

    it('is an image of the value at any precision while readonly, named by its label and value text', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector label="Average" value="4.3" readonly required></hmi-value-scale-selector>`,
        );
        const base = part(el, 'base');
        expect(base.getAttribute('role')).toBe('img');
        expect(radios(el)).toHaveLength(0);
        expect(el.value).toBe(4.3);
        expect(shares(el)).toEqual([1, 1, 1, 1, 0.3]);
        expect(
            base.ariaLabelledByElements?.map((e) => e.textContent?.trim()),
        ).toEqual(['Average', '4.3 out of 5']);
        expect(part(el, 'label').textContent).not.toContain('*');
        expect(el.checkValidity()).toBe(true);
    });

    it('names the group by the label, else the host aria-label, and makes no name up', async () => {
        const labelled = await fixture(
            html`<hmi-value-scale-selector label="Rating" required></hmi-value-scale-selector>`,
        );
        expect(part(labelled, 'base').ariaLabelledByElements).toEqual([
            part(labelled, 'label'),
        ]);
        expect(part(labelled, 'label').textContent).toContain('*');
        const named = await fixture(
            html`<hmi-value-scale-selector aria-label="Quality"></hmi-value-scale-selector>`,
        );
        expect(part(named, 'base').getAttribute('aria-label')).toBe('Quality');
        named.setAttribute('aria-label', 'Batch quality');
        await settle(named);
        expect(part(named, 'base').getAttribute('aria-label')).toBe(
            'Batch quality',
        );
        const nameless = await fixture(
            html`<hmi-value-scale-selector></hmi-value-scale-selector>`,
        );
        expect(part(nameless, 'base').hasAttribute('aria-label')).toBe(false);
    });

    it('is named and described as a native field: host ARIA, a label for it, a label around it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="v-name">Service</span><span id="v-desc">Goes into the report</span>
                <hmi-value-scale-selector id="by-ref" label="Rating" aria-labelledby="v-name" aria-describedby="v-desc" aria-description="Pick one"></hmi-value-scale-selector>
                <label for="by-for">Taste</label><hmi-value-scale-selector id="by-for"></hmi-value-scale-selector>
                <label>Mood <hmi-value-scale-selector id="around"></hmi-value-scale-selector></label>`,
            host,
        );
        const get = (id: string) =>
            host.querySelector(`#${id}`) as HmiValueScaleSelector;
        for (const id of ['by-ref', 'by-for', 'around']) await settle(get(id));
        const byRef = part(get('by-ref'), 'base');
        expect(byRef.ariaLabelledByElements).toEqual([
            host.querySelector('#v-name'),
        ]);
        expect(byRef.ariaDescribedByElements).toEqual([
            host.querySelector('#v-desc'),
        ]);
        expect(byRef.getAttribute('aria-description')).toBe('Pick one');
        expect(part(get('by-for'), 'base').ariaLabelledByElements).toEqual([
            host.querySelector('label[for="by-for"]'),
        ]);
        expect(part(get('around'), 'base').getAttribute('aria-label')).toBe(
            'Mood',
        );
    });

    it('disables every radio while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector disabled value="2"></hmi-value-scale-selector>`,
        );
        expect(radios(el).every((r) => r.disabled)).toBe(true);
        targets(el)[3]?.click();
        await settle(el);
        expect(el.value).toBe(2);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-value-scale-selector name="n"></hmi-value-scale-selector></fieldset>`,
            host,
        );
        const inner = host.querySelector(
            'hmi-value-scale-selector',
        ) as HmiValueScaleSelector;
        await settle(inner);
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await settle(inner);
        expect(radios(inner).every((r) => r.disabled)).toBe(true);
    });

    it('lets a listener veto a change by setting value back', async () => {
        const el = await fixture(
            html`<hmi-value-scale-selector value="2"></hmi-value-scale-selector>`,
        );
        el.addEventListener('hmi-change', () => {
            el.value = 2;
        });
        targets(el)[4]?.click();
        await settle(el);
        expect(el.value).toBe(2);
        expect(radios(el)[1]?.checked).toBe(true);
    });

    it('draws the library ring round the focused icon, and system colours in forced colours', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button>before</button><hmi-value-scale-selector value="2" style="--focus-ring: rgb(1, 2, 3)"></hmi-value-scale-selector
                ><hmi-value-scale-selector id="off" value="2" disabled></hmi-value-scale-selector>`,
            host,
        );
        const el = host.querySelector(
            'hmi-value-scale-selector',
        ) as HmiValueScaleSelector;
        const off = host.querySelector('#off') as HmiValueScaleSelector;
        await settle(el);
        await settle(off);
        (host.querySelector('button') as HTMLButtonElement).focus();
        await userEvent.tab();
        const item = items(el)[1] as HTMLElement;
        expect(getComputedStyle(item).outlineStyle).toBe('solid');
        expect(getComputedStyle(item).outlineColor).toBe('rgb(1, 2, 3)');
        const svg = (e: HmiValueScaleSelector, sel: string) =>
            getComputedStyle(e.shadowRoot?.querySelector(sel) as Element);
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            expect(svg(el, '.fill svg').fill).toBe(colour('Highlight'));
            expect(svg(el, '.empty svg').stroke).toBe(colour('CanvasText'));
            expect(getComputedStyle(item).outlineStyle).toBe('solid');
            expect(svg(off, '.fill svg').fill).toBe(colour('GrayText'));
            expect(svg(off, '.empty svg').stroke).toBe(colour('GrayText'));
        });
    });

    describe('icon slot', () => {
        it('copies one slotted icon into every position, twice, without the slot attribute', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector max="3"
                    ><svg slot="icon" viewBox="0 0 16 16" class="heart"><circle cx="8" cy="8" r="6" /></svg
                ></hmi-value-scale-selector>`,
            );
            const copies = el.shadowRoot?.querySelectorAll('.item .heart');
            expect(copies).toHaveLength(6);
            expect(copies?.[0]?.hasAttribute('slot')).toBe(false);
            expect(copies?.[0]?.getAttribute('aria-hidden')).toBe('true');
            expect(el.shadowRoot?.querySelectorAll('.item path')).toHaveLength(
                0,
            );
        });

        it('keeps the copies when the value changes, and adds copies when max grows', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector max="2"
                    ><svg slot="icon" class="heart" viewBox="0 0 16 16"></svg
                ></hmi-value-scale-selector>`,
            );
            const first = el.shadowRoot?.querySelector('.item .heart');
            el.value = 1;
            await settle(el);
            expect(el.shadowRoot?.querySelector('.item .heart')).toBe(first);
            el.max = 4;
            await settle(el);
            expect(
                el.shadowRoot?.querySelectorAll('.item .heart'),
            ).toHaveLength(8);
        });

        it('copies the icon again when it changes', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector max="2"
                    ><svg slot="icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
                ></hmi-value-scale-selector>`,
            );
            el.querySelector('circle')?.setAttribute('r', '3');
            await new Promise((resolve) => setTimeout(resolve));
            await settle(el);
            const radii = Array.from(
                el.shadowRoot?.querySelectorAll('.item circle') ?? [],
            ).map((c) => c.getAttribute('r'));
            expect(radii).toEqual(['3', '3', '3', '3']);
        });

        it('keeps a line icon’s own fill="none", drawing its strokes in the row’s colour', async () => {
            const el = await fixture(
                html`<hmi-value-scale-selector value="1" style="--primary: rgb(10, 20, 30)"
                    ><svg slot="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9" /></svg
                ></hmi-value-scale-selector>`,
            );
            const filled = getComputedStyle(
                el.shadowRoot?.querySelector('.fill svg') as Element,
            );
            expect(filled.fill).toBe('none');
            expect(filled.stroke).toBe('rgb(10, 20, 30)');
        });
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<form @submit=${(e: Event) => e.preventDefault()}>${inner}</form>`,
                host,
            );
            const el = host.querySelector(
                'hmi-value-scale-selector',
            ) as HmiValueScaleSelector;
            await settle(el);
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the value under its name, and nothing while unrated', async () => {
            const { form, el } = await formFixture(
                html`<hmi-value-scale-selector name="rating" value="2"></hmi-value-scale-selector>`,
            );
            expect(new FormData(form).get('rating')).toBe('2');
            targets(el)[3]?.click();
            await settle(el);
            expect(new FormData(form).get('rating')).toBe('4');
            targets(el)[3]?.click();
            await settle(el);
            expect(new FormData(form).has('rating')).toBe(false);
        });

        it('submits a name set as a property, and a readonly value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-value-scale-selector value="4.5" allow-half readonly></hmi-value-scale-selector>`,
            );
            el.name = 'avg';
            await settle(el);
            expect(new FormData(form).get('avg')).toBe('4.5');
        });

        it('restores the initial value on reset, or default-value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-value-scale-selector name="rating" value="2"></hmi-value-scale-selector>`,
            );
            targets(el)[4]?.click();
            await settle(el);
            form.reset();
            await settle(el);
            expect(el.value).toBe(2);
            expect(radios(el)[1]?.checked).toBe(true);
            const withDefault = await formFixture(
                html`<hmi-value-scale-selector name="rating" default-value="3"></hmi-value-scale-selector>`,
            );
            expect(withDefault.el.value).toBe(3);
        });

        it('is invalid while required and unrated, with the browser’s message, and a failed submit focuses the first value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-value-scale-selector name="rating" required></hmi-value-scale-selector>`,
            );
            const native = document.createElement('input');
            native.type = 'radio';
            native.name = 'v-native';
            native.required = true;
            form.append(native);
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe(native.validationMessage);
            native.remove();
            form.requestSubmit();
            await settle(el);
            expect(focused(el)).toBe('1');
            targets(el)[0]?.click();
            await settle(el);
            expect(el.checkValidity()).toBe(true);
        });

        it('draws and reads as invalid after a failed submit, until the user picks or the form resets', async () => {
            const { form, el } = await formFixture(
                html`<hmi-value-scale-selector name="rating" required></hmi-value-scale-selector>`,
            );
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            form.requestSubmit();
            await settle(el);
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            targets(el)[1]?.click();
            await settle(el);
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.requestSubmit();
            form.reset();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('is invalid with the error text, shown below and marked on the group', async () => {
            const { el } = await formFixture(
                html`<hmi-value-scale-selector name="rating" value="1" error="Too low" hint="Hint"></hmi-value-scale-selector>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Too low');
            expect(part(el, 'error').textContent?.trim()).toBe('Too low');
            expect(part(el, 'hint')).toBeNull();
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(part(el, 'base').ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });
    });
});

describe('ValueScaleSelector (React wrapper)', () => {
    it('maps onChange to hmi-change', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: number[] = [];
        await act(async () => {
            root.render(
                createElement(ValueScaleSelector, {
                    max: 5,
                    onChange: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector(
            'hmi-value-scale-selector',
        ) as HmiValueScaleSelector;
        await settle(el);
        targets(el)[2]?.click();
        expect(seen).toEqual([3]);
        await act(async () => root.unmount());
    });
});
