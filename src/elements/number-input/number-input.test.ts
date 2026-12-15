import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../input/input.js';
import './number-input.js';
import type { HmiNumberInput, NumberInputValueDetail } from './number-input.js';
import { NumberInput } from './number-input.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiNumberInput> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-number-input') as HmiNumberInput;
    await el.updateComplete;
    return el;
}

const part = (el: HmiNumberInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiNumberInput) => part(el, 'control') as HTMLInputElement;
const up = (el: HmiNumberInput) => part(el, 'increase') as HTMLButtonElement;
const down = (el: HmiNumberInput) => part(el, 'decrease') as HTMLButtonElement;

/** What the user does: type into the native input. */
async function type(el: HmiNumberInput, text: string): Promise<void> {
    const input = field(el);
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

function commit(el: HmiNumberInput): void {
    field(el).dispatchEvent(new Event('change', { bubbles: true }));
}

/** Enter in the field, as a keyboard sends it. */
function enter(el: HmiNumberInput): void {
    field(el).dispatchEvent(
        new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            composed: true,
            cancelable: true,
        }),
    );
}

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiNumberInput>(
        'hmi-number-input',
    )) {
        await el.updateComplete;
    }
    return host;
}

/** The names Chromium computes for the nodes of `role`. */
async function names(role: string): Promise<string[]> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: { role?: { value: string }; name?: { value: string } }[] };
    return nodes
        .filter((node) => node.role?.value === role)
        .map((node) => node.name?.value ?? '');
}

/** The submissions of a form, prevented so the page stays, with its data. */
function submissions(form: HTMLFormElement): string[] {
    const log: string[] = [];
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        log.push(new URLSearchParams(new FormData(form) as never).toString());
    });
    return log;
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

