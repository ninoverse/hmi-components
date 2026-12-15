import { html, nothing, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../button/button.js';
import '../input/input.js';
import { activeElementDeep } from '../shared/dom.js';
import './modal.js';
import type {
    DialogAction,
    HmiModal,
    ModalActionDetail,
    ModalCloseDetail,
} from './modal.js';
import { Modal } from './modal.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-modal') as HmiModal;
    await el.updateComplete;
    // Give the slots' `slotchange` a turn, and the render it causes.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

const dialog = (el: HmiModal) =>
    el.shadowRoot?.querySelector('dialog') as HTMLDialogElement;

const part = (el: HmiModal, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement | null;

const listen = <T>(el: HmiModal, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};

const ACTIONS: DialogAction[] = [
    { label: 'Cancel', value: 'cancel' },
    { label: 'Save', value: 'save', variant: 'primary' },
    { label: 'Delete', value: 'delete', variant: 'danger' },
];

// The spacing tokens the theme's structure defines, for a test that measures.
const SPACES =
    '--space-3: 6px; --space-4: 8px; --space-10: 20px; --space-11: 24px';

afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.style.overflow = '';
});

describe('hmi-modal', () => {
    it('registers', () => {
        expect(customElements.get('hmi-modal')).toBeDefined();
    });

    it('is closed by default, and opens as a modal dialog from open', async () => {
        const el = await fixture(html`<hmi-modal></hmi-modal>`);
        expect(dialog(el).open).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(dialog(el).open).toBe(true);
        // `showModal()` puts it in the top layer and makes the page inert.
        expect(dialog(el).matches(':modal')).toBe(true);
    });

    it('opens from the open attribute, and reflects open', async () => {
        const el = await fixture(html`<hmi-modal open></hmi-modal>`);
        expect(dialog(el).open).toBe(true);
        el.open = false;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(false);
        expect(dialog(el).open).toBe(false);
    });

    it('exposes the dialog as base and panel, with the panel tokens', async () => {
        const el = await fixture(
            html`<hmi-modal
                open
                style="--panel-bg-strong: rgb(1, 2, 3); --on-background: rgb(4, 5, 6)"
            ></hmi-modal>`,
        );
        expect(part(el, 'base')).toBe(dialog(el));
        expect(part(el, 'panel')).toBe(dialog(el));
        const style = getComputedStyle(dialog(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.color).toBe('rgb(4, 5, 6)');
    });

    it('sizes the panel from size: 55 base units, or 75 when large', async () => {
        const el = await fixture(html`<hmi-modal open></hmi-modal>`);
        expect(getComputedStyle(dialog(el)).maxWidth).toBe('440px');
        el.size = 'large';
        await el.updateComplete;
        expect(el.getAttribute('size')).toBe('large');
        expect(getComputedStyle(dialog(el)).maxWidth).toBe('600px');
    });

    it('shows heading and description as the defaults of their slots', async () => {
        const el = await fixture(
            html`<hmi-modal
                open
                heading="Confirm publish"
                description="Visible to anyone with the link."
            ></hmi-modal>`,
        );
        expect(part(el, 'title')?.textContent?.trim()).toBe('Confirm publish');
        expect(part(el, 'title')?.tagName).toBe('H2');
        expect(part(el, 'description')?.textContent?.trim()).toBe(
            'Visible to anyone with the link.',
        );
    });

    it('names the dialog by its title and describes it by its description', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit" description="Changes apply at once."></hmi-modal>`,
        );
        expect(dialog(el).ariaLabelledByElements).toEqual([part(el, 'title')]);
        expect(dialog(el).ariaDescribedByElements).toEqual([
            part(el, 'description'),
        ]);
        expect(dialog(el).hasAttribute('aria-label')).toBe(false);
        expect(
            el.shadowRoot?.getElementById('title')?.textContent?.trim(),
        ).toBe('Edit');
    });

    it('takes a slotted title and description in place of the strings', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Plain">
                <span slot="title">Rich <em>title</em></span>
                <span slot="description">Rich description</span>
            </hmi-modal>`,
        );
        expect(
            (
                el.shadowRoot?.querySelector(
                    'slot[name="title"]',
                ) as HTMLSlotElement
            ).assignedNodes(),
        ).toHaveLength(1);
        expect(dialog(el).ariaLabelledByElements).toEqual([part(el, 'title')]);
        // The string is only the default: the slotted title replaces it.
        expect(part(el, 'title')?.textContent).not.toContain('Plain');
        expect(part(el, 'description')?.hidden).toBe(false);
    });

    it('hides the title, the description and the footer when there is nothing for them', async () => {
        const el = await fixture(html`<hmi-modal open>body</hmi-modal>`);
        expect(part(el, 'title')?.hidden).toBe(true);
        expect(part(el, 'description')?.hidden).toBe(true);
        expect(part(el, 'footer')?.hidden).toBe(true);
        expect(dialog(el).ariaLabelledByElements).toBeNull();
        expect(dialog(el).ariaDescribedByElements).toBeNull();
    });

    it('names a dialog with no title from label', async () => {
        const el = await fixture(
            html`<hmi-modal open label="Image preview"></hmi-modal>`,
        );
        expect(dialog(el).getAttribute('aria-label')).toBe('Image preview');
        expect(dialog(el).ariaLabelledByElements).toBeNull();
    });

    it('prefers the title over label for the name', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit" label="Ignored"></hmi-modal>`,
        );
        expect(dialog(el).hasAttribute('aria-label')).toBe(false);
        expect(dialog(el).ariaLabelledByElements).toEqual([part(el, 'title')]);
    });

    it("names a dialog with no title from the host's aria-label or aria-labelledby", async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-modal id="a" open aria-label="Host label"></hmi-modal>
                <hmi-modal id="b" aria-labelledby="inside"
                    ><h3 id="inside">Inside heading</h3></hmi-modal
                >`,
            host,
        );
        const a = host.querySelector('#a') as HmiModal;
        const b = host.querySelector('#b') as HmiModal;
        await a.updateComplete;
        await b.updateComplete;
        expect(dialog(a).getAttribute('aria-label')).toBe('Host label');
        expect(dialog(b).ariaLabelledByElements).toEqual([
            host.querySelector('#inside'),
        ]);
    });

    it('renders the actions array as buttons, secondary unless said otherwise', async () => {
        const el = await fixture(
            html`<hmi-modal open .actions=${ACTIONS}></hmi-modal>`,
        );
        const buttons = Array.from(
            el.shadowRoot?.querySelectorAll('hmi-button[part="action"]') ?? [],
        );
        expect(buttons.map((b) => b.textContent?.trim())).toEqual([
            'Cancel',
            'Save',
            'Delete',
        ]);
        expect(buttons.map((b) => b.getAttribute('variant'))).toEqual([
            'secondary',
            'primary',
            'danger',
        ]);
        expect(part(el, 'footer')?.hidden).toBe(false);
    });

    it('takes actions as a property only: the attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-modal open actions='[{"label":"A","value":"a"}]'></hmi-modal>`,
        );
        expect(part(el, 'footer')?.hidden).toBe(true);
    });

    it('fires hmi-action with the value of the activated action, and stays open', async () => {
        const el = await fixture(
            html`<hmi-modal open .actions=${ACTIONS}></hmi-modal>`,
        );
        const events = listen<ModalActionDetail>(el, 'hmi-action');
        (
            el.shadowRoot?.querySelectorAll('hmi-button')[1] as HTMLElement
        ).click();
        expect(events.map((e) => e.detail)).toEqual([{ value: 'save' }]);
        expect(events[0]?.bubbles).toBe(true);
        expect(events[0]?.composed).toBe(true);
        expect(el.open).toBe(true);
    });

    it('lets slotted actions replace the array', async () => {
        const el = await fixture(
            html`<hmi-modal open .actions=${ACTIONS}>
                <hmi-button slot="actions">Close</hmi-button>
            </hmi-modal>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot[name="actions"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        expect(part(el, 'footer')?.hidden).toBe(false);
    });

    it('closes on Escape after a cancelable hmi-close', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        let during: boolean | undefined;
        el.addEventListener('hmi-close', () => {
            during = el.open;
        });
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'escape' }]);
        expect(events[0]?.cancelable).toBe(true);
        expect(events[0]?.bubbles).toBe(true);
        expect(events[0]?.composed).toBe(true);
        // The listener is asked first, while the dialog is still open.
        expect(during).toBe(true);
        expect(el.open).toBe(false);
        expect(dialog(el).open).toBe(false);
    });

    it('stays open when hmi-close is cancelled', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        el.addEventListener('hmi-close', (e) => e.preventDefault());
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
    });

    it('stays open through repeated cancelled Escape presses, where the browser would close it', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        el.addEventListener('hmi-close', (e) => e.preventDefault());
        // Back to back, as a held key sends them: the browser closes the dialog
        // on the second press, which cannot be cancelled, and the third comes
        // before that close's `close` event. Each `hmi-close` fires during its
        // press, which the keyboard call waits for.
        await userEvent.keyboard('{Escape}{Escape}{Escape}');
        expect(events).toHaveLength(3);
        expect(dialog(el).matches(':modal')).toBe(true);
        expect(el.open).toBe(true);
    });

    it('keeps focus where it was through a cancelled Escape the browser closes it on', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"><input /></hmi-modal>`,
        );
        el.addEventListener('hmi-close', (e) => e.preventDefault());
        const input = el.querySelector('input') as HTMLInputElement;
        input.focus();
        await userEvent.keyboard('{Escape}');
        await userEvent.keyboard('{Escape}');
        expect(dialog(el).matches(':modal')).toBe(true);
        expect(activeElementDeep(document)).toBe(input);
    });

    it('closes when the consumer sets open to false from the hmi-close listener', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        el.addEventListener('hmi-close', () => {
            el.open = false;
        });
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(dialog(el).open).toBe(false);
    });

    it('asks to close on a press outside the panel, through the backdrop', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        const box = dialog(el).getBoundingClientRect();
        // A press on the backdrop is delivered to the dialog, outside its box.
        dialog(el).dispatchEvent(
            new MouseEvent('mousedown', {
                bubbles: true,
                composed: true,
                clientX: Math.max(0, box.left - 10),
                clientY: Math.max(0, box.top - 10),
            }),
        );
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'backdrop' }]);
        expect(el.open).toBe(false);
    });

    it('does not ask to close on a press inside the panel, its padding included', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        const box = dialog(el).getBoundingClientRect();
        dialog(el).dispatchEvent(
            new MouseEvent('mousedown', {
                bubbles: true,
                composed: true,
                clientX: box.left + 2,
                clientY: box.top + 2,
            }),
        );
        part(el, 'title')?.dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true, composed: true }),
        );
        expect(events).toHaveLength(0);
    });

    it('stops the page scrolling while open, and lets it scroll again on close', async () => {
        const el = await fixture(html`<hmi-modal></hmi-modal>`);
        expect(document.documentElement.style.overflow).toBe('');
        el.open = true;
        await el.updateComplete;
        expect(document.documentElement.style.overflow).toBe('hidden');
        el.open = false;
        await el.updateComplete;
        expect(document.documentElement.style.overflow).toBe('');
    });

    it('lets the page scroll again when removed while open', async () => {
        const el = await fixture(html`<hmi-modal open></hmi-modal>`);
        expect(document.documentElement.style.overflow).toBe('hidden');
        el.remove();
        expect(document.documentElement.style.overflow).toBe('');
    });

    it('moves focus into the dialog on open, and back to what had it on close', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button id="trigger">Open</button>
                <hmi-modal heading="Edit" hide-close><button id="inside">Inside</button></hmi-modal>`,
            host,
        );
        const el = host.querySelector('hmi-modal') as HmiModal;
        await el.updateComplete;
        const trigger = host.querySelector('#trigger') as HTMLButtonElement;
        trigger.focus();
        el.open = true;
        await el.updateComplete;
        const active = activeElementDeep(document);
        expect(active?.id).toBe('inside');
        el.open = false;
        await el.updateComplete;
        expect(activeElementDeep(document)).toBe(trigger);
    });

    it('opens again when taken out of the document and put back while open', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"></hmi-modal>`,
        );
        const other = document.createElement('div');
        document.body.append(other);
        el.remove();
        other.append(el);
        await el.updateComplete;
        expect(dialog(el).matches(':modal')).toBe(true);
        expect(document.documentElement.style.overflow).toBe('hidden');
    });

    it('fades and scales in and out, staying in the top layer while it leaves', async () => {
        // The transition shorthand needs the motion tokens the theme defines.
        const el = await fixture(
            html`<hmi-modal
                open
                heading="Edit"
                style="--duration-medium-2: 200ms; --duration-short-3: 150ms; --easing-standard: ease; --easing-spring: ease"
            ></hmi-modal>`,
        );
        const style = getComputedStyle(dialog(el));
        expect(style.transitionProperty).toContain('opacity');
        expect(style.transitionProperty).toContain('transform');
        expect(style.transitionProperty).toContain('overlay');
        expect(style.transitionProperty).toContain('display');
        expect(style.transitionBehavior).toContain('allow-discrete');
    });

    it('puts focus on the close button first, so a long body opens at its top', async () => {
        const long = Array.from(
            { length: 40 },
            (_, i) => html`<p>Paragraph ${i}</p>`,
        );
        const el = await fixture(
            html`<hmi-modal heading="Terms" .actions=${ACTIONS} style=${SPACES}
                >${long}</hmi-modal
            >`,
        );
        el.open = true;
        await el.updateComplete;
        expect(activeElementDeep(document)).toBe(part(el, 'close'));
        const body = part(el, 'body') as HTMLElement;
        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
        expect(body.scrollTop).toBe(0);
    });

    it('scrolls only the body: the header and the footer stay in view', async () => {
        const long = Array.from(
            { length: 40 },
            (_, i) => html`<p>Paragraph ${i}</p>`,
        );
        const el = await fixture(
            html`<hmi-modal open heading="Terms" .actions=${ACTIONS} style=${SPACES}
                >${long}</hmi-modal
            >`,
        );
        const box = dialog(el).getBoundingClientRect();
        const body = part(el, 'body') as HTMLElement;
        body.scrollTop = body.scrollHeight;
        for (const name of ['header', 'footer']) {
            const r = (part(el, name) as HTMLElement).getBoundingClientRect();
            expect(r.top).toBeGreaterThanOrEqual(box.top);
            expect(r.bottom).toBeLessThanOrEqual(box.bottom);
        }
        expect(dialog(el).scrollTop).toBe(0);
        expect(getComputedStyle(body).overflowY).toBe('auto');
    });

    it('scrolls the body, not the panel, to focused content placed absolutely', async () => {
        const long = Array.from(
            { length: 60 },
            (_, i) => html`<p>Paragraph ${i}</p>`,
        );
        const el = await fixture(
            html`<hmi-modal open heading="Filters" .actions=${ACTIONS}
                >${long}<button style="position: absolute">Last</button></hmi-modal
            >`,
        );
        el.querySelector('button')?.focus();
        const body = part(el, 'body') as HTMLElement;
        expect(dialog(el).scrollHeight).toBe(dialog(el).clientHeight);
        expect(dialog(el).scrollTop).toBe(0);
        expect(body.scrollTop).toBeGreaterThan(0);
    });

    it('is a tab stop in the body only while the body scrolls', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Terms" style=${SPACES}
                ><p>Short</p></hmi-modal
            >`,
        );
        const body = part(el, 'body') as HTMLElement;
        await expect.poll(() => body.scrollHeight).toBeGreaterThan(0);
        expect(body.hasAttribute('tabindex')).toBe(false);
        for (let i = 0; i < 40; i++) {
            const p = document.createElement('p');
            p.textContent = `Paragraph ${i}`;
            el.append(p);
        }
        await expect.poll(() => body.getAttribute('tabindex')).toBe('0');
        for (const p of [...el.querySelectorAll('p')].slice(1)) p.remove();
        await expect.poll(() => body.hasAttribute('tabindex')).toBe(false);
    });

    it('gives focus to a slotted element with autofocus, a custom element included', async () => {
        const el = await fixture(
            html`<hmi-modal heading="Edit"
                ><button>First</button
                ><hmi-input id="name" label="Name" autofocus></hmi-input
            ></hmi-modal>`,
        );
        el.open = true;
        await el.updateComplete;
        expect(document.activeElement?.id).toBe('name');
    });

    it('gives focus to a slotted custom element with autofocus when open from the first render', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit"
                ><button>First</button
                ><hmi-input id="name" label="Name" autofocus></hmi-input
            ></hmi-modal>`,
        );
        await expect
            .poll(() => activeElementDeep(document)?.getRootNode())
            .toBe(el.querySelector('#name')?.shadowRoot);
    });

    it('closes from its close button, named by close-label, after hmi-close', async () => {
        const el = await fixture(
            html`<hmi-modal open heading="Edit" close-label="Close editor"></hmi-modal>`,
        );
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        const close = part(el, 'close') as HTMLButtonElement;
        expect(close.tagName).toBe('BUTTON');
        expect(close.getAttribute('aria-label')).toBe('Close editor');
        expect(close.closest('[part~="header"]')).not.toBeNull();
        close.click();
        await el.updateComplete;
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'button' }]);
        expect(el.open).toBe(false);
    });

    it('drops the close button with hide-close, and the header with nothing in it', async () => {
        const el = await fixture(
            html`<hmi-modal open hide-close label="Preview">Body</hmi-modal>`,
        );
        expect(part(el, 'close')).toBeNull();
        expect(part(el, 'header')?.hidden).toBe(true);
    });

    it('answers the invoker commands --open, --close and --toggle', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button id="o" commandfor="m" command="--open">Open</button>
                <button id="c" commandfor="m" command="--close">Close</button>
                <button id="t" commandfor="m" command="--toggle">Toggle</button>
                <hmi-modal id="m" heading="Edit"></hmi-modal>`,
            host,
        );
        const el = host.querySelector('hmi-modal') as HmiModal;
        await el.updateComplete;
        const events = listen<ModalCloseDetail>(el, 'hmi-close');
        const press = async (id: string) => {
            (host.querySelector(`#${id}`) as HTMLButtonElement).click();
            await el.updateComplete;
        };
        await press('o');
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
        // The other buttons are under the modal, so the commands are sent
        // as a press on them would send them.
        el.dispatchEvent(
            Object.assign(new Event('command'), { command: '--close' }),
        );
        await el.updateComplete;
        expect(el.open).toBe(false);
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'command' }]);
        el.dispatchEvent(
            Object.assign(new Event('command'), { command: '--toggle' }),
        );
        await el.updateComplete;
        expect(el.open).toBe(true);
        el.addEventListener('hmi-close', (e) => e.preventDefault(), {
            once: true,
        });
        el.dispatchEvent(
            Object.assign(new Event('command'), { command: '--toggle' }),
        );
        await el.updateComplete;
        expect(el.open).toBe(true);
    });

    it('leaves the same gap under the title with or without a description', async () => {
        const gap = async (template: ReturnType<typeof html>) => {
            const el = await fixture(template);
            const header = part(el, 'header') as HTMLElement;
            const first = el.querySelector('p') as HTMLElement;
            const g =
                first.getBoundingClientRect().top -
                header.getBoundingClientRect().bottom;
            el.open = false;
            await el.updateComplete;
            return g;
        };
        const withDescription = await gap(
            html`<hmi-modal open heading="Rename" description="Shown everywhere." style=${SPACES}
                ><p style="margin: 0">Body</p></hmi-modal
            >`,
        );
        const without = await gap(
            html`<hmi-modal open heading="Rename" style=${SPACES}
                ><p style="margin: 0">Body</p></hmi-modal
            >`,
        );
        expect(without).toBeGreaterThan(10);
        expect(without).toBe(withDescription);
    });

    it("paints the backdrop from the theme's scrim", async () => {
        const el = await fixture(
            html`<hmi-modal open style="--scrim: rgb(9, 8, 7)"></hmi-modal>`,
        );
        expect(getComputedStyle(dialog(el), '::backdrop').backgroundColor).toBe(
            'rgb(9, 8, 7)',
        );
    });

    describe('the footer row', () => {
        const LABELS = [
            'Delete the account',
            'Cancel',
            'Export it as a PDF file',
            'Save all the changes',
        ];
        const footer = (count: number, body: unknown = nothing) =>
            fixture(
                html`<hmi-modal open heading="Edit" style=${SPACES}>
                    ${body}
                    ${LABELS.slice(0, count).map(
                        (label) =>
                            html`<hmi-button slot="actions">${label}</hmi-button>`,
                    )}
                </hmi-modal>`,
            );
        const buttons = (el: HmiModal) =>
            Array.from(el.querySelectorAll('hmi-button')).map((b) =>
                b.getBoundingClientRect(),
            );
        // How many lines a button's label takes.
        const lines = (button: Element) => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return new Set(
                Array.from(range.getClientRects()).map((r) =>
                    Math.round(r.top),
                ),
            ).size;
        };
        const frame = () =>
            new Promise((resolve) => requestAnimationFrame(resolve));
        let width = 0;
        let height = 0;

        beforeEach(() => {
            width = window.innerWidth;
            height = window.innerHeight;
        });

        afterEach(async () => {
            await page.viewport(width, height);
        });

        it('keeps one row on a phone, wrapping labels inside the buttons', async () => {
            await page.viewport(390, 800);
            const el = await footer(3);
            await frame();
            const boxes = buttons(el);
            expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
            expect(new Set(boxes.map((b) => Math.round(b.height))).size).toBe(
                1,
            );
            const labels = Array.from(el.querySelectorAll('hmi-button'), lines);
            expect(Math.max(...labels)).toBeGreaterThan(1);
            const panel = dialog(el).getBoundingClientRect();
            expect(boxes.at(-1)?.right).toBeLessThanOrEqual(panel.right);
        });

        it('keeps every label on one line wider than a phone, growing the panel to fit', async () => {
            await page.viewport(1024, 800);
            const el = await footer(4);
            await frame();
            const boxes = buttons(el);
            expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
            for (const b of el.querySelectorAll('hmi-button')) {
                expect(lines(b)).toBe(1);
            }
            const panel = dialog(el).getBoundingClientRect().width;
            expect(panel).toBeGreaterThan(440);
            expect(panel).toBeLessThanOrEqual(600);
        });

        it('breaks the row only on a phone, once wrapped labels are not enough', async () => {
            const many = () =>
                fixture(
                    html`<hmi-modal open heading="Edit" style=${SPACES}>
                        ${[...LABELS, ...LABELS, ...LABELS, ...LABELS].map(
                            (label) =>
                                html`<hmi-button slot="actions">${label}</hmi-button>`,
                        )}
                    </hmi-modal>`,
                );
            const rows = (el: HmiModal) =>
                new Set(buttons(el).map((b) => Math.round(b.top))).size;
            await page.viewport(390, 800);
            const phone = await many();
            await frame();
            expect(rows(phone)).toBeGreaterThan(1);
            phone.parentElement?.remove();
            await page.viewport(1024, 800);
            const wide = await many();
            await frame();
            expect(rows(wide)).toBe(1);
        });

        it('is not widened by the body, only by the footer', async () => {
            await page.viewport(1024, 800);
            const el = await footer(
                2,
                html`<p>https://example.com/a/very/long/address/that/has/nowhere/to/break/at/all</p>`,
            );
            await frame();
            expect(dialog(el).getBoundingClientRect().width).toBe(440);
        });
    });
});

describe('Modal (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const closes: ModalCloseDetail[] = [];
        const actions: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Modal,
                    {
                        open: true,
                        heading: 'Edit',
                        size: 'large',
                        actions: ACTIONS,
                        onClose: (e) => closes.push(e.detail),
                        onAction: (e) => actions.push(e.detail.value),
                    },
                    createElement('p', null, 'Body'),
                ),
            );
        });
        const el = host.querySelector('hmi-modal') as HmiModal;
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(el.size).toBe('large');
        expect(dialog(el).open).toBe(true);
        await userEvent.keyboard('{Escape}');
        expect(closes).toEqual([{ reason: 'escape' }]);
        (
            el.shadowRoot?.querySelectorAll('hmi-button')[2] as HTMLElement
        ).click();
        expect(actions).toEqual(['delete']);
        await act(async () => root.unmount());
    });
});
