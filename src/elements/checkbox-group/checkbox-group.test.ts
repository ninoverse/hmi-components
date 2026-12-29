import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './checkbox-group.js';
import type { HmiCheckbox } from '../checkbox/checkbox.js';
import type {
    CheckboxGroupChangeDetail,
    CheckboxOption,
    HmiCheckboxGroup,
} from './checkbox-group.js';
import { CheckboxGroup } from './checkbox-group.react.js';

const OPTIONS: CheckboxOption[] = [
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'Text message' },
    { value: 'push', label: 'Push notification' },
    { value: 'fax', label: 'Fax (disabled)', disabled: true },
];

const boxes = (el: HmiCheckboxGroup) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HmiCheckbox>(
            'hmi-checkbox[part~="checkbox"]',
        ) ?? [],
    );
const selectAll = (el: HmiCheckboxGroup) =>
    el.shadowRoot?.querySelector<HmiCheckbox>(
        'hmi-checkbox[part~="select-all"]',
    ) ?? null;
const native = (box: HmiCheckbox) =>
    box.shadowRoot?.querySelector('input') as HTMLInputElement;
const part = (el: HmiCheckboxGroup, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;

async function settle(el: HmiCheckboxGroup) {
    await el.updateComplete;
    const all = [...boxes(el), selectAll(el)].filter(
        (box): box is HmiCheckbox => box !== null,
    );
    await Promise.all(all.map((box) => box.updateComplete));
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-checkbox-group') as HmiCheckboxGroup;
    await settle(el);
    return el;
}

const tick = async (el: HmiCheckboxGroup, index: number) => {
    const input = native(boxes(el)[index] as HmiCheckbox);
    input.focus();
    input.click();
    await settle(el);
};

const clickSelectAll = async (el: HmiCheckboxGroup) => {
    native(selectAll(el) as HmiCheckbox).click();
    await settle(el);
};

/* Focus leaves the group for a button after it. */
const leave = async (el: HmiCheckboxGroup) => {
    const after = document.createElement('button');
    el.after(after);
    after.focus();
    await settle(el);
};

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-checkbox-group', () => {
    it('registers', () => {
        expect(customElements.get('hmi-checkbox-group')).toBeDefined();
    });

    it('renders a checkbox per option, in a column, with the label text', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        const rect = part(el, 'base').getBoundingClientRect();
        expect(rect.width).toBeGreaterThan(0);
        expect(rect.height).toBeGreaterThan(0);
        expect(boxes(el).map((box) => box.value)).toEqual([
            'email',
            'sms',
            'push',
            'fax',
        ]);
        expect(boxes(el)[1]?.textContent?.trim()).toBe('Text message');
        const [a, b] = boxes(el).map(
            (box) => box.getBoundingClientRect().top,
        ) as [number, number];
        expect(b).toBeGreaterThan(a);
        expect(selectAll(el)).toBeNull();
    });

    it('takes options and value as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group options='[{"value":"a","label":"A"}]' value='["a"]'></hmi-checkbox-group>`,
        );
        expect(boxes(el)).toHaveLength(0);
        expect(el.value).toEqual([]);
    });

    it('reflects orientation, and lays a horizontal group out in a row', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(el.orientation).toBe('vertical');
        el.orientation = 'horizontal';
        await settle(el);
        expect(el.getAttribute('orientation')).toBe('horizontal');
        const [a, b] = boxes(el).map((box) => box.getBoundingClientRect()) as [
            DOMRect,
            DOMRect,
        ];
        expect(b.top).toBe(a.top);
        expect(b.left).toBeGreaterThanOrEqual(a.right);
        el.setAttribute('orientation', 'vertical');
        await settle(el);
        expect(el.orientation).toBe('vertical');
    });

    it('boolean attribute presence: disabled and required', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group disabled required .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(el.disabled).toBe(true);
        expect(el.required).toBe(true);
        el.removeAttribute('disabled');
        el.removeAttribute('required');
        await settle(el);
        expect(el.disabled).toBe(false);
        expect(el.required).toBe(false);
    });

    it('ticks the boxes of the value, and disables the disabled option', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .value=${['push', 'email']} .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(boxes(el).map((box) => box.checked)).toEqual([
            true,
            false,
            true,
            false,
        ]);
        expect(native(boxes(el)[3] as HmiCheckbox).disabled).toBe(true);
        expect(native(boxes(el)[0] as HmiCheckbox).disabled).toBe(false);
    });

    it('dispatches hmi-change with detail, in the options order, and keeps the inner event inside', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        const seen: CustomEvent<CheckboxGroupChangeDetail>[] = [];
        document.addEventListener('hmi-change', (e) =>
            seen.push(e as CustomEvent<CheckboxGroupChangeDetail>),
        );
        await tick(el, 2);
        await tick(el, 0);
        expect(el.value).toEqual(['email', 'push']);
        await tick(el, 2);
        expect(el.value).toEqual(['email']);
        expect(seen.map((e) => e.detail)).toEqual([
            { value: ['push'] },
            { value: ['email', 'push'] },
            { value: ['email'] },
        ]);
        expect(seen.every((e) => e.target === el)).toBe(true);
        expect(seen[0]?.bubbles).toBe(true);
        expect(seen[0]?.composed).toBe(true);
        expect(seen[0]?.cancelable).toBe(false);
    });

    it('fires nothing for a value set from code', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        let fired = 0;
        el.addEventListener('hmi-change', () => fired++);
        el.value = ['sms'];
        await settle(el);
        expect(boxes(el)[1]?.checked).toBe(true);
        expect(fired).toBe(0);
    });

    it('lets a listener veto a change by setting value back', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .value=${['email']} .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        const before = el.value;
        el.addEventListener('hmi-change', () => {
            el.value = before;
        });
        await tick(el, 1);
        expect(el.value).toEqual(['email']);
        expect(boxes(el).map((box) => box.checked)).toEqual([
            true,
            false,
            false,
            false,
        ]);
    });

    it('keeps a value no option has, after the known ones, until an option has it', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group name="n" .value=${['pager', 'email']} .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        await tick(el, 1);
        expect(el.value).toEqual(['email', 'sms', 'pager']);
        el.options = [...OPTIONS, { value: 'pager', label: 'Pager' }];
        await settle(el);
        expect(boxes(el)[4]?.checked).toBe(true);
    });

    it('projects the label-<value> slot', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}><b slot="label-sms">SMS</b></hmi-checkbox-group>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot[name="label-sms"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        const other = el.shadowRoot?.querySelector(
            'slot[name="label-email"]',
        ) as HTMLSlotElement;
        expect(other.assignedElements()).toHaveLength(0);
        expect(boxes(el)[0]?.textContent?.trim()).toBe('Email');
    });

    it('draws an option hint under its label, describing that box', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${[{ value: 'sms', label: 'Text message', hint: 'Standard rates apply' }, { value: 'email', label: 'Email' }]}></hmi-checkbox-group>`,
        );
        const [sms, email] = boxes(el) as [HmiCheckbox, HmiCheckbox];
        const hint = sms.shadowRoot?.querySelector('[part~="hint"]') as Element;
        expect(hint.textContent?.trim()).toBe('Standard rates apply');
        expect(native(sms).ariaDescribedByElements).toEqual([hint]);
        expect(email.shadowRoot?.querySelector('[part~="hint"]')).toBeNull();
    });

    it("exports each box's box, label and hint as parts", async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<style>.parts::part(box){border-radius:3px}.parts::part(option-label){font-style:italic}.parts::part(option-hint){font-weight:700}</style>
                <hmi-checkbox-group class="parts" select-all .options=${[{ value: 'a', label: 'A', hint: 'Hint' }]}></hmi-checkbox-group>`,
            host,
        );
        const el = host.querySelector('hmi-checkbox-group') as HmiCheckboxGroup;
        await settle(el);
        const inner = (box: HmiCheckbox, name: string) =>
            getComputedStyle(
                box.shadowRoot?.querySelector(`[part~="${name}"]`) as Element,
            );
        const box = boxes(el)[0] as HmiCheckbox;
        expect(inner(box, 'box').borderTopLeftRadius).toBe('3px');
        expect(inner(box, 'label').fontStyle).toBe('italic');
        expect(inner(box, 'hint').fontWeight).toBe('700');
        expect(
            inner(selectAll(el) as HmiCheckbox, 'box').borderTopLeftRadius,
        ).toBe('3px');
    });

    it('names the group by the label, with a * when a rule asks for one, else the host aria-label', async () => {
        const plain = await fixture(
            html`<hmi-checkbox-group label="Notify me by" .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(part(plain, 'base').ariaLabelledByElements).toEqual([
            part(plain, 'label'),
        ]);
        expect(part(plain, 'label').textContent).not.toContain('*');
        for (const rule of ['required', 'min="2"']) {
            const host = document.createElement('div');
            document.body.append(host);
            host.innerHTML = `<hmi-checkbox-group label="Channels" ${rule}></hmi-checkbox-group>`;
            const el = host.firstElementChild as HmiCheckboxGroup;
            await settle(el);
            expect(part(el, 'label').textContent).toContain('*');
        }
        const named = await fixture(
            html`<hmi-checkbox-group aria-label="Channels" .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(part(named, 'base').getAttribute('aria-label')).toBe('Channels');
    });

    it('is named and described as a native field: host ARIA, a label for it, a label around it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="cg-name">Alerts</span><span id="cg-desc">Sent at once</span>
                <hmi-checkbox-group id="by-ref" label="Channels" aria-labelledby="cg-name" aria-describedby="cg-desc" aria-description="Pick any" .options=${OPTIONS}></hmi-checkbox-group>
                <label for="by-for">Days</label><hmi-checkbox-group id="by-for" .options=${OPTIONS}></hmi-checkbox-group>
                <label>Extras <hmi-checkbox-group id="around" .options=${OPTIONS}></hmi-checkbox-group></label>`,
            host,
        );
        const get = (id: string) =>
            host.querySelector(`#${id}`) as HmiCheckboxGroup;
        for (const id of ['by-ref', 'by-for', 'around']) await settle(get(id));
        const byRef = part(get('by-ref'), 'base');
        expect(byRef.ariaLabelledByElements).toEqual([
            host.querySelector('#cg-name'),
        ]);
        expect(byRef.ariaDescribedByElements).toEqual([
            host.querySelector('#cg-desc'),
        ]);
        expect(byRef.getAttribute('aria-description')).toBe('Pick any');
        expect(part(get('by-for'), 'base').ariaLabelledByElements).toEqual([
            host.querySelector('label[for="by-for"]'),
        ]);
        expect(part(get('around'), 'base').getAttribute('aria-label')).toBe(
            'Extras',
        );
    });

    it('gives each box a Tab stop of its own, and focus() to the first', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(
            boxes(el).every((box) => !native(box).hasAttribute('tabindex')),
        ).toBe(true);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(boxes(el)[0]);
    });

    it('disables every box while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group disabled select-all .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        expect(boxes(el).every((box) => native(box).disabled)).toBe(true);
        expect(native(selectAll(el) as HmiCheckbox).disabled).toBe(true);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-checkbox-group name="n" .options=${OPTIONS}></hmi-checkbox-group></fieldset>`,
            host,
        );
        const inner = host.querySelector(
            'hmi-checkbox-group',
        ) as HmiCheckboxGroup;
        await settle(inner);
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await settle(inner);
        expect(native(boxes(inner)[0] as HmiCheckbox).disabled).toBe(true);
    });

    describe('select all', () => {
        it('ticks every enabled option, clears them once all are, and leaves a disabled one as it was', async () => {
            const el = await fixture(
                html`<hmi-checkbox-group select-all="All channels" .value=${['fax']} .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            const all = selectAll(el) as HmiCheckbox;
            expect(all.textContent?.trim()).toBe('All channels');
            const seen: string[][] = [];
            el.addEventListener('hmi-change', (e) =>
                seen.push(
                    (e as CustomEvent<CheckboxGroupChangeDetail>).detail.value,
                ),
            );
            await clickSelectAll(el);
            expect(el.value).toEqual(['email', 'sms', 'push', 'fax']);
            expect(all.checked).toBe(true);
            expect(all.indeterminate).toBe(false);
            await clickSelectAll(el);
            expect(el.value).toEqual(['fax']);
            expect(all.checked).toBe(false);
            expect(seen).toEqual([['email', 'sms', 'push', 'fax'], ['fax']]);
        });

        it('shows a dash while only some options are ticked', async () => {
            const el = await fixture(
                html`<hmi-checkbox-group select-all .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            const all = selectAll(el) as HmiCheckbox;
            expect(all.textContent?.trim()).toBe('Select all');
            expect(all.indeterminate).toBe(false);
            await tick(el, 1);
            expect(all.indeterminate).toBe(true);
            expect(all.checked).toBe(false);
            await tick(el, 0);
            await tick(el, 2);
            expect(all.checked).toBe(true);
            expect(all.indeterminate).toBe(false);
            // From the dash, select all ticks the rest.
            await tick(el, 0);
            await clickSelectAll(el);
            expect(el.value).toEqual(['email', 'sms', 'push']);
        });

        it('lines the options up with its label, and never shows with max', async () => {
            const el = await fixture(
                html`<hmi-checkbox-group select-all style="--space-5: 12px" .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            const label = (
                selectAll(el) as HmiCheckbox
            ).shadowRoot?.querySelector('[part~="label"]') as Element;
            const first = boxes(el)[0] as HmiCheckbox;
            expect(first.getBoundingClientRect().left).toBeCloseTo(
                label.getBoundingClientRect().left,
                0,
            );
            el.max = 2;
            await settle(el);
            expect(selectAll(el)).toBeNull();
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
                'hmi-checkbox-group',
            ) as HmiCheckboxGroup;
            await settle(el);
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits its value and resets: an entry per ticked option under its name', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox-group name="notify" .value=${['sms']} .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(new FormData(form).getAll('notify')).toEqual(['sms']);
            await tick(el, 2);
            await tick(el, 0);
            expect(new FormData(form).getAll('notify')).toEqual([
                'email',
                'sms',
                'push',
            ]);
            form.reset();
            await settle(el);
            expect(el.value).toEqual(['sms']);
            expect(boxes(el).map((box) => box.checked)).toEqual([
                false,
                true,
                false,
                false,
            ]);
            const withDefault = await formFixture(
                html`<hmi-checkbox-group name="d" .defaultValue=${['push']} .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(withDefault.el.value).toEqual(['push']);
            await tick(withDefault.el, 0);
            withDefault.form.reset();
            await settle(withDefault.el);
            expect(withDefault.el.value).toEqual(['push']);
        });

        it('submits nothing while none is ticked, for a disabled option, or for a value no option has', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox-group name="notify" .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(new FormData(form).has('notify')).toBe(false);
            el.value = ['fax', 'pager'];
            await settle(el);
            expect(new FormData(form).has('notify')).toBe(false);
            el.disabled = true;
            el.value = ['email'];
            await settle(el);
            expect(new FormData(form).has('notify')).toBe(false);
        });

        it('is invalid while required and nothing is ticked, and a failed submit focuses the first enabled box and shows the message', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox-group name="n" label="Channels" required style="--error: rgb(200, 0, 0)" .options=${[{ value: 'x', label: 'X', disabled: true }, ...OPTIONS]}></hmi-checkbox-group>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe('Choose at least 1.');
            // Nothing shows before the user has done anything.
            expect(part(el, 'error')).toBeNull();
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            form.requestSubmit();
            await settle(el);
            expect(el.shadowRoot?.activeElement).toBe(boxes(el)[1]);
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Choose at least 1.',
            );
            expect(part(el, 'error').getAttribute('role')).toBe('alert');
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(part(el, 'base').ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            const edge = (box: HmiCheckbox) =>
                getComputedStyle(
                    box.shadowRoot?.querySelector('[part~="box"]') as Element,
                ).borderTopColor;
            expect(edge(boxes(el)[1] as HmiCheckbox)).toBe('rgb(200, 0, 0)');
            // A disabled box the user can't tick keeps its colours.
            expect(edge(boxes(el)[0] as HmiCheckbox)).not.toBe(
                'rgb(200, 0, 0)',
            );
            await tick(el, 2);
            expect(el.checkValidity()).toBe(true);
            expect(part(el, 'error')).toBeNull();
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.reset();
            await settle(el);
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
        });

        it('checks min: invalid below it, shown once the user leaves the group, not on the first tick', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox-group name="n" min="2" .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(el.validity.rangeUnderflow).toBe(true);
            expect(el.validationMessage).toBe('Choose at least 2.');
            await tick(el, 0);
            expect(el.validity.rangeUnderflow).toBe(true);
            expect(part(el, 'error')).toBeNull();
            await leave(el);
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Choose at least 2.',
            );
            await tick(el, 1);
            expect(el.validity.valid).toBe(true);
            expect(part(el, 'error')).toBeNull();
        });

        it('checks max: invalid above it, shown as soon as a tick goes over', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox-group name="n" max="2" .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            await tick(el, 0);
            await tick(el, 1);
            expect(el.validity.valid).toBe(true);
            await tick(el, 2);
            expect(el.value).toEqual(['email', 'sms', 'push']);
            expect(el.validity.rangeOverflow).toBe(true);
            expect(form.checkValidity()).toBe(false);
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Choose at most 2.',
            );
            await tick(el, 0);
            expect(el.validity.valid).toBe(true);
            expect(part(el, 'error')).toBeNull();
        });

        it('takes its own messages, with {min} and {max} for the numbers', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox-group name="n" min="1" max="1" min-message="Pick a channel ({min} or more)." max-message="Only {max} channel." .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(el.validationMessage).toBe('Pick a channel (1 or more).');
            form.requestSubmit();
            await settle(el);
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Pick a channel (1 or more).',
            );
            await tick(el, 0);
            await tick(el, 1);
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Only 1 channel.',
            );
        });

        it('is invalid with the error text, which wins over the rules, shown below and marked on the group', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox-group name="n" min="2" error="Server says no" hint="Hint" .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Server says no');
            expect(part(el, 'error').textContent?.trim()).toBe(
                'Server says no',
            );
            expect(part(el, 'hint')).toBeNull();
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
        });

        it('shows the hint without an error, describing the group', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox-group hint="Pick at least one." .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(part(el, 'hint').textContent?.trim()).toBe(
                'Pick at least one.',
            );
            expect(part(el, 'base').ariaDescribedByElements).toEqual([
                part(el, 'hint'),
            ]);
        });

        it('has no rules while disabled', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox-group name="n" required disabled .options=${OPTIONS}></hmi-checkbox-group>`,
            );
            expect(el.validity.valid).toBe(true);
        });
    });

    it('exposes roles', async () => {
        const el = await fixture(
            html`<hmi-checkbox-group label="Channels" .options=${OPTIONS}></hmi-checkbox-group>`,
        );
        const base = part(el, 'base');
        expect(base.getAttribute('role')).toBe('group');
        expect(base.hasAttribute('aria-invalid')).toBe(false);
        expect(native(boxes(el)[0] as HmiCheckbox).type).toBe('checkbox');
    });
});

describe('CheckboxGroup (React wrapper)', () => {
    it('mounts through the React wrapper: maps onChange to hmi-change and takes options and value', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[][] = [];
        await act(async () => {
            root.render(
                createElement(CheckboxGroup, {
                    name: 'notify',
                    label: 'Notify me by',
                    min: 1,
                    options: OPTIONS,
                    value: ['email'],
                    onChange: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector('hmi-checkbox-group') as HmiCheckboxGroup;
        await settle(el);
        expect(el.min).toBe(1);
        expect(boxes(el)[0]?.checked).toBe(true);
        await tick(el, 1);
        expect(seen).toEqual([['email', 'sms']]);
        await act(async () => root.unmount());
    });
});
