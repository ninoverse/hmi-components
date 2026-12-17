import { html, render, type TemplateResult } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../modal/modal.js';
import './color-picker.js';
import type {
    ColorPickerOpenChangeDetail,
    HmiColorPicker,
} from './color-picker.js';
import { ColorPicker } from './color-picker.react.js';

const NAMES = [
    'Coral',
    'Ochre',
    'Sage',
    'Slate blue',
    'Brick red',
    'Taupe',
    'Espresso',
    'White',
];

const PAGE = `<button id="elsewhere" style="position: fixed; right: 0; top: 0">Elsewhere</button>
    <div id="outside" style="position: fixed; left: 0; bottom: 0; width: 60px; height: 40px"></div>`;

type Labelled = HTMLElement & {
    ariaLabelledByElements: Element[] | null;
    ariaDescribedByElements: Element[] | null;
};

async function fixture(template: TemplateResult): Promise<HmiColorPicker> {
    const host = document.createElement('div');
    host.style.cssText = 'padding: 40px 20px; width: 320px';
    document.body.append(host);
    render(template, host);
    host.insertAdjacentHTML('beforeend', PAGE);
    const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

// The attributes are parsed from text, as a page's markup would give them.
async function plain(attrs = ''): Promise<HmiColorPicker> {
    const host = document.createElement('div');
    host.innerHTML = `<div style="padding: 40px 20px; width: 320px">
            <hmi-color-picker aria-label="x" ${attrs}></hmi-color-picker>
        </div>${PAGE}`;
    document.body.append(host);
    const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    return el;
}

const part = (el: HmiColorPicker, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);
const parts = (el: HmiColorPicker, name: string) => [
    ...(el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ??
        []),
];
const field = (el: HmiColorPicker) =>
    part(el, 'control') as HTMLInputElement & Labelled;
const trigger = (el: HmiColorPicker) =>
    part(el, 'trigger') as HTMLButtonElement;
const panel = (el: HmiColorPicker) => part(el, 'panel') as HTMLElement;
const isShown = (el: HmiColorPicker) => panel(el).matches(':popover-open');
const dialog = (el: HmiColorPicker) =>
    el.shadowRoot?.querySelector<HTMLElement>('[role="dialog"]');
const swatches = (el: HmiColorPicker) => parts(el, 'swatch');
const swatch = (el: HmiColorPicker, name: string) =>
    swatches(el).find(
        (s) => s.getAttribute('aria-label') === name,
    ) as HTMLElement;
const checked = (el: HmiColorPicker) =>
    swatches(el)
        .filter((s) => s.getAttribute('aria-checked') === 'true')
        .map((s) => s.getAttribute('aria-label'));
const thumb = (el: HmiColorPicker, slider: 'area' | 'hue' | 'alpha') =>
    part(el, slider)?.querySelector<HTMLElement>(
        '[role="slider"]',
    ) as HTMLElement;
const focused = (el: HmiColorPicker) => el.shadowRoot?.activeElement;

/** Lets the picker render, and its panel show or hide. */
async function settle(el: HmiColorPicker) {
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
}

const open = async (el: HmiColorPicker) => {
    await userEvent.click(trigger(el));
    await settle(el);
};

const type = async (el: HmiColorPicker, text: string) => {
    field(el).focus();
    field(el).select();
    await userEvent.keyboard(text);
    await settle(el);
};

const listen = <T>(el: HmiColorPicker, kind: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(kind, (e) => events.push(e as CustomEvent<T>));
    return events;
};

/** Every hmi-input and hmi-change, in order, as `type value`. */
const log = (el: HmiColorPicker) => {
    const events: string[] = [];
    for (const kind of ['hmi-input', 'hmi-change']) {
        el.addEventListener(kind, (e) =>
            events.push(
                `${kind} ${(e as CustomEvent<{ value: string }>).detail.value}`,
            ),
        );
    }
    return events;
};

// The real pointer stays where a test left it: park it in a corner, away from
// where the next test puts its picker.
afterEach(async () => {
    document.body.replaceChildren();
    document.documentElement.removeAttribute('dir');
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-color-picker', () => {
    it('registers', () => {
        expect(customElements.get('hmi-color-picker')).toBeDefined();
    });

    describe('the field', () => {
        it('holds no colour by default: an empty field and a crossed-out swatch', async () => {
            const el = await plain();
            expect(el.value).toBe('');
            expect(field(el).value).toBe('');
            expect(part(el, 'preview')?.classList.contains('none')).toBe(true);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
        });

        it('is shaped like the other fields: as tall as an input and as wide as its container', async () => {
            const el = await plain('value="#5c9a6a"');
            const box = part(el, 'base')?.getBoundingClientRect() as DOMRect;
            expect(box.height).toBe(40);
            expect(box.width).toBe(320);
        });

        it('shows the colour in the swatch button and as text', async () => {
            const el = await plain('value="#5c9a6a"');
            expect(field(el).value).toBe('#5c9a6a');
            expect(
                getComputedStyle(part(el, 'preview') as HTMLElement)
                    .backgroundImage,
            ).toContain('rgb(92, 154, 106)');
        });

        it('reads any colour and writes it back as #rrggbb', async () => {
            for (const [given, held] of [
                ['#ABC', '#aabbcc'],
                ['E87A5D', '#e87a5d'],
                ['teal', '#008080'],
                ['rgb(255 0 0)', '#ff0000'],
                ['hsl(120 100% 25%)', '#008000'],
                ['oklch(0.7 0.1 200)', '#40b1b7'],
                ['#ff000080', '#ff0000'],
            ] as const) {
                const el = await plain(`value="${given}"`);
                expect(el.value, given).toBe(held);
                expect(field(el).value, given).toBe(held);
                document.body.replaceChildren();
            }
        });

        it('keeps the transparency with alpha, as #rrggbbaa', async () => {
            const el = await plain('alpha value="rgb(255 0 0 / 50%)"');
            expect(el.value).toBe('#ff000080');
            el.value = '#00ff00';
            await settle(el);
            expect(el.value).toBe('#00ff00');
        });

        it('shows text that is no colour as it is, invalid, and submits nothing', async () => {
            const el = await plain('value="not a colour"');
            expect(el.value).toBe('not a colour');
            expect(field(el).value).toBe('not a colour');
            expect(el.validity.badInput).toBe(true);
            expect(el.validationMessage).toBe(
                'Please enter a color, such as #e87a5d.',
            );
        });

        it('writes the text left to right, at the field’s start, in right to left', async () => {
            const el = await fixture(
                html`<div dir="rtl"><hmi-color-picker aria-label="x" value="#c0524c"></hmi-color-picker></div>`,
            );
            expect(field(el).getAttribute('dir')).toBe('ltr');
            expect(getComputedStyle(field(el)).textAlign).toBe('right');
            const base = part(el, 'base')?.getBoundingClientRect() as DOMRect;
            const button = trigger(el).getBoundingClientRect();
            expect(button.right).toBeGreaterThan(base.right - 30);
        });

        it('puts the text first in the Tab order and the swatch button at the start', async () => {
            const el = await plain('value="#5c9a6a"');
            el.focus();
            expect(focused(el)).toBe(field(el));
            expect(trigger(el).getBoundingClientRect().left).toBeLessThan(
                field(el).getBoundingClientRect().left,
            );
        });
    });

    describe('typing', () => {
        it('takes a full hex as it is typed, with or without #, firing hmi-input only', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await type(el, '#e87');
            expect(events).toEqual([]);
            await userEvent.keyboard('a5d');
            await settle(el);
            expect(el.value).toBe('#e87a5d');
            expect(events).toEqual(['hmi-input #e87a5d']);
            await type(el, '6b86b3');
            expect(el.value).toBe('#6b86b3');
            expect(events).toEqual(['hmi-input #e87a5d', 'hmi-input #6b86b3']);
        });

        it('commits on Enter: hmi-change, the field showing #rrggbb', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await type(el, '#ABC{Enter}');
            expect(el.value).toBe('#aabbcc');
            expect(field(el).value).toBe('#aabbcc');
            expect(events).toEqual(['hmi-input #aabbcc', 'hmi-change #aabbcc']);
        });

        it('takes a name or a colour function on Enter, and on leaving the field', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await type(el, 'teal{Enter}');
            expect(el.value).toBe('#008080');
            await type(el, 'rgb(255, 0, 0)');
            expect(el.value).toBe('#008080');
            field(el).blur();
            await settle(el);
            expect(el.value).toBe('#ff0000');
            expect(events).toEqual([
                'hmi-input #008080',
                'hmi-change #008080',
                'hmi-input #ff0000',
                'hmi-change #ff0000',
            ]);
        });

        it('keeps text that is no colour on Enter, invalid, and puts the colour back when left', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await type(el, 'nope{Enter}');
            expect(field(el).value).toBe('nope');
            expect(el.value).toBe('#5c9a6a');
            expect(el.validity.badInput).toBe(true);
            expect(field(el).getAttribute('aria-invalid')).toBe('true');
            expect(el.matches(':state(user-invalid)')).toBe(true);
            field(el).blur();
            await settle(el);
            expect(field(el).value).toBe('#5c9a6a');
            expect(el.validity.valid).toBe(true);
            expect(field(el).hasAttribute('aria-invalid')).toBe(false);
            expect(events).toEqual([]);
        });

        it('clears the colour when the field is emptied and committed', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await type(el, '{Backspace}{Enter}');
            expect(el.value).toBe('');
            expect(part(el, 'preview')?.classList.contains('none')).toBe(true);
            expect(events).toEqual(['hmi-input ', 'hmi-change ']);
        });

        it('drops the transparency typed without alpha', async () => {
            const el = await plain();
            await type(el, '#ff000080');
            expect(el.value).toBe('#ff0000');
        });

        it('opens the panel on Alt+ArrowDown', async () => {
            const el = await plain('value="#5c9a6a"');
            field(el).focus();
            await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
            await settle(el);
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
        });

        it('submits its form on Enter, but not with text that is no colour', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            const submitted = vi.fn((e: Event) => e.preventDefault());
            render(
                html`<form @submit=${submitted}><hmi-color-picker aria-label="x" name="c"></hmi-color-picker></form>`,
                host,
            );
            const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
            await el.updateComplete;
            await type(el, 'nope{Enter}');
            expect(submitted).not.toHaveBeenCalled();
            await type(el, '#00ff00{Enter}');
            expect(submitted).toHaveBeenCalledOnce();
        });
    });

    describe('naming', () => {
        it('names the field by the label, and the button by what it does', async () => {
            const el = await fixture(
                html`<hmi-color-picker label="Accent" hint="For links" value="#5c9a6a"></hmi-color-picker>`,
            );
            const label = part(el, 'label') as HTMLLabelElement;
            expect(label.htmlFor).toBe('control');
            expect(field(el).id).toBe('control');
            expect(field(el).ariaDescribedByElements).toEqual([
                part(el, 'hint'),
            ]);
            expect(trigger(el).getAttribute('aria-label')).toBe('Choose color');
            expect(trigger(el).getAttribute('aria-haspopup')).toBe('dialog');
            expect(trigger(el).getAttribute('aria-expanded')).toBe('false');
        });

        it('is named by the host’s aria-label, a <label for>, a <label> around it, or aria-labelledby', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-color-picker id="a" aria-label="Text colour"></hmi-color-picker>
                    <label for="b">Text (for)</label><hmi-color-picker id="b"></hmi-color-picker>
                    <label>Text (around) <hmi-color-picker id="c"></hmi-color-picker></label>
                    <span id="lb">Text (labelledby)</span
                    ><hmi-color-picker id="d" aria-labelledby="lb"></hmi-color-picker>`,
                host,
            );
            const get = (id: string) =>
                host.querySelector(`#${id}`) as HmiColorPicker;
            for (const id of 'abcd') await get(id).updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 0));
            for (const id of 'abcd') await get(id).updateComplete;
            expect(field(get('a')).getAttribute('aria-label')).toBe(
                'Text colour',
            );
            expect(field(get('b')).ariaLabelledByElements).toEqual([
                host.querySelector('label[for="b"]'),
            ]);
            expect(field(get('c')).getAttribute('aria-label')).toBe(
                'Text (around)',
            );
            expect(field(get('d')).ariaLabelledByElements).toEqual([
                host.querySelector('#lb'),
            ]);
        });

        it('follows a host aria-label that changes', async () => {
            const el = await plain('value="#5c9a6a"');
            el.setAttribute('aria-label', 'Background');
            await settle(el);
            expect(field(el).getAttribute('aria-label')).toBe('Background');
        });

        it('focuses the field on a click on its label, without opening the panel', async () => {
            const el = await fixture(
                html`<hmi-color-picker label="Accent"></hmi-color-picker>`,
            );
            await userEvent.click(part(el, 'label') as HTMLElement);
            await settle(el);
            expect(focused(el)).toBe(field(el));
            expect(el.open).toBe(false);
            document.body.replaceChildren();
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<label for="p">Accent</label><hmi-color-picker id="p"></hmi-color-picker>`,
                host,
            );
            const paged = host.querySelector(
                'hmi-color-picker',
            ) as HmiColorPicker;
            await paged.updateComplete;
            await userEvent.click(host.querySelector('label') as HTMLElement);
            await settle(paged);
            expect(focused(paged)).toBe(field(paged));
            expect(paged.open).toBe(false);
        });

        it('names the panel by what names the field, else by picker-label', async () => {
            const labelled = await fixture(
                html`<hmi-color-picker label="Accent"></hmi-color-picker>`,
            );
            await open(labelled);
            expect(dialog(labelled)?.getAttribute('aria-label')).toBe('Accent');
            document.body.replaceChildren();
            const bare = await plain();
            await open(bare);
            expect(dialog(bare)?.getAttribute('aria-label')).toBe('x');
            document.body.replaceChildren();
            const unnamed = await fixture(
                html`<hmi-color-picker picker-label="Pick a colour"></hmi-color-picker>`,
            );
            expect(trigger(unnamed).getAttribute('aria-label')).toBe(
                'Pick a colour',
            );
            await open(unnamed);
            expect(dialog(unnamed)?.getAttribute('aria-label')).toBe(
                'Pick a colour',
            );
        });
    });

    describe('the panel', () => {
        it('opens on a press on the swatch button, as a modal dialog, and tells the consumer', async () => {
            const el = await plain('value="#6b86b3"');
            const events = listen<ColorPickerOpenChangeDetail>(
                el,
                'hmi-open-change',
            );
            await open(el);
            expect(el.open).toBe(true);
            expect(isShown(el)).toBe(true);
            expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
            expect(dialog(el)?.getAttribute('aria-modal')).toBe('true');
            expect(events.map((e) => e.detail)).toEqual([{ open: true }]);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            expect(events[0]?.cancelable).toBe(false);
        });

        it('moves focus to the colour area as it opens', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            await vi.waitFor(() => expect(focused(el)).toBe(thumb(el, 'area')));
        });

        it('moves focus to the chosen swatch with swatches-only, else the first', async () => {
            const el = await plain('swatches-only value="#6b86b3"');
            await open(el);
            await vi.waitFor(() =>
                expect(focused(el)).toBe(swatch(el, 'Slate blue')),
            );
            expect(part(el, 'area')).toBeNull();
            expect(part(el, 'hue')).toBeNull();
            el.open = false;
            el.value = '#123456';
            await settle(el);
            await open(el);
            await vi.waitFor(() =>
                expect(focused(el)).toBe(swatch(el, 'Coral')),
            );
        });

        it('keeps Tab inside, going round, and Escape closes it, giving focus back to the button', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            await vi.waitFor(() => expect(focused(el)).toBe(thumb(el, 'area')));
            await userEvent.keyboard('{Tab}');
            expect(focused(el)).toBe(thumb(el, 'hue'));
            await userEvent.keyboard('{Tab}');
            expect(focused(el)).toBe(swatch(el, 'Slate blue'));
            if (part(el, 'eyedropper')) {
                await userEvent.keyboard('{Tab}');
                expect(focused(el)).toBe(part(el, 'eyedropper'));
            }
            await userEvent.keyboard('{Tab}');
            expect(focused(el)?.textContent?.trim()).toBe('Clear');
            await userEvent.keyboard('{Tab}');
            expect(focused(el)).toBe(thumb(el, 'area'));
            await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
            expect(focused(el)?.textContent?.trim()).toBe('Clear');
            expect(el.open).toBe(true);
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(focused(el)).toBe(trigger(el));
        });

        it('closes on a press outside, without taking focus from what was pressed', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            await userEvent.click(
                document.getElementById('elsewhere') as HTMLElement,
            );
            await settle(el);
            expect(el.open).toBe(false);
            expect(document.activeElement?.id).toBe('elsewhere');
        });

        it('stays open while the field is typed in', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            await type(el, '#00ff00');
            expect(el.open).toBe(true);
            expect(swatches(el).length).toBe(8);
        });

        it('closes only itself on Escape inside a modal', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<hmi-modal open heading="Theme"><hmi-color-picker aria-label="x" value="#6b86b3"></hmi-color-picker></hmi-modal>`,
                host,
            );
            const modal = host.querySelector('hmi-modal') as HTMLElement & {
                open: boolean;
                updateComplete: Promise<unknown>;
            };
            const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
            await modal.updateComplete;
            await el.updateComplete;
            await open(el);
            await userEvent.keyboard('{Escape}');
            await settle(el);
            expect(el.open).toBe(false);
            expect(modal.open).toBe(true);
        });

        it('tells nothing and moves no focus when open is set from code', async () => {
            const el = await plain('value="#6b86b3"');
            const events = listen(el, 'hmi-open-change');
            el.open = true;
            await settle(el);
            expect(isShown(el)).toBe(true);
            expect(focused(el)).toBeNull();
            el.open = false;
            await settle(el);
            expect(isShown(el)).toBe(false);
            expect(events).toEqual([]);
        });

        it('is as wide as the field, at least 35 base units, and no wider than the screen', async () => {
            const el = await fixture(
                html`<div style="width: 360px"><hmi-color-picker aria-label="x"></hmi-color-picker></div>`,
            );
            await open(el);
            expect(panel(el).getBoundingClientRect().width).toBe(
                part(el, 'base')?.getBoundingClientRect().width,
            );
            document.body.replaceChildren();
            const narrow = await fixture(
                html`<div style="width: 120px"><hmi-color-picker aria-label="x"></hmi-color-picker></div>`,
            );
            await open(narrow);
            expect(panel(narrow).getBoundingClientRect().width).toBe(280);
        });

        it('has an eyedropper only where the browser has one', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            expect(Boolean(part(el, 'eyedropper'))).toBe(
                'EyeDropper' in window,
            );
        });

        it('takes the colour the eyedropper picks, and nothing when it is cancelled', async () => {
            let pick = Promise.resolve({ sRGBHex: '#123456' });
            vi.stubGlobal(
                'EyeDropper',
                class {
                    open() {
                        return pick;
                    }
                },
            );
            try {
                const el = await plain('value="#6b86b3"');
                const events = log(el);
                await open(el);
                const button = part(el, 'eyedropper') as HTMLButtonElement;
                expect(button.getAttribute('aria-label')).toBe(
                    'Pick a color from the screen',
                );
                button.click();
                await pick;
                await el.updateComplete;
                expect(el.value).toBe('#123456');
                expect(events).toEqual([
                    'hmi-input #123456',
                    'hmi-change #123456',
                ]);
                pick = Promise.reject(new DOMException('', 'AbortError'));
                button.click();
                await pick.catch(() => undefined);
                await el.updateComplete;
                expect(el.value).toBe('#123456');
                expect(events).toHaveLength(2);
            } finally {
                vi.unstubAllGlobals();
            }
        });
    });

    describe('the colour area and sliders', () => {
        it('are sliders that read out the colour', async () => {
            const el = await plain('value="#ff0000"');
            await open(el);
            const area = thumb(el, 'area');
            expect(area.getAttribute('aria-roledescription')).toBe('2D slider');
            expect(area.getAttribute('aria-label')).toBe(
                'Saturation and brightness',
            );
            expect(area.getAttribute('aria-valuetext')).toBe(
                'vibrant red, saturation 100%, brightness 100%',
            );
            const hue = thumb(el, 'hue');
            expect(hue.getAttribute('aria-valuemax')).toBe('360');
            expect(hue.getAttribute('aria-valuetext')).toBe('0°, red');
            expect(part(el, 'alpha')).toBeNull();
        });

        it('move saturation across and brightness down the area by key, each press committed', async () => {
            const el = await plain('value="#ff0000"');
            const events = log(el);
            await open(el);
            await vi.waitFor(() => expect(focused(el)).toBe(thumb(el, 'area')));
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.value).toBe('#fc0000');
            await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
            await settle(el);
            expect(el.value).toBe('#fc1919');
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(el.value).toBe('#fc0000');
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(el.value).toBe('#fcfcfc');
            expect(events).toEqual([
                'hmi-input #fc0000',
                'hmi-change #fc0000',
                'hmi-input #fc1919',
                'hmi-change #fc1919',
                'hmi-input #fc0000',
                'hmi-change #fc0000',
                'hmi-input #fcfcfc',
                'hmi-change #fcfcfc',
            ]);
            expect(field(el).value).toBe('#fcfcfc');
        });

        it('keeps the hue of a grey, so the area moves back to colour', async () => {
            const el = await plain('value="#0000ff"');
            await open(el);
            thumb(el, 'area').focus();
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(el.value).toBe('#ffffff');
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(el.value).toBe('#0000ff');
        });

        it('turn the hue by key: arrows by one degree, Shift and PageUp by ten, End to the end', async () => {
            const el = await plain('value="#ff0000"');
            await open(el);
            thumb(el, 'hue').focus();
            await userEvent.keyboard('{PageUp}');
            await settle(el);
            expect(thumb(el, 'hue').getAttribute('aria-valuenow')).toBe('10');
            expect(el.value).toBe('#ff2a00');
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(thumb(el, 'hue').getAttribute('aria-valuenow')).toBe('11');
            await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
            await settle(el);
            expect(thumb(el, 'hue').getAttribute('aria-valuenow')).toBe('1');
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(thumb(el, 'hue').getAttribute('aria-valuenow')).toBe('360');
            expect(el.value).toBe('#ff0000');
        });

        it('follow the pointer, firing hmi-input as it moves and hmi-change when let go', async () => {
            const el = await plain('value="#ff0000"');
            const events = log(el);
            await open(el);
            const area = part(el, 'area') as HTMLElement;
            const box = area.getBoundingClientRect();
            const at = (x: number, y: number) => ({
                clientX: box.left + box.width * x,
                clientY: box.top + box.height * y,
                pointerId: 1,
                button: 0,
                bubbles: true,
            });
            area.dispatchEvent(new PointerEvent('pointerdown', at(0, 0)));
            area.dispatchEvent(new PointerEvent('pointermove', at(0, 1)));
            area.dispatchEvent(new PointerEvent('pointerup', at(0, 1)));
            await settle(el);
            expect(el.value).toBe('#000000');
            expect(events).toEqual([
                'hmi-input #ffffff',
                'hmi-input #000000',
                'hmi-change #000000',
            ]);
            expect(focused(el)).toBe(thumb(el, 'area'));
        });

        it('mirror in right to left, the arrows with them', async () => {
            document.documentElement.dir = 'rtl';
            const el = await plain('value="#ff0000"');
            await open(el);
            const area = part(el, 'area') as HTMLElement;
            const box = area.getBoundingClientRect();
            const full = thumb(el, 'area').getBoundingClientRect();
            // Full saturation is at the start: the left edge in right to left.
            expect(Math.round(full.left + full.width / 2)).toBe(
                Math.round(box.left),
            );
            thumb(el, 'area').focus();
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(thumb(el, 'area').getAttribute('aria-valuenow')).toBe('100');
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(thumb(el, 'area').getAttribute('aria-valuenow')).toBe('99');
        });

        it('has an opacity slider with alpha', async () => {
            const el = await plain('alpha value="#ff0000"');
            const events = log(el);
            await open(el);
            const alpha = thumb(el, 'alpha');
            expect(alpha.getAttribute('aria-label')).toBe('Opacity');
            expect(alpha.getAttribute('aria-valuenow')).toBe('100');
            alpha.focus();
            await userEvent.keyboard('{PageDown}');
            await settle(el);
            expect(el.value).toBe('#ff0000e6');
            expect(alpha.getAttribute('aria-valuetext')).toBe('90%');
            expect(events).toEqual([
                'hmi-input #ff0000e6',
                'hmi-change #ff0000e6',
            ]);
        });
    });

    describe('the swatches', () => {
        it('are a radiogroup of named colours, in order, the hex as their description', async () => {
            const el = await plain();
            await open(el);
            const group = part(el, 'swatches') as HTMLElement;
            expect(group.getAttribute('role')).toBe('radiogroup');
            expect(group.getAttribute('aria-label')).toBe('Swatches');
            expect(
                swatches(el).map((s) => s.getAttribute('aria-label')),
            ).toEqual(NAMES);
            expect(swatches(el).map((s) => s.getAttribute('role'))).toEqual(
                NAMES.map(() => 'radio'),
            );
            expect(swatch(el, 'Coral').title).toBe('#e87a5d');
        });

        it('name a colour without a label by describing it, and skip what is no colour and repeats', async () => {
            const el = await plain('value="#ff0000"');
            el.swatches = [
                '#ff0000',
                'red',
                { value: '#003366', label: 'Navy' },
                '#808080',
                'nope',
                '#5c3a1e',
            ];
            await open(el);
            expect(
                swatches(el).map((s) => s.getAttribute('aria-label')),
            ).toEqual(['vibrant red', 'Navy', 'grey', 'dark brown']);
        });

        it('mark the chosen one with a check mark, dark on a light swatch', async () => {
            const el = await plain('value="#FFF"');
            await open(el);
            expect(checked(el)).toEqual(['White']);
            const white = swatch(el, 'White');
            expect(white.querySelector('svg')).not.toBeNull();
            expect(white.classList.contains('light')).toBe(true);
            expect(swatch(el, 'Coral').querySelector('svg')).toBeNull();
        });

        it('choose a colour on a press, staying open: hmi-input then hmi-change', async () => {
            const el = await plain('value="#6b86b3"');
            const events = log(el);
            await open(el);
            await userEvent.click(swatch(el, 'Sage'));
            await settle(el);
            expect(el.value).toBe('#5c9a6a');
            expect(field(el).value).toBe('#5c9a6a');
            expect(checked(el)).toEqual(['Sage']);
            expect(el.open).toBe(true);
            expect(events).toEqual(['hmi-input #5c9a6a', 'hmi-change #5c9a6a']);
            await userEvent.click(swatch(el, 'Sage'));
            await settle(el);
            expect(events).toHaveLength(2);
        });

        it('move by the grid: Left and Right one swatch, Up and Down a row, each choosing', async () => {
            const el = await fixture(
                // The tests load no theme: the panel's spacing is set here.
                html`<div style="width: 200px; --space-4: 8px; --space-6: 12px"><hmi-color-picker aria-label="x" swatches-only></hmi-color-picker></div>`,
            );
            el.swatches = [
                '#111111',
                '#222222',
                '#333333',
                '#444444',
                '#555555',
                '#666666',
                '#777777',
                '#888888',
                '#999999',
                '#aaaaaa',
            ];
            el.value = '#111111';
            await settle(el);
            await open(el);
            const columns = new Set(
                swatches(el).map((s) =>
                    Math.round(s.getBoundingClientRect().left),
                ),
            ).size;
            expect(columns).toBe(8);
            await vi.waitFor(() => expect(focused(el)).toBe(swatches(el)[0]));
            await userEvent.keyboard('{ArrowRight}');
            await settle(el);
            expect(el.value).toBe('#222222');
            await userEvent.keyboard('{ArrowDown}');
            await settle(el);
            expect(el.value).toBe('#aaaaaa');
            expect(focused(el)).toBe(swatches(el)[9]);
            await userEvent.keyboard('{ArrowUp}');
            await settle(el);
            expect(el.value).toBe('#222222');
            await userEvent.keyboard('{End}');
            await settle(el);
            expect(el.value).toBe('#aaaaaa');
            await userEvent.keyboard('{Home}');
            await settle(el);
            expect(el.value).toBe('#111111');
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(el.value).toBe('#aaaaaa');
        });

        it('swap Left and Right in right to left', async () => {
            const el = await fixture(
                html`<div dir="rtl"><hmi-color-picker aria-label="x" swatches-only value="#d49a3f"></hmi-color-picker></div>`,
            );
            await open(el);
            await vi.waitFor(() =>
                expect(focused(el)).toBe(swatch(el, 'Ochre')),
            );
            const from = swatch(el, 'Ochre').getBoundingClientRect().left;
            await userEvent.keyboard('{ArrowLeft}');
            await settle(el);
            expect(el.value).toBe('#5c9a6a');
            expect(
                swatch(el, 'Sage').getBoundingClientRect().left,
            ).toBeLessThan(from);
        });

        it('put one swatch in the Tab order: the chosen one, else the first', async () => {
            const el = await plain('value="#5c9a6a"');
            await open(el);
            expect(
                swatches(el)
                    .filter((s) => s.tabIndex === 0)
                    .map((s) => s.getAttribute('aria-label')),
            ).toEqual(['Sage']);
            el.value = '#010203';
            await settle(el);
            expect(
                swatches(el)
                    .filter((s) => s.tabIndex === 0)
                    .map((s) => s.getAttribute('aria-label')),
            ).toEqual(['Coral']);
        });
    });

    describe('Clear', () => {
        it('clears the colour, and is disabled with none', async () => {
            const el = await plain('value="#5c9a6a"');
            const events = log(el);
            await open(el);
            const clear = part(el, 'action') as HTMLButtonElement;
            expect(clear.disabled).toBe(false);
            await userEvent.click(clear);
            await settle(el);
            expect(el.value).toBe('');
            expect(field(el).value).toBe('');
            expect(clear.disabled).toBe(true);
            expect(events).toEqual(['hmi-input ', 'hmi-change ']);
            expect(dialog(el)?.contains(focused(el) as Node)).toBe(true);
        });
    });

    describe('events', () => {
        it('bubble, cross the shadow root, and cannot be cancelled', async () => {
            const el = await plain('value="#6b86b3"');
            const inputs = listen(el, 'hmi-input');
            const changes = listen(el, 'hmi-change');
            await open(el);
            await userEvent.click(swatch(el, 'Sage'));
            for (const event of [inputs[0], changes[0]]) {
                expect(event?.bubbles).toBe(true);
                expect(event?.composed).toBe(true);
                expect(event?.cancelable).toBe(false);
                expect(event?.detail).toEqual({ value: '#5c9a6a' });
            }
        });

        it('lets a listener veto a colour by setting value back, committing nothing', async () => {
            const el = await plain('value="#6b86b3"');
            el.addEventListener('hmi-input', () => {
                el.value = '#6b86b3';
            });
            const changes = listen(el, 'hmi-change');
            await open(el);
            await userEvent.click(swatch(el, 'Sage'));
            await settle(el);
            expect(el.value).toBe('#6b86b3');
            expect(field(el).value).toBe('#6b86b3');
            expect(changes).toEqual([]);
        });

        it('fire nothing for a value set from code, and measure hmi-change against it', async () => {
            const el = await plain('value="#6b86b3"');
            const events = log(el);
            el.value = '#5c9a6a';
            await settle(el);
            expect(events).toEqual([]);
            await open(el);
            await userEvent.click(swatch(el, 'Sage'));
            await settle(el);
            expect(events).toEqual([]);
        });
    });

    describe('disabled', () => {
        it('boolean attribute presence', async () => {
            const el = await plain('disabled="false"');
            expect(el.disabled).toBe(true);
        });

        it('disables the field and the button, does not open, and closes an open panel', async () => {
            const el = await plain('value="#6b86b3"');
            await open(el);
            el.disabled = true;
            await settle(el);
            expect(el.open).toBe(false);
            expect(isShown(el)).toBe(false);
            expect(field(el).disabled).toBe(true);
            expect(trigger(el).disabled).toBe(true);
            el.open = true;
            await settle(el);
            expect(el.open).toBe(false);
        });
    });

    describe('as a form control', () => {
        const inForm = async (template: TemplateResult) => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<form @submit=${(e: Event) => e.preventDefault()}>${template}</form>`,
                host,
            );
            const form = host.querySelector('form') as HTMLFormElement;
            const el = form.querySelector('hmi-color-picker') as HmiColorPicker;
            await el.updateComplete;
            return { form, el };
        };

        it('submits the colour under its name, and nothing for none', async () => {
            const { form, el } = await inForm(
                html`<hmi-color-picker aria-label="x" name="c" value="#ABC"></hmi-color-picker>`,
            );
            expect(new FormData(form).get('c')).toBe('#aabbcc');
            el.value = '';
            await settle(el);
            expect(new FormData(form).has('c')).toBe(false);
            el.value = 'nope';
            await settle(el);
            expect(new FormData(form).has('c')).toBe(false);
        });

        it('submits with name set as a property', async () => {
            const { form, el } = await inForm(
                html`<hmi-color-picker aria-label="x" .name=${'c'} value="teal"></hmi-color-picker>`,
            );
            await settle(el);
            expect(new FormData(form).get('c')).toBe('#008080');
        });

        it('reports valueMissing while required holds no colour, with aria-required', async () => {
            const { el } = await inForm(
                html`<hmi-color-picker label="Accent" name="c" required></hmi-color-picker>`,
            );
            expect(el.validity.valueMissing).toBe(true);
            expect(el.validationMessage).toBe('Please pick a color.');
            expect(field(el).getAttribute('aria-required')).toBe('true');
            expect(part(el, 'label')?.textContent).toContain('*');
            el.value = '#5c9a6a';
            await settle(el);
            expect(el.validity.valid).toBe(true);
        });

        it('draws as invalid after a failed submit, and valid again once a colour is chosen', async () => {
            const { form, el } = await inForm(
                html`<hmi-color-picker label="Accent" name="c" required></hmi-color-picker>`,
            );
            expect(el.matches(':state(user-invalid)')).toBe(false);
            form.requestSubmit();
            await settle(el);
            expect(el.matches(':state(user-invalid)')).toBe(true);
            expect(field(el).getAttribute('aria-invalid')).toBe('true');
            await type(el, '#5c9a6a{Enter}');
            expect(el.matches(':state(user-invalid)')).toBe(false);
            expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        });

        it('is invalid with the message of a non-empty error, anchored on the field, as an alert', async () => {
            const { el } = await inForm(
                html`<hmi-color-picker aria-label="x" value="#fff" error="Too light"></hmi-color-picker>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Too light');
            expect(field(el).getAttribute('aria-invalid')).toBe('true');
            expect(part(el, 'error')?.getAttribute('role')).toBe('alert');
            expect(field(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });

        it('restores value, or default-value, on reset, and starts from default-value', async () => {
            const { form, el } = await inForm(
                html`<hmi-color-picker aria-label="x" name="c" default-value="#5c9a6a"></hmi-color-picker>`,
            );
            expect(el.value).toBe('#5c9a6a');
            await type(el, '#000000{Enter}');
            form.reset();
            await settle(el);
            expect(el.value).toBe('#5c9a6a');
            expect(field(el).value).toBe('#5c9a6a');
        });

        it('restores its state', async () => {
            const el = await plain();
            (
                el as unknown as {
                    formStateRestoreCallback(s: string): void;
                }
            ).formStateRestoreCallback('#123456');
            await settle(el);
            expect(el.value).toBe('#123456');
        });

        it('is not submitted inside a disabled fieldset, and closes there', async () => {
            const { form, el } = await inForm(
                html`<fieldset><hmi-color-picker aria-label="x" name="c" value="#5c9a6a"></hmi-color-picker></fieldset>`,
            );
            await open(el);
            (form.querySelector('fieldset') as HTMLFieldSetElement).disabled =
                true;
            await settle(el);
            expect(new FormData(form).has('c')).toBe(false);
            expect(el.open).toBe(false);
            expect(field(el).disabled).toBe(true);
        });
    });

    describe('forced colours and edges', () => {
        it('keeps the colours of the tiles, and draws their edge at 3:1', async () => {
            // The tests load no theme: an unset token would drop the border.
            const el = await plain(
                'value="#ffffff" style="--outline: #857370"',
            );
            await open(el);
            for (const node of [part(el, 'preview'), swatch(el, 'White')]) {
                const style = getComputedStyle(node as HTMLElement);
                expect(style.forcedColorAdjust).toBe('none');
                expect(style.borderTopWidth).toBe('1px');
            }
            expect(
                getComputedStyle(part(el, 'area') as HTMLElement)
                    .forcedColorAdjust,
            ).toBe('none');
            // The edge is --outline, which every theme keeps at 3:1 or more on
            // the field and the panel (themes.test.ts measures it).
            expect(getComputedStyle(swatch(el, 'White')).borderTopColor).toBe(
                'rgb(133, 115, 112)',
            );
        });
    });
});

