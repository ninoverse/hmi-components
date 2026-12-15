// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import './chip.js';
import type { ChipSelectDetail, HmiChip } from './chip.js';
import { Chip } from './chip.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiChip> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiChip;
    await el.updateComplete;
    return el;
}

const part = (el: HmiChip, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-chip', () => {
    it('registers', () => {
        expect(customElements.get('hmi-chip')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-chip>Filter</hmi-chip>`);
        const { width, height } = (
            part(el, 'base') as Element
        ).getBoundingClientRect();
        expect(width).toBeGreaterThan(0);
        expect(height).toBe(30);
    });

    it('has defaults', async () => {
        const el = await fixture(html`<hmi-chip>Filter</hmi-chip>`);
        expect(el.selected).toBe(false);
        expect(el.selectable).toBe(false);
        expect(el.closable).toBe(false);
        expect(el.closeLabel).toBe('Remove');
    });

    it('reflects selected, selectable and closable', async () => {
        const el = await fixture(html`<hmi-chip>Filter</hmi-chip>`);
        el.selected = el.selectable = el.closable = true;
        await el.updateComplete;
        expect(el.hasAttribute('selected')).toBe(true);
        expect(el.hasAttribute('selectable')).toBe(true);
        expect(el.hasAttribute('closable')).toBe(true);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-chip selected selectable closable>Filter</hmi-chip>`,
        );
        expect([el.selected, el.selectable, el.closable]).toEqual([
            true,
            true,
            true,
        ]);
        el.removeAttribute('selected');
        el.removeAttribute('selectable');
        el.removeAttribute('closable');
        expect([el.selected, el.selectable, el.closable]).toEqual([
            false,
            false,
            false,
        ]);
    });

    it('dispatches hmi-select with detail, after the change', async () => {
        const el = await fixture(html`<hmi-chip selectable>Filter</hmi-chip>`);
        let event: CustomEvent | undefined;
        let during: boolean | undefined;
        document.addEventListener(
            'hmi-select',
            (e) => {
                event = e as CustomEvent;
                during = el.selected;
            },
            { once: true },
        );
        part(el, 'control')?.click();
        expect(event?.detail).toEqual({ selected: true });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        /* R2: the element changes first, so a listener reads the new state. */
        expect(during).toBe(true);
    });

    it('keeps the state a listener sets', async () => {
        const el = await fixture(html`<hmi-chip selectable>Filter</hmi-chip>`);
        el.addEventListener('hmi-select', () => {
            el.selected = false;
        });
        part(el, 'control')?.click();
        await el.updateComplete;
        expect(el.selected).toBe(false);
    });

    it('dispatches no event on a change from code', async () => {
        const el = await fixture(
            html`<hmi-chip selectable closable>Filter</hmi-chip>`,
        );
        let fired = 0;
        const count = () => {
            fired += 1;
        };
        document.addEventListener('hmi-select', count);
        document.addEventListener('hmi-dismiss', count);
        el.selected = true;
        el.hidden = true;
        await el.updateComplete;
        document.removeEventListener('hmi-select', count);
        document.removeEventListener('hmi-dismiss', count);
        expect(fired).toBe(0);
    });

    it('is a static span unless selectable', async () => {
        const el = await fixture(html`<hmi-chip>Filter</hmi-chip>`);
        expect(part(el, 'control')?.tagName).toBe('SPAN');
        expect(part(el, 'close')).toBeNull();
        let fired = 0;
        el.addEventListener('hmi-select', () => {
            fired += 1;
        });
        part(el, 'control')?.click();
        expect(fired).toBe(0);
    });

    it('toggles when selectable and reports the next state', async () => {
        const el = await fixture(html`<hmi-chip selectable>Filter</hmi-chip>`);
        const control = part(el, 'control') as HTMLElement;
        expect(control.tagName).toBe('BUTTON');
        expect(control.getAttribute('aria-pressed')).toBe('false');
        const details: ChipSelectDetail[] = [];
        el.addEventListener('hmi-select', (event) => {
            details.push((event as CustomEvent<ChipSelectDetail>).detail);
        });
        control.click();
        await el.updateComplete;
        expect(details).toEqual([{ selected: true }]);
        expect(el.selected).toBe(true);
        expect(control.getAttribute('aria-pressed')).toBe('true');
        control.click();
        await el.updateComplete;
        expect(details[1]).toEqual({ selected: false });
        expect(el.selected).toBe(false);
    });

    it('keeps its state when hmi-select is cancelled', async () => {
        const el = await fixture(html`<hmi-chip selectable>Filter</hmi-chip>`);
        el.addEventListener('hmi-select', (event) => event.preventDefault());
        part(el, 'control')?.click();
        await el.updateComplete;
        expect(el.selected).toBe(false);
        expect(el.hasAttribute('selected')).toBe(false);
    });

    it('names the remove button after the label', async () => {
        const el = await fixture(
            html`<hmi-chip closable close-label="Drop tag">Filter</hmi-chip>`,
        );
        const close = part(el, 'close') as HTMLElement;
        expect(close.tagName).toBe('BUTTON');
        /* "Drop tag Filter": a row of chips doesn't read "Remove" each time. */
        const ids = close.getAttribute('aria-labelledby')?.split(' ') ?? [];
        const named = ids.map((id) => el.shadowRoot?.getElementById(id));
        expect(named[0]?.textContent).toBe('Drop tag');
        expect(named[1]).toBe(part(el, 'label'));
        expect(
            (named[1]?.querySelector('slot') as HTMLSlotElement)
                .assignedNodes()
                .map((node) => node.textContent)
                .join(''),
        ).toBe('Filter');
        expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
            'true',
        );
    });

    it('hides itself on dismiss unless hmi-dismiss is cancelled', async () => {
        const el = await fixture(html`<hmi-chip closable>Filter</hmi-chip>`);
        let cancel = true;
        let fired = 0;
        el.addEventListener('hmi-dismiss', (event) => {
            fired += 1;
            expect((event as CustomEvent).detail).toEqual({});
            if (cancel) event.preventDefault();
        });
        part(el, 'close')?.click();
        expect(fired).toBe(1);
        expect(el.hidden).toBe(false);
        cancel = false;
        part(el, 'close')?.click();
        expect(fired).toBe(2);
        expect(el.hidden).toBe(true);
        expect(getComputedStyle(el).display).toBe('none');
    });

    it('does not nest the controls', async () => {
        const el = await fixture(
            html`<hmi-chip selectable closable>Filter</hmi-chip>`,
        );
        expect(el.shadowRoot?.querySelectorAll('button button')).toHaveLength(
            0,
        );
        expect(el.shadowRoot?.querySelectorAll('button')).toHaveLength(2);
    });

    it('slots the icon and sizes a slotted svg', async () => {
        const el = await fixture(
            html`<hmi-chip
                ><svg slot="icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
                >Filter</hmi-chip
            >`,
        );
        const slot = part(el, 'icon') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        const { width } = (
            el.querySelector('svg') as Element
        ).getBoundingClientRect();
        expect(width).toBe(14);
    });

    it('shows a check mark in place of its icon when selected', async () => {
        const el = await fixture(
            html`<hmi-chip selectable
                ><svg slot="icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
                >Filter</hmi-chip
            >`,
        );
        const icon = el.querySelector('svg') as SVGElement;
        expect(part(el, 'check')).toBeNull();
        expect(getComputedStyle(icon).display).not.toBe('none');
        el.selected = true;
        await el.updateComplete;
        const check = part(el, 'check') as Element;
        expect(check.getAttribute('aria-hidden')).toBe('true');
        expect(check.getBoundingClientRect().width).toBe(14);
        expect(getComputedStyle(icon).display).toBe('none');
    });

    it('keeps a long label on one line, and the remove button whole', async () => {
        const box = document.createElement('div');
        box.style.width = '180px';
        document.body.append(box);
        render(
            html`<hmi-chip selectable closable
                >A rather long filter label that wraps</hmi-chip
            >`,
            box,
        );
        const el = box.firstElementChild as HmiChip;
        await el.updateComplete;
        const label = part(el, 'label') as HTMLElement;
        expect(el.getBoundingClientRect().width).toBe(180);
        expect(label.getBoundingClientRect().height).toBe(14);
        expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
        expect(part(el, 'close')?.getBoundingClientRect().width).toBe(24);
    });

    it('pads the remove button by its logical sides', async () => {
        const el = await fixture(
            html`<hmi-chip
                closable
                dir="rtl"
                style="--space-1: 2px; --space-3: 6px"
                >مرشح</hmi-chip
            >`,
        );
        const close = getComputedStyle(part(el, 'close') as HTMLElement);
        /* The outer edge, on the left in right-to-left text, keeps 6px. */
        expect(close.paddingLeft).toBe('6px');
        expect(close.paddingRight).toBe('2px');
    });

    it('keeps the focus ring and the selected edge in forced colors', async () => {
        const el = await fixture(
            html`<hmi-chip selectable selected style="--focus-ring: blue"
                >Filter</hmi-chip
            >`,
        );
        const probe = document.createElement('span');
        probe.style.color = 'Highlight';
        document.body.append(probe);
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            const control = part(el, 'control') as HTMLElement;
            control.focus();
            expect(control.matches(':focus-visible')).toBe(true);
            /* Forced colors drop box-shadow: the ring is an outline, round
               the whole pill. */
            expect(
                getComputedStyle(part(el, 'base') as HTMLElement).outlineStyle,
            ).toBe('solid');
            expect(
                getComputedStyle(part(el, 'base') as HTMLElement)
                    .borderTopColor,
            ).toBe(getComputedStyle(probe).color);
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('rings the whole pill for its action, and the cross alone for remove', async () => {
        const el = await fixture(
            html`<hmi-chip
                selectable
                closable
                style="--corner-full: 9999px; --focus-ring: blue"
                >Filter</hmi-chip
            >`,
        );
        const base = part(el, 'base') as HTMLElement;
        const control = part(el, 'control') as HTMLElement;
        const close = part(el, 'close') as HTMLElement;
        const cross = close.querySelector('svg') as SVGElement;
        control.focus();
        expect(control.matches(':focus-visible')).toBe(true);
        /* Outside the pill, so it has the pill's shape, not a box cut by it. */
        expect(getComputedStyle(control).outlineStyle).toBe('none');
        expect(getComputedStyle(base).outlineStyle).toBe('solid');
        expect(
            Number.parseFloat(getComputedStyle(base).outlineOffset),
        ).toBeGreaterThan(0);
        close.focus();
        expect(getComputedStyle(base).outlineStyle).toBe('none');
        expect(getComputedStyle(close).outlineStyle).toBe('none');
        expect(getComputedStyle(cross).outlineStyle).toBe('solid');
        expect(getComputedStyle(cross).borderTopLeftRadius).toBe('9999px');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const selects: boolean[] = [];
        let closed = 0;
        await act(async () => {
            createRoot(mount).render(
                createElement(
                    Chip,
                    {
                        selectable: true,
                        closable: true,
                        onSelect: (event) => {
                            selects.push(event.detail.selected);
                        },
                        onDismiss: () => {
                            closed += 1;
                        },
                    },
                    'Filter',
                ),
            );
        });
        const el = mount.querySelector('hmi-chip') as HmiChip;
        await el.updateComplete;
        expect(el.selectable).toBe(true);
        expect(el.closable).toBe(true);
        part(el, 'control')?.click();
        part(el, 'close')?.click();
        expect(selects).toEqual([true]);
        expect(closed).toBe(1);
    });
});
