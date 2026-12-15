import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../input/input.js';
import './password-input.js';
import type {
    HmiPasswordInput,
    PasswordInputValueDetail,
} from './password-input.js';
import { PasswordInput } from './password-input.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiPasswordInput> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-password-input') as HmiPasswordInput;
    await el.updateComplete;
    return el;
}

const part = (el: HmiPasswordInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiPasswordInput) => part(el, 'control') as HTMLInputElement;
const toggle = (el: HmiPasswordInput) =>
    part(el, 'toggle') as HTMLButtonElement;

async function type(el: HmiPasswordInput, value: string): Promise<void> {
    const input = field(el);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

async function mount(template: ReturnType<typeof html>): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    await Promise.all(
        [...host.querySelectorAll<HmiPasswordInput>('hmi-password-input')].map(
            (el) => el.updateComplete,
        ),
    );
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

describe('hmi-password-input', () => {
    it('registers', () => {
        expect(customElements.get('hmi-password-input')).toBeDefined();
    });

    it('renders the field box at its height, as a password field', async () => {
        const el = await fixture(
            html`<hmi-password-input></hmi-password-input>`,
        );
        expect(part(el, 'base').getBoundingClientRect().height).toBe(40);
        expect(field(el).type).toBe('password');
    });

    it('has defaults', async () => {
        const el = await fixture(
            html`<hmi-password-input></hmi-password-input>`,
        );
        expect(el.showLabel).toBe('Show password');
        expect(el.revealed).toBe(false);
        expect(el.type).toBe('password');
        expect(toggle(el).getAttribute('aria-pressed')).toBe('false');
        expect(toggle(el).type).toBe('button');
        expect(toggle(el).getAttribute('aria-controls')).toBe('control');
    });

    /* PW10 */
    it('reveals and hides the password with the toggle, which keeps its name and is pressed while revealed', async () => {
        const el = await fixture(
            html`<hmi-password-input value="secret"></hmi-password-input>`,
        );
        const name = () =>
            el.shadowRoot?.getElementById(
                toggle(el).getAttribute('aria-labelledby') ?? '',
            )?.textContent;
        expect(toggle(el).hasAttribute('aria-label')).toBe(false);
        expect(name()).toBe('Show password');
        toggle(el).click();
        await el.updateComplete;
        expect(field(el).type).toBe('text');
        expect(field(el).value).toBe('secret');
        expect(el.revealed).toBe(true);
        expect(toggle(el).getAttribute('aria-pressed')).toBe('true');
        expect(name()).toBe('Show password');
        toggle(el).click();
        await el.updateComplete;
        expect(field(el).type).toBe('password');
        expect(el.value).toBe('secret');
        expect(toggle(el).getAttribute('aria-pressed')).toBe('false');
    });

    it('takes the toggle name from show-label', async () => {
        await fixture(
            html`<hmi-password-input show-label="Mostrar contraseña"></hmi-password-input>`,
        );
        expect(await names('button')).toContain('Mostrar contraseña');
    });

    /* PW11 */
    it('reveals from code through revealed, reflected, firing nothing', async () => {
        const el = await fixture(
            html`<hmi-password-input value="secret" revealed></hmi-password-input>`,
        );
        expect(field(el).type).toBe('text');
        expect(toggle(el).getAttribute('aria-pressed')).toBe('true');
        const log: string[] = [];
        for (const type of ['hmi-input', 'hmi-change'])
            el.addEventListener(type, () => log.push(type));
        el.revealed = false;
        await el.updateComplete;
        expect(el.hasAttribute('revealed')).toBe(false);
        expect(field(el).type).toBe('password');
        toggle(el).click();
        await el.updateComplete;
        expect(el.hasAttribute('revealed')).toBe(true);
        expect(log).toEqual([]);
    });

    /* PW6 */
    it('hides the password again when its form submits or resets', async () => {
        const host = await mount(
            html`<form><hmi-password-input name="pw" value="secret" revealed></hmi-password-input></form>
                <form id="other"><button>Go</button></form>`,
        );
        const el = host.querySelector('hmi-password-input') as HmiPasswordInput;
        for (const form of host.querySelectorAll('form'))
            form.addEventListener('submit', (event) => event.preventDefault());
        (host.querySelector('#other') as HTMLFormElement).requestSubmit();
        await el.updateComplete;
        expect(el.revealed).toBe(true);
        const form = host.querySelector('form') as HTMLFormElement;
        form.requestSubmit();
        await el.updateComplete;
        expect(el.revealed).toBe(false);
        expect(field(el).type).toBe('password');
        el.revealed = true;
        form.reset();
        await el.updateComplete;
        expect(el.revealed).toBe(false);
    });

    /* PW2 */
    it('turns off spell checking, capitals and autocorrect, revealed or not', async () => {
        const el = await fixture(
            html`<hmi-password-input value="Secret pass"></hmi-password-input>`,
        );
        for (const revealed of [false, true]) {
            el.revealed = revealed;
            await el.updateComplete;
            expect(field(el).getAttribute('spellcheck')).toBe('false');
            expect(field(el).getAttribute('autocapitalize')).toBe('off');
            expect(field(el).getAttribute('autocorrect')).toBe('off');
        }
    });

    /* PW7 */
    it('ignores the type property, which reflects password by default', async () => {
        const el = await fixture(
            html`<hmi-password-input type="text"></hmi-password-input>`,
        );
        expect(field(el).type).toBe('password');
        const bare = await fixture(
            html`<hmi-password-input></hmi-password-input>`,
        );
        expect(bare.getAttribute('type')).toBe('password');
    });

    it('disables the toggle while the field is disabled, but not while it is readonly', async () => {
        const el = await fixture(
            html`<hmi-password-input value="x"></hmi-password-input>`,
        );
        el.readonly = true;
        await el.updateComplete;
        expect(toggle(el).disabled).toBe(false);
        el.readonly = false;
        el.disabled = true;
        await el.updateComplete;
        expect(toggle(el).disabled).toBe(true);
        expect(field(el).disabled).toBe(true);
    });

    it('is disabled by an ancestor fieldset', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-password-input name="n"></hmi-password-input></fieldset>`,
            host,
        );
        const el = host.querySelector('hmi-password-input') as HmiPasswordInput;
        await el.updateComplete;
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await el.updateComplete;
        expect(toggle(el).disabled).toBe(true);
    });

    it('has the left-icon slot but no right-icon slot', async () => {
        const el = await fixture(
            html`<hmi-password-input>
                <svg slot="left-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>
            </hmi-password-input>`,
        );
        const slot = (name: string) =>
            el.shadowRoot?.querySelector<HTMLSlotElement>(
                `slot[name="${name}"]`,
            );
        expect(slot('left-icon')?.assignedElements()).toHaveLength(1);
        expect(slot('right-icon')).toBeNull();
    });

    /* PW4 */
    it('makes the toggle a 32px target around its 16px icon, placed as an end icon is', async () => {
        const host = await mount(
            html`<hmi-password-input style="width: 300px"></hmi-password-input>
                <hmi-input style="width: 300px"
                    ><svg slot="right-icon" viewBox="0 0 16 16"></svg
                ></hmi-input>`,
        );
        const el = host.querySelector('hmi-password-input') as HmiPasswordInput;
        const input = host.querySelector('hmi-input') as HmiPasswordInput;
        await input.updateComplete;
        const target = toggle(el).getBoundingClientRect();
        const icon = (
            toggle(el).querySelector('svg') as Element
        ).getBoundingClientRect();
        expect([target.width, target.height]).toEqual([32, 32]);
        expect([icon.width, icon.height]).toEqual([16, 16]);
        const endIcon = (
            host.querySelector('hmi-input svg') as Element
        ).getBoundingClientRect();
        expect(
            icon.right - part(el, 'base').getBoundingClientRect().right,
        ).toBe(
            endIcon.right - part(input, 'base').getBoundingClientRect().right,
        );
        expect(field(el).getBoundingClientRect().width).toBe(
            field(input).getBoundingClientRect().width,
        );
    });

    /* PW3 */
    it('draws the toggle focus ring as an outline', async () => {
        const el = await fixture(
            html`<hmi-password-input></hmi-password-input>`,
        );
        el.style.setProperty('--focus-ring', 'rgb(7, 8, 9)');
        toggle(el).focus({ focusVisible: true } as FocusOptions);
        const ring = getComputedStyle(toggle(el));
        expect(ring.outlineStyle).toBe('solid');
        expect(ring.outlineColor).toBe('rgb(7, 8, 9)');
        expect(ring.boxShadow).toBe('none');
    });

    /* PW8 */
    it('stops the toggle transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-password-input></hmi-password-input>`,
        );
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(getComputedStyle(toggle(el)).transitionProperty).toBe(
                    'none',
                );
            },
        );
    });

    /* PW1 */
    it('draws the counter as hmi-input does, its words hidden from sight', async () => {
        const el = await fixture(
            html`<hmi-password-input counter maxlength="64" value="correct horse"></hmi-password-input>`,
        );
        const counter = part(el, 'counter');
        const words = el.shadowRoot?.querySelector(
            '.visually-hidden',
        ) as HTMLElement;
        expect(counter.getBoundingClientRect().width).toBeLessThan(80);
        expect(getComputedStyle(words).position).toBe('absolute');
        expect(words.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    });

    /* PW5 */
    it('is named by a label around it without the toggle name', async () => {
        await mount(
            html`<label>Secret <hmi-password-input></hmi-password-input></label>`,
        );
        expect(await names('textbox')).toContain('Secret');
        expect(await names('button')).toContain('Show password');
    });

    /* SI7 */
    it('is named by a label around it without its placeholder or hint', async () => {
        await mount(
            html`<label
                >Secret
                <hmi-password-input
                    placeholder="8 or more characters"
                    hint="Letters and digits"
                ></hmi-password-input
            ></label>`,
        );
        expect(await names('textbox')).toEqual(['Secret']);
    });

    it('fires hmi-input and hmi-change like hmi-input, and submits the same value either way', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-password-input name="pw"></hmi-password-input></form>`,
            host,
        );
        const el = host.querySelector('hmi-password-input') as HmiPasswordInput;
        await el.updateComplete;
        const log: string[] = [];
        el.addEventListener('hmi-input', (e) =>
            log.push(
                `input:${(e as CustomEvent<PasswordInputValueDetail>).detail.value}`,
            ),
        );
        el.addEventListener('hmi-change', (e) =>
            log.push(
                `change:${(e as CustomEvent<PasswordInputValueDetail>).detail.value}`,
            ),
        );
        await type(el, 'hunter2');
        field(el).dispatchEvent(new Event('change', { bubbles: true }));
        expect(log).toEqual(['input:hunter2', 'change:hunter2']);
        const form = host.querySelector('form') as HTMLFormElement;
        expect(new FormData(form).get('pw')).toBe('hunter2');
        toggle(el).click();
        await el.updateComplete;
        expect(new FormData(form).get('pw')).toBe('hunter2');
        form.reset();
        await el.updateComplete;
        expect(el.value).toBe('');
    });

    it('shows the error message and marks the field invalid', async () => {
        const el = await fixture(
            html`<hmi-password-input label="Password" error="Must include a number."></hmi-password-input>`,
        );
        expect(part(el, 'error').textContent?.trim()).toBe(
            'Must include a number.',
        );
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
        expect(el.validity.customError).toBe(true);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const typed: string[] = [];
        await act(async () => {
            createRoot(mount).render(
                createElement(PasswordInput, {
                    name: 'pw',
                    label: 'Password',
                    value: 'abc',
                    showLabel: 'Show',
                    revealed: true,
                    onInput: (e) => typed.push(e.detail.value),
                }),
            );
        });
        const el = mount.querySelector(
            'hmi-password-input',
        ) as HmiPasswordInput;
        await el.updateComplete;
        expect(el.value).toBe('abc');
        expect(el.showLabel).toBe('Show');
        expect(field(el).type).toBe('text');
        await type(el, 'abcd');
        expect(typed).toEqual(['abcd']);
    });
});
