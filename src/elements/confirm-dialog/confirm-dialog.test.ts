import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../input/input.js';
import { activeElementDeep } from '../shared/dom.js';
import './confirm-dialog.js';
import type {
    ConfirmDialogCancelDetail,
    HmiConfirmDialog,
} from './confirm-dialog.js';
import { ConfirmDialog } from './confirm-dialog.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-confirm-dialog') as HmiConfirmDialog;
    await settle(el);
    return el;
}

// The element, its slots' `slotchange` and the buttons inside it.
async function settle(el: HmiConfirmDialog) {
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    await Promise.all(
        [...(el.shadowRoot?.querySelectorAll('hmi-button') ?? [])].map(
            (b) =>
                (b as HTMLElement & { updateComplete: Promise<boolean> })
                    .updateComplete,
        ),
    );
}

const dialog = (el: HmiConfirmDialog) =>
    el.shadowRoot?.querySelector('dialog') as HTMLDialogElement;

const part = (el: HmiConfirmDialog, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement | null;

const button = (el: HmiConfirmDialog, name: 'cancel' | 'confirm') =>
    part(el, name) as HTMLElement;

const listen = <T = unknown>(el: HmiConfirmDialog, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};

// The part, among the dialog's, that holds focus: cancel, confirm or panel.
const focused = (el: HmiConfirmDialog) => {
    const active = activeElementDeep(document);
    if (active === dialog(el)) return 'panel';
    const host = (active?.getRootNode() as ShadowRoot | undefined)?.host;
    return host?.getRootNode() === el.shadowRoot
        ? host?.getAttribute('part')
        : undefined;
};

const command = (el: HmiConfirmDialog, name: string) =>
    el.dispatchEvent(Object.assign(new Event('command'), { command: name }));

const pressBackdrop = (el: HmiConfirmDialog) => {
    const box = dialog(el).getBoundingClientRect();
    dialog(el).dispatchEvent(
        new MouseEvent('mousedown', {
            bubbles: true,
            composed: true,
            clientX: Math.max(0, box.left - 10),
            clientY: Math.max(0, box.top - 10),
        }),
    );
};

// The spacing tokens the theme's structure defines, for a test that measures.
const SPACES =
    '--space-3: 6px; --space-4: 8px; --space-8: 16px; --space-10: 20px; --space-11: 24px';

afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.style.overflow = '';
});

