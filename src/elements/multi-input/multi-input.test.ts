import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../input/input.js';
import './multi-input.js';
import type { HmiMultiInput, MultiInputValueDetail } from './multi-input.js';
import { MultiInput } from './multi-input.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiMultiInput> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
    await el.updateComplete;
    return el;
}

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiMultiInput>('hmi-multi-input')) {
        await el.updateComplete;
    }
    return host;
}

const part = (el: HmiMultiInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiMultiInput) => part(el, 'control') as HTMLInputElement;
const cells = (el: HmiMultiInput) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="cell"]') ?? [],
    );
/** The cells as drawn, `_` for an empty one. */
const shown = (el: HmiMultiInput) =>
    cells(el)
        .map((cell) => cell.textContent?.trim() || '_')
        .join('');
const activeCell = (el: HmiMultiInput) =>
    cells(el).findIndex((cell) => cell.classList.contains('active'));

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Focus the field as a user does, and let it select the first empty cell. */
async function focus(el: HmiMultiInput) {
    field(el).focus();
    await frame();
    await el.updateComplete;
}

/** A click on a cell: the field is over it, so the click lands on the field. */
async function clickCell(el: HmiMultiInput, index: number) {
    const box = field(el).getBoundingClientRect();
    const cell = (cells(el)[index] as HTMLElement).getBoundingClientRect();
    await userEvent.click(field(el), {
        position: {
            x: cell.left - box.left + cell.width / 2,
            y: cell.top - box.top + cell.height / 2,
        },
    });
    await frame();
    await frame();
    await el.updateComplete;
}

async function keys(el: HmiMultiInput, text: string) {
    await userEvent.keyboard(text);
    await el.updateComplete;
}

/** A paste where the selection is, as the browser announces it. */
async function paste(el: HmiMultiInput, text: string) {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    field(el).dispatchEvent(
        new InputEvent('beforeinput', {
            inputType: 'insertFromPaste',
            dataTransfer: data,
            bubbles: true,
            cancelable: true,
            composed: true,
        }),
    );
    await el.updateComplete;
}

