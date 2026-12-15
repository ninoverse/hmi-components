import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../card/card.js';
import './checkbox.js';
import type { HmiCheckbox } from './checkbox.js';
import { Checkbox } from './checkbox.react.js';

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiCheckbox>('hmi-checkbox')) {
        await el.updateComplete;
    }
    return host;
}

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiCheckbox> {
    const host = await mount(template);
    return host.querySelector('hmi-checkbox') as HmiCheckbox;
}

type AxNode = {
    role?: { value: string };
    name?: { value: string };
    properties?: { name: string; value: { value: unknown } }[];
};

/** The nodes of `role` as Chromium's accessibility tree has them. */
async function axNodes(role: string): Promise<AxNode[]> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes.filter((node) => node.role?.value === role);
}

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

/** The submissions of a form, prevented so the page stays. */
function submissions(form: HTMLFormElement): number[] {
    const log: number[] = [];
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        log.push(1);
    });
    return log;
}

const part = (el: HmiCheckbox, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const input = (el: HmiCheckbox) =>
    el.shadowRoot?.querySelector('input') as HTMLInputElement;

/** A user toggle: the native input's click, which fires `change`. */
async function toggle(el: HmiCheckbox) {
    input(el).click();
    await el.updateComplete;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-checkbox', () => {
    it('registers', () => {
        expect(customElements.get('hmi-checkbox')).toBeDefined();
    });

    it('has defaults: off, submitting "on"', async () => {
        const el = await fixture(html`<hmi-checkbox></hmi-checkbox>`);
        expect(el.checked).toBe(false);
        expect(el.value).toBe('on');
        expect(input(el).checked).toBe(false);
        expect(input(el).type).toBe('checkbox');
        const box = part(el, 'box').getBoundingClientRect();
        expect([box.width, box.height]).toEqual([20, 20]);
    });

    it('shows the label text, and hides the label part without one', async () => {
        const el = await fixture(
            html`<hmi-checkbox label="Accept"></hmi-checkbox>`,
        );
        expect(part(el, 'label').textContent?.trim()).toBe('Accept');
        expect(part(el, 'label').hidden).toBe(false);
        const bare = await fixture(html`<hmi-checkbox></hmi-checkbox>`);
        expect(part(bare, 'label').hidden).toBe(true);
    });

    it('takes a rich label from the default slot', async () => {
        const el = await fixture(
            html`<hmi-checkbox>I agree to the <a href="#x">terms</a></hmi-checkbox>`,
        );
        await el.updateComplete;
        expect(part(el, 'label').hidden).toBe(false);
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
    });

    it('toggles on a click anywhere on the row, and fires hmi-change with checked', async () => {
        const el = await fixture(
            html`<hmi-checkbox label="Accept"></hmi-checkbox>`,
        );
        const seen: boolean[] = [];
        el.addEventListener('hmi-change', (e) =>
            seen.push((e as CustomEvent<{ checked: boolean }>).detail.checked),
        );
        part(el, 'label').click();
        await el.updateComplete;
        expect(el.checked).toBe(true);
        expect(el.hasAttribute('checked')).toBe(true);
        await toggle(el);
        expect(el.checked).toBe(false);
        expect(seen).toEqual([true, false]);
    });

    it('shows the initial state from the checked attribute', async () => {
        const el = await fixture(html`<hmi-checkbox checked></hmi-checkbox>`);
        expect(input(el).checked).toBe(true);
    });

    it('lets a listener veto a toggle by setting checked back', async () => {
        const el = await fixture(html`<hmi-checkbox></hmi-checkbox>`);
        el.addEventListener('hmi-change', () => {
            el.checked = false;
        });
        await toggle(el);
        await el.updateComplete;
        expect(el.checked).toBe(false);
        expect(input(el).checked).toBe(false);
    });

    it('follows checked set from outside, without firing hmi-change', async () => {
        const el = await fixture(html`<hmi-checkbox></hmi-checkbox>`);
        let fired = 0;
        el.addEventListener('hmi-change', () => fired++);
        el.checked = true;
        await el.updateComplete;
        expect(input(el).checked).toBe(true);
        expect(fired).toBe(0);
    });

    it('does not toggle while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(html`<hmi-checkbox disabled></hmi-checkbox>`);
        expect(input(el).disabled).toBe(true);
        await toggle(el);
        expect(el.checked).toBe(false);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-checkbox name="n"></hmi-checkbox></fieldset>`,
            host,
        );
        const inner = host.querySelector('hmi-checkbox') as HmiCheckbox;
        await inner.updateComplete;
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await inner.updateComplete;
        expect(input(inner).disabled).toBe(true);
    });

    it('focuses the native input, so Space toggles it', async () => {
        const el = await fixture(html`<hmi-checkbox label="x"></hmi-checkbox>`);
        input(el).focus();
        expect(el.shadowRoot?.activeElement).toBe(input(el));
    });

    it('is named by its text, or as a native checkbox is by the page', async () => {
        await mount(html`
            <hmi-checkbox label="Accept"></hmi-checkbox>
            <hmi-checkbox>Rich <b>text</b></hmi-checkbox>
            <hmi-checkbox aria-label="Select row 1"></hmi-checkbox>
            <span id="cb-row">Row 2</span><hmi-checkbox aria-labelledby="cb-row"></hmi-checkbox>
            <label for="cb-for">Terms</label><hmi-checkbox id="cb-for"></hmi-checkbox>
            <label>News <hmi-checkbox hint="Weekly"></hmi-checkbox></label>
        `);
        /* The tree lists them in no set order. */
        expect(
            (await axNodes('checkbox')).map((n) => n.name?.value ?? '').sort(),
        ).toEqual(
            [
                'Accept',
                'Rich text',
                'Select row 1',
                'Row 2',
                'Terms',
                'News',
            ].sort(),
        );
    });

    it('takes the host aria-describedby after the hint', async () => {
        const host = await mount(
            html`<hmi-checkbox label="News" hint="Weekly" aria-describedby="cb-d"></hmi-checkbox><span id="cb-d">Unsubscribe any time</span>`,
        );
        const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
        expect(input(el).ariaDescribedByElements).toEqual([
            part(el, 'hint'),
            host.querySelector('#cb-d'),
        ]);
    });

    it('toggles on a click on a label naming it, on a wrapping label, and on click()', async () => {
        const host = await mount(html`
            <label for="cb-a">A</label><hmi-checkbox id="cb-a"></hmi-checkbox>
            <label><span id="cb-text">B</span> <hmi-checkbox id="cb-b"></hmi-checkbox></label>
            <hmi-checkbox id="cb-c"></hmi-checkbox>
            <hmi-checkbox id="cb-d" disabled></hmi-checkbox>
        `);
        const box = (id: string) => host.querySelector(`#${id}`) as HmiCheckbox;
        const seen: string[] = [];
        host.addEventListener('hmi-change', (e) =>
            seen.push((e.target as HTMLElement).id),
        );
        (host.querySelector('label[for]') as HTMLLabelElement).click();
        (host.querySelector('#cb-text') as HTMLElement).click();
        box('cb-c').click();
        box('cb-d').click();
        /* A click inside the box's own row still toggles it once. */
        part(box('cb-b'), 'label').click();
        expect(
            [box('cb-a'), box('cb-b'), box('cb-c'), box('cb-d')].map(
                (b) => b.checked,
            ),
        ).toEqual([true, false, true, false]);
        expect(seen).toEqual(['cb-a', 'cb-b', 'cb-c', 'cb-b']);
    });

    it('marks a required label with an asterisk hidden from assistive technology', async () => {
        const el = await fixture(
            html`<hmi-checkbox label="Accept" required></hmi-checkbox>`,
        );
        const mark = part(el, 'label').querySelector(
            '.required',
        ) as HTMLElement;
        expect(mark.textContent).toBe('*');
        expect(mark.getAttribute('aria-hidden')).toBe('true');
        const plain = await fixture(
            html`<hmi-checkbox label="Accept"></hmi-checkbox>`,
        );
        expect(part(plain, 'label').querySelector('.required')).toBeNull();
    });

    describe('indeterminate', () => {
        it("draws a dash, reads as mixed, and clears on the user's toggle", async () => {
            const el = await fixture(
                html`<hmi-checkbox label="All" indeterminate></hmi-checkbox>`,
            );
            const dash = part(el, 'box').querySelector('.dash') as SVGElement;
            const check = part(el, 'box').querySelector('.check') as SVGElement;
            expect(input(el).indeterminate).toBe(true);
            expect(getComputedStyle(dash).opacity).toBe('1');
            expect(getComputedStyle(check).opacity).toBe('0');
            const [node] = await axNodes('checkbox');
            expect(
                node?.properties?.find((p) => p.name === 'checked')?.value
                    .value,
            ).toBe('mixed');
            await toggle(el);
            expect(el.checked).toBe(true);
            expect(el.indeterminate).toBe(false);
            expect(el.hasAttribute('indeterminate')).toBe(false);
            expect(input(el).indeterminate).toBe(false);
        });

        it('follows indeterminate set from code, without firing hmi-change', async () => {
            const el = await fixture(
                html`<hmi-checkbox checked></hmi-checkbox>`,
            );
            let fired = 0;
            el.addEventListener('hmi-change', () => fired++);
            el.indeterminate = true;
            await el.updateComplete;
            expect(el.hasAttribute('indeterminate')).toBe(true);
            expect(input(el).indeterminate).toBe(true);
            expect(el.checked).toBe(true);
            expect(fired).toBe(0);
        });
    });

    describe('look', () => {
        it('reaches a 24px pointer target around the 20px box', async () => {
            const el = await fixture(
                html`<div style="padding: 16px"><hmi-checkbox aria-label="Row"></hmi-checkbox></div>`,
            );
            const box = part(el, 'box').getBoundingClientRect();
            const at = (x: number, y: number) =>
                el.shadowRoot?.elementFromPoint(x, y);
            expect(at(box.left - 1.5, box.top + box.height / 2)).toBe(
                part(el, 'box'),
            );
            expect(at(box.right + 1.5, box.bottom + 1.5)).toBe(part(el, 'box'));
            part(el, 'box').click();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('keeps the box on the first line of a wrapping label, and starts the hint under the text', async () => {
            const host = await mount(
                html`<div style="width: 160px; --space-5: 12px"><hmi-checkbox label="Send me a summary of the week every Monday" hint="Optional"></hmi-checkbox></div>`,
            );
            const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
            const box = part(el, 'box').getBoundingClientRect();
            const label = part(el, 'label').getBoundingClientRect();
            const lineHeight = Number.parseFloat(
                getComputedStyle(part(el, 'label')).lineHeight,
            );
            expect(label.height).toBeGreaterThan(lineHeight * 1.5);
            expect(
                Math.abs(
                    box.top + box.height / 2 - (label.top + lineHeight / 2),
                ),
            ).toBeLessThan(1);
            const text = document.createRange();
            text.selectNodeContents(part(el, 'hint'));
            expect(Math.round(text.getBoundingClientRect().left)).toBe(
                Math.round(label.left),
            );
        });

        it('wraps a long word in the label and hint within its column', async () => {
            const host = await mount(
                html`<div style="width: 180px"><hmi-checkbox label="Supercalifragilisticexpialidocious-and-more" hint="Averyveryverylongwordthatdoesnotbreakatall"></hmi-checkbox></div>`,
            );
            const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
            const right = (
                host.firstElementChild as HTMLElement
            ).getBoundingClientRect().right;
            expect(
                part(el, 'label').getBoundingClientRect().right,
            ).toBeLessThanOrEqual(right);
            expect(
                part(el, 'hint').getBoundingClientRect().right,
            ).toBeLessThanOrEqual(right);
        });

        it("draws the label in the page's weight", async () => {
            const host = await mount(
                html`<div style="font-weight: 300"><hmi-checkbox label="Accept"></hmi-checkbox></div>`,
            );
            const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
            expect(getComputedStyle(part(el, 'label')).fontWeight).toBe('300');
        });

        it('rings the focused box with an outline off its edge', async () => {
            const el = await fixture(
                html`<hmi-checkbox label="x" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-checkbox>`,
            );
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(input(el));
            const box = getComputedStyle(part(el, 'box'));
            expect(box.outlineStyle).toBe('solid');
            expect(Number.parseFloat(box.outlineOffset)).toBeGreaterThan(0);
            expect(box.boxShadow).toBe('none');
        });

        it("fills a checked box in an ink card with the card's fill, its glyph in the card's colour", async () => {
            const host = await mount(
                html`<hmi-card
                    variant="ink"
                    style="--primary: rgb(1, 2, 3); --on-primary: rgb(4, 5, 6); --inverse-primary: rgb(7, 8, 9); --inverse-surface: rgb(10, 11, 12)"
                    ><hmi-checkbox label="x" checked></hmi-checkbox
                ></hmi-card>`,
            );
            const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
            const glyph = part(el, 'box').querySelector('.check') as SVGElement;
            expect(getComputedStyle(part(el, 'box')).backgroundColor).toBe(
                'rgb(7, 8, 9)',
            );
            expect(getComputedStyle(glyph).color).toBe('rgb(10, 11, 12)');
        });

        it('fills a checked or mixed box with Highlight in forced colours, and keeps the ring', async () => {
            const host = await mount(html`
                <hmi-checkbox label="a" style="--focus-ring: rgb(1, 2, 3)"></hmi-checkbox>
                <hmi-checkbox label="b" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-checkbox>
                <hmi-checkbox label="c" indeterminate></hmi-checkbox>
            `);
            const [off, on, mixed] = [
                ...host.querySelectorAll<HmiCheckbox>('hmi-checkbox'),
            ] as [HmiCheckbox, HmiCheckbox, HmiCheckbox];
            await userEvent.tab();
            await userEvent.tab();
            expect(on.shadowRoot?.activeElement).toBe(input(on));
            await withMedia(
                [{ name: 'forced-colors', value: 'active' }],
                () => {
                    expect(getComputedStyle(part(on, 'box')).outlineStyle).toBe(
                        'solid',
                    );
                    const fill = (el: HmiCheckbox) =>
                        getComputedStyle(part(el, 'box')).backgroundColor;
                    expect(fill(off)).toBe(colour('Canvas'));
                    expect(fill(on)).toBe(colour('Highlight'));
                    expect(fill(mixed)).toBe(colour('Highlight'));
                    expect(
                        getComputedStyle(part(off, 'box')).borderTopColor,
                    ).toBe(colour('CanvasText'));
                },
            );
        });

        it('stops its transitions under reduced motion', async () => {
            const el = await fixture(
                html`<hmi-checkbox label="x"></hmi-checkbox>`,
            );
            await withMedia(
                [{ name: 'prefers-reduced-motion', value: 'reduce' }],
                () => {
                    expect(
                        getComputedStyle(part(el, 'box')).transitionProperty,
                    ).toBe('none');
                },
            );
        });
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}</form>`, host);
            const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
            await el.updateComplete;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits name=value while checked, and nothing while unchecked', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt" value="yes"></hmi-checkbox>`,
            );
            expect(new FormData(form).has('opt')).toBe(false);
            await toggle(el);
            expect(new FormData(form).get('opt')).toBe('yes');
        });

        it('submits "on" without a value', async () => {
            const { form } = await formFixture(
                html`<hmi-checkbox name="opt" checked></hmi-checkbox>`,
            );
            expect(new FormData(form).get('opt')).toBe('on');
        });

        it('restores the initial state on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt" checked></hmi-checkbox>`,
            );
            await toggle(el);
            expect(el.checked).toBe(false);
            form.reset();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('restores default-checked on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt" default-checked></hmi-checkbox>`,
            );
            expect(el.checked).toBe(true);
            await toggle(el);
            form.reset();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('is invalid while required and unchecked', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox name="opt" required></hmi-checkbox>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            await toggle(el);
            expect(el.checkValidity()).toBe(true);
        });

        it('draws and reads as invalid after a failed submit, until it is checked', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt" label="Accept" required style="--error: rgb(1, 2, 3)"></hmi-checkbox>`,
            );
            expect(input(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.requestSubmit();
            await el.updateComplete;
            expect(input(el).getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(getComputedStyle(part(el, 'box')).borderTopColor).toBe(
                'rgb(1, 2, 3)',
            );
            await toggle(el);
            expect(input(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('draws as invalid once the user unticks a required box, until the form resets', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt" required checked></hmi-checkbox>`,
            );
            await toggle(el);
            expect(input(el).getAttribute('aria-invalid')).toBe('true');
            form.reset();
            await el.updateComplete;
            expect(el.checked).toBe(true);
            expect(input(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('submits its form on Enter, as a native checkbox does', async () => {
            const { form, el } = await formFixture(
                html`<hmi-checkbox name="opt"></hmi-checkbox><button>Send</button>`,
            );
            const log = submissions(form);
            input(el).dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    bubbles: true,
                    composed: true,
                    cancelable: true,
                }),
            );
            expect(log).toEqual([1]);
            expect(el.checked).toBe(false);
        });

        it('is invalid with the error text, which replaces the hint', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox name="opt" hint="Optional" error="Required"></hmi-checkbox>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Required');
            expect(part(el, 'error').textContent?.trim()).toBe('Required');
            expect(part(el, 'hint')).toBeNull();
            expect(input(el).getAttribute('aria-invalid')).toBe('true');
            expect(input(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });

        it('shows the hint without an error', async () => {
            const { el } = await formFixture(
                html`<hmi-checkbox hint="Optional"></hmi-checkbox>`,
            );
            expect(part(el, 'hint').textContent?.trim()).toBe('Optional');
            expect(input(el).ariaDescribedByElements).toEqual([
                part(el, 'hint'),
            ]);
        });
    });
});

describe('Checkbox (React wrapper)', () => {
    it('maps onChange to hmi-change', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(Checkbox, {
                    label: 'x',
                    onChange: (e) => seen.push(e.detail.checked),
                }),
            );
        });
        const el = host.querySelector('hmi-checkbox') as HmiCheckbox;
        await el.updateComplete;
        await toggle(el);
        expect(seen).toEqual([true]);
        await act(async () => root.unmount());
    });
});
