import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './legend.js';
import type { HmiLegend, LegendItem } from './legend.js';
import { Legend } from './legend.react.js';

const ITEMS: LegendItem[] = [
    { label: 'Revenue', color: 'rgb(255, 0, 0)' },
    { label: 'Costs', color: 'rgb(0, 128, 0)' },
    { label: 'Forecast', color: 'rgb(0, 0, 255)', inactive: true },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-legend') as HmiLegend;
    await el.updateComplete;
    return el;
}

const all = (el: HmiLegend, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-legend', () => {
    it('registers', () => {
        expect(customElements.get('hmi-legend')).toBeDefined();
    });

    it('renders a list with an entry per item', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        expect(el.shadowRoot?.querySelector('ul')).not.toBeNull();
        expect(all(el, 'item')).toHaveLength(3);
        expect(all(el, 'label').map((l) => l.textContent?.trim())).toEqual([
            'Revenue',
            'Costs',
            'Forecast',
        ]);
    });

    it('takes items as a property only: an items attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-legend items='[{"label":"A","color":"red"}]'></hmi-legend>`,
        );
        expect(all(el, 'item')).toHaveLength(0);
    });

    it('paints each swatch in its colour', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        const swatches = all(el, 'swatch');
        expect(getComputedStyle(swatches[0] as Element).backgroundColor).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(swatches[1] as Element).backgroundColor).toBe(
            'rgb(0, 128, 0)',
        );
    });

    it('resolves a token colour', async () => {
        const el = await fixture(
            html`<hmi-legend
                style="--primary: rgb(1, 2, 3)"
                .items=${[{ label: 'A', color: 'var(--primary)' }]}
            ></hmi-legend>`,
        );
        expect(
            getComputedStyle(all(el, 'swatch')[0] as Element).backgroundColor,
        ).toBe('rgb(1, 2, 3)');
    });

    it('draws an inactive swatch hollow, with a ring in its colour', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        const swatches = all(el, 'swatch');
        expect(swatches[0]?.hasAttribute('data-inactive')).toBe(false);
        expect(swatches[2]?.hasAttribute('data-inactive')).toBe(true);
        const style = getComputedStyle(swatches[2] as Element);
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        expect(style.boxShadow).toContain('rgb(0, 0, 255)');
    });

    it('slots a rich label by position, with the text as fallback', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}><b slot="label-1">Spend</b></hmi-legend>`,
        );
        const slot = (n: number) =>
            el.shadowRoot?.querySelector<HTMLSlotElement>(
                `slot[name="label-${n}"]`,
            ) as HTMLSlotElement;
        expect(slot(1).assignedElements()[0]?.textContent).toBe('Spend');
        expect(slot(0).assignedElements()).toHaveLength(0);
        expect(slot(0).textContent?.trim()).toBe('Revenue');
    });

    it('defaults to center and aligns the row', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        const base = all(el, 'base')[0] as HTMLElement;
        expect(el.align).toBe('center');
        expect(el.getAttribute('align')).toBe('center');
        expect(getComputedStyle(base).justifyContent).toBe('center');
        /* Where the items land, not the keyword: Chromium 158 reports
           `flex-start` as `flow-start`, with the same layout. */
        const row = all(el, 'item');
        const edges = () => ({
            start:
                (row[0] as HTMLElement).getBoundingClientRect().left -
                base.getBoundingClientRect().left,
            end:
                base.getBoundingClientRect().right -
                (row.at(-1) as HTMLElement).getBoundingClientRect().right,
        });
        expect(edges().start).toBeGreaterThan(0);
        expect(edges().start).toBeCloseTo(edges().end, 0);
        el.align = 'start';
        await el.updateComplete;
        expect(edges().start).toBe(0);
        expect(edges().end).toBeGreaterThan(0);
        el.align = 'end';
        await el.updateComplete;
        expect(edges().end).toBe(0);
        expect(edges().start).toBeGreaterThan(0);
    });

    it('is a plain list without toggleable', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        expect(all(el, 'toggle')).toHaveLength(0);
        expect(el.shadowRoot?.querySelector('button')).toBeNull();
    });

    it('makes each entry a button that hides and shows it with toggleable', async () => {
        const el = await fixture(
            html`<hmi-legend toggleable .items=${ITEMS}></hmi-legend>`,
        );
        const toggles = () => all(el, 'toggle');
        expect(toggles().map((t) => t.getAttribute('aria-pressed'))).toEqual([
            'true',
            'true',
            'false',
        ]);
        expect(toggles().map((t) => t.textContent?.trim())).toEqual([
            'Revenue',
            'Costs',
            'Forecast',
        ]);
        const changes: unknown[] = [];
        el.addEventListener('hmi-change', (e) =>
            changes.push((e as CustomEvent).detail),
        );
        toggles()[2]?.click();
        await el.updateComplete;
        expect(changes).toEqual([{ index: 2, inactive: false }]);
        expect(el.items[2]?.inactive).toBe(false);
        expect(toggles()[2]?.getAttribute('aria-pressed')).toBe('true');
        // The caller's array is not changed: the legend sets a new one.
        expect(ITEMS[2]?.inactive).toBe(true);
    });
});

describe('Legend (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(createElement(Legend, { items: ITEMS, align: 'end' }));
        });
        const el = host.querySelector('hmi-legend') as HmiLegend;
        await el.updateComplete;
        expect(all(el, 'item')).toHaveLength(3);
        expect(el.getAttribute('align')).toBe('end');
        await act(async () => root.unmount());
    });

    it('calls onChange when an entry is pressed', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const changes: unknown[] = [];
        await act(async () => {
            root.render(
                createElement(Legend, {
                    items: ITEMS,
                    toggleable: true,
                    onChange: (e: CustomEvent) => changes.push(e.detail),
                }),
            );
        });
        const el = host.querySelector('hmi-legend') as HmiLegend;
        await el.updateComplete;
        all(el, 'toggle')[0]?.click();
        expect(changes).toEqual([{ index: 0, inactive: true }]);
        await act(async () => root.unmount());
    });
});