function record(el: HmiNumberInput): string[] {
    const log: string[] = [];
    for (const type of ['hmi-input', 'hmi-change'] as const) {
        el.addEventListener(type, (e) =>
            log.push(
                `${type.slice(4)}:${(e as CustomEvent<NumberInputValueDetail>).detail.value}`,
            ),
        );
    }
    return log;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-number-input', () => {
    it('registers', () => {
        expect(customElements.get('hmi-number-input')).toBeDefined();
    });

    /* NI11 */
    it('renders the field box at its height with − and + buttons, or a column of chevrons', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        const { height } = part(el, 'base').getBoundingClientRect();
        expect(height).toBe(40);
        expect(el.steppers).toBe('plus-minus');
        for (const button of [down(el), up(el)]) {
            const box = button.getBoundingClientRect();
            expect([box.width, box.height]).toEqual([32, 32]);
            expect(button.querySelector('path')).toBeInstanceOf(SVGPathElement);
        }
        expect(
            down(el).getBoundingClientRect().left <
                up(el).getBoundingClientRect().left,
        ).toBe(true);
        expect(field(el).type).toBe('text');
        expect(field(el).getAttribute('role')).toBe('spinbutton');
        el.steppers = 'chevrons';
        await el.updateComplete;
        expect(el.getAttribute('steppers')).toBe('chevrons');
        expect(up(el).getBoundingClientRect().width).toBe(28);
        expect(up(el).querySelector('path')).toBeInstanceOf(SVGPathElement);
        expect(
            up(el).getBoundingClientRect().bottom <=
                down(el).getBoundingClientRect().top + 1,
        ).toBe(true);
        expect(part(el, 'base').getBoundingClientRect().height).toBe(40);
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        expect(el.value).toBeNull();
        expect(el.step).toBe(1);
        expect(el.min).toBeUndefined();
        expect(el.max).toBeUndefined();
        expect(el.defaultValue).toBeUndefined();
        expect(el.increaseLabel).toBe('Increase');
        expect(el.decreaseLabel).toBe('Decrease');
        expect(field(el).value).toBe('');
    });

    it('reads the value attribute as a number, and empty or non-numeric as null', async () => {
        const read = async (attr: string) =>
            (
                await fixture(
                    html`<hmi-number-input value=${attr}></hmi-number-input>`,
                )
            ).value;
        expect(await read('3')).toBe(3);
        expect(await read('-2.5')).toBe(-2.5);
        expect(await read('0')).toBe(0);
        expect(await read('')).toBeNull();
        expect(await read('abc')).toBeNull();
    });

    it('forwards min, max, value, placeholder, readonly and required to the field', async () => {
        const el = await fixture(
            html`<hmi-number-input min="1" max="9" value="3" placeholder="Qty" readonly required></hmi-number-input>`,
        );
        const input = field(el);
        expect(input.getAttribute('aria-valuemin')).toBe('1');
        expect(input.getAttribute('aria-valuemax')).toBe('9');
        expect(input.getAttribute('aria-valuenow')).toBe('3');
        el.value = null;
        await el.updateComplete;
        expect(input.hasAttribute('aria-valuenow')).toBe(false);
        expect(input.placeholder).toBe('Qty');
        expect(input.readOnly).toBe(true);
        expect(input.required).toBe(true);
    });

    it('shows the value and keeps the field in step with it', async () => {
        const el = await fixture(
            html`<hmi-number-input value="5"></hmi-number-input>`,
        );
        expect(field(el).value).toBe('5');
        el.value = 7;
        await el.updateComplete;
        expect(field(el).value).toBe('7');
        el.value = null;
        await el.updateComplete;
        expect(field(el).value).toBe('');
    });

    it('does not rewrite the text the user typed when it is the same number', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        await type(el, '1.0');
        expect(el.value).toBe(1);
        expect(field(el).value).toBe('1.0');
    });

    it('fires hmi-input on every edit with a number, and null when cleared', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        const log = record(el);
        await type(el, '1');
        await type(el, '12');
        await type(el, '');
        expect(log).toEqual(['input:1', 'input:12', 'input:null']);
        expect(el.value).toBeNull();
    });

    it('fires hmi-change once on commit', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        await type(el, '12');
        const log = record(el);
        commit(el);
        expect(log).toEqual(['change:12']);
    });

    it('clamps to min and max on commit, with a single hmi-change carrying the clamped value', async () => {
        const el = await fixture(
            html`<hmi-number-input min="1" max="10"></hmi-number-input>`,
        );
        await type(el, '50');
        const log = record(el);
        commit(el);
        await el.updateComplete;
        field(el).dispatchEvent(new FocusEvent('blur'));
        expect(log).toEqual(['change:10']);
        expect(el.value).toBe(10);
        expect(field(el).value).toBe('10');
        await type(el, '-4');
        commit(el);
        expect(el.value).toBe(1);
    });

    it('clamps a value set from code on blur, and reports it', async () => {
        const el = await fixture(
            html`<hmi-number-input max="10"></hmi-number-input>`,
        );
        el.value = 50;
        await el.updateComplete;
        const log = record(el);
        field(el).dispatchEvent(new FocusEvent('blur'));
        await el.updateComplete;
        expect(log).toEqual(['change:10']);
        expect(field(el).value).toBe('10');
    });

    it('does not report a blur that changes nothing', async () => {
        const el = await fixture(
            html`<hmi-number-input max="10" value="5"></hmi-number-input>`,
        );
        const log = record(el);
        field(el).dispatchEvent(new FocusEvent('blur'));
        expect(log).toEqual([]);
    });

    it('steps with the buttons, firing hmi-input then hmi-change', async () => {
        const el = await fixture(
            html`<hmi-number-input value="5" step="2"></hmi-number-input>`,
        );
        const log = record(el);
        up(el).click();
        await el.updateComplete;
        expect(log).toEqual(['input:7', 'change:7']);
        expect(field(el).value).toBe('7');
        down(el).click();
        down(el).click();
        await el.updateComplete;
        expect(el.value).toBe(3);
    });

    it('steps from empty onto the minimum, or to 1 or -1', async () => {
        const withMin = await fixture(
            html`<hmi-number-input min="10"></hmi-number-input>`,
        );
        up(withMin).click();
        expect(withMin.value).toBe(10);
        const bare = await fixture(html`<hmi-number-input></hmi-number-input>`);
        down(bare).click();
        expect(bare.value).toBe(-1);
    });

    it('stops at the bounds and disables the button there', async () => {
        const el = await fixture(
            html`<hmi-number-input min="1" max="3" value="3"></hmi-number-input>`,
        );
        expect(up(el).disabled).toBe(true);
        expect(down(el).disabled).toBe(false);
        down(el).click();
        down(el).click();
        await el.updateComplete;
        expect(el.value).toBe(1);
        expect(down(el).disabled).toBe(true);
        expect(up(el).disabled).toBe(false);
    });

    it('rounds the stepper arithmetic to the decimals of the step', async () => {
        const el = await fixture(
            html`<hmi-number-input value="0.1" step="0.1"></hmi-number-input>`,
        );
        up(el).click();
        up(el).click();
        expect(el.value).toBe(0.3);
        down(el).click();
        expect(el.value).toBe(0.2);
    });

    /* NI7 */
    it('disables the stepper buttons when disabled, and has none when read-only', async () => {
        const el = await fixture(
            html`<hmi-number-input value="5"></hmi-number-input>`,
        );
        el.readonly = true;
        await el.updateComplete;
        expect(up(el)).toBeNull();
        expect(down(el)).toBeNull();
        el.readonly = false;
        el.disabled = true;
        await el.updateComplete;
        expect(up(el).disabled && down(el).disabled).toBe(true);
        expect(field(el).disabled).toBe(true);
    });

    it('takes its stepper labels from properties', async () => {
        const el = await fixture(
            html`<hmi-number-input increase-label="Plus" decrease-label="Minus"></hmi-number-input>`,
        );
        expect(up(el).getAttribute('aria-label')).toBe('Plus');
        expect(down(el).getAttribute('aria-label')).toBe('Minus');
        expect(up(el).getAttribute('tabindex')).toBe('-1');
    });

    it('does not fire events when the value is set from code', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        const log = record(el);
        el.value = 4;
        await el.updateComplete;
        expect(log).toEqual([]);
    });

    it('submits the number as a string, and nothing when empty', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form>
                <hmi-number-input id="a" name="a" value="5"></hmi-number-input>
                <hmi-number-input id="b" name="b"></hmi-number-input>
            </form>`,
            host,
        );
        const a = host.querySelector('#a') as HmiNumberInput;
        const b = host.querySelector('#b') as HmiNumberInput;
        await a.updateComplete;
        await b.updateComplete;
        const data = new FormData(
            host.querySelector('form') as HTMLFormElement,
        );
        expect(data.get('a')).toBe('5');
        expect(data.has('b')).toBe(false);
        await type(b, '0');
        expect(
            new FormData(host.querySelector('form') as HTMLFormElement).get(
                'b',
            ),
        ).toBe('0');
    });

    it('restores the initial value on form reset, or defaultValue when set', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form>
                <hmi-number-input id="a" name="a" value="2"></hmi-number-input>
                <hmi-number-input id="b" name="b" default-value="9"></hmi-number-input>
            </form>`,
            host,
        );
        const a = host.querySelector('#a') as HmiNumberInput;
        const b = host.querySelector('#b') as HmiNumberInput;
        await a.updateComplete;
        await b.updateComplete;
        expect(b.value).toBe(9);
        await type(a, '40');
        await type(b, '41');
        (host.querySelector('form') as HTMLFormElement).reset();
        await a.updateComplete;
        await b.updateComplete;
        expect(a.value).toBe(2);
        expect(b.value).toBe(9);
        expect(field(a).value).toBe('2');
    });

    it('is disabled by an ancestor fieldset without clearing its own disabled', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-number-input name="n"></hmi-number-input></fieldset>`,
            host,
        );
        const el = host.querySelector('hmi-number-input') as HmiNumberInput;
        const fieldset = host.querySelector('fieldset') as HTMLFieldSetElement;
        await el.updateComplete;
        fieldset.disabled = true;
        await el.updateComplete;
        expect(field(el).disabled).toBe(true);
        expect(up(el).disabled).toBe(true);
        expect(el.disabled).toBe(false);
        fieldset.disabled = false;
        await el.updateComplete;
        expect(field(el).disabled).toBe(false);
    });

    it('uses the browser rules for required, range and step', async () => {
        const el = await fixture(
            html`<hmi-number-input required min="1" max="10" step="2"></hmi-number-input>`,
        );
        expect(el.validity.valueMissing).toBe(true);
        el.value = 50;
        await el.updateComplete;
        expect(el.validity.rangeOverflow).toBe(true);
        el.value = 0;
        await el.updateComplete;
        expect(el.validity.rangeUnderflow).toBe(true);
        // steps count from the minimum: 1, 3, 5…
        el.value = 4;
        await el.updateComplete;
        expect(el.validity.stepMismatch).toBe(true);
        el.value = 3;
        await el.updateComplete;
        expect(el.validity.valid).toBe(true);
    });

    it('turns error into a custom validity error, a message and aria-invalid', async () => {
        const el = await fixture(
            html`<hmi-number-input value="3"></hmi-number-input>`,
        );
        el.error = 'Too many';
        await el.updateComplete;
        expect(el.validity.customError).toBe(true);
        expect(el.validationMessage).toBe('Too many');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(part(el, 'error').getAttribute('role')).toBe('alert');
    });

    it('draws the label tied to the field, and the hint', async () => {
        const el = await fixture(
            html`<hmi-number-input label="Quantity" hint="1 to 99" required></hmi-number-input>`,
        );
        expect((part(el, 'label') as HTMLLabelElement).htmlFor).toBe('control');
        expect(part(el, 'hint').textContent?.trim()).toBe('1 to 99');
        expect(field(el).ariaDescribedByElements).toEqual([part(el, 'hint')]);
    });

    it('delegates focus to the native input', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    it('draws the error border and a disabled look', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        el.error = 'Bad';
        await el.updateComplete;
        expect(getComputedStyle(part(el, 'base')).borderTopColor).toBe(
            'rgb(1, 2, 3)',
        );
        el.error = '';
        el.disabled = true;
        el.style.setProperty('--state-disabled-opacity', '0.4');
        await el.updateComplete;
        expect(getComputedStyle(part(el, 'base')).opacity).toBe('0.4');
    });

    /* NI1 */
    it('is named and described by ARIA on the host', async () => {
        const host = await mount(
            html`<span id="ni1-name">Seats</span
                ><span id="ni1-help">4 left</span>
                <hmi-number-input id="by-label" aria-label="Quantity"></hmi-number-input>
                <hmi-number-input id="by-ref" aria-labelledby="ni1-name"></hmi-number-input>
                <hmi-number-input
                    id="described"
                    label="Seats"
                    hint="Up to 8"
                    aria-describedby="ni1-help"
                    aria-description="Optional"
                ></hmi-number-input>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiNumberInput>(`#${id}`) as HmiNumberInput;
        expect(field(get('by-label')).getAttribute('aria-label')).toBe(
            'Quantity',
        );
        expect(field(get('by-ref')).ariaLabelledByElements).toEqual([
            host.querySelector('#ni1-name'),
        ]);
        const described = get('described');
        expect(field(described).ariaDescribedByElements).toEqual([
            part(described, 'hint'),
            host.querySelector('#ni1-help'),
        ]);
        expect(field(described).getAttribute('aria-description')).toBe(
            'Optional',
        );
    });

    /* NI1 */
    it('is named by a label on the page, beside it or around it', async () => {
        const host = await mount(
            html`<label for="ni1-for">Guests</label
                ><hmi-number-input id="ni1-for"></hmi-number-input>
                <label
                    >Seats
                    <hmi-number-input placeholder="0" hint="Up to 8"></hmi-number-input
                ></label>`,
        );
        expect(
            field(host.querySelector('#ni1-for') as HmiNumberInput)
                .ariaLabelledByElements,
        ).toEqual([host.querySelector('label[for="ni1-for"]')]);
        expect(await names('spinbutton')).toEqual(['Guests', 'Seats']);
    });

    /* NI2 */
    it('submits a form of one field on Enter, with the value clamped', async () => {
        const host = await mount(
            html`<form><hmi-number-input name="qty" max="10"></hmi-number-input></form>`,
        );
        const el = host.querySelector('hmi-number-input') as HmiNumberInput;
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        const events = record(el);
        await type(el, '150');
        enter(el);
        commit(el);
        expect(log).toEqual(['qty=10']);
        expect(events).toEqual(['input:150', 'change:10']);
    });

    /* NI2 */
    it('counts as a text field, so a form of two fields and no button waits', async () => {
        const host = await mount(
            html`<form>
                <hmi-input name="name"></hmi-input>
                <hmi-number-input name="qty" value="2"></hmi-number-input>
            </form>`,
        );
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        enter(host.querySelector('hmi-number-input') as HmiNumberInput);
        expect(log).toEqual([]);
    });

    /* NI2 */
    it('submits on Enter through the submit button of the form', async () => {
        const host = await mount(
            html`<form>
                <hmi-number-input name="a" value="1"></hmi-number-input>
                <hmi-number-input name="b" value="2"></hmi-number-input>
                <button>Go</button>
            </form>`,
        );
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        enter(host.querySelector('hmi-number-input') as HmiNumberInput);
        expect(log).toEqual(['a=1&b=2']);
    });

    /* NI3 */
    it('reads and draws invalid after a failed submit or an off-grid commit, until valid', async () => {
        const host = await mount(
            html`<form>
                <hmi-number-input name="n" required min="1" step="5"></hmi-number-input>
            </form>`,
        );
        const el = host.querySelector('hmi-number-input') as HmiNumberInput;
        const form = host.querySelector('form') as HTMLFormElement;
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        form.requestSubmit();
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(getComputedStyle(part(el, 'base')).borderTopColor).toBe(
            'rgb(1, 2, 3)',
        );
        expect(el.matches(':state(user-invalid)')).toBe(true);
        await type(el, '6');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        await type(el, '3');
        commit(el);
        await el.updateComplete;
        expect(el.validity.stepMismatch).toBe(true);
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        form.reset();
        await el.updateComplete;
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
    });

    /* NI4 */
    it('draws the focus ring as an outline on the box', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        el.style.setProperty('--focus-ring', 'rgb(7, 8, 9)');
        field(el).focus();
        const box = getComputedStyle(part(el, 'base'));
        expect(box.outlineStyle).toBe('solid');
        expect(box.outlineColor).toBe('rgb(7, 8, 9)');
        expect(box.boxShadow).toBe('none');
    });

    /* NI5 */
    it('fits a grid cell narrower than the native field', async () => {
        const host = await mount(
            html`<div style="display: grid; grid-template-columns: 1fr 1fr; width: 240px">
                <hmi-number-input value="1920"></hmi-number-input
                ><hmi-number-input value="1080" steppers="chevrons"></hmi-number-input>
            </div>`,
        );
        for (const el of host.querySelectorAll<HmiNumberInput>(
            'hmi-number-input',
        )) {
            expect(part(el, 'base').getBoundingClientRect().width).toBe(120);
        }
    });

    /* NI6 */
    it('keeps its padding and divider on the logical sides, right to left', async () => {
        const host = await mount(
            html`<div dir="rtl">
                <hmi-number-input value="12"></hmi-number-input
                ><hmi-number-input value="12" steppers="chevrons"></hmi-number-input>
            </div>`,
        );
        const [plain, chevrons] = [
            ...host.querySelectorAll<HmiNumberInput>('hmi-number-input'),
        ] as [HmiNumberInput, HmiNumberInput];
        const base = getComputedStyle(part(plain, 'base'));
        expect(base.paddingRight).toBe(base.paddingLeft);
        expect(
            up(plain).getBoundingClientRect().left <
                down(plain).getBoundingClientRect().left,
        ).toBe(true);
        chevrons.style.setProperty('--outline-variant', 'rgb(1, 2, 3)');
        chevrons.style.setProperty('--space-6', '12px');
        const column = chevrons.shadowRoot?.querySelector(
            '.steppers',
        ) as HTMLElement;
        expect(getComputedStyle(column).borderRightWidth).toBe('1px');
        expect(getComputedStyle(column).borderLeftWidth).toBe('0px');
        const box = getComputedStyle(part(chevrons, 'base'));
        expect([box.paddingRight, box.paddingLeft]).toEqual(['12px', '0px']);
    });

    /* NI7 */
    it('dims a disabled field that has an error, and mutes a read-only one', async () => {
        const el = await fixture(
            html`<hmi-number-input disabled error="Too many"></hmi-number-input>`,
        );
        el.style.setProperty('--state-disabled-opacity', '0.4');
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        el.style.setProperty('--surface-container', 'rgb(4, 5, 6)');
        await el.updateComplete;
        let box = getComputedStyle(part(el, 'base'));
        expect(box.opacity).toBe('0.4');
        expect(box.borderTopColor).toBe('rgb(1, 2, 3)');
        el.disabled = false;
        el.error = '';
        el.readonly = true;
        await el.updateComplete;
        box = getComputedStyle(part(el, 'base'));
        expect(box.backgroundColor).toBe('rgb(4, 5, 6)');
    });

    /* NI8 */
    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-number-input></hmi-number-input>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(
                    getComputedStyle(part(el, 'base')).transitionProperty,
                ).toBe('none');
                expect(getComputedStyle(up(el)).transitionProperty).toBe(
                    'none',
                );
            },
        );
    });

    /* NI9 */
    it('steps onto the grid min sets, as the arrow keys do', async () => {
        const el = await fixture(
            html`<hmi-number-input min="1" step="5" value="3"></hmi-number-input>`,
        );
        up(el).click();
        expect(el.value).toBe(6);
        el.value = 3;
        await el.updateComplete;
        down(el).click();
        expect(el.value).toBe(1);
    });

    /* NI9 */
    it('takes step="any", stepping by 1 and accepting any value', async () => {
        const el = await fixture(
            html`<hmi-number-input step="any" value="1.25"></hmi-number-input>`,
        );
        expect(el.step).toBe('any');
        up(el).click();
        expect(el.value).toBe(2.25);
        expect(el.validity.valid).toBe(true);
        el.setAttribute('step', '0');
        await el.updateComplete;
        expect(el.step).toBe(1);
    });

    /* NI10 */
    it('keeps focus in the field when a stepper is pressed, also at the bound', async () => {
        const el = await fixture(
            html`<hmi-number-input max="10" value="9"></hmi-number-input>`,
        );
        field(el).focus();
        const press = new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
        });
        up(el).dispatchEvent(press);
        expect(press.defaultPrevented).toBe(true);
        up(el).click();
        await el.updateComplete;
        expect(el.value).toBe(10);
        expect(up(el).disabled).toBe(true);
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    /* NI14 */
    it('forwards enterkeyhint to the field', async () => {
        const el = await fixture(
            html`<hmi-number-input enterkeyhint="next"></hmi-number-input>`,
        );
        expect(field(el).enterKeyHint).toBe('next');
    });

    /* NI12 */
    it('reads and writes the decimal separator of the page language', async () => {
        const host = await mount(
            html`<div lang="it">
                <hmi-number-input value="19.99"></hmi-number-input>
            </div>`,
        );
        const el = host.querySelector('hmi-number-input') as HmiNumberInput;
        expect(field(el).value).toBe('19,99');
        await type(el, '2,5');
        expect(el.value).toBe(2.5);
        expect(field(el).value).toBe('2,5');
        el.value = 0.75;
        await el.updateComplete;
        expect(field(el).value).toBe('0,75');
    });

    /* NI12 */
    it('takes text that is not a number as bad input, never a guess', async () => {
        const host = await mount(
            html`<form lang="it">
                <hmi-number-input name="n"></hmi-number-input>
            </form>`,
        );
        const el = host.querySelector('hmi-number-input') as HmiNumberInput;
        const log = record(el);
        await type(el, '1.000');
        expect(el.value).toBeNull();
        expect(log).toEqual(['input:null']);
        commit(el);
        await el.updateComplete;
        expect(el.validity.badInput).toBe(true);
        expect(el.validationMessage).toBe('Enter a number.');
        expect(field(el).value).toBe('1.000');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        el.setAttribute('bad-input-label', 'Not a number');
        await el.updateComplete;
        expect(el.validationMessage).toBe('Not a number');
        el.value = 4;
        await el.updateComplete;
        expect(field(el).value).toBe('4');
        expect(el.validity.valid).toBe(true);
        await type(el, '1e');
        expect(el.validity.badInput).toBe(true);
        (host.querySelector('form') as HTMLFormElement).reset();
        await el.updateComplete;
        expect(field(el).value).toBe('');
        expect(el.validity.valid).toBe(true);
    });

    /* NI12 */
    it('steps with the spin button keys', async () => {
        const el = await fixture(
            html`<hmi-number-input min="0" max="100" step="2" value="10"></hmi-number-input>`,
        );
        const log = record(el);
        const press = (key: string) => {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                composed: true,
                cancelable: true,
            });
            field(el).dispatchEvent(event);
            return event.defaultPrevented;
        };
        expect(press('ArrowUp')).toBe(true);
        expect(el.value).toBe(12);
        press('ArrowDown');
        expect(el.value).toBe(10);
        press('PageUp');
        expect(el.value).toBe(30);
        press('PageDown');
        expect(el.value).toBe(10);
        press('End');
        expect(el.value).toBe(100);
        expect(log.slice(-2)).toEqual(['input:100', 'change:100']);
        log.length = 0;
        press('ArrowUp');
        expect(log).toEqual([]);
        press('Home');
        expect(el.value).toBe(0);
        expect(press('a')).toBe(false);
        el.readonly = true;
        await el.updateComplete;
        press('ArrowUp');
        expect(el.value).toBe(0);
    });

    /* NI12 */
    it('steps with the wheel while focused, without scrolling the page', async () => {
        const el = await fixture(
            html`<hmi-number-input value="5"></hmi-number-input>`,
        );
        const wheel = (deltaY: number) => {
            const event = new WheelEvent('wheel', {
                deltaY,
                bubbles: true,
                composed: true,
                cancelable: true,
            });
            field(el).dispatchEvent(event);
            return event.defaultPrevented;
        };
        expect(wheel(-100)).toBe(false);
        expect(el.value).toBe(5);
        field(el).focus();
        expect(wheel(-100)).toBe(true);
        expect(el.value).toBe(6);
        wheel(100);
        wheel(100);
        expect(el.value).toBe(4);
    });

    /* NI12 */
    it('asks for a keypad that has the keys the value needs', async () => {
        const mode = async (attrs: string) => {
            const host = await mount(
                html`<div .innerHTML=${`<hmi-number-input ${attrs}></hmi-number-input>`}></div>`,
            );
            const el = host.querySelector('hmi-number-input') as HmiNumberInput;
            await el.updateComplete;
            return field(el).inputMode;
        };
        expect(await mode('min="0"')).toBe('numeric');
        expect(await mode('min="0" step="0.5"')).toBe('decimal');
        expect(await mode('min="0" step="any"')).toBe('decimal');
        expect(await mode('')).toBe('text');
        expect(await mode('min="-10"')).toBe('text');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const typed: Array<number | null> = [];
        const committed: Array<number | null> = [];
        await act(async () => {
            createRoot(mount).render(
                createElement(NumberInput, {
                    name: 'qty',
                    label: 'Quantity',
                    min: 1,
                    max: 99,
                    value: 3,
                    onInput: (e) => typed.push(e.detail.value),
                    onChange: (e) => committed.push(e.detail.value),
                }),
            );
        });
        const el = mount.querySelector('hmi-number-input') as HmiNumberInput;
        await el.updateComplete;
        expect(el.value).toBe(3);
        expect(el.min).toBe(1);
        expect(el.max).toBe(99);
        up(el).click();
        expect(typed).toEqual([4]);
        expect(committed).toEqual([4]);
    });
});