describe('hmi-confirm-dialog', () => {
    it('registers', () => {
        expect(customElements.get('hmi-confirm-dialog')).toBeDefined();
    });

    it('is closed by default, and opens as a modal alert dialog from open', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(dialog(el).open).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(dialog(el).matches(':modal')).toBe(true);
        expect(dialog(el).getAttribute('role')).toBe('alertdialog');
        expect(el.hasAttribute('open')).toBe(true);
    });

    it('names the dialog by its title and describes it by its message', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog
                open
                heading="Delete?"
                description="This cannot be undone."
            ></hmi-confirm-dialog>`,
        );
        expect(part(el, 'title')?.textContent?.trim()).toBe('Delete?');
        expect(part(el, 'description')?.textContent?.trim()).toBe(
            'This cannot be undone.',
        );
        expect(dialog(el).ariaLabelledByElements).toEqual([part(el, 'title')]);
        expect(dialog(el).ariaDescribedByElements).toEqual([
            part(el, 'description'),
        ]);
        // Cancel is its way out: there is no close button.
        expect(part(el, 'close')).toBeNull();
    });

    it('names a dialog with no title from label, or the host’s aria-label', async () => {
        const labelled = await fixture(
            html`<hmi-confirm-dialog open label="Delete files" description="Delete 3 files?"></hmi-confirm-dialog>`,
        );
        expect(dialog(labelled).getAttribute('aria-label')).toBe(
            'Delete files',
        );
        document.body.replaceChildren();
        const host = await fixture(
            html`<hmi-confirm-dialog open aria-label="Remove files" description="Delete 3 files?"></hmi-confirm-dialog>`,
        );
        expect(dialog(host).getAttribute('aria-label')).toBe('Remove files');
        const titled = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?" label="Ignored"></hmi-confirm-dialog>`,
        );
        expect(dialog(titled).hasAttribute('aria-label')).toBe(false);
    });

    it('takes a slotted title and message in place of the strings', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Plain">
                <span slot="title">Rich title</span>
                <span slot="description">Rich description</span>
            </hmi-confirm-dialog>`,
        );
        expect(part(el, 'title')?.textContent).not.toContain('Plain');
        expect(
            (part(el, 'title')?.querySelector('slot') as HTMLSlotElement)
                .assignedNodes()
                .map((n) => n.textContent)
                .join(''),
        ).toBe('Rich title');
        expect(part(el, 'description')?.hidden).toBe(false);
    });

    it('hides the message when there is none', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(part(el, 'description')?.hidden).toBe(true);
        expect(dialog(el).hasAttribute('aria-describedby')).toBe(false);
    });

    it('puts the default slot in the body, under the message', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete 3 files?" description="These go:">
                <ul><li>q4-report.pdf</li></ul>
            </hmi-confirm-dialog>`,
        );
        const body = part(el, 'body') as HTMLElement;
        const slot = body.querySelector('slot:not([name])') as HTMLSlotElement;
        expect(slot.assignedElements()[0]?.tagName).toBe('UL');
        expect(body.contains(part(el, 'description'))).toBe(true);
        expect(getComputedStyle(slot).display).toBe('block');
    });

    it('labels the buttons Confirm and Cancel by default, from the strings or the slots', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(button(el, 'confirm').textContent?.trim()).toBe('Confirm');
        expect(button(el, 'cancel').textContent?.trim()).toBe('Cancel');
        const named = await fixture(
            html`<hmi-confirm-dialog
                open
                heading="Delete?"
                confirm-label="Delete"
                cancel-label="Keep"
            ></hmi-confirm-dialog>`,
        );
        expect(button(named, 'confirm').textContent?.trim()).toBe('Delete');
        expect(button(named, 'cancel').textContent?.trim()).toBe('Keep');
        const slotted = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?" confirm-label="Ignored">
                <b slot="confirm-label">Delete forever</b>
            </hmi-confirm-dialog>`,
        );
        const slot = button(slotted, 'confirm').querySelector(
            'slot[name="confirm-label"]',
        ) as HTMLSlotElement;
        expect(slot.assignedNodes()).toHaveLength(1);
    });

    it('makes the confirm button primary, or danger with variant="danger"', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(button(el, 'confirm').getAttribute('variant')).toBe('primary');
        expect(button(el, 'cancel').getAttribute('variant')).toBe('ghost');
        el.variant = 'danger';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('danger');
        expect(button(el, 'confirm').getAttribute('variant')).toBe('danger');
    });

    it('fires hmi-confirm from the confirm button, and does not close itself', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        const confirms = listen(el, 'hmi-confirm');
        const cancels = listen(el, 'hmi-cancel');
        button(el, 'confirm').click();
        expect(confirms).toHaveLength(1);
        expect(confirms[0]?.detail).toEqual({});
        expect(confirms[0]?.bubbles).toBe(true);
        expect(confirms[0]?.composed).toBe(true);
        expect(cancels).toHaveLength(0);
        expect(el.open).toBe(true);
    });

    it('closes from the cancel button after a cancelable hmi-cancel, with the reason', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        const cancels = listen<ConfirmDialogCancelDetail>(el, 'hmi-cancel');
        button(el, 'cancel').click();
        await el.updateComplete;
        expect(cancels.map((e) => e.detail)).toEqual([{ reason: 'button' }]);
        expect(cancels[0]?.cancelable).toBe(true);
        expect(el.open).toBe(false);
        expect(dialog(el).open).toBe(false);
    });

    it('turns Escape into hmi-cancel with reason escape, and fires no hmi-close', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        const cancels = listen<ConfirmDialogCancelDetail>(el, 'hmi-cancel');
        const closes = listen(el, 'hmi-close');
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(cancels.map((e) => e.detail)).toEqual([{ reason: 'escape' }]);
        expect(closes).toHaveLength(0);
        expect(el.open).toBe(false);
    });

    it('stays open when hmi-cancel is cancelled', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        el.addEventListener('hmi-cancel', (e) => e.preventDefault());
        button(el, 'cancel').click();
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
    });

    it('does nothing on a press on the backdrop: it waits for an answer', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        const cancels = listen(el, 'hmi-cancel');
        pressBackdrop(el);
        await el.updateComplete;
        expect(cancels).toHaveLength(0);
        expect(el.open).toBe(true);
    });

    it('answers the invoker commands --open, --close and --toggle', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button id="o" commandfor="c" command="--open">Open</button>
                <hmi-confirm-dialog id="c" heading="Delete?"></hmi-confirm-dialog>`,
            host,
        );
        const el = host.querySelector('hmi-confirm-dialog') as HmiConfirmDialog;
        await el.updateComplete;
        const cancels = listen<ConfirmDialogCancelDetail>(el, 'hmi-cancel');
        (host.querySelector('#o') as HTMLButtonElement).click();
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
        command(el, '--close');
        await el.updateComplete;
        expect(el.open).toBe(false);
        command(el, '--toggle');
        await el.updateComplete;
        expect(el.open).toBe(true);
        command(el, '--toggle');
        await el.updateComplete;
        expect(el.open).toBe(false);
        expect(cancels.map((e) => e.detail)).toEqual([
            { reason: 'command' },
            { reason: 'command' },
        ]);
    });

    it('closes when the consumer sets open to false from a listener', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        el.addEventListener('hmi-cancel', () => {
            el.open = false;
        });
        button(el, 'cancel').click();
        await el.updateComplete;
        expect(dialog(el).open).toBe(false);
    });

    it('starts focus on Cancel for danger and on Confirm otherwise, opened after load', async () => {
        const danger = await fixture(
            html`<hmi-confirm-dialog variant="danger" heading="Delete?"></hmi-confirm-dialog>`,
        );
        danger.open = true;
        await settle(danger);
        expect(focused(danger)).toBe('cancel');
        document.body.replaceChildren();
        const plain = await fixture(
            html`<hmi-confirm-dialog heading="Publish?"></hmi-confirm-dialog>`,
        );
        plain.open = true;
        await settle(plain);
        expect(focused(plain)).toBe('confirm');
    });

    it('starts focus on the same button when open from its first render', async () => {
        const danger = await fixture(
            html`<hmi-confirm-dialog open variant="danger" heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(focused(danger)).toBe('cancel');
        document.body.replaceChildren();
        const plain = await fixture(
            html`<hmi-confirm-dialog open heading="Publish?"></hmi-confirm-dialog>`,
        );
        expect(focused(plain)).toBe('confirm');
    });

    it('starts focus on Cancel while Confirm is disabled', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open confirm-disabled heading="Archive?"></hmi-confirm-dialog>`,
        );
        expect(focused(el)).toBe('cancel');
    });

    it('gives focus to a slotted element with autofocus instead', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open variant="danger" heading="Delete?">
                <hmi-input id="name" label="Name" autofocus></hmi-input>
            </hmi-confirm-dialog>`,
        );
        await expect
            .poll(() => activeElementDeep(document)?.getRootNode())
            .toBe(el.querySelector('#name')?.shadowRoot);
    });

    it('lets Enter press the focused button only: Cancel cancels, Confirm confirms', async () => {
        const danger = await fixture(
            html`<hmi-confirm-dialog open variant="danger" heading="Delete?"></hmi-confirm-dialog>`,
        );
        const cancels = listen(danger, 'hmi-cancel');
        const confirms = listen(danger, 'hmi-confirm');
        await userEvent.keyboard('{Enter}');
        expect(cancels).toHaveLength(1);
        expect(confirms).toHaveLength(0);
        document.body.replaceChildren();
        const plain = await fixture(
            html`<hmi-confirm-dialog open heading="Publish?"></hmi-confirm-dialog>`,
        );
        const published = listen(plain, 'hmi-confirm');
        await userEvent.keyboard('{Enter}');
        expect(published).toHaveLength(1);
        expect(plain.open).toBe(true);
    });

    it('does not confirm on Enter pressed on the dialog itself', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        );
        const confirms = listen(el, 'hmi-confirm');
        const keydown = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            composed: true,
            cancelable: true,
        });
        dialog(el).dispatchEvent(keydown);
        expect(confirms).toHaveLength(0);
        expect(keydown.defaultPrevented).toBe(false);
    });

    it('never lets a held key answer it: a repeated Enter or Space does nothing', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Publish?"></hmi-confirm-dialog>`,
        );
        const inner = button(el, 'confirm').shadowRoot?.querySelector(
            'button',
        ) as HTMLButtonElement;
        for (const key of ['Enter', ' ']) {
            const keydown = new KeyboardEvent('keydown', {
                key,
                repeat: true,
                bubbles: true,
                composed: true,
                cancelable: true,
            });
            inner.dispatchEvent(keydown);
            expect(keydown.defaultPrevented).toBe(true);
        }
    });

    it('confirms on Enter in a one-line field in the body, not on a checkbox', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open variant="danger" heading="Delete?">
                <input id="name" />
                <input id="check" type="checkbox" />
            </hmi-confirm-dialog>`,
        );
        const confirms = listen(el, 'hmi-confirm');
        (el.querySelector('#name') as HTMLInputElement).focus();
        await userEvent.keyboard('{Enter}');
        expect(confirms).toHaveLength(1);
        (el.querySelector('#check') as HTMLInputElement).focus();
        await userEvent.keyboard('{Enter}');
        expect(confirms).toHaveLength(1);
    });

    it('ignores Enter in a field with a modifier key, or while confirm is disabled', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open confirm-disabled heading="Delete?">
                <input id="name" />
            </hmi-confirm-dialog>`,
        );
        const confirms = listen(el, 'hmi-confirm');
        const input = el.querySelector('#name') as HTMLInputElement;
        input.focus();
        await userEvent.keyboard('{Enter}');
        el.confirmDisabled = false;
        await el.updateComplete;
        input.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'Enter',
                shiftKey: true,
                bubbles: true,
                composed: true,
            }),
        );
        expect(confirms).toHaveLength(0);
    });

    it('disables both buttons while loading, marks the dialog busy and shows a spinner', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open loading loading-label="Deleting" heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(button(el, 'cancel').hasAttribute('disabled')).toBe(true);
        expect(button(el, 'confirm').hasAttribute('disabled')).toBe(true);
        expect(dialog(el).getAttribute('aria-busy')).toBe('true');
        const spinner = button(el, 'confirm').querySelector('hmi-spinner');
        expect(spinner?.getAttribute('slot')).toBe('left-icon');
        expect(spinner?.getAttribute('label')).toBe('Deleting');
        el.loading = false;
        await el.updateComplete;
        expect(dialog(el).hasAttribute('aria-busy')).toBe(false);
        expect(button(el, 'confirm').querySelector('hmi-spinner')).toBeNull();
    });

    it('lets nothing close it while loading: Escape, the backdrop and --close do nothing', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open loading heading="Delete?"></hmi-confirm-dialog>`,
        );
        const cancels = listen(el, 'hmi-cancel');
        const confirms = listen(el, 'hmi-confirm');
        button(el, 'cancel').click();
        button(el, 'confirm').click();
        await userEvent.keyboard('{Escape}');
        pressBackdrop(el);
        command(el, '--close');
        await el.updateComplete;
        expect(cancels).toHaveLength(0);
        expect(confirms).toHaveLength(0);
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
    });

    it('keeps focus in the dialog while loading, and gives it back to Confirm after', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Publish?"></hmi-confirm-dialog>`,
        );
        expect(focused(el)).toBe('confirm');
        el.addEventListener('hmi-confirm', () => {
            el.loading = true;
        });
        await userEvent.keyboard('{Enter}');
        await el.updateComplete;
        expect(activeElementDeep(document)).toBe(dialog(el));
        el.loading = false;
        await settle(el);
        expect(focused(el)).toBe('confirm');
    });

    it('disables only the confirm button with confirm-disabled', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open confirm-disabled heading="Delete?"></hmi-confirm-dialog>`,
        );
        expect(button(el, 'cancel').hasAttribute('disabled')).toBe(false);
        expect(button(el, 'confirm').hasAttribute('disabled')).toBe(true);
        const confirms = listen(el, 'hmi-confirm');
        button(el, 'confirm').click();
        expect(confirms).toHaveLength(0);
    });

    it('keeps the title and the buttons in view, and scrolls a long message', async () => {
        const long =
            'This permanently removes the project and every file in it. '.repeat(
                120,
            );
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?" description=${long} style=${SPACES}></hmi-confirm-dialog>`,
        );
        const box = dialog(el).getBoundingClientRect();
        const body = part(el, 'body') as HTMLElement;
        for (const name of ['header', 'footer']) {
            const r = (part(el, name) as HTMLElement).getBoundingClientRect();
            expect(r.top).toBeGreaterThanOrEqual(box.top);
            expect(r.bottom).toBeLessThanOrEqual(box.bottom);
        }
        expect(dialog(el).scrollHeight).toBe(dialog(el).clientHeight);
        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
        await expect.poll(() => body.getAttribute('tabindex')).toBe('0');
    });

    it('exposes its parts', async () => {
        const el = await fixture(
            html`<hmi-confirm-dialog open heading="Delete?" description="Gone."></hmi-confirm-dialog>`,
        );
        for (const name of [
            'base',
            'panel',
            'header',
            'title',
            'body',
            'description',
            'footer',
            'cancel',
            'confirm',
        ]) {
            expect(part(el, name), name).not.toBeNull();
        }
    });

    it('stops the page scrolling while open, and gives focus back on close', async () => {
        const trigger = document.createElement('button');
        document.body.append(trigger);
        trigger.focus();
        const el = await fixture(
            html`<hmi-confirm-dialog heading="Delete?"></hmi-confirm-dialog>`,
        );
        el.open = true;
        await settle(el);
        expect(document.documentElement.style.overflow).toBe('hidden');
        el.open = false;
        await el.updateComplete;
        expect(document.documentElement.style.overflow).toBe('');
        expect(document.activeElement).toBe(trigger);
    });
});

describe('ConfirmDialog (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const calls: string[] = [];
        await act(async () => {
            root.render(
                createElement(ConfirmDialog, {
                    open: true,
                    heading: 'Delete?',
                    variant: 'danger',
                    confirmLabel: 'Delete',
                    onCancel: (e) => calls.push(`cancel ${e.detail.reason}`),
                    onConfirm: () => calls.push('confirm'),
                }),
            );
        });
        const el = host.querySelector('hmi-confirm-dialog') as HmiConfirmDialog;
        await settle(el);
        expect(el.open).toBe(true);
        expect(el.variant).toBe('danger');
        expect(el.confirmLabel).toBe('Delete');
        button(el, 'confirm').click();
        button(el, 'cancel').click();
        expect(calls).toEqual(['confirm', 'cancel button']);
        await act(async () => root.unmount());
    });
});