describe('ColorPicker (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onInput = vi.fn();
        const onChange = vi.fn();
        const onOpenChange = vi.fn();
        await act(async () => {
            root.render(
                createElement(ColorPicker, {
                    value: '#5c9a6a',
                    name: 'brand',
                    label: 'Brand',
                    swatches: ['#5c9a6a', { value: '#6b86b3', label: 'Slate' }],
                    swatchesOnly: true,
                    alpha: true,
                    onInput,
                    onChange,
                    onOpenChange,
                }),
            );
        });
        const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
        await el.updateComplete;
        expect(el.value).toBe('#5c9a6a');
        expect(el.name).toBe('brand');
        expect(el.swatchesOnly).toBe(true);
        expect(el.alpha).toBe(true);
        expect(field(el).value).toBe('#5c9a6a');
        await open(el);
        expect(swatches(el)).toHaveLength(2);
        expect(onOpenChange).toHaveBeenCalledOnce();
        expect(onOpenChange.mock.calls[0]?.[0].detail).toEqual({ open: true });
        await userEvent.click(swatch(el, 'Slate'));
        await settle(el);
        expect(onInput).toHaveBeenCalledOnce();
        expect(onInput.mock.calls[0]?.[0].detail).toEqual({ value: '#6b86b3' });
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0]?.[0].detail).toEqual({
            value: '#6b86b3',
        });
        expect(el.value).toBe('#6b86b3');
        await act(async () => root.unmount());
    });
});

describe('hmi-color-picker, its field scrolled out of view', () => {
    it('closes the panel as the user, and gives focus back without scrolling the field into view', async () => {
        const host = document.createElement('div');
        host.innerHTML = `<div id="box" style="height: 120px; overflow: auto"><hmi-color-picker aria-label="x" value="#5c9a6a"></hmi-color-picker><div style="height: 800px"></div></div>${PAGE}`;
        document.body.append(host);
        const el = host.querySelector('hmi-color-picker') as HmiColorPicker;
        await el.updateComplete;
        const events = listen<ColorPickerOpenChangeDetail>(
            el,
            'hmi-open-change',
        );
        trigger(el).focus();
        await userEvent.keyboard('{Enter}');
        await settle(el);
        await vi.waitFor(() => expect(focused(el)).toBe(thumb(el, 'area')));
        const box = document.getElementById('box') as HTMLElement;
        box.scrollTop = 500;
        await vi.waitFor(() => expect(el.open).toBe(false));
        await vi.waitFor(() => expect(isShown(el)).toBe(false));
        expect(events.map((e) => e.detail.open)).toEqual([true, false]);
        expect(focused(el)).toBe(trigger(el));
        expect(box.scrollTop).toBe(500);
    });
});
