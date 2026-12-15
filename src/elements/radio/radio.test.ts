import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import './radio.js';
import type { HmiRadio } from './radio.js';
import { Radio } from './radio.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const radios = Array.from(host.querySelectorAll<HmiRadio>('hmi-radio'));
    await Promise.all(radios.map((r) => r.updateComplete));
    // Peers update each other once more.
    await Promise.all(radios.map((r) => r.updateComplete));
    return { host, radios };
}

const input = (el: HmiRadio) =>
    el.shadowRoot?.querySelector('input') as HTMLInputElement;
const part = (el: HmiRadio, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const settle = async (radios: HmiRadio[]) => {
    await Promise.all(radios.map((r) => r.updateComplete));
    await Promise.all(radios.map((r) => r.updateComplete));
};
const press = async (
    el: HmiRadio,
    key: string,
    radios: HmiRadio[],
    modifiers: KeyboardEventInit = {},
) => {
    input(el).dispatchEvent(
        new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
            ...modifiers,
        }),
    );
    await settle(radios);
};
const checkedValues = (radios: HmiRadio[]) =>
    radios.filter((r) => r.checked).map((r) => r.value);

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

describe('hmi-radio', () => {
    it('registers', () => {
        expect(customElements.get('hmi-radio')).toBeDefined();
    });

    it('renders a native radio, a round box at the React size, and a label', async () => {
        const { radios } = await fixture(
            html`<hmi-radio label="Small"></hmi-radio>`,
        );
        const [el] = radios as [HmiRadio];
        expect(input(el).type).toBe('radio');
        const box = part(el, 'box').getBoundingClientRect();
        expect([box.width, box.height]).toEqual([20, 20]);
        expect(part(el, 'label').textContent?.trim()).toBe('Small');
    });

    it('fires hmi-change with checked true when it becomes checked, and cannot be unchecked by a click', async () => {
        const { radios } = await fixture(
            html`<hmi-radio name="s" value="a" label="A"></hmi-radio>`,
        );
        const [el] = radios as [HmiRadio];
        const seen: boolean[] = [];
        el.addEventListener('hmi-change', (e) =>
            seen.push((e as CustomEvent<{ checked: boolean }>).detail.checked),
        );
        input(el).click();
        await el.updateComplete;
        expect(el.checked).toBe(true);
        input(el).click();
        await el.updateComplete;
        expect(el.checked).toBe(true);
        expect(seen).toEqual([true]);
    });

    describe('group', () => {
        const trio = html`
            <hmi-radio name="size" value="sm" label="S"></hmi-radio>
            <hmi-radio name="size" value="md" label="M"></hmi-radio>
            <hmi-radio name="size" value="lg" label="L" disabled></hmi-radio>
            <hmi-radio name="size" value="xl" label="XL"></hmi-radio>
            <hmi-radio name="other" value="x" label="Other"></hmi-radio>
        `;

        it('unchecks the others of the name when one is checked, and only those', async () => {
            const { radios } = await fixture(trio);
            const [sm, md, , xl, other] = radios as HmiRadio[] as [
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
            ];
            other.checked = true;
            sm.checked = true;
            await settle(radios);
            md.checked = true;
            await settle(radios);
            expect(sm.checked).toBe(false);
            expect(md.checked).toBe(true);
            expect(input(sm).checked).toBe(false);
            expect(other.checked).toBe(true);
            xl.checked = true;
            await settle(radios);
            expect(md.checked).toBe(false);
        });

        it('does not fire hmi-change on the radio that loses the check', async () => {
            const { radios } = await fixture(trio);
            const [sm, md] = radios as [HmiRadio, HmiRadio];
            sm.checked = true;
            await settle(radios);
            let fired = 0;
            sm.addEventListener('hmi-change', () => fired++);
            input(md).click();
            await settle(radios);
            expect(sm.checked).toBe(false);
            expect(fired).toBe(0);
        });

        it('moves and checks with the arrow keys, wrapping and skipping disabled', async () => {
            const { radios } = await fixture(trio);
            const [sm, md, , xl] = radios as [
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
            ];
            const seen: string[] = [];
            for (const r of [sm, md, xl])
                r.addEventListener('hmi-change', () => seen.push(r.value));
            sm.checked = true;
            await settle(radios);
            await press(sm, 'ArrowDown', radios);
            expect(md.checked).toBe(true);
            expect(md.shadowRoot?.activeElement).toBe(input(md));
            await press(md, 'ArrowRight', radios);
            expect(xl.checked).toBe(true);
            await press(xl, 'ArrowDown', radios);
            expect(sm.checked).toBe(true);
            await press(sm, 'ArrowUp', radios);
            expect(xl.checked).toBe(true);
            await press(xl, 'ArrowLeft', radios);
            expect(md.checked).toBe(true);
            expect(seen).toEqual(['md', 'xl', 'sm', 'xl', 'md']);
        });

        it('keeps one tab stop: the checked radio, else the first enabled', async () => {
            const { radios } = await fixture(trio);
            const [sm, md, lg, xl, other] = radios as [
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
            ];
            const tabIndexes = () =>
                [sm, md, lg, xl].map((r) => input(r).tabIndex);
            expect(tabIndexes()).toEqual([0, -1, -1, -1]);
            md.checked = true;
            await settle(radios);
            expect(tabIndexes()).toEqual([-1, 0, -1, -1]);
            expect(input(other).tabIndex).toBe(0);
        });

        it('puts the tab stop on the first enabled radio when the checked one is disabled', async () => {
            const { radios } = await fixture(html`
                <hmi-radio name="g" value="a" checked disabled></hmi-radio>
                <hmi-radio name="g" value="b"></hmi-radio>
                <hmi-radio name="g" value="c"></hmi-radio>
            `);
            expect(radios.map((r) => input(r).tabIndex)).toEqual([-1, 0, -1]);
        });

        it('keeps a tab stop and recounts the group when a radio leaves it', async () => {
            const { radios } = await fixture(html`
                <hmi-radio name="g" value="a"></hmi-radio>
                <hmi-radio name="g" value="b" checked></hmi-radio>
                <hmi-radio name="g" value="c"></hmi-radio>
                <hmi-radio name="g" value="d"></hmi-radio>
            `);
            const [a, b, c, d] = radios as [
                HmiRadio,
                HmiRadio,
                HmiRadio,
                HmiRadio,
            ];
            b.remove();
            await settle([a, c, d]);
            expect([a, c, d].map((r) => input(r).tabIndex)).toEqual([
                0, -1, -1,
            ]);
            expect(input(c).getAttribute('aria-setsize')).toBe('3');
            a.name = 'other';
            await settle([a, c, d]);
            expect([c, d].map((r) => input(r).tabIndex)).toEqual([0, -1]);
            expect(input(c).getAttribute('aria-posinset')).toBe('1');
            expect(input(d).getAttribute('aria-setsize')).toBe('2');
        });

        it('leaves the arrow keys with Alt, Ctrl or Meta to the browser', async () => {
            const { radios } = await fixture(html`
                <hmi-radio name="g" value="a" checked></hmi-radio>
                <hmi-radio name="g" value="b"></hmi-radio>
            `);
            const [a] = radios as [HmiRadio];
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                const event = new KeyboardEvent('keydown', {
                    key: 'ArrowDown',
                    bubbles: true,
                    cancelable: true,
                    [modifier]: true,
                });
                input(a).dispatchEvent(event);
                await settle(radios);
                expect(event.defaultPrevented).toBe(false);
                expect(checkedValues(radios)).toEqual(['a']);
            }
            await press(a, 'ArrowDown', radios, { shiftKey: true });
            expect(checkedValues(radios)).toEqual(['b']);
        });

        it('swaps Left and Right in right-to-left text, as native radios do', async () => {
            const { radios } = await fixture(html`<div dir="rtl">
                <hmi-radio name="g" value="a" checked></hmi-radio>
                <hmi-radio name="g" value="b"></hmi-radio>
                <hmi-radio name="g" value="c"></hmi-radio>
            </div>`);
            const [a] = radios as [HmiRadio];
            await press(a, 'ArrowLeft', radios);
            expect(checkedValues(radios)).toEqual(['b']);
            await press(radios[1] as HmiRadio, 'ArrowRight', radios);
            expect(checkedValues(radios)).toEqual(['a']);
            await press(a, 'ArrowDown', radios);
            expect(checkedValues(radios)).toEqual(['b']);
        });

        it('skips a hidden radio with the arrow keys', async () => {
            const { radios } = await fixture(html`
                <hmi-radio name="g" value="a" checked></hmi-radio>
                <hmi-radio name="g" value="b" hidden></hmi-radio>
                <hmi-radio name="g" value="c"></hmi-radio>
            `);
            await press(radios[0] as HmiRadio, 'ArrowDown', radios);
            expect(checkedValues(radios)).toEqual(['c']);
        });

        it('draws no required marker: the group carries it', async () => {
            const { radios } = await fixture(html`
                <hmi-radio name="g" value="a" label="A" required></hmi-radio>
                <hmi-radio name="g" value="b" label="B" required></hmi-radio>
            `);
            for (const r of radios) {
                expect(r.shadowRoot?.querySelector('.required')).toBeNull();
                expect(input(r).required).toBe(true);
            }
        });

        it('tells assistive technology its place in the group', async () => {
            const { radios } = await fixture(trio);
            const [, md] = radios as [HmiRadio, HmiRadio];
            expect(input(md).getAttribute('aria-posinset')).toBe('2');
            expect(input(md).getAttribute('aria-setsize')).toBe('4');
        });

        it('groups only within the same form', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<form id="a"><hmi-radio name="n" value="1"></hmi-radio></form>
                    <form id="b"><hmi-radio name="n" value="2"></hmi-radio></form>`,
                host,
            );
            const radios = Array.from(
                host.querySelectorAll<HmiRadio>('hmi-radio'),
            );
            await settle(radios);
            const [a, b] = radios as [HmiRadio, HmiRadio];
            a.checked = true;
            await settle(radios);
            b.checked = true;
            await settle(radios);
            expect(a.checked).toBe(true);
            expect(b.checked).toBe(true);
        });

        it('leaves a radio without a name alone', async () => {
            const { radios } = await fixture(
                html`<hmi-radio value="1"></hmi-radio><hmi-radio value="2"></hmi-radio>`,
            );
            const [a, b] = radios as [HmiRadio, HmiRadio];
            a.checked = true;
            b.checked = true;
            await settle(radios);
            expect(a.checked && b.checked).toBe(true);
            expect(input(a).tabIndex).toBe(0);
        });
    });

    describe('look', () => {
        it('reaches a 24px pointer target around the 20px circle', async () => {
            const { radios } = await fixture(
                html`<div style="padding: 16px"><hmi-radio aria-label="Small"></hmi-radio></div>`,
            );
            const [el] = radios as [HmiRadio];
            const box = part(el, 'box').getBoundingClientRect();
            const at = (x: number, y: number) =>
                el.shadowRoot?.elementFromPoint(x, y);
            expect(at(box.left - 1.5, box.top - 1.5)).toBe(part(el, 'box'));
            expect(at(box.right + 1.5, box.bottom + 1.5)).toBe(part(el, 'box'));
            part(el, 'box').click();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('keeps the circle on the first line of a wrapping label, and starts the hint under the text', async () => {
            const { radios } = await fixture(
                html`<div style="width: 160px; --space-5: 12px"><hmi-radio label="Stop the line when a sensor reports a fault" hint="Optional"></hmi-radio></div>`,
            );
            const [el] = radios as [HmiRadio];
            const box = part(el, 'box').getBoundingClientRect();
            const label = part(el, 'label').getBoundingClientRect();
            const lineHeight = Number.parseFloat(
                getComputedStyle(part(el, 'label')).lineHeight,
            );
            expect(label.height).toBeGreaterThan(lineHeight * 1.5);
            const range = document.createRange();
            range.selectNodeContents(part(el, 'label'));
            const line = range.getClientRects()[0] as DOMRect;
            expect(
                Math.abs(
                    box.top + box.height / 2 - (line.top + line.height / 2),
                ),
            ).toBeLessThan(1.5);
            const text = document.createRange();
            text.selectNodeContents(part(el, 'hint'));
            expect(Math.round(text.getBoundingClientRect().left)).toBe(
                Math.round(label.left),
            );
        });

        it('rings the focused circle with an outline off its edge', async () => {
            const { radios } = await fixture(
                html`<hmi-radio label="x" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-radio>`,
            );
            const [el] = radios as [HmiRadio];
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(input(el));
            const box = getComputedStyle(part(el, 'box'));
            expect(box.outlineStyle).toBe('solid');
            expect(box.outlineColor).toBe('rgb(1, 2, 3)');
            expect(Number.parseFloat(box.outlineOffset)).toBeGreaterThan(0);
            expect(box.boxShadow).toBe('none');
        });

        it('draws in the system colours in forced colours, and keeps the ring', async () => {
            const { radios } = await fixture(html`
                <hmi-radio label="a" style="--focus-ring: rgb(1, 2, 3)"></hmi-radio>
                <hmi-radio label="b" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-radio>
                <hmi-radio label="c" disabled checked></hmi-radio>
            `);
            const [off, on, disabled] = radios as [
                HmiRadio,
                HmiRadio,
                HmiRadio,
            ];
            await userEvent.tab();
            await userEvent.tab();
            expect(on.shadowRoot?.activeElement).toBe(input(on));
            await withMedia(
                [{ name: 'forced-colors', value: 'active' }],
                () => {
                    const box = (el: HmiRadio) =>
                        getComputedStyle(part(el, 'box'));
                    const dot = (el: HmiRadio) =>
                        getComputedStyle(part(el, 'box'), '::after');
                    expect(box(on).outlineStyle).toBe('solid');
                    expect(box(off).backgroundColor).toBe(colour('Canvas'));
                    expect(box(off).borderTopColor).toBe(colour('CanvasText'));
                    expect(box(on).borderTopColor).toBe(colour('Highlight'));
                    expect(dot(on).backgroundColor).toBe(colour('Highlight'));
                    expect(box(disabled).borderTopColor).toBe(
                        colour('GrayText'),
                    );
                    expect(dot(disabled).backgroundColor).toBe(
                        colour('GrayText'),
                    );
                },
            );
        });

        it('stops its transitions under reduced motion', async () => {
            const { radios } = await fixture(
                html`<hmi-radio label="x"></hmi-radio>`,
            );
            const [el] = radios as [HmiRadio];
            await withMedia(
                [{ name: 'prefers-reduced-motion', value: 'reduce' }],
                () => {
                    expect(
                        getComputedStyle(part(el, 'box')).transitionProperty,
                    ).toBe('none');
                    expect(
                        getComputedStyle(part(el, 'box'), '::after')
                            .transitionProperty,
                    ).toBe('none');
                },
            );
        });
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const { host, radios } = await fixture(html`<form>${inner}</form>`);
            return {
                form: host.querySelector('form') as HTMLFormElement,
                radios,
            };
        }

        it('submits the checked radio under the shared name', async () => {
            const { form, radios } = await formFixture(html`
                <hmi-radio name="size" value="sm"></hmi-radio>
                <hmi-radio name="size" value="md" checked></hmi-radio>
            `);
            expect(new FormData(form).getAll('size')).toEqual(['md']);
            input(radios[0] as HmiRadio).click();
            await settle(radios);
            expect(new FormData(form).getAll('size')).toEqual(['sm']);
        });

        it('restores the initial state of each radio on reset', async () => {
            const { form, radios } = await formFixture(html`
                <hmi-radio name="size" value="sm" checked></hmi-radio>
                <hmi-radio name="size" value="md"></hmi-radio>
            `);
            const [sm, md] = radios as [HmiRadio, HmiRadio];
            input(md).click();
            await settle(radios);
            expect(sm.checked).toBe(false);
            form.reset();
            await settle(radios);
            expect(sm.checked).toBe(true);
            expect(md.checked).toBe(false);
        });

        it('is required for the group: invalid only while none is checked', async () => {
            const { radios } = await formFixture(html`
                <hmi-radio name="size" value="sm" required></hmi-radio>
                <hmi-radio name="size" value="md" required></hmi-radio>
            `);
            const [sm, md] = radios as [HmiRadio, HmiRadio];
            expect(sm.checkValidity()).toBe(false);
            expect(sm.validity.valueMissing).toBe(true);
            input(md).click();
            await settle(radios);
            expect(sm.checkValidity()).toBe(true);
            expect(md.checkValidity()).toBe(true);
        });

        it('reads valid again on every radio once the user checks one after a failed submit', async () => {
            const { form, radios } = await formFixture(html`
                <hmi-radio name="size" value="sm" label="S" required></hmi-radio>
                <hmi-radio name="size" value="md" label="M" required></hmi-radio>
                <hmi-radio name="size" value="lg" label="L" required></hmi-radio>
            `);
            form.addEventListener('submit', (e) => e.preventDefault());
            form.requestSubmit();
            await settle(radios);
            for (const r of radios) {
                expect(input(r).getAttribute('aria-invalid')).toBe('true');
                expect(r.matches(':state(user-invalid)')).toBe(true);
            }
            input(radios[1] as HmiRadio).click();
            await settle(radios);
            for (const r of radios) {
                expect(input(r).hasAttribute('aria-invalid')).toBe(false);
                expect(r.matches(':state(user-invalid)')).toBe(false);
            }
        });

        it('is invalid with the error text', async () => {
            const { radios } = await formFixture(
                html`<hmi-radio name="n" value="a" error="Pick one"></hmi-radio>`,
            );
            const [el] = radios as [HmiRadio];
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Pick one');
        });
    });
});

describe('Radio (React wrapper)', () => {
    it('maps onChange to hmi-change', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(Radio, {
                    name: 'n',
                    value: 'a',
                    label: 'A',
                    onChange: (e) => seen.push(e.detail.checked),
                }),
            );
        });
        const el = host.querySelector('hmi-radio') as HmiRadio;
        await el.updateComplete;
        input(el).click();
        expect(seen).toEqual([true]);
        await act(async () => root.unmount());
    });
});
