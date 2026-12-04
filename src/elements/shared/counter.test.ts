import { render, type TemplateResult } from 'lit';
import { html as staticHtml, unsafeStatic } from 'lit/static-html.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../input/input.js';
import '../textarea/textarea.js';
import { counterPause } from './counter.js';

/* The character counter, which hmi-input and hmi-textarea share: each case
   runs on both. */

type Field = HTMLElement & {
    value: string;
    maxlength: number | undefined;
    counter: boolean;
    updateComplete: Promise<boolean>;
};

async function fixture(template: TemplateResult): Promise<Field> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-input, hmi-textarea') as Field;
    await el.updateComplete;
    return el;
}

const inner = (el: Field, selector: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(selector) ?? null;
const control = (el: Field) =>
    inner(el, '#control') as HTMLInputElement | HTMLTextAreaElement;
const count = (el: Field) => inner(el, '[part~="counter"]');
const live = (el: Field) => inner(el, '[role="status"]');

/** What the user does: change the native field's text. */
async function type(el: Field, value: string): Promise<void> {
    const field = control(el);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

/** The text of a node as assistive technology reads it: not what it hides. */
function read(node: Element | null): string {
    if (!node) return '';
    return [...node.childNodes]
        .map((child) =>
            child instanceof Element
                ? child.getAttribute('aria-hidden') === 'true'
                    ? ''
                    : read(child)
                : child.nodeType === Node.TEXT_NODE
                  ? (child.textContent ?? '')
                  : '',
        )
        .join('')
        .trim();
}

/** The description Chromium computes for the textbox named `name`. */
async function description(name: string): Promise<string | undefined> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as {
        nodes: {
            role?: { value: string };
            name?: { value: string };
            description?: { value: string };
        }[];
    };
    return nodes.find(
        (node) => node.role?.value === 'textbox' && node.name?.value === name,
    )?.description?.value;
}

afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
});

