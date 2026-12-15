import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import './textarea.js';
import type { HmiTextarea, TextareaValueDetail } from './textarea.js';
import { Textarea } from './textarea.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiTextarea> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-textarea') as HmiTextarea;
    await el.updateComplete;
    return el;
}

const part = (el: HmiTextarea, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiTextarea) => part(el, 'control') as HTMLTextAreaElement;

/** How many lines of text the field's box holds, inside its padding. */
function lines(el: HmiTextarea): number {
    const area = field(el);
    const style = getComputedStyle(area);
    const inner =
        area.clientHeight -
        Number.parseFloat(style.paddingTop) -
        Number.parseFloat(style.paddingBottom);
    return inner / Number.parseFloat(style.lineHeight);
}

async function type(el: HmiTextarea, value: string): Promise<void> {
    const area = field(el);
    area.value = value;
    area.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

function commit(el: HmiTextarea): void {
    field(el).dispatchEvent(new Event('change', { bubbles: true }));
}

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    for (const el of host.querySelectorAll<HmiTextarea>('hmi-textarea')) {
        await el.updateComplete;
    }
    return host;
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

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-textarea', () => {
    it('registers', () => {
        expect(customElements.get('hmi-textarea')).toBeDefined();
    });

    it('renders a textarea three lines tall that is also the base part', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        expect(field(el).getBoundingClientRect().width).toBeGreaterThan(0);
        expect(lines(el)).toBe(3);
        expect(part(el, 'base')).toBe(field(el));
        expect(getComputedStyle(field(el)).resize).toBe('vertical');
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        expect(el.value).toBe('');
        expect(el.disabled).toBe(false);
        expect(el.readonly).toBe(false);
        expect(el.required).toBe(false);
        expect(el.error).toBe('');
        expect(el.rows).toBe(3);
        expect(el.resize).toBe('vertical');
        expect(el.defaultValue).toBeUndefined();
    });

    it('forwards its attributes to the native textarea', async () => {
        const el = await fixture(
            html`<hmi-textarea
                placeholder="Tell us"
                autocomplete="off"
                rows="6"
                minlength="3"
                maxlength="240"
                readonly
                required
            ></hmi-textarea>`,
        );
        const area = field(el);
        expect(area.placeholder).toBe('Tell us');
        expect(area.getAttribute('autocomplete')).toBe('off');
        expect(area.rows).toBe(6);
        expect(area.minLength).toBe(3);
        expect(area.maxLength).toBe(240);
        expect(area.readOnly).toBe(true);
        expect(area.required).toBe(true);
    });

    it('reflects disabled, readonly and required', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        el.disabled = el.readonly = el.required = true;
        await el.updateComplete;
        for (const name of ['disabled', 'readonly', 'required']) {
            expect(el.hasAttribute(name)).toBe(true);
        }
    });

    it('takes its initial value from the attribute and keeps the native textarea in step', async () => {
        const el = await fixture(
            html`<hmi-textarea value="Hello"></hmi-textarea>`,
        );
        expect(field(el).value).toBe('Hello');
        el.value = 'World';
        await el.updateComplete;
        expect(field(el).value).toBe('World');
    });

    it('fires hmi-input on every keystroke and hmi-change on commit', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        const log: string[] = [];
        el.addEventListener('hmi-input', (e) =>
            log.push(
                `input:${(e as CustomEvent<TextareaValueDetail>).detail.value}`,
            ),
        );
        el.addEventListener('hmi-change', (e) =>
            log.push(
                `change:${(e as CustomEvent<TextareaValueDetail>).detail.value}`,
            ),
        );
        await type(el, 'a');
        await type(el, 'a\nb');
        commit(el);
        expect(log).toEqual(['input:a', 'input:a\nb', 'change:a\nb']);
        expect(el.value).toBe('a\nb');
    });

    it('does not fire events when the value is set from code', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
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

    it('submits name and value with the form, line breaks as LF', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-textarea name="bio"></hmi-textarea></form>`,
            host,
        );
        const el = host.querySelector('hmi-textarea') as HmiTextarea;
        await el.updateComplete;
        await type(el, 'line one\nline two');
        const data = new FormData(
            host.querySelector('form') as HTMLFormElement,
        );
        expect(data.get('bio')).toBe('line one\nline two');
        expect(el.form).toBe(host.querySelector('form'));
    });

    it('restores the initial value on form reset, or defaultValue when set', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form>
                <hmi-textarea id="a" name="a" value="First"></hmi-textarea>
                <hmi-textarea id="b" name="b" default-value="Second"></hmi-textarea>
            </form>`,
            host,
        );
        const a = host.querySelector('#a') as HmiTextarea;
        const b = host.querySelector('#b') as HmiTextarea;
        await a.updateComplete;
        await b.updateComplete;
        expect(b.value).toBe('Second');
        await type(a, 'changed');
        await type(b, 'changed');
        (host.querySelector('form') as HTMLFormElement).reset();
        await a.updateComplete;
        await b.updateComplete;
        expect(a.value).toBe('First');
        expect(b.value).toBe('Second');
    });

    it('is disabled by an ancestor fieldset without clearing its own disabled', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-textarea name="n"></hmi-textarea></fieldset>`,
            host,
        );
        const el = host.querySelector('hmi-textarea') as HmiTextarea;
        const fieldset = host.querySelector('fieldset') as HTMLFieldSetElement;
        await el.updateComplete;
        fieldset.disabled = true;
        await el.updateComplete;
        expect(field(el).disabled).toBe(true);
        expect(el.disabled).toBe(false);
        fieldset.disabled = false;
        await el.updateComplete;
        expect(field(el).disabled).toBe(false);
    });

    it('is invalid when required and empty, valid once it has a value', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-textarea name="n" required></hmi-textarea></form>`,
            host,
        );
        const el = host.querySelector('hmi-textarea') as HmiTextarea;
        await el.updateComplete;
        expect(el.validity.valueMissing).toBe(true);
        expect(
            (host.querySelector('form') as HTMLFormElement).checkValidity(),
        ).toBe(false);
        await type(el, 'x');
        expect(el.validity.valid).toBe(true);
    });

    it('turns error into a custom validity error, a message and aria-invalid', async () => {
        const el = await fixture(html`<hmi-textarea value="x"></hmi-textarea>`);
        el.error = 'Describe the issue';
        await el.updateComplete;
        expect(el.validity.customError).toBe(true);
        expect(el.validationMessage).toBe('Describe the issue');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(part(el, 'error').getAttribute('role')).toBe('alert');
        expect(field(el).ariaDescribedByElements).toEqual([part(el, 'error')]);
        el.error = '';
        await el.updateComplete;
        expect(el.validity.valid).toBe(true);
        expect(el.shadowRoot?.querySelector('[part~="error"]')).toBeNull();
    });

    it('draws the label tied to the field, the hint, and the error instead of it', async () => {
        const el = await fixture(
            html`<hmi-textarea label="About you" hint="240 max" required></hmi-textarea>`,
        );
        const label = part(el, 'label') as HTMLLabelElement;
        expect(label.htmlFor).toBe('control');
        expect(field(el).id).toBe('control');
        expect(part(el, 'hint').textContent?.trim()).toBe('240 max');
        el.error = 'Required';
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector('[part~="hint"]')).toBeNull();
    });

    it('delegates focus and focuses the field when reportValidity finds it invalid', async () => {
        const el = await fixture(html`<hmi-textarea required></hmi-textarea>`);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(field(el));
        field(el).blur();
        expect(el.reportValidity()).toBe(false);
        expect(el.shadowRoot?.activeElement).toBe(field(el));
    });

    it('draws the error border and a disabled look', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        el.error = 'Bad';
        await el.updateComplete;
        expect(getComputedStyle(field(el)).borderTopColor).toBe('rgb(1, 2, 3)');
        el.error = '';
        el.disabled = true;
        el.style.setProperty('--state-disabled-opacity', '0.4');
        await el.updateComplete;
        expect(getComputedStyle(field(el)).opacity).toBe('0.4');
    });

    /* TA1 */
    it('is named and described by ARIA on the host', async () => {
        const host = await mount(
            html`<span id="ta1-name">Summary</span
                ><span id="ta1-help">Shown on your profile</span>
                <hmi-textarea id="by-label" aria-label="Comments"></hmi-textarea>
                <hmi-textarea id="by-ref" aria-labelledby="ta1-name"></hmi-textarea>
                <hmi-textarea
                    id="described"
                    label="Bio"
                    hint="240 at most"
                    aria-describedby="ta1-help"
                    aria-description="Optional"
                ></hmi-textarea>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiTextarea>(`#${id}`) as HmiTextarea;
        expect(field(get('by-label')).getAttribute('aria-label')).toBe(
            'Comments',
        );
        expect(field(get('by-ref')).ariaLabelledByElements).toEqual([
            host.querySelector('#ta1-name'),
        ]);
        const described = get('described');
        expect(field(described).ariaDescribedByElements).toEqual([
            part(described, 'hint'),
            host.querySelector('#ta1-help'),
        ]);
        expect(field(described).getAttribute('aria-description')).toBe(
            'Optional',
        );
    });

    /* TA1 */
    it('is named by a label on the page when it has no label of its own', async () => {
        const host = await mount(
            html`<label for="ta1-for">Directions</label
                ><hmi-textarea id="ta1-for"></hmi-textarea>
                <label id="wrap">Address <hmi-textarea id="ta1-wrap"></hmi-textarea></label>
                <label for="ta1-own">Ignored</label
                ><hmi-textarea id="ta1-own" label="Own"></hmi-textarea>`,
        );
        const get = (id: string) =>
            host.querySelector<HmiTextarea>(`#${id}`) as HmiTextarea;
        expect(field(get('ta1-for')).ariaLabelledByElements).toEqual([
            host.querySelector('label[for="ta1-for"]'),
        ]);
        expect(field(get('ta1-wrap')).ariaLabelledByElements).toBeNull();
        expect(field(get('ta1-wrap')).getAttribute('aria-label')).toBe(
            'Address',
        );
        expect(field(get('ta1-own')).ariaLabelledByElements).toBeNull();
    });

    /* SI7 */
    it('is named by a label around it without its own text', async () => {
        await mount(
            html`<label
                >Notes
                <hmi-textarea
                    placeholder="Anything else…"
                    hint="Optional"
                ></hmi-textarea
            ></label>`,
        );
        expect(await names('textbox')).toEqual(['Notes']);
    });

    /* TA2 */
    it('draws the focus ring as an outline', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        el.style.setProperty('--focus-ring', 'rgb(7, 8, 9)');
        field(el).focus();
        const box = getComputedStyle(field(el));
        expect(box.outlineStyle).toBe('solid');
        expect(box.outlineColor).toBe('rgb(7, 8, 9)');
        expect(box.boxShadow).toBe('none');
    });

    /* TA3 */
    it('is as many lines tall as rows, one at the least', async () => {
        const el = await fixture(html`<hmi-textarea rows="1"></hmi-textarea>`);
        expect(getComputedStyle(field(el)).lineHeight).toBe('21px');
        expect(lines(el)).toBe(1);
        el.rows = 4;
        await el.updateComplete;
        expect(lines(el)).toBe(4);
        el.rows = 0;
        await el.updateComplete;
        expect(lines(el)).toBe(1);
    });

    /* TA4 */
    it('fills a host given a height', async () => {
        const el = await fixture(
            html`<hmi-textarea label="Notes" style="height: 300px"></hmi-textarea>`,
        );
        const label = part(el, 'label').getBoundingClientRect();
        const box = field(el).getBoundingClientRect();
        expect(box.bottom).toBe(el.getBoundingClientRect().bottom);
        expect(box.height).toBeGreaterThan(300 - label.height - 20);
    });

    /* TA5 */
    it('keeps the error edge of a disabled field on hover', async () => {
        const el = await fixture(
            html`<hmi-textarea disabled error="Too short"></hmi-textarea>`,
        );
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        const session = cdp();
        const { x, y, width, height } = field(el).getBoundingClientRect();
        await session.send('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: x + width / 2,
            y: y + height / 2,
        });
        expect(field(el).matches(':hover')).toBe(true);
        expect(getComputedStyle(field(el)).borderTopColor).toBe('rgb(1, 2, 3)');
    });

    /* TA6 */
    it('reads and draws invalid after a failed submit until its value is valid', async () => {
        const host = await mount(
            html`<form><hmi-textarea name="bio" minlength="3" required></hmi-textarea></form>`,
        );
        const el = host.querySelector('hmi-textarea') as HmiTextarea;
        const form = host.querySelector('form') as HTMLFormElement;
        el.style.setProperty('--error', 'rgb(1, 2, 3)');
        expect(field(el).hasAttribute('aria-invalid')).toBe(false);
        form.requestSubmit();
        await el.updateComplete;
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(getComputedStyle(field(el)).borderTopColor).toBe('rgb(1, 2, 3)');
        expect(el.matches(':state(user-invalid)')).toBe(true);
        await type(el, 'Ada');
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

    /* TA7 */
    it('stops its transitions under reduced motion', async () => {
        const el = await fixture(html`<hmi-textarea></hmi-textarea>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(getComputedStyle(field(el)).transitionProperty).toBe(
                    'none',
                );
            },
        );
    });

    /* TA8 */
    it('mutes a read-only field', async () => {
        const el = await fixture(html`<hmi-textarea readonly></hmi-textarea>`);
        el.style.setProperty('--surface-container', 'rgb(4, 5, 6)');
        expect(getComputedStyle(field(el)).backgroundColor).toBe(
            'rgb(4, 5, 6)',
        );
    });

    /* TA9 */
    it('selects text as a native textarea does', async () => {
        const el = await fixture(
            html`<hmi-textarea value="Lovelace"></hmi-textarea>`,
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

    /* TA10 */
    it('grows with its text, or keeps still, by resize', async () => {
        const el = await fixture(
            html`<hmi-textarea
                rows="2"
                resize="auto"
                style="width: 200px; --space-5: 10px; --space-6: 12px; --outline: black"
            ></hmi-textarea>`,
        );
        expect(lines(el)).toBe(2);
        expect(getComputedStyle(field(el)).resize).toBe('none');
        await type(el, 'one\ntwo\nthree\nfour\nfive');
        expect(lines(el)).toBe(5);
        el.resize = 'none';
        await el.updateComplete;
        expect(lines(el)).toBe(2);
        expect(getComputedStyle(field(el)).resize).toBe('none');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const typed: string[] = [];
        const committed: string[] = [];
        await act(async () => {
            createRoot(mount).render(
                createElement(Textarea, {
                    name: 'bio',
                    label: 'About you',
                    rows: 4,
                    value: 'Hi',
                    onInput: (e) => typed.push(e.detail.value),
                    onChange: (e) => committed.push(e.detail.value),
                }),
            );
        });
        const el = mount.querySelector('hmi-textarea') as HmiTextarea;
        await el.updateComplete;
        expect(el.value).toBe('Hi');
        expect(el.rows).toBe(4);
        await type(el, 'Hello');
        commit(el);
        expect(typed).toEqual(['Hello']);
        expect(committed).toEqual(['Hello']);
    });
});
