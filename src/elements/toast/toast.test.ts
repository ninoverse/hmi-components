import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../modal/modal.js';
import type { HmiModal } from '../modal/modal.js';
import { getToasts, resetToasts } from '../shared/toast.js';
import './toast.js';
import { type HmiToast, type ToastDismissDetail, toast } from './toast.js';
import { toast as reactToast, ToastHost } from './toast.react.js';

/* Every test runs on Vitest's clock, never on real time: a toast's clock moves
   only with vi.advanceTimersByTime(), however long the browser takes to hover or
   click. Before, the clock tests raced a real 300 ms clock against Playwright's
   hover, and lost on a loaded CI runner. Lit's updates are microtasks and
   animation frames, which stay real. */
beforeEach(async () => {
    await page.viewport(1000, 800);
    vi.useFakeTimers({
        toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'],
    });
});

afterEach(async () => {
    vi.useRealTimers();
    document.body.replaceChildren();
    resetToasts();
    document.documentElement.removeAttribute('dir');
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; left: 0; top: 0; width: 20px; height: 20px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

async function fixture(
    template: ReturnType<typeof html> = html`<hmi-toast></hmi-toast>`,
) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-toast') as HmiToast;
    await settle(el);
    return el;
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const settle = async (el: HmiToast) => {
    await el.updateComplete;
    await frame();
    await el.updateComplete;
};
// Moves the clock, and lets the stack draw what it did.
const tick = async (el: HmiToast, ms: number) => {
    vi.advanceTimersByTime(ms);
    await settle(el);
};

const list = (el: HmiToast) =>
    el.shadowRoot?.querySelector('.list') as HTMLElement;
const toasts = (el: HmiToast) =>
    Array.from(el.shadowRoot?.querySelectorAll<HTMLElement>('.toast') ?? []);
const titles = (el: HmiToast) =>
    toasts(el).map((item) => text(part(item, 'title')));
const part = (node: Element | null | undefined, name: string) =>
    node?.querySelector<HTMLElement>(`[part~="${name}"]`) ?? null;
const text = (node: Element | null | undefined) => node?.textContent?.trim();
const closeButton = (item: HTMLElement) =>
    part(item, 'close') as HTMLButtonElement;
const polite = (el: HmiToast) =>
    Array.from(
        el.shadowRoot?.querySelectorAll('[aria-live="polite"] p') ?? [],
    ).map(text);
const assertive = (el: HmiToast) =>
    Array.from(
        el.shadowRoot?.querySelectorAll('[aria-live="assertive"] p') ?? [],
    ).map(text);
const listen = <T>(target: EventTarget, type: string) => {
    const events: CustomEvent<T>[] = [];
    target.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};
const focusedPart = (el: HmiToast) => {
    const focused = el.shadowRoot?.activeElement;
    return focused
        ? `${focused.getAttribute('part')} of ${text(part(focused.closest('.toast'), 'title'))}`
        : null;
};
const box = (node: Element) => {
    const { left, top, right, bottom, width } = node.getBoundingClientRect();
    return { left, top, right, bottom, width };
};

async function openModal() {
    const modal = document.createElement('hmi-modal') as HmiModal;
    modal.heading = 'Edit';
    document.body.append(modal);
    modal.open = true;
    await modal.updateComplete;
    const relay = modal.shadowRoot?.querySelector('hmi-toast') as HmiToast;
    await settle(relay);
    return { modal, relay };
}

describe('hmi-toast', () => {
    it('registers', () => {
        expect(customElements.get('hmi-toast')).toBeDefined();
    });

    describe('the stack', () => {
        it('is a manual popover that is open while the element is connected, and a region named Notifications', async () => {
            const el = await fixture();
            const stack = list(el);
            expect(stack.getAttribute('popover')).toBe('manual');
            expect(stack.matches(':popover-open')).toBe(true);
            expect(stack.getAttribute('role')).toBe('region');
            expect(stack.getAttribute('aria-label')).toBe('Notifications');
            expect(stack.getAttribute('part')).toBe('base list');
            el.label = 'Avvisi';
            await settle(el);
            expect(stack.getAttribute('aria-label')).toBe('Avvisi');
        });

        it('takes no room while it is empty, and does not catch the pointer', async () => {
            const el = await fixture();
            const rect = list(el).getBoundingClientRect();
            expect(rect.width).toBe(0);
            expect(rect.height).toBe(0);
            expect(getComputedStyle(list(el)).pointerEvents).toBe('none');
        });

        it('is pinned 3 base units from the bottom end, over the page', async () => {
            const el = await fixture();
            toast.info('Hello', 'There', { duration: 0 });
            await settle(el);
            const rect = box(toasts(el)[0] as HTMLElement);
            expect(rect.right).toBe(1000 - 24);
            expect(rect.bottom).toBe(800 - 24);
            expect(rect.width).toBe(320);
        });

        it('sits where placement says, with the newest toast nearest the edge', async () => {
            const el = await fixture();
            toast.info('Old', undefined, { duration: 0 });
            toast.info('New', undefined, { duration: 0 });
            const at: Record<string, unknown> = {};
            for (const placement of [
                'bottom-end',
                'bottom-start',
                'bottom-center',
                'top-end',
                'top-start',
                'top-center',
            ] as const) {
                el.placement = placement;
                await settle(el);
                const [older, newer] = toasts(el).map(box) as [
                    ReturnType<typeof box>,
                    ReturnType<typeof box>,
                ];
                at[placement] = {
                    left: newer.left,
                    edge: placement.startsWith('top')
                        ? newer.top
                        : 800 - newer.bottom,
                    newestNearest: placement.startsWith('top')
                        ? newer.top < older.top
                        : newer.bottom > older.bottom,
                };
            }
            expect(at).toEqual({
                'bottom-end': {
                    left: 1000 - 24 - 320,
                    edge: 24,
                    newestNearest: true,
                },
                'bottom-start': { left: 24, edge: 24, newestNearest: true },
                'bottom-center': { left: 340, edge: 24, newestNearest: true },
                'top-end': {
                    left: 1000 - 24 - 320,
                    edge: 24,
                    newestNearest: true,
                },
                'top-start': { left: 24, edge: 24, newestNearest: true },
                'top-center': { left: 340, edge: 24, newestNearest: true },
            });
        });

        it('mirrors its side and its slide in right to left', async () => {
            document.documentElement.dir = 'rtl';
            const el = await fixture(
                html`<hmi-toast style="--space-2: 4px"></hmi-toast>`,
            );
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            const item = toasts(el)[0] as HTMLElement;
            expect(box(item).left).toBe(24);
            expect(getComputedStyle(list(el)).getPropertyValue('--_dx')).toBe(
                'calc(8px * -5)',
            );
            const close = getComputedStyle(closeButton(item));
            expect([close.marginLeft, close.marginRight]).toEqual([
                '0px',
                '4px',
            ]);
        });

        it('spans a narrow screen, wherever it is placed', async () => {
            await page.viewport(390, 760);
            const el = await fixture();
            toast.info('x', undefined, { duration: 0 });
            for (const placement of [
                'bottom-end',
                'top-start',
                'bottom-center',
            ] as const) {
                el.placement = placement;
                await settle(el);
                const rect = box(toasts(el)[0] as HTMLElement);
                expect([placement, rect.left, rect.right]).toEqual([
                    placement,
                    16,
                    390 - 16,
                ]);
            }
        });

        it('is open again when the element is put back in the document', async () => {
            const el = await fixture();
            const host = el.parentElement as HTMLElement;
            el.remove();
            host.append(el);
            await settle(el);
            expect(list(el).matches(':popover-open')).toBe(true);
        });

        it('shows the toasts that were queued before it mounted', async () => {
            toast.success('Early', undefined, { duration: 0 });
            const el = await fixture();
            expect(titles(el)).toEqual(['Early']);
        });

        it('is the one stack that shows the queue, the last one connected, until it is taken out', async () => {
            const a = await fixture();
            const b = await fixture();
            toast.info('Once', undefined, { duration: 0 });
            await settle(a);
            await settle(b);
            expect(toasts(a)).toHaveLength(0);
            expect(titles(b)).toEqual(['Once']);
            // Only the stack that shows the queue is a landmark.
            expect(list(a).getAttribute('role')).toBeNull();
            expect(list(b).getAttribute('role')).toBe('region');
            b.remove();
            await settle(a);
            expect(titles(a)).toEqual(['Once']);
            expect(list(a).getAttribute('role')).toBe('region');
        });

        it('draws a DOM node in the one stack that shows it', async () => {
            const a = await fixture();
            const b = await fixture();
            const link = document.createElement('a');
            link.textContent = 'Undo';
            toast.info('Archived', link, { duration: 0 });
            await settle(b);
            expect(part(toasts(b)[0], 'body')?.firstElementChild).toBe(link);
            b.remove();
            await settle(a);
            expect(part(toasts(a)[0], 'body')?.firstElementChild).toBe(link);
        });

        it('shows at most max toasts; the others come in as those leave', async () => {
            const el = await fixture();
            for (const n of [1, 2, 3, 4, 5])
                toast.info(`T${n}`, undefined, { duration: 1000 });
            await settle(el);
            expect(titles(el)).toEqual(['T1', 'T2', 'T3']);
            await tick(el, 1000);
            expect(titles(el)).toContain('T4');
            expect(titles(el)).toContain('T5');
            await tick(el, 220);
            expect(titles(el)).toEqual(['T4', 'T5']);
            el.max = 1;
            await settle(el);
            expect(titles(el)).toEqual(['T4']);
            el.max = 0;
            await settle(el);
            expect(titles(el)).toEqual(['T4', 'T5']);
        });

        it('paints each toast from the panel tokens, and exports it as a panel part', async () => {
            const el = await fixture(
                html`<hmi-toast
                    style="--panel-bg: rgb(1, 2, 3); --panel-border: rgb(4, 5, 6)"
                ></hmi-toast>`,
            );
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            const item = toasts(el)[0] as HTMLElement;
            expect(item.getAttribute('part')).toBe('toast panel');
            const style = getComputedStyle(item);
            expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
            expect(style.borderTopColor).toBe('rgb(4, 5, 6)');
        });
    });

    describe('a toast', () => {
        it('shows its title and body, in order of arrival, after its tone for screen readers', async () => {
            const el = await fixture();
            toast.danger('First', 'one', { duration: 0 });
            toast.success('Second', 'two', { duration: 0 });
            await settle(el);
            const items = toasts(el);
            expect(titles(el)).toEqual(['First', 'Second']);
            expect(items.map((item) => text(part(item, 'body')))).toEqual([
                'one',
                'two',
            ]);
            expect(
                items.map((item) =>
                    text(item.querySelector('.visually-hidden')),
                ),
            ).toEqual(['Error:', 'Success:']);
        });

        it('leaves out the line it has no text for', async () => {
            const el = await fixture();
            toast.info('Only a title', undefined, { duration: 0 });
            toast.info('', 'Only a body', { duration: 0 });
            await settle(el);
            const [titled, bodied] = toasts(el) as [HTMLElement, HTMLElement];
            expect(part(titled, 'title')).not.toBeNull();
            expect(part(titled, 'body')).toBeNull();
            expect(part(bodied, 'title')).toBeNull();
            expect(text(part(bodied, 'body'))).toBe('Only a body');
        });

        it('shows a DOM node as its title or its body', async () => {
            const el = await fixture();
            const link = document.createElement('a');
            link.href = '#undo';
            link.textContent = 'Undo';
            const heading = document.createElement('b');
            heading.textContent = 'Archived';
            toast.info(heading, link, { duration: 0 });
            await settle(el);
            const item = toasts(el)[0] as HTMLElement;
            expect(part(item, 'title')?.firstElementChild).toBe(heading);
            expect(part(item, 'body')?.firstElementChild).toBe(link);
        });

        it('takes its variant, and shows the icon of it', async () => {
            const el = await fixture(html`<hmi-toast max="0"></hmi-toast>`);
            for (const variant of [
                'info',
                'success',
                'warning',
                'danger',
            ] as const) {
                toast[variant]('x', undefined, { duration: 0 });
            }
            await settle(el);
            const items = toasts(el);
            expect(items.map((item) => item.dataset.variant)).toEqual([
                'info',
                'success',
                'warning',
                'danger',
            ]);
            for (const item of items) {
                const icon = part(item, 'icon') as HTMLElement;
                expect(
                    icon.querySelector('svg')?.getBoundingClientRect().width,
                ).toBe(20);
            }
        });

        it('colours the icon by variant, from the tokens', async () => {
            const el = await fixture(
                html`<hmi-toast
                    max="0"
                    style="--tertiary: rgb(1, 1, 1); --success: rgb(2, 2, 2); --warning: rgb(3, 3, 3); --error: rgb(4, 4, 4)"
                ></hmi-toast>`,
            );
            for (const variant of [
                'info',
                'success',
                'warning',
                'danger',
            ] as const) {
                toast[variant]('x', undefined, { duration: 0 });
            }
            await settle(el);
            expect(
                toasts(el).map(
                    (item) =>
                        getComputedStyle(part(item, 'icon') as Element).color,
                ),
            ).toEqual([
                'rgb(1, 1, 1)',
                'rgb(2, 2, 2)',
                'rgb(3, 3, 3)',
                'rgb(4, 4, 4)',
            ]);
        });

        it('goes away by itself after its duration, after an exit', async () => {
            const el = await fixture();
            toast.info('Brief', undefined, { duration: 150 });
            await settle(el);
            await tick(el, 149);
            expect(toasts(el)[0]?.dataset.leaving).toBe('false');
            await tick(el, 1);
            expect(toasts(el)[0]?.dataset.leaving).toBe('true');
            await tick(el, 220);
            expect(toasts(el)).toHaveLength(0);
        });

        it('stays with a duration of 0, until it is dismissed', async () => {
            const el = await fixture();
            const id = toast.info('Sticky', undefined, { duration: 0 });
            await tick(el, 60_000);
            expect(toasts(el)).toHaveLength(1);
            toast.dismiss(id);
            await tick(el, 220);
            expect(toasts(el)).toHaveLength(0);
        });

        it('draws its action as a button that runs it, then dismisses the toast, firing no hmi-dismiss', async () => {
            const el = await fixture();
            const dismissals = listen(el, 'hmi-dismiss');
            const onAction = vi.fn();
            toast.info('Archived', undefined, {
                duration: 0,
                action: { label: 'Undo', onAction },
            });
            await settle(el);
            const button = part(toasts(el)[0], 'action') as HTMLButtonElement;
            expect(button.localName).toBe('button');
            expect(text(button)).toBe('Undo');
            await userEvent.click(button);
            expect(onAction).toHaveBeenCalledOnce();
            await settle(el);
            expect(toasts(el)[0]?.dataset.leaving).toBe('true');
            expect(dismissals).toHaveLength(0);
        });
    });

    describe('what screen readers hear', () => {
        it('announces each toast once as it shows, its tone first: danger at once, the others politely', async () => {
            const el = await fixture();
            expect(polite(el)).toEqual([]);
            toast.success('Saved', 'Changes synced.', { duration: 0 });
            toast.danger('Upload failed', 'Could not reach the server.', {
                duration: 0,
            });
            await settle(el);
            expect(polite(el)).toEqual(['Success: Saved Changes synced.']);
            expect(assertive(el)).toEqual([
                'Error: Upload failed Could not reach the server.',
            ]);
            // No toast is a live region of its own inside the stack's.
            for (const item of toasts(el)) {
                expect(item.getAttribute('role')).toBeNull();
                expect(
                    item.querySelector('[aria-live], [role="status"]'),
                ).toBeNull();
            }
        });

        it('announces a waiting toast when it shows, and drops one that goes', async () => {
            const el = await fixture(html`<hmi-toast max="1"></hmi-toast>`);
            const first = toast.info('First', undefined, { duration: 0 });
            toast.info('Second', undefined, { duration: 0 });
            await settle(el);
            expect(polite(el)).toEqual(['Info: First']);
            toast.dismiss(first);
            await settle(el);
            expect(polite(el)).toEqual(['Info: Second']);
        });

        it('words the tone by variantLabels', async () => {
            const el = await fixture();
            el.variantLabels = { warning: 'Attenzione:' };
            toast.warning('Spazio', undefined, { duration: 0 });
            await settle(el);
            expect(polite(el)).toEqual(['Attenzione: Spazio']);
            expect(text(toasts(el)[0]?.querySelector('.visually-hidden'))).toBe(
                'Attenzione:',
            );
        });
    });

    describe('the close button', () => {
        it('is named Dismiss, or by dismiss-label', async () => {
            const el = await fixture();
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            expect(
                closeButton(toasts(el)[0] as HTMLElement).getAttribute(
                    'aria-label',
                ),
            ).toBe('Dismiss');
            el.dismissLabel = 'Chiudi';
            await settle(el);
            expect(
                closeButton(toasts(el)[0] as HTMLElement).getAttribute(
                    'aria-label',
                ),
            ).toBe('Chiudi');
        });

        it('is a 24px target', async () => {
            const el = await fixture();
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            const rect = box(closeButton(toasts(el)[0] as HTMLElement));
            expect(rect.width).toBe(24);
            expect(rect.bottom - rect.top).toBe(24);
        });

        it('asks with hmi-dismiss and dismisses the toast', async () => {
            const el = await fixture();
            const events = listen<ToastDismissDetail>(el, 'hmi-dismiss');
            const id = toast.info('x', undefined, { duration: 0 });
            await settle(el);
            await userEvent.click(closeButton(toasts(el)[0] as HTMLElement));
            expect(events.map((e) => e.detail)).toEqual([{ id }]);
            expect(events[0]?.cancelable).toBe(true);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            await tick(el, 220);
            expect(toasts(el)).toHaveLength(0);
        });

        it('keeps the toast when a listener cancels hmi-dismiss', async () => {
            const el = await fixture();
            el.addEventListener('hmi-dismiss', (event) =>
                event.preventDefault(),
            );
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            await userEvent.click(closeButton(toasts(el)[0] as HTMLElement));
            await tick(el, 400);
            expect(toasts(el)).toHaveLength(1);
            expect(toasts(el)[0]?.dataset.leaving).toBe('false');
        });

        it('is the only thing that fires hmi-dismiss: not the clock, not toast.dismiss', async () => {
            const el = await fixture();
            const events = listen(el, 'hmi-dismiss');
            const id = toast.info('a', undefined, { duration: 0 });
            toast.info('b', undefined, { duration: 100 });
            await settle(el);
            toast.dismiss(id);
            await tick(el, 400);
            expect(toasts(el)).toHaveLength(0);
            expect(events).toHaveLength(0);
        });
    });

    describe('focus', () => {
        it('moves to the next toast when the focused one goes, else the one before, else back where it was', async () => {
            const el = await fixture();
            const before = document.createElement('button');
            before.textContent = 'Before';
            document.body.prepend(before);
            for (const n of [1, 2, 3])
                toast.info(`T${n}`, undefined, { duration: 0 });
            await settle(el);
            before.focus();
            await userEvent.keyboard('{Tab}');
            expect(focusedPart(el)).toBe('close of T1');
            await userEvent.keyboard('{Tab}');
            expect(focusedPart(el)).toBe('close of T2');
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(focusedPart(el)).toBe('close of T3');
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(focusedPart(el)).toBe('close of T1');
            await userEvent.keyboard('{Enter}');
            await settle(el);
            expect(document.activeElement).toBe(before);
        });

        it('moves to the newest toast on the hotkey, and back on Escape', async () => {
            const el = await fixture(html`<hmi-toast hotkey="F8"></hmi-toast>`);
            const field = document.createElement('input');
            document.body.prepend(field);
            field.focus();
            await userEvent.keyboard('{F8}');
            expect(document.activeElement).toBe(field);
            toast.info('Old', undefined, { duration: 0 });
            toast.info('New', undefined, {
                duration: 0,
                action: { label: 'Undo', onAction: () => undefined },
            });
            await settle(el);
            await userEvent.keyboard('{F8}');
            expect(focusedPart(el)).toBe('action of New');
            await userEvent.keyboard('{Escape}');
            expect(document.activeElement).toBe(field);
        });

        it('does nothing on a key it was not given', async () => {
            const el = await fixture();
            toast.info('x', undefined, { duration: 0 });
            await settle(el);
            await userEvent.keyboard('{F8}');
            expect(el.shadowRoot?.activeElement).toBeNull();
        });
    });

    describe('the clock', () => {
        it('stops every toast while the pointer is over one, so none moves from under it, and goes on when it leaves', async () => {
            const el = await fixture();
            toast.info('Long', undefined, { duration: 5000 });
            toast.info('Short', undefined, { duration: 500 });
            await settle(el);
            const top = toasts(el)[0] as HTMLElement;
            const before = box(top);
            await userEvent.hover(top);
            await tick(el, 10_000);
            expect(titles(el)).toEqual(['Long', 'Short']);
            expect(box(top)).toEqual(before);
            await userEvent.unhover(top);
            await tick(el, 500);
            expect(toasts(el)[1]?.dataset.leaving).toBe('true');
        });

        it('stops while focus is inside a toast, and goes on when it leaves', async () => {
            const el = await fixture();
            toast.info('Focus', undefined, { duration: 400 });
            await settle(el);
            const button = closeButton(toasts(el)[0] as HTMLElement);
            button.focus();
            await tick(el, 10_000);
            expect(toasts(el)[0]?.dataset.leaving).toBe('false');
            button.blur();
            await tick(el, 399);
            expect(toasts(el)[0]?.dataset.leaving).toBe('false');
            await tick(el, 1);
            expect(toasts(el)[0]?.dataset.leaving).toBe('true');
        });

        it('stays stopped while either the pointer or focus holds it', async () => {
            const el = await fixture();
            toast.info('Both', undefined, { duration: 300 });
            await settle(el);
            const item = toasts(el)[0] as HTMLElement;
            await userEvent.hover(item);
            closeButton(item).focus();
            await userEvent.unhover(item);
            await tick(el, 10_000);
            expect(toasts(el)[0]?.dataset.leaving).toBe('false');
            closeButton(item).blur();
            await tick(el, 300);
            expect(toasts(el)[0]?.dataset.leaving).toBe('true');
        });

        it('goes on when the stack is taken out of the document while a toast is held', async () => {
            const el = await fixture();
            toast.info('Held', undefined, { duration: 300 });
            await settle(el);
            await userEvent.hover(toasts(el)[0] as HTMLElement);
            el.remove();
            vi.advanceTimersByTime(300 + 220);
            expect(getToasts()).toHaveLength(0);
        });
    });

    describe('under a modal dialog', () => {
        it('shows the toasts inside the open dialog, where they can be clicked, and gives them back when it closes', async () => {
            const el = await fixture();
            const events = listen<ToastDismissDetail>(el, 'hmi-dismiss');
            toast.info('Before', undefined, { duration: 0 });
            await settle(el);
            const { modal, relay } = await openModal();
            const id = toast.success('During', undefined, { duration: 0 });
            await settle(relay);
            await settle(el);
            expect(toasts(el)).toHaveLength(0);
            expect(titles(relay)).toEqual(['Before', 'During']);
            // The relay is above the scrim, and nothing inert covers it.
            const item = toasts(relay)[1] as HTMLElement;
            const rect = box(item);
            const hit = (relay.shadowRoot as ShadowRoot).elementFromPoint(
                rect.left + 20,
                rect.top + 20,
            );
            expect(item.contains(hit)).toBe(true);
            await userEvent.click(closeButton(item));
            // The page's stack hears it, where it listens.
            expect(events.map((e) => e.detail)).toEqual([{ id }]);
            await tick(relay, 220);
            expect(titles(relay)).toEqual(['Before']);
            modal.open = false;
            await modal.updateComplete;
            await settle(el);
            expect(titles(el)).toEqual(['Before']);
        });

        it('takes the stack it covers settings, and announces only the toasts raised while it is open', async () => {
            const el = await fixture(
                html`<hmi-toast label="Avvisi" placement="top-start" max="1"></hmi-toast>`,
            );
            toast.info('Before', undefined, { duration: 0 });
            await settle(el);
            const { modal, relay } = await openModal();
            expect(list(relay).getAttribute('aria-label')).toBe('Avvisi');
            expect(list(relay).dataset.placement).toBe('top-start');
            expect(polite(relay)).toEqual([]);
            toast.dismiss(getToasts()[0]?.id as number);
            toast.info('During', undefined, { duration: 0 });
            await tick(relay, 220);
            expect(titles(relay)).toEqual(['During']);
            expect(polite(relay)).toEqual(['Info: During']);
            modal.open = false;
            await modal.updateComplete;
            await settle(el);
            expect(polite(el)).toEqual([]);
        });

        it('shows nothing on a page with no stack of its own', async () => {
            const { relay } = await openModal();
            toast.info('Nowhere', undefined, { duration: 0 });
            await settle(relay);
            expect(toasts(relay)).toHaveLength(0);
        });
    });

    describe('a toast raised from React', () => {
        it('mounts through the React wrapper, with its properties and events', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            const root = createRoot(host);
            const onDismiss = vi.fn();
            await act(async () => {
                root.render(
                    createElement(ToastHost, {
                        dismissLabel: 'Close',
                        placement: 'top-center',
                        max: 2,
                        onDismiss,
                    }),
                );
            });
            const el = host.querySelector('hmi-toast') as HmiToast;
            expect(el.dismissLabel).toBe('Close');
            expect(el.placement).toBe('top-center');
            expect(el.max).toBe(2);
            expect(reactToast).toBe(toast);
            const id = reactToast.success('Saved', 'Changes synced.', {
                duration: 0,
            });
            await settle(el);
            expect(titles(el)).toEqual(['Saved']);
            await userEvent.click(closeButton(toasts(el)[0] as HTMLElement));
            expect(onDismiss).toHaveBeenCalledOnce();
            expect(onDismiss.mock.calls[0]?.[0].detail).toEqual({ id });
            await act(async () => root.unmount());
        });
    });
});