for (const tag of ['hmi-input', 'hmi-textarea'] as const) {
    const t = unsafeStatic(tag);

    describe(`${tag} counter`, () => {
        it('shows nothing without counter, or without a whole maxlength', async () => {
            for (const template of [
                staticHtml`<${t} maxlength="10" value="abc"></${t}>`,
                staticHtml`<${t} counter value="abc"></${t}>`,
                staticHtml`<${t} counter maxlength="-1" value="abc"></${t}>`,
            ]) {
                const el = await fixture(template);
                expect(count(el)).toBeNull();
                expect(live(el)).toBeNull();
            }
        });

        it('counts the characters used against maxlength at the end of the message row', async () => {
            const el = await fixture(
                staticHtml`<${t}
                    counter
                    maxlength="280"
                    hint="Shown on your profile"
                    value="Hello there!"
                    style="width: 400px"
                ></${t}>`,
            );
            const counter = count(el) as HTMLElement;
            expect(counter.textContent?.replace(/\s+/g, ' ').trim()).toMatch(
                /^12 \/ 280/,
            );
            const hint = (
                inner(el, '[part~="hint"]') as HTMLElement
            ).getBoundingClientRect();
            const box = counter.getBoundingClientRect();
            const host = el.getBoundingClientRect();
            expect(box.width).toBeGreaterThan(0);
            expect(box.right).toBeCloseTo(host.right, 0);
            expect(box.top).toBeCloseTo(hint.top, 0);
            expect(box.left).toBeGreaterThan(hint.left);
            await type(el, 'Hello');
            expect(read(counter)).toBe('275 of 280 characters left');
            expect(counter.textContent).toContain('5 / 280');
        });

        it('sits at the start of the row in right-to-left text', async () => {
            const el = await fixture(
                staticHtml`<${t} dir="rtl" counter maxlength="20" style="width: 300px"></${t}>`,
            );
            const box = (count(el) as HTMLElement).getBoundingClientRect();
            expect(box.left).toBeCloseTo(el.getBoundingClientRect().left, 0);
        });

        it('counts what maxlength counts, and stops where typing stops', async () => {
            const el = await fixture(
                staticHtml`<${t} counter maxlength="5" label="Code"></${t}>`,
            );
            control(el).focus();
            await userEvent.keyboard('abcdefgh');
            await el.updateComplete;
            expect(el.value).toBe('abcde');
            expect(read(count(el))).toBe('0 of 5 characters left');
            await type(el, '😀a');
            expect(read(count(el))).toBe('2 of 5 characters left');
        });

        it('describes the field with the words left, after the hint', async () => {
            await fixture(
                staticHtml`<${t}
                    label="Bio"
                    hint="Shown on your profile"
                    counter
                    maxlength="280"
                    value="Hello there!"
                ></${t}>`,
            );
            expect(await description('Bio')).toBe(
                'Shown on your profile 268 of 280 characters left',
            );
        });

        it('announces what is left only once typing pauses near the limit', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const el = await fixture(
                staticHtml`<${t} counter maxlength="100"></${t}>`,
            );
            const region = live(el) as HTMLElement;
            expect(region.textContent?.trim()).toBe('');

            /* Far from the limit: nothing, even after a pause. */
            await type(el, 'a'.repeat(50));
            await vi.advanceTimersByTimeAsync(counterPause);
            await el.updateComplete;
            expect(region.textContent?.trim()).toBe('');

            /* Near it: nothing while typing goes on. */
            await type(el, 'a'.repeat(91));
            await vi.advanceTimersByTimeAsync(counterPause / 2);
            await type(el, 'a'.repeat(92));
            await vi.advanceTimersByTimeAsync(counterPause / 2);
            await el.updateComplete;
            expect(region.textContent?.trim()).toBe('');

            /* Then the words, once, when it pauses. */
            await vi.advanceTimersByTimeAsync(counterPause / 2);
            await el.updateComplete;
            expect(region.textContent?.trim()).toBe('8 of 100 characters left');

            /* Leaving the last tenth clears it, for the next time. */
            await type(el, 'a'.repeat(10));
            await vi.advanceTimersByTimeAsync(counterPause);
            await el.updateComplete;
            expect(region.textContent?.trim()).toBe('');
        });

        it('says nothing for a value set from code', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const el = await fixture(
                staticHtml`<${t} counter maxlength="10"></${t}>`,
            );
            el.value = 'abcdefghij';
            await el.updateComplete;
            await vi.advanceTimersByTimeAsync(counterPause * 2);
            await el.updateComplete;
            expect(live(el)?.textContent?.trim()).toBe('');
            expect(read(count(el))).toBe('0 of 10 characters left');
        });

        it('draws and reads a value past the limit as over it', async () => {
            const el = await fixture(
                staticHtml`<${t}
                    counter
                    maxlength="4"
                    value="abcdef"
                    style="--error: rgb(200, 0, 0); --on-surface-variant: rgb(0, 0, 200)"
                ></${t}>`,
            );
            const counter = count(el) as HTMLElement;
            expect(counter.textContent).toContain('6 / 4');
            expect(getComputedStyle(counter).color).toBe('rgb(200, 0, 0)');
            expect(read(counter)).toBe('2 over the limit of 4 characters');
            el.value = 'ab';
            await el.updateComplete;
            expect(getComputedStyle(counter).color).toBe('rgb(0, 0, 200)');
        });

        it('takes its words from counter-label and counter-over-label', async () => {
            const el = await fixture(
                staticHtml`<${t}
                    counter
                    maxlength="10"
                    value="abc"
                    counter-label="Noch {remaining} von {max} Zeichen"
                    counter-over-label="{over} zu viel, höchstens {max}"
                ></${t}>`,
            );
            expect(read(count(el))).toBe('Noch 7 von 10 Zeichen');
            el.value = 'abcdefghijkl';
            await el.updateComplete;
            expect(read(count(el))).toBe('2 zu viel, höchstens 10');
        });

        it('keeps the error in the row beside the count', async () => {
            const el = await fixture(
                staticHtml`<${t} counter maxlength="10" error="Too vague"></${t}>`,
            );
            const error = inner(el, '[part~="error"]') as HTMLElement;
            expect(error.getAttribute('role')).toBe('alert');
            expect(error.parentElement).toBe(count(el)?.parentElement);
            expect(control(el).ariaDescribedByElements).toEqual([
                error,
                count(el),
            ]);
        });
    });
}
