import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './radio-group.js';
import type { HmiRadio } from '../radio/radio.js';
import type {
    HmiRadioGroup,
    RadioGroupChangeDetail,
    RadioOption,
} from './radio-group.js';
import { RadioGroup } from './radio-group.react.js';

const OPTIONS: RadioOption[] = [
    { value: 'free', label: 'Free' },
    { value: 'pro', label: 'Pro' },
    { value: 'team', label: 'Team (disabled)', disabled: true },
];

async function settle(el: HmiRadioGroup) {
    await el.updateComplete;
    await Promise.all(radios(el).map((r) => r.updateComplete));
    await Promise.all(radios(el).map((r) => r.updateComplete));
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-radio-group') as HmiRadioGroup;
    await settle(el);
    return el;
}

const radios = (el: HmiRadioGroup) =>
    Array.from(el.shadowRoot?.querySelectorAll<HmiRadio>('hmi-radio') ?? []);
const native = (r: HmiRadio) =>
    r.shadowRoot?.querySelector('input') as HTMLInputElement;
const part = (el: HmiRadioGroup, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const choose = async (el: HmiRadioGroup, index: number) => {
    native(radios(el)[index] as HmiRadio).click();
    await settle(el);
};

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-radio-group', () => {
    it('registers', () => {
        expect(customElements.get('hmi-radio-group')).toBeDefined();
    });

    it('renders a radio per option, in a column, with the label text', async () => {
        const el = await fixture(
            html`<hmi-radio-group .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(radios(el)).toHaveLength(3);
        expect(radios(el).map((r) => r.value)).toEqual(['free', 'pro', 'team']);
        expect(radios(el)[1]?.textContent?.trim()).toBe('Pro');
        const [a, b] = radios(el).map((r) => r.getBoundingClientRect().top) as [
            number,
            number,
        ];
        expect(b).toBeGreaterThan(a);
        expect(part(el, 'base').getAttribute('role')).toBe('radiogroup');
    });

    it('takes options as a property only: an attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-radio-group options='[{"value":"a","label":"A"}]'></hmi-radio-group>`,
        );
        expect(radios(el)).toHaveLength(0);
    });

    it('reflects orientation, and lays a horizontal group out in a row', async () => {
        const el = await fixture(
            html`<hmi-radio-group .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(el.orientation).toBe('vertical');
        expect(part(el, 'base').getAttribute('aria-orientation')).toBe(
            'vertical',
        );
        el.orientation = 'horizontal';
        await settle(el);
        expect(el.getAttribute('orientation')).toBe('horizontal');
        expect(part(el, 'base').getAttribute('aria-orientation')).toBe(
            'horizontal',
        );
        const [a, b] = radios(el).map((r) => r.getBoundingClientRect()) as [
            DOMRect,
            DOMRect,
        ];
        expect(b.top).toBe(a.top);
        expect(b.left).toBeGreaterThanOrEqual(a.right);
    });

    it('checks the radio of the value, and disables the disabled option', async () => {
        const el = await fixture(
            html`<hmi-radio-group value="pro" .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(radios(el).map((r) => r.checked)).toEqual([false, true, false]);
        expect(native(radios(el)[2] as HmiRadio).disabled).toBe(true);
    });

    it('chooses on a click, fires hmi-change once with the value, and keeps the inner event inside', async () => {
        const el = await fixture(
            html`<hmi-radio-group .options=${OPTIONS}></hmi-radio-group>`,
        );
        const group: RadioGroupChangeDetail[] = [];
        const outer: unknown[] = [];
        el.addEventListener('hmi-change', (e) =>
            group.push((e as CustomEvent<RadioGroupChangeDetail>).detail),
        );
        document.body.addEventListener('hmi-change', (e) =>
            outer.push((e as CustomEvent).detail),
        );
        await choose(el, 1);
        expect(el.value).toBe('pro');
        expect(group).toEqual([{ value: 'pro' }]);
        expect(outer).toEqual([{ value: 'pro' }]);
        await choose(el, 0);
        expect(el.value).toBe('free');
        expect(radios(el).map((r) => r.checked)).toEqual([true, false, false]);
    });

    it('moves between the options with the arrow keys, which choose them', async () => {
        const el = await fixture(
            html`<hmi-radio-group value="free" .options=${OPTIONS}></hmi-radio-group>`,
        );
        native(radios(el)[0] as HmiRadio).dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            }),
        );
        await settle(el);
        expect(el.value).toBe('pro');
    });

    it('lets a listener veto a choice by setting value back', async () => {
        const el = await fixture(
            html`<hmi-radio-group value="free" .options=${OPTIONS}></hmi-radio-group>`,
        );
        el.addEventListener('hmi-change', () => {
            el.value = 'free';
        });
        await choose(el, 1);
        expect(el.value).toBe('free');
        expect(radios(el).map((r) => r.checked)).toEqual([true, false, false]);
    });

    it('takes a rich option label from the label-<value> slot', async () => {
        const el = await fixture(
            html`<hmi-radio-group .options=${OPTIONS}><b slot="label-pro">Pro plan</b></hmi-radio-group>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot[name="label-pro"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        const other = el.shadowRoot?.querySelector(
            'slot[name="label-free"]',
        ) as HTMLSlotElement;
        expect(other.assignedElements()).toHaveLength(0);
        expect(radios(el)[0]?.textContent?.trim()).toBe('Free');
    });

    it('draws an option hint under its label, describing that radio', async () => {
        const el = await fixture(
            html`<hmi-radio-group .options=${[{ value: 'pro', label: 'Pro', hint: 'Unlimited projects' }, { value: 'free', label: 'Free' }]}></hmi-radio-group>`,
        );
        const [pro, free] = radios(el) as [HmiRadio, HmiRadio];
        const hint = pro.shadowRoot?.querySelector('[part~="hint"]') as Element;
        expect(hint.textContent?.trim()).toBe('Unlimited projects');
        expect(native(pro).ariaDescribedByElements).toEqual([hint]);
        expect(free.shadowRoot?.querySelector('[part~="hint"]')).toBeNull();
    });

    it("exports each radio's box, label and hint as parts", async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<style>.parts::part(box){border-radius:3px}.parts::part(option-label){font-style:italic}.parts::part(option-hint){font-weight:700}</style>
                <hmi-radio-group class="parts" .options=${[{ value: 'a', label: 'A', hint: 'Hint' }]}></hmi-radio-group>`,
            host,
        );
        const el = host.querySelector('hmi-radio-group') as HmiRadioGroup;
        await settle(el);
        const radio = radios(el)[0] as HmiRadio;
        const inner = (name: string) =>
            getComputedStyle(
                radio.shadowRoot?.querySelector(`[part~="${name}"]`) as Element,
            );
        expect(inner('box').borderTopLeftRadius).toBe('3px');
        expect(inner('label').fontStyle).toBe('italic');
        expect(inner('hint').fontWeight).toBe('700');
    });

    it('names the group by the label, else the host aria-label', async () => {
        const labelled = await fixture(
            html`<hmi-radio-group label="Plan" required .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(part(labelled, 'base').ariaLabelledByElements).toEqual([
            part(labelled, 'label'),
        ]);
        expect(part(labelled, 'label').textContent).toContain('Plan');
        expect(part(labelled, 'label').textContent).toContain('*');
        const named = await fixture(
            html`<hmi-radio-group aria-label="Billing" .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(part(named, 'base').getAttribute('aria-label')).toBe('Billing');
        named.setAttribute('aria-label', 'Billing period');
        await settle(named);
        expect(part(named, 'base').getAttribute('aria-label')).toBe(
            'Billing period',
        );
    });

    it('is named and described as a native field: host ARIA, a label for it, a label around it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="rg-name">Billing</span><span id="rg-desc">Charged monthly</span>
                <hmi-radio-group id="by-ref" label="Plan" aria-labelledby="rg-name" aria-describedby="rg-desc" aria-description="Pick one" .options=${OPTIONS}></hmi-radio-group>
                <label for="by-for">Period</label><hmi-radio-group id="by-for" .options=${OPTIONS}></hmi-radio-group>
                <label>Team <hmi-radio-group id="around" .options=${OPTIONS}></hmi-radio-group></label>`,
            host,
        );
        const get = (id: string) =>
            host.querySelector(`#${id}`) as HmiRadioGroup;
        for (const id of ['by-ref', 'by-for', 'around']) await settle(get(id));
        const byRef = part(get('by-ref'), 'base');
        expect(byRef.ariaLabelledByElements).toEqual([
            host.querySelector('#rg-name'),
        ]);
        expect(byRef.ariaDescribedByElements).toEqual([
            host.querySelector('#rg-desc'),
        ]);
        expect(byRef.getAttribute('aria-description')).toBe('Pick one');
        expect(part(get('by-for'), 'base').ariaLabelledByElements).toEqual([
            host.querySelector('label[for="by-for"]'),
        ]);
        expect(part(get('around'), 'base').getAttribute('aria-label')).toBe(
            'Team',
        );
    });

    it('gives focus to the chosen option, else the first enabled one, from focus() and from a label', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<label for="rg-focus">Plan</label><hmi-radio-group id="rg-focus" label="Plan" value="pro" .options=${OPTIONS}></hmi-radio-group>
                <hmi-radio-group id="rg-first" .options=${[{ value: 'a', label: 'A', disabled: true }, ...OPTIONS]}></hmi-radio-group>`,
            host,
        );
        const el = host.querySelector('#rg-focus') as HmiRadioGroup;
        const first = host.querySelector('#rg-first') as HmiRadioGroup;
        await settle(el);
        await settle(first);
        // Nothing takes focus as the page loads.
        expect(document.activeElement).toBe(document.body);
        const focused = (g: HmiRadioGroup) =>
            (g.shadowRoot?.activeElement as HmiRadio | null)?.value;
        el.focus();
        expect(focused(el)).toBe('pro');
        (document.activeElement as HTMLElement).blur();
        (host.querySelector('label') as HTMLLabelElement).click();
        expect(focused(el)).toBe('pro');
        (document.activeElement as HTMLElement).blur();
        part(el, 'label').dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true, composed: true }),
        );
        first.focus();
        expect(focused(first)).toBe('free');
    });

    it('disables every radio while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(
            html`<hmi-radio-group disabled .options=${OPTIONS}></hmi-radio-group>`,
        );
        expect(radios(el).every((r) => native(r).disabled)).toBe(true);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-radio-group name="n" .options=${OPTIONS}></hmi-radio-group></fieldset>`,
            host,
        );
        const inner = host.querySelector('hmi-radio-group') as HmiRadioGroup;
        await settle(inner);
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await settle(inner);
        expect(native(radios(inner)[0] as HmiRadio).disabled).toBe(true);
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<form @submit=${(e: Event) => e.preventDefault()}>${inner}</form>`,
                host,
            );
            const el = host.querySelector('hmi-radio-group') as HmiRadioGroup;
            await settle(el);
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the chosen value under its name, and nothing while none is chosen', async () => {
            const { form, el } = await formFixture(
                html`<hmi-radio-group name="plan" .options=${OPTIONS}></hmi-radio-group>`,
            );
            expect(new FormData(form).has('plan')).toBe(false);
            await choose(el, 1);
            expect(new FormData(form).getAll('plan')).toEqual(['pro']);
        });

        it('submits nothing for a value no option has', async () => {
            const { form, el } = await formFixture(
                html`<hmi-radio-group name="plan" value="gold" .options=${OPTIONS}></hmi-radio-group>`,
            );
            expect(el.value).toBe('gold');
            expect(new FormData(form).has('plan')).toBe(false);
            el.options = [...OPTIONS, { value: 'gold', label: 'Gold' }];
            await settle(el);
            expect(new FormData(form).get('plan')).toBe('gold');
        });

        it('restores the initial value on reset, or default-value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-radio-group name="plan" value="free" .options=${OPTIONS}></hmi-radio-group>`,
            );
            await choose(el, 1);
            form.reset();
            await settle(el);
            expect(el.value).toBe('free');
            expect(radios(el)[0]?.checked).toBe(true);
            const withDefault = await formFixture(
                html`<hmi-radio-group name="plan" default-value="pro" .options=${OPTIONS}></hmi-radio-group>`,
            );
            expect(withDefault.el.value).toBe('pro');
        });

        it('is invalid while required and nothing is chosen, and a failed submit focuses the first enabled radio', async () => {
            const { form, el } = await formFixture(
                html`<hmi-radio-group name="plan" required .options=${[{ value: 'a', label: 'A', disabled: true }, ...OPTIONS]}></hmi-radio-group>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            form.requestSubmit();
            await settle(el);
            expect(
                (el.shadowRoot?.activeElement as HmiRadio | null)?.value,
            ).toBe('free');
            await choose(el, 2);
            expect(el.checkValidity()).toBe(true);
        });

        it('draws and reads as invalid after a failed submit, until the user chooses or the form resets', async () => {
            const { form, el } = await formFixture(
                html`<hmi-radio-group name="plan" required style="--error: rgb(200, 0, 0); --outline: rgb(90, 90, 90)" .options=${OPTIONS}></hmi-radio-group>`,
            );
            const edge = (r: HmiRadio) =>
                getComputedStyle(
                    r.shadowRoot?.querySelector('[part~="box"]') as Element,
                ).borderTopColor;
            const error = 'rgb(200, 0, 0)';
            const [free, , team] = radios(el) as [HmiRadio, HmiRadio, HmiRadio];
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(edge(free)).not.toBe(error);
            form.requestSubmit();
            await settle(el);
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(edge(free)).toBe(error);
            // A disabled option the user can't choose keeps its colours.
            expect(edge(team)).not.toBe(error);
            await choose(el, 1);
            await settle(el);
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.reset();
            await settle(el);
            form.requestSubmit();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            form.reset();
            await settle(el);
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('is invalid with the error text, shown below and marked on the group', async () => {
            const { el } = await formFixture(
                html`<hmi-radio-group name="plan" error="Pick a plan" hint="Hint" style="--error: rgb(200, 0, 0)" .options=${OPTIONS}></hmi-radio-group>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Pick a plan');
            expect(part(el, 'error').textContent?.trim()).toBe('Pick a plan');
            expect(part(el, 'hint')).toBeNull();
            const base = part(el, 'base');
            expect(base.getAttribute('aria-invalid')).toBe('true');
            expect(base.ariaDescribedByElements).toEqual([part(el, 'error')]);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            const box = radios(el)[0]?.shadowRoot?.querySelector(
                '[part~="box"]',
            ) as Element;
            expect(getComputedStyle(box).borderTopColor).toBe('rgb(200, 0, 0)');
        });

        it('shows the hint without an error', async () => {
            const { el } = await formFixture(
                html`<hmi-radio-group hint="Pick one" .options=${OPTIONS}></hmi-radio-group>`,
            );
            expect(part(el, 'hint').textContent?.trim()).toBe('Pick one');
        });
    });
});

describe('RadioGroup (React wrapper)', () => {
    it('maps onChange to hmi-change and takes options', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[] = [];
        await act(async () => {
            root.render(
                createElement(RadioGroup, {
                    name: 'plan',
                    options: OPTIONS,
                    onChange: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector('hmi-radio-group') as HmiRadioGroup;
        await settle(el);
        await choose(el, 1);
        expect(seen).toEqual(['pro']);
        await act(async () => root.unmount());
    });
});
