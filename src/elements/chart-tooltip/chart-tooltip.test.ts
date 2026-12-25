// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import './chart-tooltip.js';
import type { ChartTooltipItem, HmiChartTooltip } from './chart-tooltip.js';
import { ChartTooltip } from './chart-tooltip.react.js';

const ITEMS: ChartTooltipItem[] = [
    { label: 'Revenue', value: '$48.2k', color: 'rgb(255, 0, 0)' },
    { label: 'Costs', value: '$31.7k' },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-chart-tooltip') as HmiChartTooltip;
    await el.updateComplete;
    return el;
}

const settle = () => new Promise((r) => setTimeout(r));

const all = (el: HmiChartTooltip, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );

const slotOf = (el: HmiChartTooltip, name: string) =>
    el.shadowRoot?.querySelector<HTMLSlotElement>(
        `slot[name="${name}"]`,
    ) as HTMLSlotElement;

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-chart-tooltip', () => {
    it('registers', () => {
        expect(customElements.get('hmi-chart-tooltip')).toBeDefined();
    });

    it('is a panel-like tooltip with the liquid filter in its own root', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        const card = all(el, 'base')[0] as HTMLElement;
        expect(card.getAttribute('part')).toBe('base panel');
        expect(card.getAttribute('role')).toBe('tooltip');
        expect(el.shadowRoot?.querySelector('#liquid-glass')).not.toBeNull();
    });

    it('renders a row per item with its label and value', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        expect(all(el, 'row')).toHaveLength(2);
        expect(all(el, 'label').map((n) => n.textContent?.trim())).toEqual([
            'Revenue',
            'Costs',
        ]);
        expect(all(el, 'value').map((n) => n.textContent?.trim())).toEqual([
            '$48.2k',
            '$31.7k',
        ]);
    });

    it('takes items as a property only: an items attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip items='[{"label":"A","value":"1"}]'></hmi-chart-tooltip>`,
        );
        expect(all(el, 'row')).toHaveLength(0);
    });

    it('draws a swatch only for a row with a colour', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        const rows = all(el, 'row');
        expect(rows[0]?.querySelector('[part~="swatch"]')).not.toBeNull();
        expect(rows[1]?.querySelector('[part~="swatch"]')).toBeNull();
        expect(
            getComputedStyle(all(el, 'swatch')[0] as Element).backgroundColor,
        ).toBe('rgb(255, 0, 0)');
    });

    it('shows the heading, and hides it when there is none', async () => {
        const withHeading = await fixture(
            html`<hmi-chart-tooltip heading="Jan 2026" .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        const heading = all(withHeading, 'heading')[0] as HTMLElement;
        expect(heading.hidden).toBe(false);
        expect(heading.textContent?.trim()).toBe('Jan 2026');
        const bare = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        await settle();
        expect(all(bare, 'heading')[0]?.hidden).toBe(true);
    });

    it('shows a slotted heading even without heading text', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}
                ><b slot="heading">Q1</b></hmi-chart-tooltip
            >`,
        );
        await settle();
        expect(all(el, 'heading')[0]?.hidden).toBe(false);
        expect(slotOf(el, 'heading').assignedElements()[0]?.textContent).toBe(
            'Q1',
        );
    });

    it('slots a rich label and value by position, with the text as fallback', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}>
                <i slot="label-1">Spend</i>
                <b slot="value-0">48k</b>
            </hmi-chart-tooltip>`,
        );
        expect(slotOf(el, 'label-1').assignedElements()[0]?.textContent).toBe(
            'Spend',
        );
        expect(slotOf(el, 'value-0').assignedElements()[0]?.textContent).toBe(
            '48k',
        );
        expect(slotOf(el, 'label-0').textContent?.trim()).toBe('Revenue');
    });

    it('ignores the pointer, so it never covers what it points at', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        expect(getComputedStyle(el).pointerEvents).toBe('none');
    });

    it('paints from the panel tokens, with an edge forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip
                style="--panel-bg: rgb(10, 20, 30); --panel-border: rgb(40, 50, 60)"
                .items=${ITEMS}
            ></hmi-chart-tooltip>`,
        );
        const card = getComputedStyle(all(el, 'base')[0] as Element);
        expect(card.backgroundColor).toBe('rgb(10, 20, 30)');
        expect(card.borderTopStyle).toBe('solid');
        expect(card.borderTopWidth).toBe('1px');
        expect(card.borderTopColor).toBe('rgb(40, 50, 60)');
    });

    it('gives rich content the page’s colours, not those of an ink card around it', async () => {
        const el = await fixture(
            html`<div style="--on-panel: rgb(1, 2, 3)">
                <hmi-chart-tooltip .items=${ITEMS}
                    ><span
                        slot="value-0"
                        style="color: var(--on-panel, rgb(9, 9, 9))"
                        >48k</span
                    ></hmi-chart-tooltip
                >
            </div>`,
        );
        const rich = el.querySelector('span') as HTMLElement;
        expect(getComputedStyle(rich).color).toBe('rgb(9, 9, 9)');
    });

    it('keeps each key in its colour, outlined, in forced colors', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip .items=${ITEMS}></hmi-chart-tooltip>`,
        );
        const probe = document.createElement('span');
        probe.style.color = 'CanvasText';
        document.body.append(probe);
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            const key = all(el, 'swatch')[0] as HTMLElement;
            expect(getComputedStyle(key).backgroundColor).toBe(
                'rgb(255, 0, 0)',
            );
            expect(getComputedStyle(key).outlineStyle).toBe('solid');
            expect(getComputedStyle(key).outlineColor).toBe(
                getComputedStyle(probe).color,
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('wraps a long label beside its key and keeps the value inside the card', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip
                style="max-width: 320px; width: max-content"
                .items=${[
                    {
                        label: 'Revenue from enterprise subscriptions in Europe and Africa',
                        value: '$1,248,200',
                        color: 'rgb(255, 0, 0)',
                    },
                ]}
            ></hmi-chart-tooltip>`,
        );
        const card = (all(el, 'base')[0] as Element).getBoundingClientRect();
        const label = (all(el, 'label')[0] as Element).getBoundingClientRect();
        const value = (all(el, 'value')[0] as Element).getBoundingClientRect();
        const key = (all(el, 'swatch')[0] as Element).getBoundingClientRect();
        // The value is one line: it gives a line's height.
        const line = value.height;
        expect(value.right).toBeLessThanOrEqual(card.right);
        expect(label.right).toBeLessThanOrEqual(value.left);
        expect(label.height).toBeGreaterThan(line * 1.5);
        // The key sits on the label's first line.
        expect(
            Math.abs(key.top + key.height / 2 - (label.top + line / 2)),
        ).toBeLessThanOrEqual(1);
    });

    it('writes values in the body font, with digits of one width, and the heading at full strength', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip
                heading="Jan"
                style="--font-default: serif; --font-display: monospace"
                .items=${ITEMS}
            ></hmi-chart-tooltip>`,
        );
        const value = getComputedStyle(all(el, 'value')[0] as Element);
        expect(value.fontFamily).toBe('serif');
        expect(value.fontVariantNumeric).toBe('tabular-nums');
        const heading = getComputedStyle(all(el, 'heading')[0] as Element);
        expect(heading.opacity).toBe('1');
        expect(heading.fontSize).toBe(value.fontSize);
    });

    it('draws the key in its marker’s shape', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip
                .items=${[
                    { label: 'A', value: '1', color: 'red' },
                    { label: 'B', value: '2', color: 'red', marker: 'line' },
                    { label: 'C', value: '3', color: 'red', marker: 'circle' },
                ]}
            ></hmi-chart-tooltip>`,
        );
        const [square, line, circle] = all(el, 'swatch') as [
            HTMLElement,
            HTMLElement,
            HTMLElement,
        ];
        const size = (n: Element) => {
            const r = n.getBoundingClientRect();
            return [r.width, r.height];
        };
        expect(square.dataset.marker).toBe('square');
        expect(size(square)).toEqual([10, 10]);
        expect(size(line)).toEqual([16, 3]);
        expect(getComputedStyle(circle).borderTopLeftRadius).toBe('50%');
    });

    it('draws a line key in its dash pattern, and the current row in bold', async () => {
        const el = await fixture(
            html`<hmi-chart-tooltip
                .items=${[
                    {
                        label: 'A',
                        value: '1',
                        color: 'red',
                        marker: 'line',
                        dash: 'dashed',
                        current: true,
                    },
                    { label: 'B', value: '2', color: 'red', marker: 'line' },
                ]}
            ></hmi-chart-tooltip>`,
        );
        const [dashed, solid] = all(el, 'swatch') as [HTMLElement, HTMLElement];
        expect(dashed.dataset.dash).toBe('dashed');
        expect(getComputedStyle(dashed).backgroundImage).toContain('gradient');
        expect(getComputedStyle(solid).backgroundImage).toBe('none');
        const [current, other] = all(el, 'label');
        expect(getComputedStyle(current as Element).fontWeight).toBe('700');
        expect(getComputedStyle(other as Element).fontWeight).not.toBe('700');
    });

    it('draws nothing with no heading and no rows', async () => {
        const empty = await fixture(
            html`<hmi-chart-tooltip></hmi-chart-tooltip>`,
        );
        await settle();
        expect(
            (all(empty, 'base')[0] as Element).getBoundingClientRect().width,
        ).toBe(0);
        const headed = await fixture(
            html`<hmi-chart-tooltip><b slot="heading">Q1</b></hmi-chart-tooltip>`,
        );
        await settle();
        expect(
            (all(headed, 'base')[0] as Element).getBoundingClientRect().width,
        ).toBeGreaterThan(0);
    });
});

describe('ChartTooltip (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(ChartTooltip, {
                    heading: 'Jan 2026',
                    items: ITEMS,
                }),
            );
        });
        const el = host.querySelector('hmi-chart-tooltip') as HmiChartTooltip;
        await el.updateComplete;
        expect(el.heading).toBe('Jan 2026');
        expect(all(el, 'row')).toHaveLength(2);
        await act(async () => root.unmount());
    });
});
