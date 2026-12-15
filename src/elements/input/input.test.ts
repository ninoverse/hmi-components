import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../button/button.js';
import './input.js';
import type { HmiInput, InputValueDetail } from './input.js';
import { Input } from './input.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiInput> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-input') as HmiInput;
    await el.updateComplete;
    return el;
}

const part = (el: HmiInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiInput) => part(el, 'control') as HTMLInputElement;

/** What the user does: type into the native input. */
async function type(el: HmiInput, value: string): Promise<void> {
    const input = field(el);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

function commit(el: HmiInput): void {
    field(el).dispatchEvent(new Event('change', { bubbles: true }));
}

/** Enter in the field, as a keyboard sends it. */
function enter(el: HmiInput): void {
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
    for (const el of host.querySelectorAll<HmiInput>('hmi-input')) {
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

/** The submissions of a form, prevented so the page stays. */
function submissions(form: HTMLFormElement): (string | null)[] {
    const log: (string | null)[] = [];
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        log.push(event.submitter?.id ?? null);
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

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-input', () => {
    it('registers', () => {
        expect(customElements.get('hmi-input')).toBeDefined();
    });

    it('renders the field box at its height', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        const { width, height } = part(el, 'base').getBoundingClientRect();
        expect(width).toBeGreaterThan(0);
        expect(height).toBe(40);
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        expect(el.value).toBe('');
        expect(el.type).toBe('text');
        expect(el.disabled).toBe(false);
        expect(el.readonly).toBe(false);
        expect(el.required).toBe(false);
        expect(el.error).toBe('');
        expect(el.placeholder).toBeUndefined();
        expect(el.defaultValue).toBeUndefined();
    });

    it('forwards its attributes to the native input', async () => {
        const el = await fixture(
            html`<hmi-input
                type="email"
                placeholder="you@studio.co"
                autocomplete="email"
                inputmode="email"
                pattern=".+@.+"
                minlength="3"
                maxlength="40"
                readonly
                required
            ></hmi-input>`,
        );
        const input = field(el);
        expect(input.type).toBe('email');
        expect(input.placeholder).toBe('you@studio.co');
        expect(input.getAttribute('autocomplete')).toBe('email');
        expect(input.getAttribute('inputmode')).toBe('email');
        expect(input.pattern).toBe('.+@.+');
        expect(input.minLength).toBe(3);
        expect(input.maxLength).toBe(40);
        expect(input.readOnly).toBe(true);
        expect(input.required).toBe(true);
    });

    it('forwards enterkeyhint, set as an attribute, a property or the native enterKeyHint', async () => {
        const el = await fixture(
            html`<hmi-input enterkeyhint="send"></hmi-input>`,
        );
        expect(field(el).getAttribute('enterkeyhint')).toBe('send');
        el.enterkeyhint = 'next';
        await el.updateComplete;
        expect(field(el).getAttribute('enterkeyhint')).toBe('next');
        el.enterKeyHint = 'done';
        await el.updateComplete;
        expect(field(el).getAttribute('enterkeyhint')).toBe('done');
        const plain = await fixture(html`<hmi-input></hmi-input>`);
        expect(field(plain).hasAttribute('enterkeyhint')).toBe(false);
    });

    it('reflects type, disabled, readonly and required', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        el.type = 'tel';
        el.disabled = el.readonly = el.required = true;
        await el.updateComplete;
        expect(el.getAttribute('type')).toBe('tel');
        for (const name of ['disabled', 'readonly', 'required']) {
            expect(el.hasAttribute(name)).toBe(true);
        }
    });

    it('takes its initial value from the attribute and keeps the native input in step', async () => {
        const el = await fixture(html`<hmi-input value="Ada"></hmi-input>`);
        expect(el.value).toBe('Ada');
        expect(field(el).value).toBe('Ada');
        el.value = 'Grace';
        await el.updateComplete;
        expect(field(el).value).toBe('Grace');
        await type(el, 'Gra');
        el.value = 'Grace';
        await el.updateComplete;
        expect(field(el).value).toBe('Grace');
    });

    it('fires hmi-input on every keystroke and hmi-change on commit', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        const log: string[] = [];
        el.addEventListener('hmi-input', (e) =>
            log.push(
                `input:${(e as CustomEvent<InputValueDetail>).detail.value}`,
            ),
        );
        el.addEventListener('hmi-change', (e) =>
            log.push(
                `change:${(e as CustomEvent<InputValueDetail>).detail.value}`,
            ),
        );
        await type(el, 'a');
        await type(el, 'ab');
        commit(el);
        expect(log).toEqual(['input:a', 'input:ab', 'change:ab']);
        expect(el.value).toBe('ab');
    });

    it('does not fire events when the value is set from code', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        let fired = 0;
        el.addEventListener('hmi-input', () => {
            fired += 1;
        });
        el.addEventListener('hmi-change', () => {
            fired += 1;
        });
        el.value = 'from code';
        await el.updateComplete;
        expect(fired).toBe(0);
    });

    it('lets a listener veto a change by setting the value back', async () => {
        const el = await fixture(html`<hmi-input value="ok"></hmi-input>`);
        el.addEventListener('hmi-input', () => {
            el.value = 'ok';
        });
        await type(el, 'nope');
        await el.updateComplete;
        expect(field(el).value).toBe('ok');
    });

    it('submits name and value with the form', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form>
                <hmi-input name="email" value="a@b.co"></hmi-input>
                <hmi-input name="note"></hmi-input>
            </form>`,
            host,
        );
        const form = host.querySelector('form') as HTMLFormElement;
        for (const el of host.querySelectorAll<HmiInput>('hmi-input')) {
            await el.updateComplete;
        }
        const note = host.querySelectorAll<HmiInput>(
            'hmi-input',
        )[1] as HmiInput;
        await type(note, 'hello');
        const data = new FormData(form);
        expect(data.get('email')).toBe('a@b.co');
        expect(data.get('note')).toBe('hello');
        expect(note.form).toBe(form);
    });

    it('submits under a name set as a property, as the React wrapper sets it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form>
                <hmi-input .name=${'email'} value="a@b.co"></hmi-input>
            </form>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        await el.updateComplete;
        expect(el.getAttribute('name')).toBe('email');
        expect(
            new FormData(host.querySelector('form') as HTMLFormElement).get(
                'email',
            ),
        ).toBe('a@b.co');
    });

    it('restores the initial value on form reset', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-input name="n" value="Ada"></hmi-input></form>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        await el.updateComplete;
        await type(el, 'changed');
        (host.querySelector('form') as HTMLFormElement).reset();
        await el.updateComplete;
        expect(el.value).toBe('Ada');
        expect(field(el).value).toBe('Ada');
    });

    it('restores defaultValue on reset when it is set', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-input name="n" default-value="Initial"></hmi-input></form>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        await el.updateComplete;
        expect(el.value).toBe('Initial');
        await type(el, 'changed');
        (host.querySelector('form') as HTMLFormElement).reset();
        await el.updateComplete;
        expect(el.value).toBe('Initial');
    });

    it('is disabled by an ancestor fieldset without clearing its own disabled', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-input name="n"></hmi-input></fieldset>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        const fieldset = host.querySelector('fieldset') as HTMLFieldSetElement;
        await el.updateComplete;
        expect(field(el).disabled).toBe(false);
        fieldset.disabled = true;
        await el.updateComplete;
        expect(field(el).disabled).toBe(true);
        expect(el.disabled).toBe(false);
        fieldset.disabled = false;
        await el.updateComplete;
        expect(field(el).disabled).toBe(false);
    });

    it('enables again when disabled is set to false from code, from an attribute or not', async () => {
        const el = await fixture(html`<hmi-input disabled></hmi-input>`);
        expect(field(el).disabled).toBe(true);
        el.disabled = false;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(el.hasAttribute('disabled')).toBe(false);
        expect(field(el).disabled).toBe(false);
        el.disabled = true;
        await el.updateComplete;
        expect(field(el).disabled).toBe(true);
        el.disabled = false;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(field(el).disabled).toBe(false);
    });

    it('is excluded from the form while disabled', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-input name="n" value="x" disabled></hmi-input></form>`,
            host,
        );
        await (host.querySelector('hmi-input') as HmiInput).updateComplete;
        expect(
            new FormData(host.querySelector('form') as HTMLFormElement).has(
                'n',
            ),
        ).toBe(false);
    });

    it('is invalid when required and empty, valid once it has a value', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-input name="n" required></hmi-input></form>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        const form = host.querySelector('form') as HTMLFormElement;
        await el.updateComplete;
        expect(el.validity.valueMissing).toBe(true);
        expect(el.validationMessage).not.toBe('');
        expect(form.checkValidity()).toBe(false);
        await type(el, 'x');
        expect(el.validity.valid).toBe(true);
        expect(form.checkValidity()).toBe(true);
    });

    it('uses the browser rules for type and pattern', async () => {
        const el = await fixture(
            html`<hmi-input type="email" value="nope"></hmi-input>`,
        );
        expect(el.validity.typeMismatch).toBe(true);
        el.value = 'a@b.co';
        await el.updateComplete;
        expect(el.validity.valid).toBe(true);
        el.pattern = '[0-9]+';
        await el.updateComplete;
        expect(el.validity.patternMismatch).toBe(true);
    });

    it('turns error into a custom validity error, a message and aria-invalid', async () => {
        const el = await fixture(
            html`<hmi-input name="n" value="x"></hmi-input>`,
        );
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        el.error = 'Already taken';
        await el.updateComplete;
        expect(el.validity.customError).toBe(true);
        expect(el.validationMessage).toBe('Already taken');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        const message = part(el, 'error');
        expect(message.textContent?.trim()).toBe('Already taken');
        expect(message.getAttribute('role')).toBe('alert');
        expect(field(el).ariaDescribedByElements).toEqual([message]);
        el.error = '';
        await el.updateComplete;
        expect(el.validity.valid).toBe(true);
        expect(el.shadowRoot?.querySelector('[part~="error"]')).toBeNull();
    });

    it('draws the label tied to the field, with a required marker', async () => {
        const el = await fixture(
            html`<hmi-input label="Email" required></hmi-input>`,
        );
        const label = part(el, 'label') as HTMLLabelElement;
        expect(label.htmlFor).toBe('control');
        expect(label.textContent).toContain('Email');
        expect(
            label.querySelector('.required')?.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(field(el).id).toBe('control');
    });

    it('shows the hint, and the error instead of it', async () => {
        const el = await fixture(
            html`<hmi-input hint="As on documents"></hmi-input>`,
        );
        expect(part(el, 'hint').textContent?.trim()).toBe('As on documents');
        expect(field(el).ariaDescribedByElements).toEqual([part(el, 'hint')]);
        el.error = 'Required';
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector('[part~="hint"]')).toBeNull();
        expect(part(el, 'error')).not.toBeNull();
    });

    it('draws no label or message when there are none', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        expect(el.shadowRoot?.querySelector('[part~="label"]')).toBeNull();
        expect(el.shadowRoot?.querySelector('[part~="hint"]')).toBeNull();
        expect(field(el).ariaDescribedByElements).toBeNull();
    });

    it('is labelled by a label outside the element', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<label for="name">Name</label><hmi-input id="name"></hmi-input>`,
            host,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
        await el.updateComplete;
        expect(el.labels).toHaveLength(1);
    });

    it('delegates focus to the native input', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    it('focuses the field when reportValidity finds it invalid', async () => {
        const el = await fixture(html`<hmi-input required></hmi-input>`);
        expect(el.reportValidity()).toBe(false);
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    it('slots icons before and after the text, sized in base units', async () => {
        const el = await fixture(
            html`<hmi-input>
                <svg slot="left-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>
                <svg slot="right-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>
            </hmi-input>`,
        );
        const assigned = (name: string) =>
            el.shadowRoot
                ?.querySelector<HTMLSlotElement>(`slot[name="${name}"]`)
                ?.assignedElements() ?? [];
        expect(assigned('left-icon')).toHaveLength(1);
        expect(assigned('right-icon')).toHaveLength(1);
        expect(
            (assigned('left-icon')[0] as Element).getBoundingClientRect().width,
        ).toBe(16);
    });

    it('draws the error border and a disabled look', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        el.style.setProperty('--outline-variant', 'rgb(9, 9, 9)');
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

    /* IN1 */
    it('is named and described by ARIA on the host', async () => {
        const host = await mount(
            html`<span id="in1-name">Country</span
                ><span id="in1-help">Sent by SMS</span>
                <hmi-input id="by-label" aria-label="Email address"></hmi-input>
                <hmi-input id="by-ref" aria-labelledby="in1-name"></hmi-input>
                <hmi-input
                    id="described"
                    label="Code"
                    hint="Six digits"
                    aria-describedby="in1-help"
                    aria-description="Optional"
                ></hmi-input>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiInput>(`#${id}`) as HmiInput;
        expect(field(get('by-label')).getAttribute('aria-label')).toBe(
            'Email address',
        );
        expect(field(get('by-ref')).ariaLabelledByElements).toEqual([
            host.querySelector('#in1-name'),
        ]);
        const described = get('described');
        expect(field(described).ariaDescribedByElements).toEqual([
            part(described, 'hint'),
            host.querySelector('#in1-help'),
        ]);
        expect(field(described).getAttribute('aria-description')).toBe(
            'Optional',
        );
        described.removeAttribute('aria-describedby');
        await new Promise((resolve) => setTimeout(resolve));
        await described.updateComplete;
        expect(field(described).ariaDescribedByElements).toEqual([
            part(described, 'hint'),
        ]);
    });

    /* IN1 */
    it('is named by a label on the page when it has no label of its own', async () => {
        const host = await mount(
            html`<label for="in1-for">Postcode</label
                ><hmi-input id="in1-for"></hmi-input>
                <label id="wrap">City <hmi-input id="in1-wrap"></hmi-input></label>
                <label for="in1-own">Ignored</label
                ><hmi-input id="in1-own" label="Own"></hmi-input>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiInput>(`#${id}`) as HmiInput;
        expect(field(get('in1-for')).ariaLabelledByElements).toEqual([
            host.querySelector('label[for="in1-for"]'),
        ]);
        expect(field(get('in1-wrap')).ariaLabelledByElements).toBeNull();
        expect(field(get('in1-wrap')).getAttribute('aria-label')).toBe('City');
        expect(field(get('in1-own')).ariaLabelledByElements).toBeNull();
    });

    /* SI7 */
    it('is named by a label around it without its own text', async () => {
        const host = await mount(
            html`<label
                ><span>Find</span>
                <hmi-input
                    placeholder="Type…"
                    hint="Any word"
                    error="Too short"
                    counter
                    maxlength="10"
                    ><span slot="right-icon">⌘K</span></hmi-input
                >
                <span aria-hidden="true">*</span></label
            >`,
        );
        expect(await names('textbox')).toEqual(['Find']);
        (host.querySelector('span') as HTMLElement).textContent = 'Look up';
        await new Promise((resolve) => setTimeout(resolve));
        await (host.querySelector('hmi-input') as HmiInput).updateComplete;
        expect(await names('textbox')).toEqual(['Look up']);
    });

    /* IN2 */
    it('submits a form of one field on Enter', async () => {
        const host = await mount(
            html`<form><hmi-input name="q" value="hats"></hmi-input></form>`,
        );
        const log = submissions(host.querySelector('form') as HTMLFormElement);
        enter(host.querySelector('hmi-input') as HmiInput);
        expect(log).toEqual([null]);
    });

    /* IN2 */
    it('submits on Enter through the first submit button, unless it is disabled', async () => {
        const host = await mount(
            html`<form id="a">
                    <hmi-input name="a"></hmi-input><hmi-input name="b"></hmi-input>
                    <button id="go">Go</button><button id="later">Later</button>
                </form>
                <form id="b">
                    <hmi-input name="a"></hmi-input><button disabled>Go</button>
                </form>
                <form id="c">
                    <hmi-input name="a"></hmi-input><hmi-input name="b"></hmi-input>
                </form>`,
        );
        const logs = ['a', 'b', 'c'].map((id) =>
            submissions(host.querySelector(`#${id}`) as HTMLFormElement),
        );
        for (const id of ['a', 'b', 'c']) {
            enter(host.querySelector(`#${id} hmi-input`) as HmiInput);
        }
        expect(logs).toEqual([['go'], [], []]);
    });

    /* IN2 */
    it('leaves Enter to an hmi-button submit, so the form submits once', async () => {
        const host = await mount(
            html`<form>
                <hmi-input name="a"></hmi-input>
                <hmi-button type="submit">Go</hmi-button>
            </form>`,
        );
        const form = host.querySelector('form') as HTMLFormElement;
        await (
            host.querySelector('hmi-button') as HTMLElement & {
                updateComplete: Promise<unknown>;
            }
        ).updateComplete;
        await new Promise((resolve) => setTimeout(resolve));
        const log = submissions(form);
        enter(host.querySelector('hmi-input') as HmiInput);
        await new Promise((resolve) => setTimeout(resolve));
        expect(log).toHaveLength(1);
    });

    /* IN3 */
    it('draws the focus ring as an outline on the box', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        el.style.setProperty('--focus-ring', 'rgb(7, 8, 9)');
        field(el).focus();
        const box = getComputedStyle(part(el, 'base'));
        expect(box.outlineStyle).toBe('solid');
        expect(box.outlineColor).toBe('rgb(7, 8, 9)');
        expect(box.boxShadow).toBe('none');
    });

    /* IN5 */
    it('fits a grid cell narrower than the native field', async () => {
        const host = await mount(
            html`<div style="display: grid; grid-template-columns: 1fr 1fr; width: 240px">
                <hmi-input value="Ada"></hmi-input><hmi-input value="Lovelace"></hmi-input>
            </div>`,
        );
        for (const el of host.querySelectorAll<HmiInput>('hmi-input')) {
            expect(el.getBoundingClientRect().width).toBe(120);
            expect(part(el, 'base').getBoundingClientRect().width).toBe(120);
        }
    });

    /* IN6 */
    it('dims a disabled field that has an error', async () => {
        const el = await fixture(
            html`<hmi-input disabled error="Too short"></hmi-input>`,
        );
        el.style.setProperty('--state-disabled-opacity', '0.4');
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        await el.updateComplete;
        const box = getComputedStyle(part(el, 'base'));
        expect(box.opacity).toBe('0.4');
        expect(box.borderTopColor).toBe('rgb(1, 2, 3)');
    });

    /* IN7 */
    it('mutes a read-only field', async () => {
        const el = await fixture(html`<hmi-input readonly></hmi-input>`);
        el.style.setProperty('--surface-container', 'rgb(4, 5, 6)');
        expect(getComputedStyle(part(el, 'base')).backgroundColor).toBe(
            'rgb(4, 5, 6)',
        );
    });

    /* IN8 */
    it('reads and draws invalid after a failed submit until its value is valid', async () => {
        const host = await mount(
            html`<form><hmi-input name="email" type="email" required></hmi-input></form>`,
        );
        const el = host.querySelector('hmi-input') as HmiInput;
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
        await type(el, 'nope');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        await type(el, 'a@b.co');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        expect(el.matches(':state(user-invalid)')).toBe(false);
        await type(el, '');
        commit(el);
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        form.reset();
        await el.updateComplete;
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
    });

    /* IN9 */
    it('renders a type outside its six as text', async () => {
        const el = await fixture(
            html`<hmi-input type=${'checkbox' as 'text'}></hmi-input>`,
        );
        expect(field(el).type).toBe('text');
        el.type = 'number' as 'text';
        await el.updateComplete;
        expect(field(el).type).toBe('text');
        el.type = 'url';
        await el.updateComplete;
        expect(field(el).type).toBe('url');
    });

    /* IN10 */
    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-input></hmi-input>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(
                    getComputedStyle(part(el, 'base')).transitionProperty,
                ).toBe('none');
            },
        );
    });

    /* IN11 */
    it('selects text as a native field does', async () => {
        const el = await fixture(
            html`<hmi-input value="Lovelace"></hmi-input>`,
        );
        el.focus();
        el.select();
        expect([el.selectionStart, el.selectionEnd]).toEqual([0, 8]);
        el.setSelectionRange(2, 4);
        expect([field(el).selectionStart, field(el).selectionEnd]).toEqual([
            2, 4,
        ]);
        el.selectionStart = 1;
        expect(el.selectionStart).toBe(1);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const typed: string[] = [];
        const committed: string[] = [];
        await act(async () => {
            createRoot(mount).render(
                createElement(Input, {
                    name: 'email',
                    label: 'Email',
                    type: 'email',
                    value: 'a@b.co',
                    required: true,
                    onInput: (e) => typed.push(e.detail.value),
                    onChange: (e) => committed.push(e.detail.value),
                }),
            );
        });
        const el = mount.querySelector('hmi-input') as HmiInput;
        await el.updateComplete;
        expect(el.value).toBe('a@b.co');
        expect(el.type).toBe('email');
        expect(el.required).toBe(true);
        await type(el, 'x@y.co');
        commit(el);
        expect(typed).toEqual(['x@y.co']);
        expect(committed).toEqual(['x@y.co']);
    });
});
