import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../input/input.js';
import './search-input.js';
import type { HmiSearchInput, SearchInputValueDetail } from './search-input.js';
import { SearchInput } from './search-input.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiSearchInput> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-search-input') as HmiSearchInput;
    await el.updateComplete;
    return el;
}

const part = (el: HmiSearchInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const field = (el: HmiSearchInput) => part(el, 'control') as HTMLInputElement;
const slot = (el: HmiSearchInput, name: string) =>
    el.shadowRoot?.querySelector<HTMLSlotElement>(
        `slot[name="${name}"]`,
    ) as HTMLSlotElement;
const builtIn = (el: HmiSearchInput) =>
    el.shadowRoot?.querySelector<HTMLElement>('.search-icon') as HTMLElement;

const clear = (el: HmiSearchInput) =>
    el.shadowRoot?.querySelector<HTMLButtonElement>(
        '[part~="clear"]',
    ) as HTMLButtonElement | null;

/** Records the value of each search-input event, in order, as `name:value`. */
function record(el: HmiSearchInput): string[] {
    const log: string[] = [];
    for (const name of ['hmi-input', 'hmi-change', 'hmi-search']) {
        el.addEventListener(name, (e) =>
            log.push(
                `${name}:${(e as CustomEvent<SearchInputValueDetail>).detail.value}`,
            ),
        );
    }
    return log;
}

function press(el: HmiSearchInput, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        composed: true,
        cancelable: true,
    });
    field(el).dispatchEvent(event);
    return event;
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

