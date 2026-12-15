import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../card/card.js';
import './switch.js';
import type { HmiSwitch } from './switch.js';
import { Switch } from './switch.react.js';

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiSwitch>('hmi-switch')) {
        await el.updateComplete;
    }
    return host;
}

async function fixture(template: ReturnType<typeof html>): Promise<HmiSwitch> {
    const host = await mount(template);
    return host.querySelector('hmi-switch') as HmiSwitch;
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

/** Where the thumb's centre sits along the track, from its left edge, 0 to 1. */
function thumbAt(el: HmiSwitch): number {
    const track = part(el, 'track').getBoundingClientRect();
    const thumb = part(el, 'thumb').getBoundingClientRect();
    return (thumb.left + thumb.width / 2 - track.left) / track.width;
}

const part = (el: HmiSwitch, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const input = (el: HmiSwitch) =>
    el.shadowRoot?.querySelector('input') as HTMLInputElement;

/** A user toggle: the native input's click, which fires `change`. */
async function toggle(el: HmiSwitch) {
    input(el).click();
    await el.updateComplete;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-switch', () => {
    it('registers', () => {
        expect(customElements.get('hmi-switch')).toBeDefined();
    });

    it('has defaults: off, submitting "on"', async () => {
        const el = await fixture(html`<hmi-switch></hmi-switch>`);
        expect(el.checked).toBe(false);
        expect(el.value).toBe('on');
        expect(input(el).checked).toBe(false);
        expect(input(el).type).toBe('checkbox');
        const track = part(el, 'track').getBoundingClientRect();
        expect([track.width, track.height]).toEqual([36, 22]);
    });

    it('shows the label text, and hides the label part without one', async () => {
        const el = await fixture(
            html`<hmi-switch label="Accept"></hmi-switch>`,
        );
        expect(part(el, 'label').textContent?.trim()).toBe('Accept');
        expect(part(el, 'label').hidden).toBe(false);
        const bare = await fixture(html`<hmi-switch></hmi-switch>`);
        expect(part(bare, 'label').hidden).toBe(true);
    });

    it('takes a rich label from the default slot', async () => {
        const el = await fixture(
            html`<hmi-switch>I agree to the <a href="#x">terms</a></hmi-switch>`,
        );
        await el.updateComplete;
        expect(part(el, 'label').hidden).toBe(false);
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
    });

    it('toggles on a click anywhere on the row, and fires hmi-change with checked', async () => {
        const el = await fixture(
            html`<hmi-switch label="Accept"></hmi-switch>`,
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
        const el = await fixture(html`<hmi-switch checked></hmi-switch>`);
        expect(input(el).checked).toBe(true);
    });

    it('lets a listener veto a toggle by setting checked back', async () => {
        const el = await fixture(html`<hmi-switch></hmi-switch>`);
        el.addEventListener('hmi-change', () => {
            el.checked = false;
        });
        await toggle(el);
        await el.updateComplete;
        expect(el.checked).toBe(false);
        expect(input(el).checked).toBe(false);
    });

    it('follows checked set from outside, without firing hmi-change', async () => {
        const el = await fixture(html`<hmi-switch></hmi-switch>`);
        let fired = 0;
        el.addEventListener('hmi-change', () => fired++);
        el.checked = true;
        await el.updateComplete;
        expect(input(el).checked).toBe(true);
        expect(fired).toBe(0);
    });

    it('does not toggle while disabled, also by an ancestor fieldset', async () => {
        const el = await fixture(html`<hmi-switch disabled></hmi-switch>`);
        expect(input(el).disabled).toBe(true);
        await toggle(el);
        expect(el.checked).toBe(false);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-switch name="n"></hmi-switch></fieldset>`,
            host,
        );
        const inner = host.querySelector('hmi-switch') as HmiSwitch;
        await inner.updateComplete;
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await inner.updateComplete;
        expect(input(inner).disabled).toBe(true);
    });

    it('focuses the native input, so Space toggles it', async () => {
        const el = await fixture(html`<hmi-switch label="x"></hmi-switch>`);
        input(el).focus();
        expect(el.shadowRoot?.activeElement).toBe(input(el));
    });

    it('is read as a switch, on or off', async () => {
        await mount(html`
            <hmi-switch label="Wi-Fi"></hmi-switch>
            <hmi-switch label="Bluetooth" checked></hmi-switch>
        `);
        const nodes = await axNodes('switch');
        const checked = (n: AxNode) =>
            n.properties?.find((p) => p.name === 'checked')?.value.value;
        expect(nodes.map((n) => [n.name?.value, checked(n)]).sort()).toEqual([
            ['Bluetooth', 'true'],
            ['Wi-Fi', 'false'],
        ]);
        expect(await axNodes('checkbox')).toEqual([]);
    });

    it('is named by its text, or as a native switch is by the page', async () => {
        await mount(html`
            <hmi-switch label="Wi-Fi"></hmi-switch>
            <hmi-switch>Rich <b>text</b></hmi-switch>
            <hmi-switch aria-label="Dark mode"></hmi-switch>
            <span id="sw-row">Night shift</span><hmi-switch aria-labelledby="sw-row"></hmi-switch>
            <label for="sw-for">Sound</label><hmi-switch id="sw-for"></hmi-switch>
            <label>Alerts <hmi-switch hint="On the tablet"></hmi-switch></label>
        `);
        /* The tree lists them in no set order. */
        expect(
            (await axNodes('switch')).map((n) => n.name?.value ?? '').sort(),
        ).toEqual(
            [
                'Wi-Fi',
                'Rich text',
                'Dark mode',
                'Night shift',
                'Sound',
                'Alerts',
            ].sort(),
        );
    });

    it('takes the host aria-describedby after the hint', async () => {
        const host = await mount(
            html`<hmi-switch label="Alerts" hint="Weekly" aria-describedby="sw-d"></hmi-switch><span id="sw-d">Off at night</span>`,
        );
        const el = host.querySelector('hmi-switch') as HmiSwitch;
        expect(input(el).ariaDescribedByElements).toEqual([
            part(el, 'hint'),
            host.querySelector('#sw-d'),
        ]);
    });

    it('toggles on a click on a label naming it, on a wrapping label, and on click()', async () => {
        const host = await mount(html`
            <label for="sw-a">A</label><hmi-switch id="sw-a"></hmi-switch>
            <label><span id="sw-text">B</span> <hmi-switch id="sw-b"></hmi-switch></label>
            <hmi-switch id="sw-c"></hmi-switch>
            <hmi-switch id="sw-d" disabled></hmi-switch>
        `);
        const sw = (id: string) => host.querySelector(`#${id}`) as HmiSwitch;
        (host.querySelector('label[for]') as HTMLLabelElement).click();
        (host.querySelector('#sw-text') as HTMLElement).click();
        sw('sw-c').click();
        sw('sw-d').click();
        expect(
            [sw('sw-a'), sw('sw-b'), sw('sw-c'), sw('sw-d')].map(
                (s) => s.checked,
            ),
        ).toEqual([true, true, true, false]);
    });

    it('marks a required label with an asterisk hidden from assistive technology', async () => {
        const el = await fixture(
            html`<hmi-switch label="Accept" required></hmi-switch>`,
        );
        const mark = part(el, 'label').querySelector(
            '.required',
        ) as HTMLElement;
        expect(mark.textContent).toBe('*');
        expect(mark.getAttribute('aria-hidden')).toBe('true');
    });

    describe('look', () => {
        it('reaches a 26px pointer target around the 22px track', async () => {
            const el = await fixture(
                html`<div style="padding: 16px"><hmi-switch aria-label="Wi-Fi"></hmi-switch></div>`,
            );
            const track = part(el, 'track').getBoundingClientRect();
            expect(track.height).toBe(22);
            const at = (x: number, y: number) =>
                el.shadowRoot?.elementFromPoint(x, y);
            expect(at(track.left + track.width / 2, track.top - 1.5)).toBe(
                part(el, 'track'),
            );
            expect(at(track.right + 1.5, track.bottom + 1.5)).toBe(
                part(el, 'track'),
            );
            part(el, 'track').click();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('keeps the track on the first line of a wrapping label, and starts the hint under the text', async () => {
            const host = await mount(
                html`<div style="width: 160px; --space-5: 12px"><hmi-switch label="Tell me when a machine on my line stops" hint="Optional"></hmi-switch></div>`,
            );
            const el = host.querySelector('hmi-switch') as HmiSwitch;
            const track = part(el, 'track').getBoundingClientRect();
            const label = part(el, 'label').getBoundingClientRect();
            const lineHeight = Number.parseFloat(
                getComputedStyle(part(el, 'label')).lineHeight,
            );
            expect(label.height).toBeGreaterThan(lineHeight * 1.5);
            const firstLine = document.createRange();
            firstLine.selectNodeContents(part(el, 'label'));
            const line = firstLine.getClientRects()[0] as DOMRect;
            expect(
                Math.abs(
                    track.top + track.height / 2 - (line.top + line.height / 2),
                ),
            ).toBeLessThan(1.5);
            const text = document.createRange();
            text.selectNodeContents(part(el, 'hint'));
            expect(Math.round(text.getBoundingClientRect().left)).toBe(
                Math.round(label.left),
            );
        });

        it('slides the thumb to the inline end when on, mirrored in right-to-left text', async () => {
            const host = await mount(html`
                <hmi-switch label="a"></hmi-switch>
                <hmi-switch label="b" checked></hmi-switch>
                <div dir="rtl">
                    <hmi-switch label="c"></hmi-switch>
                    <hmi-switch label="d" checked></hmi-switch>
                </div>
            `);
            const [ltrOff, ltrOn, rtlOff, rtlOn] = [
                ...host.querySelectorAll<HmiSwitch>('hmi-switch'),
            ] as [HmiSwitch, HmiSwitch, HmiSwitch, HmiSwitch];
            expect(thumbAt(ltrOff)).toBeLessThan(0.5);
            expect(thumbAt(ltrOn)).toBeGreaterThan(0.5);
            expect(thumbAt(rtlOff)).toBeGreaterThan(0.5);
            expect(thumbAt(rtlOn)).toBeLessThan(0.5);
        });

        it('rings the focused track with an outline off its edge', async () => {
            const el = await fixture(
                html`<hmi-switch label="x" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-switch>`,
            );
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(input(el));
            const track = getComputedStyle(part(el, 'track'));
            expect(track.outlineStyle).toBe('solid');
            expect(track.outlineColor).toBe('rgb(1, 2, 3)');
            expect(Number.parseFloat(track.outlineOffset)).toBeGreaterThan(0);
            expect(track.boxShadow).toBe('none');
        });

        it('lays a hover layer over the track', async () => {
            const el = await fixture(
                html`<hmi-switch label="x" style="--outline: rgb(100, 100, 100)"></hmi-switch>`,
            );
            const fill = () =>
                getComputedStyle(part(el, 'track')).backgroundColor;
            expect(fill()).toBe('rgb(100, 100, 100)');
            await userEvent.hover(part(el, 'track'));
            expect(fill()).not.toBe('rgb(100, 100, 100)');
            await userEvent.unhover(part(el, 'track'));
        });

        it("paints the track and thumb in an ink card with the card's colours", async () => {
            const host = await mount(
                html`<hmi-card
                    variant="ink"
                    style="--primary: rgb(1, 2, 3); --outline: rgb(4, 5, 6); --surface-container-lowest: rgb(250, 250, 250); --inverse-primary: rgb(7, 8, 9); --inverse-surface: rgb(10, 11, 12); --inverse-on-surface: rgb(200, 200, 200)"
                    ><hmi-switch label="on" checked></hmi-switch
                    ><hmi-switch label="off"></hmi-switch
                ></hmi-card>`,
            );
            const [on, off] = [
                ...host.querySelectorAll<HmiSwitch>('hmi-switch'),
            ] as [HmiSwitch, HmiSwitch];
            const fill = (el: HmiSwitch, name: string) =>
                getComputedStyle(part(el, name)).backgroundColor;
            expect(fill(on, 'track')).toBe('rgb(7, 8, 9)');
            expect(fill(on, 'thumb')).toBe('rgb(10, 11, 12)');
            expect(fill(off, 'thumb')).toBe('rgb(10, 11, 12)');
            expect(fill(off, 'track')).not.toBe('rgb(4, 5, 6)');
            const accent = await mount(
                html`<hmi-card variant="accent" style="--outline: rgb(4, 5, 6); --on-primary-container: rgb(200, 200, 200); --primary-container: rgb(10, 11, 12)"
                    ><hmi-switch label="off"></hmi-switch
                ></hmi-card>`,
            );
            const inAccent = accent.querySelector('hmi-switch') as HmiSwitch;
            expect(fill(inAccent, 'track')).not.toBe('rgb(4, 5, 6)');
        });

        it('draws an invalid switch with an error ring, keeping its on and off colours', async () => {
            const host = await mount(html`
                <hmi-switch label="a" error="No" style="--error: rgb(1, 2, 3); --outline: rgb(4, 5, 6)"></hmi-switch>
                <hmi-switch label="b" error="No" checked style="--error: rgb(1, 2, 3); --primary: rgb(7, 8, 9)"></hmi-switch>
            `);
            const [off, on] = [
                ...host.querySelectorAll<HmiSwitch>('hmi-switch'),
            ] as [HmiSwitch, HmiSwitch];
            const track = (el: HmiSwitch) =>
                getComputedStyle(part(el, 'track'));
            expect(track(off).backgroundColor).toBe('rgb(4, 5, 6)');
            expect(track(on).backgroundColor).toBe('rgb(7, 8, 9)');
            for (const el of [off, on]) {
                expect(track(el).outlineStyle).toBe('solid');
                expect(track(el).outlineColor).toBe('rgb(1, 2, 3)');
            }
        });

        it('draws in the system colours in forced colours, and keeps the ring', async () => {
            const host = await mount(html`
                <hmi-switch label="a" style="--focus-ring: rgb(1, 2, 3)"></hmi-switch>
                <hmi-switch label="b" checked style="--focus-ring: rgb(1, 2, 3)"></hmi-switch>
                <hmi-switch label="c" disabled checked></hmi-switch>
            `);
            const [off, on, disabled] = [
                ...host.querySelectorAll<HmiSwitch>('hmi-switch'),
            ] as [HmiSwitch, HmiSwitch, HmiSwitch];
            await userEvent.tab();
            await userEvent.tab();
            expect(on.shadowRoot?.activeElement).toBe(input(on));
            await withMedia(
                [{ name: 'forced-colors', value: 'active' }],
                () => {
                    const style = (el: HmiSwitch, name: string) =>
                        getComputedStyle(part(el, name));
                    expect(style(on, 'track').outlineStyle).toBe('solid');
                    expect(style(off, 'track').backgroundColor).toBe(
                        colour('Canvas'),
                    );
                    expect(style(off, 'track').boxShadow).toContain(
                        colour('CanvasText'),
                    );
                    expect(style(off, 'thumb').backgroundColor).toBe(
                        colour('CanvasText'),
                    );
                    expect(style(on, 'track').backgroundColor).toBe(
                        colour('Highlight'),
                    );
                    expect(style(on, 'thumb').backgroundColor).toBe(
                        colour('HighlightText'),
                    );
                    expect(style(disabled, 'thumb').backgroundColor).toBe(
                        colour('GrayText'),
                    );
                },
            );
        });

        it('stops its transitions under reduced motion', async () => {
            const el = await fixture(html`<hmi-switch label="x"></hmi-switch>`);
            await withMedia(
                [{ name: 'prefers-reduced-motion', value: 'reduce' }],
                () => {
                    for (const name of ['track', 'thumb']) {
                        expect(
                            getComputedStyle(part(el, name)).transitionProperty,
                        ).toBe('none');
                    }
                },
            );
        });
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}</form>`, host);
            const el = host.querySelector('hmi-switch') as HmiSwitch;
            await el.updateComplete;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits name=value while checked, and nothing while unchecked', async () => {
            const { form, el } = await formFixture(
                html`<hmi-switch name="opt" value="yes"></hmi-switch>`,
            );
            expect(new FormData(form).has('opt')).toBe(false);
            await toggle(el);
            expect(new FormData(form).get('opt')).toBe('yes');
        });

        it('submits "on" without a value', async () => {
            const { form } = await formFixture(
                html`<hmi-switch name="opt" checked></hmi-switch>`,
            );
            expect(new FormData(form).get('opt')).toBe('on');
        });

        it('restores the initial state on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-switch name="opt" checked></hmi-switch>`,
            );
            await toggle(el);
            expect(el.checked).toBe(false);
            form.reset();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('restores default-checked on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-switch name="opt" default-checked></hmi-switch>`,
            );
            expect(el.checked).toBe(true);
            await toggle(el);
            form.reset();
            await el.updateComplete;
            expect(el.checked).toBe(true);
        });

        it('is invalid while required and unchecked', async () => {
            const { el } = await formFixture(
                html`<hmi-switch name="opt" required></hmi-switch>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            await toggle(el);
            expect(el.checkValidity()).toBe(true);
        });

        it('reads as invalid after a failed submit, until it is on', async () => {
            const { form, el } = await formFixture(
                html`<hmi-switch name="opt" label="Accept" required></hmi-switch>`,
            );
            expect(input(el).hasAttribute('aria-invalid')).toBe(false);
            form.requestSubmit();
            await el.updateComplete;
            expect(input(el).getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            await toggle(el);
            expect(input(el).hasAttribute('aria-invalid')).toBe(false);
            expect(el.matches(':state(user-invalid)')).toBe(false);
        });

        it('submits its form on Enter, as a native switch does', async () => {
            const { form, el } = await formFixture(
                html`<hmi-switch name="opt"></hmi-switch><button>Send</button>`,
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
                html`<hmi-switch name="opt" hint="Optional" error="Required"></hmi-switch>`,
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
                html`<hmi-switch hint="Optional"></hmi-switch>`,
            );
            expect(part(el, 'hint').textContent?.trim()).toBe('Optional');
            expect(input(el).ariaDescribedByElements).toEqual([
                part(el, 'hint'),
            ]);
        });
    });
});

describe('Switch (React wrapper)', () => {
    it('maps onChange to hmi-change', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(Switch, {
                    label: 'x',
                    onChange: (e) => seen.push(e.detail.checked),
                }),
            );
        });
        const el = host.querySelector('hmi-switch') as HmiSwitch;
        await el.updateComplete;
        await toggle(el);
        expect(seen).toEqual([true]);
        await act(async () => root.unmount());
    });
});