function record(el: HmiMultiInput): string[] {
    const log: string[] = [];
    for (const type of ['hmi-input', 'hmi-change', 'hmi-complete'] as const) {
        el.addEventListener(type, (e) =>
            log.push(
                `${type.slice(4)}:${(e as CustomEvent<MultiInputValueDetail>).detail.value}`,
            ),
        );
    }
    return log;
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

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-multi-input', () => {
    it('registers', () => {
        expect(customElements.get('hmi-multi-input')).toBeDefined();
    });

    it('has defaults: six numeric cells at the React size', async () => {
        const el = await fixture(html`<hmi-multi-input></hmi-multi-input>`);
        expect(el.length).toBe(6);
        expect(el.type).toBe('numeric');
        expect(el.separator).toBe('–');
        expect(el.autocomplete).toBe('off');
        expect(el.letterCase).toBe('upper');
        expect(el.incompleteLabel).toBe('Enter the whole code.');
        expect(cells(el)).toHaveLength(6);
        const box = (cells(el)[0] as HTMLElement).getBoundingClientRect();
        expect([box.width, box.height]).toEqual([40, 48]);
        expect(field(el).inputMode).toBe('numeric');
    });

    /* MI13 */
    it('is one text field over drawn cells: one Tab stop, read as one value', async () => {
        const host = await mount(
            html`<hmi-multi-input label="Code" length="4" value="1234"></hmi-multi-input
                ><button>After</button>`,
        );
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        const inputs = el.shadowRoot?.querySelectorAll('input') ?? [];
        expect([...inputs].filter((input) => input.tabIndex >= 0)).toHaveLength(
            1,
        );
        expect(cells(el).every((cell) => cell.localName === 'span')).toBe(true);
        expect(
            part(el, 'base')
                .querySelector('.cells')
                ?.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(field(el).value).toBe('1234');
        await focus(el);
        await userEvent.keyboard('{Tab}');
        expect(document.activeElement).toBe(host.querySelector('button'));
        expect(await names('textbox')).toEqual(['Code']);
    });

    it('spreads the value over the cells and clips a long one', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4" value="123456"></hmi-multi-input>`,
        );
        expect(shown(el)).toBe('1234');
    });

    it('ends each group of group-size cells with the separator', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="6" group-size="3" separator="·"></hmi-multi-input>`,
        );
        const groups = el.shadowRoot?.querySelectorAll('.group') ?? [];
        expect(groups).toHaveLength(2);
        expect(groups[0]?.lastElementChild?.getAttribute('part')).toBe(
            'separator',
        );
        expect(part(el, 'separator').textContent).toBe('·');
        expect(groups[1]?.querySelector('[part~="separator"]')).toBeNull();
    });

    it('masks the cells, with the field as a password field', async () => {
        const el = await fixture(
            html`<hmi-multi-input mask length="2" value="12"></hmi-multi-input>`,
        );
        expect(field(el).type).toBe('password');
        expect(shown(el)).toBe('••');
    });

    it('gives the field the autocomplete hint', async () => {
        const el = await fixture(
            html`<hmi-multi-input autocomplete="one-time-code"></hmi-multi-input>`,
        );
        expect(field(el).autocomplete).toBe('one-time-code');
    });

    /* MI14 */
    it('fills the next cell as it is typed, with hmi-input each time and one hmi-complete', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4"></hmi-multi-input>`,
        );
        const log = record(el);
        await focus(el);
        await keys(el, '1a234');
        expect(shown(el)).toBe('1234');
        expect(el.value).toBe('1234');
        expect(log).toEqual([
            'input:1',
            'input:12',
            'input:123',
            'input:1234',
            'complete:1234',
        ]);
        log.length = 0;
        await keys(el, '9');
        expect(log).toEqual(['input:1239']);
    });

    it('takes any non-space character for type="text", and the pattern over the type', async () => {
        const text = await fixture(
            html`<hmi-multi-input type="text" length="3" letter-case="as-typed"></hmi-multi-input>`,
        );
        await focus(text);
        await keys(text, 'a 1!');
        expect(text.value).toBe('a1!');
        expect(field(text).inputMode).toBe('text');
        const hex = await fixture(
            html`<hmi-multi-input pattern="[0-9a-f]" length="3" letter-case="as-typed"></hmi-multi-input>`,
        );
        await focus(hex);
        await keys(hex, 'fgz0');
        expect(hex.value).toBe('f0');
    });

    it('takes a RegExp as the pattern property', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="3" .pattern=${/[A-C]/}></hmi-multi-input>`,
        );
        await focus(el);
        await keys(el, 'adb');
        expect(el.value).toBe('AB');
    });

    /* MI8 */
    it('keeps letters in capitals by default, or as typed', async () => {
        const upper = await fixture(
            html`<hmi-multi-input type="text" length="3" value="ab"></hmi-multi-input>`,
        );
        expect(upper.value).toBe('AB');
        await focus(upper);
        await keys(upper, 'c');
        expect(upper.value).toBe('ABC');
        expect(shown(upper)).toBe('ABC');
        expect(
            getComputedStyle(cells(upper)[0] as HTMLElement).textTransform,
        ).toBe('none');
        const typed = await fixture(
            html`<hmi-multi-input type="text" length="3" letter-case="as-typed"></hmi-multi-input>`,
        );
        await focus(typed);
        await keys(typed, 'aB');
        expect(typed.value).toBe('aB');
        expect(shown(typed)).toBe('aB_');
    });

    /* MI2 */
    it('selects a clicked cell, and replaces only its character', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="6" value="123456"></hmi-multi-input>`,
        );
        await clickCell(el, 2);
        expect(activeCell(el)).toBe(2);
        await keys(el, '9');
        expect(el.value).toBe('129456');
        expect(activeCell(el)).toBe(3);
    });

    /* MI2 */
    it('empties a cell on Backspace or Delete without moving the others', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="6" value="123456"></hmi-multi-input>`,
        );
        await clickCell(el, 1);
        await keys(el, '{Backspace}');
        expect(shown(el)).toBe('1_3456');
        expect(el.value).toBe('13456');
        await keys(el, '{Backspace}');
        expect(shown(el)).toBe('__3456');
        expect(activeCell(el)).toBe(0);
        await keys(el, '{End}{Delete}');
        expect(shown(el)).toBe('__345_');
        await keys(el, '{Home}7');
        expect(shown(el)).toBe('7_345_');
        expect(el.value).toBe('7345');
    });

    it('moves between cells with the arrow keys, Home and End', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4" value="1234"></hmi-multi-input>`,
        );
        await focus(el);
        expect(activeCell(el)).toBe(3);
        await keys(el, '{ArrowLeft}{ArrowLeft}');
        expect(activeCell(el)).toBe(1);
        await keys(el, '{Home}');
        expect(activeCell(el)).toBe(0);
        await keys(el, '{ArrowRight}');
        expect(activeCell(el)).toBe(1);
        await keys(el, '{End}');
        expect(activeCell(el)).toBe(3);
    });

    /* MI2 */
    it('pastes from the selected cell, or a whole code from the first, dropping refused characters', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="6" value="12"></hmi-multi-input>`,
        );
        const log = record(el);
        await focus(el);
        await paste(el, '3-4');
        expect(shown(el)).toBe('1234__');
        await clickCell(el, 4);
        await paste(el, '654 321');
        expect(shown(el)).toBe('654321');
        expect(log).toEqual(['input:1234', 'input:654321', 'complete:654321']);
    });

    it('spreads a whole code the browser autofills into the field', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4"></hmi-multi-input>`,
        );
        await focus(el);
        field(el).value = '9876';
        field(el).dispatchEvent(new Event('input', { bubbles: true }));
        await el.updateComplete;
        expect(shown(el)).toBe('9876');
        expect(el.value).toBe('9876');
    });

    /* MI14 */
    it('fires hmi-change once on Enter or blur after a change, and nothing for an edit that changes nothing', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4"></hmi-multi-input>`,
        );
        const log = record(el);
        await focus(el);
        await keys(el, '{Backspace}');
        expect(log).toEqual([]);
        await keys(el, '12{Enter}');
        field(el).blur();
        expect(log).toEqual(['input:1', 'input:12', 'change:12']);
    });

    it('focuses the field for autofocus', async () => {
        const el = await fixture(
            html`<hmi-multi-input autofocus></hmi-multi-input>`,
        );
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    it('ignores edits while read-only', async () => {
        const el = await fixture(
            html`<hmi-multi-input readonly length="4" value="1234"></hmi-multi-input>`,
        );
        await clickCell(el, 2);
        await keys(el, '{Backspace}9');
        await paste(el, '5555');
        expect(el.value).toBe('1234');
        expect(activeCell(el)).toBe(-1);
    });

    it('disables the field, also by an ancestor fieldset', async () => {
        const el = await fixture(
            html`<hmi-multi-input disabled></hmi-multi-input>`,
        );
        expect(field(el).disabled).toBe(true);
        const host = await mount(
            html`<fieldset disabled><hmi-multi-input></hmi-multi-input></fieldset>`,
        );
        const inner = host.querySelector('hmi-multi-input') as HmiMultiInput;
        await inner.updateComplete;
        expect(field(inner).disabled).toBe(true);
        expect(inner.disabled).toBe(false);
    });

    /* MI1 */
    it('is named and described by ARIA on the host', async () => {
        const host = await mount(
            html`<span id="mi1-name">PIN</span><span id="mi1-help">Sent by SMS</span>
                <hmi-multi-input id="by-label" aria-label="Code"></hmi-multi-input>
                <hmi-multi-input id="by-ref" aria-labelledby="mi1-name"></hmi-multi-input>
                <hmi-multi-input
                    id="described"
                    label="Code"
                    hint="Six digits"
                    aria-describedby="mi1-help"
                    aria-description="From the app"
                ></hmi-multi-input>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiMultiInput>(`#${id}`) as HmiMultiInput;
        expect(field(get('by-label')).getAttribute('aria-label')).toBe('Code');
        expect(field(get('by-ref')).ariaLabelledByElements).toEqual([
            host.querySelector('#mi1-name'),
        ]);
        const described = get('described');
        expect(field(described).ariaDescribedByElements).toEqual([
            part(described, 'hint'),
            host.querySelector('#mi1-help'),
        ]);
        expect(field(described).getAttribute('aria-description')).toBe(
            'From the app',
        );
        expect(await names('textbox')).toEqual(['Code', 'PIN', 'Code']);
        expect(await names('group')).toEqual([]);
    });

    /* MI1 */
    it('is named by a label on the page, beside it or around it', async () => {
        await mount(
            html`<label for="mi1-for">Code</label>
                <hmi-multi-input id="mi1-for" length="4"></hmi-multi-input>
                <label>PIN <hmi-multi-input length="4" hint="Four digits"></hmi-multi-input></label>`,
        );
        expect(await names('textbox')).toEqual(['Code', 'PIN']);
    });

    /* MI3 */
    it('reads and draws invalid after a failed submit, until valid or reset', async () => {
        const host = await mount(
            html`<form><hmi-multi-input name="c" length="2" required></hmi-multi-input></form>`,
        );
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        const form = host.querySelector('form') as HTMLFormElement;
        submissions(form);
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        form.requestSubmit();
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(el.matches(':state(user-invalid)')).toBe(true);
        expect(
            getComputedStyle(cells(el)[0] as HTMLElement).borderTopColor,
        ).toBe('rgb(1, 2, 3)');
        await focus(el);
        await keys(el, '12');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        form.reset();
        await el.updateComplete;
        form.requestSubmit();
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        form.reset();
        await el.updateComplete;
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
    });

    /* MI4 */
    it('is invalid while incomplete, and reads so once the user leaves it', async () => {
        const host = await mount(
            html`<form><hmi-multi-input name="c" length="4"></hmi-multi-input><button>Go</button></form>`,
        );
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        expect(el.validity.valid).toBe(true);
        await focus(el);
        await keys(el, '12');
        expect(el.validity.tooShort).toBe(true);
        expect(el.validationMessage).toBe('Enter the whole code.');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        field(el).blur();
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        (host.querySelector('button') as HTMLButtonElement).click();
        expect(log).toEqual([]);
        el.incompleteLabel = 'Six digits, please.';
        await el.updateComplete;
        expect(el.validationMessage).toBe('Six digits, please.');
    });

    /* MI9 */
    it('keeps a value with a refused character as set, and invalid', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4" value="12ab"></hmi-multi-input>`,
        );
        expect(el.value).toBe('12ab');
        expect(shown(el)).toBe('12ab');
        expect(el.validity.patternMismatch).toBe(true);
    });

    /* MI5 */
    it('submits a form of one field on Enter', async () => {
        const host = await mount(
            html`<form><hmi-multi-input name="code" length="2"></hmi-multi-input></form>`,
        );
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        await focus(el);
        await keys(el, '12{Enter}');
        expect(log).toEqual(['code=12']);
    });

    /* MI5 */
    it('counts as a text field, so a form of two fields and no button waits', async () => {
        const host = await mount(
            html`<form>
                <hmi-input name="a" value="1"></hmi-input>
                <hmi-multi-input name="b" length="2" value="12"></hmi-multi-input>
            </form>`,
        );
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        await focus(el);
        await keys(el, '{Enter}');
        expect(log).toEqual([]);
    });

    /* MI6 */
    it('runs its cells left to right on a right-to-left page', async () => {
        const host = await mount(
            html`<div dir="rtl"><hmi-multi-input length="3" value="123"></hmi-multi-input></div>`,
        );
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        const lefts = cells(el).map(
            (cell) => cell.getBoundingClientRect().left,
        );
        expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
        await clickCell(el, 1);
        await keys(el, '{ArrowLeft}');
        expect(activeCell(el)).toBe(0);
    });

    /* MI7 */
    it('draws the focus ring as an outline on the cell that takes the next character', async () => {
        const el = await fixture(
            html`<hmi-multi-input length="4" value="1"></hmi-multi-input>`,
        );
        el.style.setProperty('--focus-ring', 'rgb(7, 8, 9)');
        await userEvent.click(field(el));
        await frame();
        await el.updateComplete;
        const ring = getComputedStyle(cells(el)[activeCell(el)] as HTMLElement);
        expect(ring.outlineStyle).toBe('solid');
        expect(ring.outlineColor).toBe('rgb(7, 8, 9)');
        expect(ring.boxShadow).toBe('none');
    });

    /* MI10 */
    it('fits a narrow column: the cells shrink, and the row wraps between groups', async () => {
        const host = await mount(
            html`<div style="width: 200px">
                <hmi-multi-input type="text" length="12" group-size="4"></hmi-multi-input>
                <hmi-multi-input length="6"></hmi-multi-input>
            </div>`,
        );
        const [key, code] = host.querySelectorAll<HmiMultiInput>(
            'hmi-multi-input',
        ) as unknown as [HmiMultiInput, HmiMultiInput];
        for (const el of [key, code]) {
            for (const cell of cells(el)) {
                const box = cell.getBoundingClientRect();
                expect(box.right).toBeLessThanOrEqual(201);
                expect(box.width).toBeGreaterThanOrEqual(28);
            }
        }
        const tops = cells(key).map((cell) => cell.getBoundingClientRect().top);
        expect(new Set(tops.slice(0, 4)).size).toBe(1);
        expect(tops[4]).toBeGreaterThan(tops[0] as number);
        expect(cells(code)[0]?.getBoundingClientRect().width).toBeLessThan(40);
    });

    /* MI11 */
    it('dims a disabled field that has an error, and mutes a read-only one', async () => {
        const el = await fixture(
            html`<hmi-multi-input disabled error="Wrong" length="2"></hmi-multi-input>`,
        );
        el.style.setProperty('--state-disabled-opacity', '0.4');
        el.style.setProperty('--surface-container', 'rgb(4, 5, 6)');
        await el.updateComplete;
        expect(getComputedStyle(cells(el)[0] as HTMLElement).opacity).toBe(
            '0.4',
        );
        el.disabled = false;
        el.error = '';
        el.readonly = true;
        await el.updateComplete;
        expect(
            getComputedStyle(cells(el)[0] as HTMLElement).backgroundColor,
        ).toBe('rgb(4, 5, 6)');
    });

    /* MI12 */
    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-multi-input></hmi-multi-input>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(
                    getComputedStyle(cells(el)[0] as HTMLElement)
                        .transitionProperty,
                ).toBe('none');
            },
        );
    });

    /* MI15 */
    it('forwards enterkeyhint to the field', async () => {
        const el = await fixture(
            html`<hmi-multi-input enterkeyhint="go"></hmi-multi-input>`,
        );
        expect(field(el).enterKeyHint).toBe('go');
    });

    describe('in a form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}</form>`, host);
            const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
            await el.updateComplete;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the code under its name', async () => {
            const { form, el } = await formFixture(
                html`<hmi-multi-input name="code" length="4"></hmi-multi-input>`,
            );
            await focus(el);
            await keys(el, '12');
            expect(new FormData(form).get('code')).toBe('12');
        });

        it('restores the initial value on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-multi-input name="code" length="4" value="12"></hmi-multi-input>`,
            );
            await focus(el);
            await keys(el, '3');
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('12');
            expect(shown(el)).toBe('12__');
        });

        it('restores default-value on reset', async () => {
            const { form, el } = await formFixture(
                html`<hmi-multi-input name="code" length="4" default-value="99"></hmi-multi-input>`,
            );
            expect(el.value).toBe('99');
            await focus(el);
            await keys(el, '3');
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe('99');
        });

        it('is invalid while required and empty, and focuses the field', async () => {
            const { el } = await formFixture(
                html`<hmi-multi-input name="code" length="3" required></hmi-multi-input>`,
            );
            expect(el.checkValidity()).toBe(false);
            expect(el.validity.valueMissing).toBe(true);
            el.reportValidity();
            expect(el.shadowRoot?.activeElement).toBe(field(el));
            await frame();
            await keys(el, '123');
            expect(el.checkValidity()).toBe(true);
        });

        it('is valid when empty and not required', async () => {
            const { el } = await formFixture(
                html`<hmi-multi-input name="code"></hmi-multi-input>`,
            );
            expect(el.checkValidity()).toBe(true);
        });

        it('is invalid with the error text, and marks the field', async () => {
            const { el } = await formFixture(
                html`<hmi-multi-input name="code" value="123456" error="Expired"></hmi-multi-input>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Expired');
            expect(field(el).getAttribute('aria-invalid')).toBe('true');
            expect(part(el, 'error').textContent?.trim()).toBe('Expired');
            expect(field(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });

        it('submits nothing while disabled', async () => {
            const { form } = await formFixture(
                html`<hmi-multi-input name="code" value="12" disabled></hmi-multi-input>`,
            );
            expect(new FormData(form).has('code')).toBe(false);
        });
    });
});

describe('MultiInput (React wrapper)', () => {
    it('maps onInput, onChange and onComplete to the events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const inputs: string[] = [];
        const changes: string[] = [];
        const completes: string[] = [];
        await act(async () => {
            root.render(
                createElement(MultiInput, {
                    length: 2,
                    onInput: (e) => inputs.push(e.detail.value),
                    onChange: (e) => changes.push(e.detail.value),
                    onComplete: (e) => completes.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector('hmi-multi-input') as HmiMultiInput;
        await el.updateComplete;
        await focus(el);
        await keys(el, '42');
        field(el).blur();
        expect(inputs).toEqual(['4', '42']);
        expect(completes).toEqual(['42']);
        expect(changes).toEqual(['42']);
        await act(async () => root.unmount());
    });
});