async function type(el: HmiSearchInput, value: string): Promise<void> {
    const input = field(el);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await el.updateComplete;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-search-input', () => {
    it('registers', () => {
        expect(customElements.get('hmi-search-input')).toBeDefined();
    });

    it('renders the field box at its height, as a search field', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        expect(part(el, 'base').getBoundingClientRect().height).toBe(40);
        expect(field(el).type).toBe('search');
    });

    it('defaults the placeholder to "Search…" and lets it be changed or cleared', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        expect(el.placeholder).toBe('Search…');
        expect(field(el).placeholder).toBe('Search…');
        el.placeholder = 'Find a component…';
        await el.updateComplete;
        expect(field(el).placeholder).toBe('Find a component…');
        el.placeholder = '';
        await el.updateComplete;
        expect(field(el).placeholder).toBe('');
    });

    it('ignores the type property', async () => {
        const el = await fixture(
            html`<hmi-search-input type="password"></hmi-search-input>`,
        );
        expect(field(el).type).toBe('search');
    });

    /* SI4 */
    it('reflects type="search", what the field is, by default', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        expect(el.type).toBe('search');
        expect(el.getAttribute('type')).toBe('search');
    });

    /* SI6 */
    it('asks a virtual keyboard for a Search key, unless the page names another', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        expect(field(el).getAttribute('enterkeyhint')).toBe('search');
        const go = await fixture(
            html`<hmi-search-input enterkeyhint="go"></hmi-search-input>`,
        );
        expect(field(go).getAttribute('enterkeyhint')).toBe('go');
    });

    /* SI5 */
    it('colours the built-in icon from ::part(icon), as a slotted one', async () => {
        const style = document.createElement('style');
        style.textContent = '.tinted::part(icon) { color: rgb(255, 99, 71); }';
        document.head.append(style);
        try {
            const el = await fixture(
                html`<hmi-search-input
                    class="tinted"
                    style="--on-surface-variant: rgb(1, 2, 3)"
                ></hmi-search-input>`,
            );
            expect(getComputedStyle(builtIn(el)).color).toBe(
                'rgb(255, 99, 71)',
            );
            el.classList.remove('tinted');
            expect(getComputedStyle(builtIn(el)).color).toBe('rgb(1, 2, 3)');
        } finally {
            style.remove();
        }
    });

    /* SI1 */
    it('draws the counter as hmi-input does, its words hidden from sight', async () => {
        const el = await fixture(
            html`<hmi-search-input counter maxlength="40" value="accordion"></hmi-search-input>`,
        );
        const words = el.shadowRoot?.querySelector(
            '.visually-hidden',
        ) as HTMLElement;
        expect(part(el, 'counter').getBoundingClientRect().width).toBeLessThan(
            80,
        );
        expect(getComputedStyle(words).position).toBe('absolute');
        expect(words.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    });

    /* SI2 */
    it('shows the clear button only while there is text that can be edited', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        expect(clear(el)).toBeNull();
        await type(el, 'tabs');
        expect(clear(el)).not.toBeNull();
        el.readonly = true;
        await el.updateComplete;
        expect(clear(el)).toBeNull();
        el.readonly = false;
        el.disabled = true;
        await el.updateComplete;
        expect(clear(el)).toBeNull();
    });

    /* SI2 */
    it('makes the clear button a 32px target, named by clear-label and out of the Tab order', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs" clear-label="Effacer"></hmi-search-input>`,
        );
        const button = clear(el) as HTMLButtonElement;
        const box = button.getBoundingClientRect();
        const icon = (
            button.querySelector('svg') as Element
        ).getBoundingClientRect();
        expect([box.width, box.height]).toEqual([32, 32]);
        expect([icon.width, icon.height]).toEqual([16, 16]);
        expect(button.tabIndex).toBe(-1);
        expect(await names('button')).toContain('Effacer');
    });

    /* SI2, SI3 */
    it('clears with the button: fires hmi-input, hmi-change and hmi-search, and focuses the field', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs"></hmi-search-input>`,
        );
        const log = record(el);
        (clear(el) as HTMLButtonElement).click();
        await el.updateComplete;
        expect(el.value).toBe('');
        expect(field(el).value).toBe('');
        expect(log).toEqual(['hmi-input:', 'hmi-change:', 'hmi-search:']);
        expect(el.shadowRoot?.activeElement).toBe(field(el));
        expect(clear(el)).toBeNull();
    });

    /* SI2 */
    it('clears with Escape, and lets Escape through once the field is empty', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs"></hmi-search-input>`,
        );
        const log = record(el);
        expect(press(el, 'Escape').defaultPrevented).toBe(true);
        await el.updateComplete;
        expect(el.value).toBe('');
        expect(log).toEqual(['hmi-input:', 'hmi-change:', 'hmi-search:']);
        expect(press(el, 'Escape').defaultPrevented).toBe(false);
        expect(log).toHaveLength(3);
    });

    /* SI2 */
    it('leaves a read-only field alone on Escape', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs" readonly></hmi-search-input>`,
        );
        const log = record(el);
        expect(press(el, 'Escape').defaultPrevented).toBe(false);
        expect(el.value).toBe('tabs');
        expect(log).toEqual([]);
    });

    /* SI2 */
    it('keeps a dialog open on the Escape that clears, and closes it on the next', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<dialog><hmi-search-input value="tabs"></hmi-search-input></dialog>`,
            host,
        );
        const dialog = host.querySelector('dialog') as HTMLDialogElement;
        const el = host.querySelector('hmi-search-input') as HmiSearchInput;
        await el.updateComplete;
        dialog.showModal();
        field(el).focus();
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.value).toBe('');
        expect(dialog.open).toBe(true);
        await userEvent.keyboard('{Escape}');
        expect(dialog.open).toBe(false);
    });

    /* SI3 */
    it('fires hmi-search on Enter, whether the value changed or not', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs"></hmi-search-input>`,
        );
        const log = record(el);
        press(el, 'Enter');
        press(el, 'Enter');
        expect(log).toEqual(['hmi-search:tabs', 'hmi-search:tabs']);
    });

    /* SI2 */
    it('stops the clear button transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-search-input value="tabs"></hmi-search-input>`,
        );
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(
                    getComputedStyle(clear(el) as HTMLElement)
                        .transitionDuration,
                ).toBe('0s');
            },
        );
    });

    /* SI2. Without a placeholder: a label around any text field reads the
       placeholder into its name, a bug of its own. */
    it('is named by a label around it without the clear button name', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<label>Find <hmi-search-input value="tabs" placeholder=""></hmi-search-input></label>`,
            host,
        );
        await (host.querySelector('hmi-search-input') as HmiSearchInput)
            .updateComplete;
        expect(await names('searchbox')).toContain('Find');
    });

    it('draws the built-in search icon, sized in base units', async () => {
        const el = await fixture(html`<hmi-search-input></hmi-search-input>`);
        const svg = builtIn(el).querySelector('svg') as Element;
        expect(svg.getBoundingClientRect().width).toBe(16);
        expect(builtIn(el).getAttribute('aria-hidden')).toBe('true');
        expect(slot(el, 'left-icon').assignedElements()).toHaveLength(0);
    });

    it('replaces the built-in icon with a slotted one', async () => {
        const el = await fixture(
            html`<hmi-search-input>
                <svg slot="left-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>
            </hmi-search-input>`,
        );
        expect(slot(el, 'left-icon').assignedElements()).toHaveLength(1);
        expect(builtIn(el).getBoundingClientRect().width).toBe(0);
    });

    it('has a right-icon slot', async () => {
        const el = await fixture(
            html`<hmi-search-input>
                <svg slot="right-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg>
            </hmi-search-input>`,
        );
        expect(slot(el, 'right-icon').assignedElements()).toHaveLength(1);
    });

    it('fires hmi-input and hmi-change like hmi-input, and takes part in the form', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<form><hmi-search-input name="q" value="start"></hmi-search-input></form>`,
            host,
        );
        const el = host.querySelector('hmi-search-input') as HmiSearchInput;
        await el.updateComplete;
        const log: string[] = [];
        el.addEventListener('hmi-input', (e) =>
            log.push(
                `input:${(e as CustomEvent<SearchInputValueDetail>).detail.value}`,
            ),
        );
        el.addEventListener('hmi-change', (e) =>
            log.push(
                `change:${(e as CustomEvent<SearchInputValueDetail>).detail.value}`,
            ),
        );
        await type(el, 'tabs');
        field(el).dispatchEvent(new Event('change', { bubbles: true }));
        expect(log).toEqual(['input:tabs', 'change:tabs']);
        const form = host.querySelector('form') as HTMLFormElement;
        expect(new FormData(form).get('q')).toBe('tabs');
        form.reset();
        await el.updateComplete;
        expect(el.value).toBe('start');
    });

    it('draws the label and hint, and the error instead of the hint', async () => {
        const el = await fixture(
            html`<hmi-search-input label="Search" hint="Press Enter"></hmi-search-input>`,
        );
        expect((part(el, 'label') as HTMLLabelElement).htmlFor).toBe('control');
        expect(part(el, 'hint').textContent?.trim()).toBe('Press Enter');
        el.error = 'No results';
        await el.updateComplete;
        expect(part(el, 'error').textContent?.trim()).toBe('No results');
        expect(field(el).getAttribute('aria-invalid')).toBe('true');
    });

    it('is disabled', async () => {
        const el = await fixture(
            html`<hmi-search-input disabled></hmi-search-input>`,
        );
        expect(field(el).disabled).toBe(true);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const typed: string[] = [];
        const searched: string[] = [];
        await act(async () => {
            createRoot(mount).render(
                createElement(SearchInput, {
                    name: 'q',
                    label: 'Search',
                    value: 'abc',
                    placeholder: 'Find…',
                    onInput: (e) => typed.push(e.detail.value),
                    onSearch: (e) => searched.push(e.detail.value),
                }),
            );
        });
        const el = mount.querySelector('hmi-search-input') as HmiSearchInput;
        await el.updateComplete;
        expect(el.value).toBe('abc');
        expect(field(el).placeholder).toBe('Find…');
        await type(el, 'abcd');
        expect(typed).toEqual(['abcd']);
        press(el, 'Enter');
        expect(searched).toEqual(['abcd']);
    });
});
