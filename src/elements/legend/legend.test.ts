// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, commands, userEvent } from 'vitest/browser';
import './legend.js';
import type { HmiLegend, LegendItem } from './legend.js';
import { Legend } from './legend.react.js';

/** A node of the accessibility tree Chromium builds, as vitest.config.ts's `accessibilityTree` returns it. */
interface AxNode {
    role: string;
    name: string;
    children: AxNode[];
}

/* vitest.config.ts's `accessibilityTree`, typed here: sized-chart.test.ts
   declares it on `BrowserCommands` with a type of its own. */
const accessibilityTree = (selector: string) =>
    (
        commands as unknown as {
            accessibilityTree: (selector: string) => Promise<AxNode[]>;
        }
    ).accessibilityTree(selector);

const everyNode = (nodes: readonly AxNode[]): AxNode[] =>
    nodes.flatMap((n) => [n, ...everyNode(n.children)]);

/** What a node's text reads out: the names of the text under it, joined. */
const spoken = (node: AxNode): string =>
    everyNode(node.children)
        .filter((n) => n.role === 'StaticText')
        .map((n) => n.name)
        .join('');

const LONG: LegendItem[] = [
    { label: 'Revenue from subscriptions in Europe', color: 'rgb(255, 0, 0)' },
    { label: 'Costs', color: 'rgb(0, 128, 0)' },
];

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
        // An inactive entry's name ends with words only a screen reader reads.
        expect(all(el, 'label').map((l) => l.textContent?.trim())).toEqual([
            'Revenue',
            'Costs',
            'Forecast, hidden',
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

    it('draws an inactive swatch as a ring in its full colour', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        const swatches = all(el, 'swatch');
        expect(swatches[0]?.hasAttribute('data-inactive')).toBe(false);
        expect(swatches[2]?.hasAttribute('data-inactive')).toBe(true);
        const style = getComputedStyle(swatches[2] as Element);
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        /* A border, which forced colours keep, at full strength: a faded
           ring falls under 3:1 against most backgrounds. */
        expect(style.borderTopColor).toBe('rgb(0, 0, 255)');
        expect(style.borderTopWidth).toBe('2px');
        expect(style.opacity).toBe('1');
    });

    it('crosses out an inactive name, and says it to a screen reader without toggleable', async () => {
        const el = await fixture(
            html`<hmi-legend id="legend" .items=${ITEMS}></hmi-legend>`,
        );
        const labels = all(el, 'label');
        expect(getComputedStyle(labels[2] as Element).textDecorationLine).toBe(
            'line-through',
        );
        expect(getComputedStyle(labels[0] as Element).textDecorationLine).toBe(
            'none',
        );
        const names = async () =>
            everyNode(await accessibilityTree('#legend'))
                .filter((n) => n.role === 'listitem')
                .map(spoken);
        expect(await names()).toEqual(['Revenue', 'Costs', 'Forecast, hidden']);
        el.hiddenText = 'nascosta';
        await el.updateComplete;
        expect(await names()).toEqual([
            'Revenue',
            'Costs',
            'Forecast, nascosta',
        ]);
        // A toggle's pressed state says it instead.
        el.toggleable = true;
        await el.updateComplete;
        expect(all(el, 'toggle')[2]?.textContent?.trim()).toBe('Forecast');
        expect(
            getComputedStyle(all(el, 'label')[2] as Element).textDecorationLine,
        ).toBe('line-through');
    });

    it('names the list Legend, or by its label', async () => {
        const el = await fixture(
            html`<hmi-legend id="legend" .items=${ITEMS}></hmi-legend>`,
        );
        const list = async () =>
            everyNode(await accessibilityTree('#legend')).find(
                (n) => n.role === 'list',
            );
        expect((await list())?.name).toBe('Legend');
        el.label = 'Series';
        await el.updateComplete;
        expect((await list())?.name).toBe('Series');
        expect(el.getAttribute('label')).toBeNull();
    });

    it('draws a line key in its dash pattern', async () => {
        const el = await fixture(
            html`<hmi-legend
                .items=${[
                    { label: 'A', color: 'red', marker: 'line' },
                    {
                        label: 'B',
                        color: 'red',
                        marker: 'line',
                        dash: 'dashed',
                    },
                    {
                        label: 'C',
                        color: 'red',
                        marker: 'line',
                        dash: 'dotted',
                    },
                    {
                        label: 'D',
                        color: 'red',
                        marker: 'line',
                        dash: 'dash-dot',
                    },
                ]}
            ></hmi-legend>`,
        );
        const keys = all(el, 'swatch');
        expect(keys.map((k) => k.dataset.dash)).toEqual([
            'solid',
            'dashed',
            'dotted',
            'dash-dot',
        ]);
        const images = keys.map((k) => getComputedStyle(k).backgroundImage);
        expect(images[0]).toBe('none');
        for (const image of images.slice(1))
            expect(image).toContain('gradient');
        expect(new Set(images.slice(1)).size).toBe(3);
    });

    it('draws a dot key in its point shape, filled, or outlined when inactive', async () => {
        const el = await fixture(
            html`<hmi-legend
                .items=${[
                    { label: 'A', color: 'rgb(255, 0, 0)', marker: 'circle' },
                    {
                        label: 'B',
                        color: 'rgb(255, 0, 0)',
                        marker: 'circle',
                        shape: 'triangle',
                    },
                    {
                        label: 'C',
                        color: 'rgb(255, 0, 0)',
                        marker: 'circle',
                        shape: 'star',
                        inactive: true,
                    },
                    { label: 'D', color: 'red', shape: 'star' },
                ]}
            ></hmi-legend>`,
        );
        const keys = all(el, 'swatch');
        expect(keys.map((k) => k.dataset.shape)).toEqual([
            undefined,
            'triangle',
            'star',
            undefined,
        ]);
        // A plain dot is the key's own box; a shape is drawn in it.
        expect(keys[0]?.querySelector('svg')).toBeNull();
        expect(keys[3]?.querySelector('svg')).toBeNull();
        const triangle = keys[1]?.querySelector('path') as SVGPathElement;
        expect(getComputedStyle(keys[1] as Element).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
        expect(getComputedStyle(triangle).fill).toBe('rgb(255, 0, 0)');
        const star = keys[2]?.querySelector('path') as SVGPathElement;
        expect(getComputedStyle(star).fill).toBe('none');
        expect(getComputedStyle(star).stroke).toBe('rgb(255, 0, 0)');
    });

    it('draws each key in the shape of its marker', async () => {
        const el = await fixture(
            html`<hmi-legend
                .items=${[
                    { label: 'A', color: 'red' },
                    { label: 'B', color: 'red', marker: 'line' },
                    { label: 'C', color: 'red', marker: 'circle' },
                    {
                        label: 'D',
                        color: 'red',
                        marker: 'line',
                        inactive: true,
                    },
                ]}
            ></hmi-legend>`,
        );
        const [square, line, circle, off] = all(el, 'swatch') as [
            HTMLElement,
            HTMLElement,
            HTMLElement,
            HTMLElement,
        ];
        const size = (s: HTMLElement) => {
            const r = s.getBoundingClientRect();
            return [r.width, r.height];
        };
        expect(square.dataset.marker).toBe('square');
        expect(size(square)).toEqual([12, 12]);
        expect(size(line)).toEqual([16, 3]);
        expect(size(circle)).toEqual([12, 12]);
        expect(getComputedStyle(circle).borderTopLeftRadius).toBe('50%');
        expect(size(off)).toEqual([16, 3]);
        expect(getComputedStyle(off).borderTopWidth).toBe('1px');
    });

    it('keeps each key in its colour, outlined, in forced colors', async () => {
        const el = await fixture(
            html`<hmi-legend .items=${ITEMS}></hmi-legend>`,
        );
        const probe = document.createElement('span');
        probe.style.color = 'CanvasText';
        document.body.append(probe);
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            const [filled, , hollow] = all(el, 'swatch') as [
                HTMLElement,
                HTMLElement,
                HTMLElement,
            ];
            expect(getComputedStyle(filled).backgroundColor).toBe(
                'rgb(255, 0, 0)',
            );
            expect(getComputedStyle(filled).outlineStyle).toBe('solid');
            expect(getComputedStyle(filled).outlineColor).toBe(
                getComputedStyle(probe).color,
            );
            expect(getComputedStyle(hollow).borderTopColor).toBe(
                'rgb(0, 0, 255)',
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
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

    /* A browser maps an `align` attribute to `text-align`, and a button
       centres its text: a wrapped label reads from its start either way. */
    it('keeps a wrapped label at its start, whatever align says', async () => {
        for (const toggleable of [false, true]) {
            const el = await fixture(
                html`<div style="width: 160px">
                    <hmi-legend ?toggleable=${toggleable} .items=${LONG}></hmi-legend>
                </div>`,
            );
            for (const align of ['start', 'center', 'end'] as const) {
                el.align = align;
                await el.updateComplete;
                const label = all(el, 'label')[0] as HTMLElement;
                expect(label.getClientRects().length > 0).toBe(true);
                expect(getComputedStyle(label).textAlign, align).toBe('start');
            }
        }
    });

    it("lets a label inherit its parent's text-align", async () => {
        const el = await fixture(
            html`<div style="text-align: right">
                <hmi-legend align="center" .items=${ITEMS}></hmi-legend>
            </div>`,
        );
        expect(getComputedStyle(el).textAlign).toBe('right');
    });

    it('sits the key on the first line of a wrapped label', async () => {
        for (const toggleable of [false, true]) {
            const el = await fixture(
                html`<div style="width: 160px">
                    <hmi-legend ?toggleable=${toggleable} .items=${LONG}></hmi-legend>
                </div>`,
            );
            const label = all(el, 'label')[0] as HTMLElement;
            const swatch = all(el, 'swatch')[0] as HTMLElement;
            // One line: the height of a label that doesn't wrap.
            const line = (
                all(el, 'label')[1] as HTMLElement
            ).getBoundingClientRect().height;
            const box = label.getBoundingClientRect();
            expect(box.height).toBeGreaterThan(line * 1.5);
            const s = swatch.getBoundingClientRect();
            expect(s.top + s.height / 2).toBeCloseTo(box.top + line / 2, 0);
            // Beside the label, not left behind by it.
            expect(box.left - s.right).toBeLessThanOrEqual(12);
        }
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

    it('is one Tab stop, moved along by the arrow keys', async () => {
        const el = await fixture(
            html`<button id="before">Before</button
                ><hmi-legend toggleable .items=${ITEMS}></hmi-legend>`,
        );
        const toggles = () => all(el, 'toggle');
        const focused = () =>
            toggles().indexOf(el.shadowRoot?.activeElement as HTMLElement);
        expect(toggles().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
        (document.getElementById('before') as HTMLElement).focus();
        await userEvent.keyboard('{Tab}');
        expect(focused()).toBe(0);
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe(1);
        await el.updateComplete;
        expect(toggles().map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
        await userEvent.keyboard('{ArrowDown}{ArrowDown}');
        expect(focused()).toBe(0);
        await userEvent.keyboard('{ArrowLeft}');
        expect(focused()).toBe(2);
        await userEvent.keyboard('{Home}');
        expect(focused()).toBe(0);
        await userEvent.keyboard('{End}{ArrowUp}');
        expect(focused()).toBe(1);
        await userEvent.keyboard(' ');
        await el.updateComplete;
        expect(el.items[1]?.inactive).toBe(true);
        expect(focused()).toBe(1);
        // Tab leaves the legend from the entry it is on.
        await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
        expect(document.activeElement?.id).toBe('before');
        await userEvent.keyboard('{Tab}');
        expect(focused()).toBe(1);
    });

    it('follows the text direction with the arrow keys', async () => {
        const el = await fixture(
            html`<hmi-legend dir="rtl" toggleable .items=${ITEMS}></hmi-legend>`,
        );
        const toggles = all(el, 'toggle');
        (toggles[0] as HTMLElement).focus();
        await userEvent.keyboard('{ArrowLeft}');
        expect(el.shadowRoot?.activeElement).toBe(toggles[1]);
        await userEvent.keyboard('{ArrowRight}{ArrowRight}');
        expect(el.shadowRoot?.activeElement).toBe(toggles[2]);
    });

    it('takes the Tab stop to the entry pressed with the pointer', async () => {
        const el = await fixture(
            html`<hmi-legend toggleable .items=${ITEMS}></hmi-legend>`,
        );
        await userEvent.click(all(el, 'toggle')[2] as HTMLElement);
        await el.updateComplete;
        expect(all(el, 'toggle').map((t) => t.tabIndex)).toEqual([-1, -1, 0]);
    });

    it('tints a toggle under the pointer', async () => {
        const el = await fixture(
            html`<hmi-legend
                style="--state-hover-opacity: 0.08"
                toggleable
                .items=${ITEMS}
            ></hmi-legend>`,
        );
        const toggle = all(el, 'toggle')[0] as HTMLElement;
        expect(getComputedStyle(toggle).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
        await userEvent.hover(toggle);
        expect(getComputedStyle(toggle).backgroundColor).not.toBe(
            'rgba(0, 0, 0, 0)',
        );
        await userEvent.unhover(toggle);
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
