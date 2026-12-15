import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import './segmented-control.js';
import type {
    HmiSegmentedControl,
    SegmentedControlChangeDetail,
    SegmentedControlOption,
} from './segmented-control.js';
import { SegmentedControl } from './segmented-control.react.js';

const OPTIONS: SegmentedControlOption[] = [
    { value: 'list', label: 'List' },
    { value: 'grid', label: 'Grid' },
    { value: 'map', label: 'Map', disabled: true },
    { value: 'table', label: 'Table' },
];

async function settle(el: HmiSegmentedControl) {
    await el.updateComplete;
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector(
        'hmi-segmented-control',
    ) as HmiSegmentedControl;
    await settle(el);
    return el;
}

const segs = (el: HmiSegmentedControl) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="segment"]') ?? [],
    );
const radios = (el: HmiSegmentedControl) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLInputElement>(
            'input[type="radio"]',
        ) ?? [],
    );
const part = (el: HmiSegmentedControl, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const checked = (el: HmiSegmentedControl) => radios(el).map((r) => r.checked);
const focused = (el: HmiSegmentedControl) =>
    (el.shadowRoot?.activeElement as HTMLInputElement | null)?.value;
const choose = async (el: HmiSegmentedControl, index: number) => {
    radios(el)[index]?.click();
    await settle(el);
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

describe('hmi-segmented-control', () => {
    it('registers', () => {
        expect(customElements.get('hmi-segmented-control')).toBeDefined();
    });

    it('renders a native radio per option inside a radiogroup, at each size', async () => {
        const el = await fixture(
            html`<hmi-segmented-control .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(part(el, 'base').getAttribute('role')).toBe('radiogroup');
        expect(radios(el)).toHaveLength(4);
        expect(new Set(radios(el).map((r) => r.name)).size).toBe(1);
        expect(segs(el)[1]?.textContent?.trim()).toBe('Grid');
        expect(segs(el)[0]?.getBoundingClientRect().height).toBe(36);
        const small = await fixture(
            html`<hmi-segmented-control size="small" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(segs(small)[0]?.getBoundingClientRect().height).toBe(28);
        const large = await fixture(
            html`<hmi-segmented-control size="large" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(segs(large)[0]?.getBoundingClientRect().height).toBe(44);
    });

    it('takes options as a property only: an attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-segmented-control options='[{"value":"a","label":"A"}]'></hmi-segmented-control>`,
        );
        expect(el.options).toEqual([]);
        expect(segs(el)).toHaveLength(0);
    });

    it('stretches to the width with full-width', async () => {
        const host = document.createElement('div');
        host.style.width = '600px';
        document.body.append(host);
        render(
            html`<hmi-segmented-control full-width .options=${OPTIONS}></hmi-segmented-control>`,
            host,
        );
        const el = host.querySelector(
            'hmi-segmented-control',
        ) as HmiSegmentedControl;
        await settle(el);
        expect(part(el, 'base').getBoundingClientRect().width).toBe(600);
    });

    it('keeps its labels inside a narrow container: the padding gives way, then labels wrap', async () => {
        const host = document.createElement('div');
        host.style.width = '200px';
        document.body.append(host);
        render(
            html`<hmi-segmented-control style="--space-2: 8px; --space-7: 28px" .options=${[
                { value: 'a', label: 'Calendar' },
                { value: 'b', label: 'Timeline' },
                { value: 'c', label: 'Late afternoon' },
            ]}></hmi-segmented-control>
            <hmi-segmented-control style="--space-2: 8px; --space-7: 28px" .options=${[
                { value: 'a', label: 'List' },
                { value: 'b', label: 'Grid' },
            ]}></hmi-segmented-control>`,
            host,
        );
        const [tight, roomy] = Array.from(
            host.querySelectorAll<HmiSegmentedControl>('hmi-segmented-control'),
        ) as [HmiSegmentedControl, HmiSegmentedControl];
        await settle(tight);
        await settle(roomy);
        const box = host.getBoundingClientRect();
        expect(
            part(tight, 'base').getBoundingClientRect().right,
        ).toBeLessThanOrEqual(box.right);
        for (const seg of segs(tight)) {
            const label = seg
                .querySelector('[part~="segment-label"]')
                ?.getBoundingClientRect() as DOMRect;
            const outer = seg.getBoundingClientRect();
            expect(label.left).toBeGreaterThanOrEqual(outer.left);
            expect(label.right).toBeLessThanOrEqual(outer.right);
        }
        // With room, each segment keeps its full side padding.
        const seg = segs(roomy)[0] as HTMLElement;
        const label = seg
            .querySelector('[part~="segment-label"]')
            ?.getBoundingClientRect() as DOMRect;
        expect(Math.round(label.left - seg.getBoundingClientRect().left)).toBe(
            28,
        );
    });

    it('nests each segment in the track: its corners are the track’s less the inset', async () => {
        const el = await fixture(
            html`<hmi-segmented-control
                value="grid"
                style="--corner-tl: 20px; --corner-tr: 20px; --corner-br: 20px; --corner-bl: 20px"
                .options=${OPTIONS}
            ></hmi-segmented-control>`,
        );
        for (const seg of segs(el)) {
            expect(getComputedStyle(seg).borderTopLeftRadius).toBe('16px');
            expect(getComputedStyle(seg).borderBottomRightRadius).toBe('16px');
        }
    });

    it('checks the radio of the value, and disables the disabled option', async () => {
        const el = await fixture(
            html`<hmi-segmented-control value="grid" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(checked(el)).toEqual([false, true, false, false]);
        expect(radios(el)[2]?.disabled).toBe(true);
    });

    it('fills the chosen segment with the primary colour', async () => {
        const el = await fixture(
            html`<hmi-segmented-control
                value="grid"
                style="--primary: rgb(10, 20, 30); --on-primary: rgb(250, 250, 250)"
                .options=${OPTIONS}
            ></hmi-segmented-control>`,
        );
        const chosen = getComputedStyle(segs(el)[1] as HTMLElement);
        expect(chosen.backgroundColor).toBe('rgb(10, 20, 30)');
        expect(chosen.color).toBe('rgb(250, 250, 250)');
        expect(
            getComputedStyle(segs(el)[0] as HTMLElement).backgroundColor,
        ).toBe('rgba(0, 0, 0, 0)');
    });

    it('chooses on a click and fires hmi-change once with the value; the inner change stays inside', async () => {
        const el = await fixture(
            html`<hmi-segmented-control value="list" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        const seen: string[] = [];
        const outer: string[] = [];
        el.addEventListener('hmi-change', (e) =>
            seen.push(
                (e as CustomEvent<SegmentedControlChangeDetail>).detail.value,
            ),
        );
        el.addEventListener('change', () => outer.push('change'));
        (segs(el)[1] as HTMLElement).click();
        await settle(el);
        expect(el.value).toBe('grid');
        expect(checked(el)).toEqual([false, true, false, false]);
        (segs(el)[1] as HTMLElement).click();
        await settle(el);
        expect(seen).toEqual(['grid']);
        expect(outer).toEqual([]);
    });

    it('fires nothing for a value set from code', async () => {
        const el = await fixture(
            html`<hmi-segmented-control value="list" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        const seen: unknown[] = [];
        el.addEventListener('hmi-change', (e) => seen.push(e));
        el.value = 'table';
        await settle(el);
        expect(checked(el)).toEqual([false, false, false, true]);
        expect(seen).toEqual([]);
    });

    describe('keyboard, as native radios', () => {
        it('moves and chooses with the arrow keys, skipping disabled segments and wrapping', async () => {
            const el = await fixture(
                html`<hmi-segmented-control value="list" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            const seen: string[] = [];
            el.addEventListener('hmi-change', (e) =>
                seen.push(
                    (e as CustomEvent<SegmentedControlChangeDetail>).detail
                        .value,
                ),
            );
            el.focus();
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe('grid');
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe('table');
            expect(focused(el)).toBe('table');
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.value).toBe('list');
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(el.value).toBe('table');
            expect(seen).toEqual(['grid', 'table', 'list', 'table']);
        });

        it('swaps Left and Right in right-to-left text', async () => {
            const el = await fixture(
                html`<hmi-segmented-control dir="rtl" value="list" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            el.focus();
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(el.value).toBe('grid');
        });

        it('leaves Alt with an arrow to the browser', async () => {
            const el = await fixture(
                html`<hmi-segmented-control value="list" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            el.focus();
            await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
            await settle(el);
            expect(el.value).toBe('list');
        });

        it('keeps one tab stop: the chosen segment, else the first enabled one, also when the chosen one is disabled', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            const first = [{ value: 'off', label: 'Off', disabled: true }];
            render(
                html`<button>before</button>
                    <hmi-segmented-control id="chosen" value="table" .options=${OPTIONS}></hmi-segmented-control>
                    <hmi-segmented-control id="none" .options=${[...first, ...OPTIONS]}></hmi-segmented-control>
                    <hmi-segmented-control id="disabled" value="map" .options=${OPTIONS}></hmi-segmented-control>`,
                host,
            );
            const get = (id: string) =>
                host.querySelector(`#${id}`) as HmiSegmentedControl;
            for (const id of ['chosen', 'none', 'disabled'])
                await settle(get(id));
            (host.querySelector('button') as HTMLButtonElement).focus();
            await userEvent.tab();
            expect(focused(get('chosen'))).toBe('table');
            await userEvent.tab();
            expect(focused(get('none'))).toBe('list');
            await userEvent.tab();
            expect(focused(get('disabled'))).toBe('list');
        });
    });

    it('lets a listener veto a choice by setting value back', async () => {
        const el = await fixture(
            html`<hmi-segmented-control value="list" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        el.addEventListener('hmi-change', () => {
            el.value = 'list';
        });
        await choose(el, 1);
        expect(el.value).toBe('list');
        expect(checked(el)).toEqual([true, false, false, false]);
    });

    it('takes a rich label and an icon from the label-<value> and icon-<value> slots', async () => {
        const el = await fixture(
            html`<hmi-segmented-control .options=${OPTIONS}
                ><b slot="label-grid">Grid view</b
                ><svg slot="icon-list" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
            ></hmi-segmented-control>`,
        );
        const slot = (name: string) =>
            el.shadowRoot?.querySelector(
                `slot[name="${name}"]`,
            ) as HTMLSlotElement;
        expect(slot('label-grid').assignedElements()).toHaveLength(1);
        expect(slot('label-list').assignedElements()).toHaveLength(0);
        expect(slot('icon-list').assignedElements()).toHaveLength(1);
        const icons =
            el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="icon"]');
        expect(icons?.[0]?.hidden).toBe(false);
        expect(icons?.[1]?.hidden).toBe(true);
    });

    it('names the group by the label, else the host aria-label, and makes no name up', async () => {
        const labelled = await fixture(
            html`<hmi-segmented-control label="View" required .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(part(labelled, 'base').ariaLabelledByElements).toEqual([
            part(labelled, 'label'),
        ]);
        expect(part(labelled, 'label').textContent).toContain('*');
        const named = await fixture(
            html`<hmi-segmented-control aria-label="Layout" .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(part(named, 'base').getAttribute('aria-label')).toBe('Layout');
        named.setAttribute('aria-label', 'Page layout');
        await settle(named);
        expect(part(named, 'base').getAttribute('aria-label')).toBe(
            'Page layout',
        );
        const nameless = await fixture(
            html`<hmi-segmented-control .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(part(nameless, 'base').hasAttribute('aria-label')).toBe(false);
    });

    it('is named and described as a native field: host ARIA, a label for it, a label around it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="sc-name">Zoom</span><span id="sc-desc">Applies to every page</span>
                <hmi-segmented-control id="by-ref" label="View" aria-labelledby="sc-name" aria-describedby="sc-desc" aria-description="Pick one" .options=${OPTIONS}></hmi-segmented-control>
                <label for="by-for">Period</label><hmi-segmented-control id="by-for" .options=${OPTIONS}></hmi-segmented-control>
                <label>Theme <hmi-segmented-control id="around" .options=${OPTIONS}></hmi-segmented-control></label>`,
            host,
        );
        const get = (id: string) =>
            host.querySelector(`#${id}`) as HmiSegmentedControl;
        for (const id of ['by-ref', 'by-for', 'around']) await settle(get(id));
        const byRef = part(get('by-ref'), 'base');
        expect(byRef.ariaLabelledByElements).toEqual([
            host.querySelector('#sc-name'),
        ]);
        expect(byRef.ariaDescribedByElements).toEqual([
            host.querySelector('#sc-desc'),
        ]);
        expect(byRef.getAttribute('aria-description')).toBe('Pick one');
        expect(part(get('by-for'), 'base').ariaLabelledByElements).toEqual([
            host.querySelector('label[for="by-for"]'),
        ]);
        expect(part(get('around'), 'base').getAttribute('aria-label')).toBe(
            'Theme',
        );
    });

    it('gives focus to the chosen segment, else the first enabled one, from focus() and from a label', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<label for="sc-focus">View</label><hmi-segmented-control id="sc-focus" value="table" .options=${OPTIONS}></hmi-segmented-control>
                <hmi-segmented-control id="sc-first" .options=${[{ value: 'a', label: 'A', disabled: true }, ...OPTIONS]}></hmi-segmented-control>`,
            host,
        );
        const el = host.querySelector('#sc-focus') as HmiSegmentedControl;
        const first = host.querySelector('#sc-first') as HmiSegmentedControl;
        await settle(el);
        await settle(first);
        // Nothing takes focus as the page loads.
        expect(document.activeElement).toBe(document.body);
        el.focus();
        expect(focused(el)).toBe('table');
        (document.activeElement as HTMLElement).blur();
        (host.querySelector('label') as HTMLLabelElement).click();
        expect(focused(el)).toBe('table');
        first.focus();
        expect(focused(first)).toBe('list');
    });

    it('disables every segment while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(
            html`<hmi-segmented-control disabled .options=${OPTIONS}></hmi-segmented-control>`,
        );
        expect(radios(el).every((r) => r.disabled)).toBe(true);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-segmented-control name="n" .options=${OPTIONS}></hmi-segmented-control></fieldset>`,
            host,
        );
        const inner = host.querySelector(
            'hmi-segmented-control',
        ) as HmiSegmentedControl;
        await settle(inner);
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await settle(inner);
        expect(radios(inner).every((r) => r.disabled)).toBe(true);
    });

    it('draws the chosen segment in Highlight and the ring as an outline in forced colours', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button>before</button><hmi-segmented-control value="grid" style="--focus-ring: rgb(1, 2, 3)" .options=${OPTIONS}></hmi-segmented-control>`,
            host,
        );
        const el = host.querySelector(
            'hmi-segmented-control',
        ) as HmiSegmentedControl;
        await settle(el);
        (host.querySelector('button') as HTMLButtonElement).focus();
        await userEvent.tab();
        expect(focused(el)).toBe('grid');
        expect(segs(el)[1]?.matches(':has(:focus-visible)')).toBe(true);
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            const [list, grid, map] = segs(el).map((s) =>
                getComputedStyle(s),
            ) as [
                CSSStyleDeclaration,
                CSSStyleDeclaration,
                CSSStyleDeclaration,
            ];
            expect(grid.backgroundColor).toBe(colour('Highlight'));
            expect(grid.color).toBe(colour('HighlightText'));
            expect(grid.outlineStyle).toBe('solid');
            expect(list.backgroundColor).not.toBe(colour('Highlight'));
            expect(map.color).toBe(colour('GrayText'));
        });
    });

    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-segmented-control
                style="--duration-short-2: 200ms; --easing-standard: ease"
                .options=${OPTIONS}
            ></hmi-segmented-control>`,
        );
        expect(
            getComputedStyle(segs(el)[0] as HTMLElement).transitionDuration,
        ).toBe('0.2s, 0.2s');
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(
                    getComputedStyle(segs(el)[0] as HTMLElement)
                        .transitionProperty,
                ).toBe('none');
                expect(
                    getComputedStyle(segs(el)[0] as HTMLElement)
                        .transitionDuration,
                ).toBe('0s');
            },
        );
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}<button>Send</button></form>`, host);
            const el = host.querySelector(
                'hmi-segmented-control',
            ) as HmiSegmentedControl;
            await settle(el);
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the chosen value under its name, and nothing while none is chosen', async () => {
            const { form, el } = await formFixture(
                html`<hmi-segmented-control name="view" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            expect(new FormData(form).has('view')).toBe(false);
            await choose(el, 1);
            expect(new FormData(form).get('view')).toBe('grid');
        });

        it('submits nothing for a value no option has', async () => {
            const { form } = await formFixture(
                html`<hmi-segmented-control name="view" value="gold" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            expect(new FormData(form).has('view')).toBe(false);
        });

        it('restores the initial value on reset, or default-value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-segmented-control name="view" value="list" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            await choose(el, 1);
            form.reset();
            await settle(el);
            expect(el.value).toBe('list');
            expect(checked(el)).toEqual([true, false, false, false]);
            const withDefault = await formFixture(
                html`<hmi-segmented-control name="view" default-value="table" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            expect(withDefault.el.value).toBe('table');
        });

        it('is invalid while required and nothing is chosen, with the browser’s message, and a failed submit focuses the first enabled segment', async () => {
            const { form, el } = await formFixture(
                html`<hmi-segmented-control name="view" required .options=${[{ value: 'a', label: 'A', disabled: true }, ...OPTIONS]}></hmi-segmented-control>`,
            );
            const native = document.createElement('input');
            native.type = 'radio';
            native.name = 'sc-native';
            native.required = true;
            form.append(native);
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe(native.validationMessage);
            native.remove();
            form.requestSubmit();
            await settle(el);
            expect(focused(el)).toBe('list');
            await choose(el, 2);
            expect(el.checkValidity()).toBe(true);
        });

        it('draws and reads as invalid after a failed submit, until the user chooses or the form resets', async () => {
            const { form, el } = await formFixture(
                html`<hmi-segmented-control name="view" required style="--error: rgb(200, 0, 0)" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            const edge = () =>
                getComputedStyle(part(el, 'base')).borderTopColor;
            const error = 'rgb(200, 0, 0)';
            expect(part(el, 'base').hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(edge()).not.toBe(error);
            form.requestSubmit();
            await settle(el);
            expect(part(el, 'base').getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(edge()).toBe(error);
            await choose(el, 1);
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
                html`<hmi-segmented-control name="view" value="list" error="Not allowed" hint="Hint" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Not allowed');
            expect(part(el, 'error').textContent?.trim()).toBe('Not allowed');
            expect(part(el, 'hint')).toBeNull();
            const base = part(el, 'base');
            expect(base.getAttribute('aria-invalid')).toBe('true');
            expect(base.ariaDescribedByElements).toEqual([part(el, 'error')]);
            expect(el.matches(':state(user-invalid)')).toBe(true);
        });

        it('is valid when not required and nothing is chosen', async () => {
            const { el } = await formFixture(
                html`<hmi-segmented-control name="view" .options=${OPTIONS}></hmi-segmented-control>`,
            );
            expect(el.checkValidity()).toBe(true);
        });
    });
});

describe('SegmentedControl (React wrapper)', () => {
    it('maps onChange to hmi-change and takes options', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[] = [];
        await act(async () => {
            root.render(
                createElement(SegmentedControl, {
                    options: OPTIONS,
                    onChange: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector(
            'hmi-segmented-control',
        ) as HmiSegmentedControl;
        await settle(el);
        radios(el)[1]?.click();
        expect(seen).toEqual(['grid']);
        await act(async () => root.unmount());
    });
});
