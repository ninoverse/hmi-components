/// <reference types="vite/client" />
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import baseCss from '../../../public/css/base.css?inline';
import './visually-hidden.js';
import type { HmiVisuallyHidden } from './visually-hidden.js';
import { VisuallyHidden } from './visually-hidden.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiVisuallyHidden> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-visually-hidden') as HmiVisuallyHidden;
    await el.updateComplete;
    return el;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-visually-hidden', () => {
    it('registers', () => {
        expect(customElements.get('hmi-visually-hidden')).toBeDefined();
    });

    /* It has no base part: the host is the hidden box, and it is meant to
       take no space, so it asserts the size it should have. */
    it('renders', async () => {
        const el = await fixture(
            html`<hmi-visually-hidden>Search</hmi-visually-hidden>`,
        );
        const style = getComputedStyle(el);
        expect(style.position).toBe('absolute');
        expect(style.overflow).toBe('hidden');
        expect(style.clipPath).toBe('inset(50%)');
        expect(style.whiteSpace).toBe('nowrap');
        const { width, height } = el.getBoundingClientRect();
        expect(width).toBe(1);
        expect(height).toBe(1);
    });

    it('projects default slot', async () => {
        const el = await fixture(
            html`<hmi-visually-hidden><span>Search</span></hmi-visually-hidden>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot:not([name])',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()[0]?.textContent).toBe('Search');
    });

    it('takes no room in the layout', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'position: relative; width: 100px; height: 20px';
        host.innerHTML =
            '<hmi-visually-hidden>A long hidden label</hmi-visually-hidden><span>Visible</span>';
        document.body.append(host);
        await (host.firstElementChild as HmiVisuallyHidden).updateComplete;
        expect(host.getBoundingClientRect().height).toBe(20);
        expect(
            (host.querySelector('span') as HTMLElement).getBoundingClientRect()
                .left,
        ).toBe(host.getBoundingClientRect().left);
    });

    it('takes no gap in a flex row', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'display: flex; gap: 16px';
        host.innerHTML =
            '<span style="width: 20px">A</span><hmi-visually-hidden>Hidden</hmi-visually-hidden><span>B</span>';
        document.body.append(host);
        await (host.querySelector('hmi-visually-hidden') as HmiVisuallyHidden)
            .updateComplete;
        const [a, b] = [...host.querySelectorAll('span')].map(
            (s) => s.getBoundingClientRect().left,
        );
        expect((b ?? 0) - (a ?? 0)).toBe(36);
    });

    /* An outside rule that changes the host's position, such as a parent's
       `> * { position: relative }`, leaves it a 1px box in its line. */
    it('stays a one-pixel box when an outside rule changes its position', async () => {
        for (const position of ['relative', 'static']) {
            const el = await fixture(
                html`<p style="width: 300px">Visible<hmi-visually-hidden
                        style="position: ${position}"
                        >a hidden phrase that would take room</hmi-visually-hidden
                    > text</p>`,
            );
            const { width, height } = el.getBoundingClientRect();
            expect([position, width, height]).toEqual([position, 1, 1]);
            document.body.replaceChildren();
        }
    });

    /* Focused content is seen: a skip link shows where it sits while it has
       focus, and hides again when focus leaves. */
    it('shows focused content where it sits', async () => {
        const el = await fixture(
            html`<p>Before<hmi-visually-hidden
                    ><a href="#main">Skip to content</a></hmi-visually-hidden
                > after</p>`,
        );
        const link = el.querySelector('a') as HTMLAnchorElement;
        link.focus();
        expect(getComputedStyle(el).clipPath).toBe('none');
        expect(getComputedStyle(el).position).toBe('static');
        const box = el.getBoundingClientRect();
        expect(box.width).toBe(link.getBoundingClientRect().width);
        expect(box.width).toBeGreaterThan(50);
        link.blur();
        expect(el.getBoundingClientRect().width).toBe(1);
    });

    /* Before the module defines it, base.css must hide it the same way, not
       with `visibility: hidden`, which takes the text out of the
       accessibility tree and leaves its width in the line. The element is
       defined here, so the rule is applied under a stand-in tag. */
    it('base.css hides it the same way before it is defined', () => {
        const rule = 'hmi-visually-hidden:not(:defined)';
        expect(baseCss).toContain(rule);
        const sheet = document.createElement('style');
        sheet.textContent = baseCss.replaceAll(rule, 'x-pending-hidden');
        document.head.append(sheet);
        const button = document.createElement('button');
        button.innerHTML = 'Go<x-pending-hidden>Search</x-pending-hidden>';
        document.body.append(button);
        const pending = button.querySelector('x-pending-hidden') as HTMLElement;
        const visibility = getComputedStyle(pending).visibility;
        const { width } = pending.getBoundingClientRect();
        sheet.remove();
        expect(visibility).toBe('visible');
        expect(width).toBe(1);
    });

    it('keeps its content in the document for assistive technology', async () => {
        const el = await fixture(
            html`<button><hmi-visually-hidden>Search</hmi-visually-hidden></button>`,
        );
        expect(el.textContent).toBe('Search');
        expect(el.hasAttribute('hidden')).toBe(false);
        expect(el.getAttribute('aria-hidden')).toBeNull();
    });

    it('lets the wrapper element keep its semantics', async () => {
        const el = await fixture(
            html`<h2><hmi-visually-hidden>Section title</hmi-visually-hidden></h2>`,
        );
        expect(el.closest('h2')?.textContent).toBe('Section title');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(VisuallyHidden, null, 'Search'),
            );
        });
        const el = mount.querySelector(
            'hmi-visually-hidden',
        ) as HmiVisuallyHidden;
        await el.updateComplete;
        expect(el.textContent).toBe('Search');
        expect(el.getBoundingClientRect().width).toBe(1);
    });
});
