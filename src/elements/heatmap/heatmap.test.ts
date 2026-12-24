import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './heatmap.js';
import type { HeatmapSeries, HmiHeatmap } from './heatmap.js';
import { Heatmap } from './heatmap.react.js';

/** Unnamed rows: no room is left for their labels. */
const rows = (data: (number | null)[][]): HeatmapSeries[] =>
    data.map((row) => ({ label: '', data: row }));

const DATA = rows([
    [0, 50, 100],
    [25, 75, 100],
]);

async function fixture(template: ReturnType<typeof html>, width = 300) {
    const host = document.createElement('div');
    // The width it fills: wide enough for cells of their full size.
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-heatmap') as HmiHeatmap;
    await el.updateComplete;
    // Two frames: the `ResizeObserver` reports, then the chart draws again.
    await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    await el.updateComplete;
    return el;
}

const all = (el: HmiHeatmap, name: string) =>
    Array.from(el.shadowRoot?.querySelectorAll(`[part~="${name}"]`) ?? []);

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-heatmap', () => {
    it('registers', () => {
        expect(customElements.get('hmi-heatmap')).toBeDefined();
    });

    it('renders nothing without series, or with only empty rows', async () => {
        const none = await fixture(html`<hmi-heatmap></hmi-heatmap>`);
        expect(none.shadowRoot?.querySelector('svg')).toBeNull();
        const empty = await fixture(
            html`<hmi-heatmap .series=${rows([[], []])}></hmi-heatmap>`,
        );
        expect(empty.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('takes series and labels as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-heatmap series='[{"label":"a","data":[1,2]}]' labels='["a","b"]'></hmi-heatmap>`,
        );
        expect(el.shadowRoot?.querySelector('svg')).toBeNull();
    });

    it('draws a named image as wide as its box, as tall as its cells', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Heatmap, 2 rows, 3 columns',
        );
        // 2 rows of 40 with a gap of 4, and no labels.
        expect(svg.getAttribute('viewBox')).toBe('0 0 300 84');
        expect(el.getBoundingClientRect().height).toBe(84);
    });

    it('names the image from label', async () => {
        const el = await fixture(
            html`<hmi-heatmap label="Weekly activity" .series=${DATA}></hmi-heatmap>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe('Weekly activity');
    });

    it('draws a cell per value, on a grid', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        const cells = all(el, 'cell');
        expect(cells).toHaveLength(6);
        expect(num(cells[0], 'x')).toBe(0);
        expect(num(cells[1], 'x')).toBe(44);
        expect(num(cells[2], 'x')).toBe(88);
        expect(num(cells[3], 'y')).toBe(44);
        expect(num(cells[0], 'width')).toBe(40);
        expect(num(cells[0], 'height')).toBe(40);
        expect(cells[0]?.getAttribute('rx')).toBe('4');
    });

    it('takes the cell size and the gap', async () => {
        const el = await fixture(
            html`<hmi-heatmap cell-size="20" gap="2" .series=${DATA}></hmi-heatmap>`,
        );
        const cells = all(el, 'cell');
        expect(num(cells[1], 'x')).toBe(22);
        expect(num(cells[0], 'width')).toBe(20);
        expect(all(el, 'base')[0]?.getAttribute('viewBox')).toBe('0 0 300 42');
    });

    it('maps each value to the cell colour at an opacity from 0.12 to 1', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        const opacity = all(el, 'cell').map((c) => num(c, 'fill-opacity'));
        // 0..100: the lowest value is faint, the highest solid.
        expect(opacity[0]).toBeCloseTo(0.12, 5);
        expect(opacity[1]).toBeCloseTo(0.12 + 0.88 * 0.5, 5);
        expect(opacity[2]).toBeCloseTo(1, 5);
    });

    it('takes the scale from min and max', async () => {
        const el = await fixture(
            html`<hmi-heatmap min="0" max="200" .series=${DATA}></hmi-heatmap>`,
        );
        expect(num(all(el, 'cell')[2], 'fill-opacity')).toBeCloseTo(
            0.12 + 0.88 * 0.5,
            5,
        );
    });

    it('fills the cells from color, defaulting to the primary token', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                style="--primary: rgb(1, 2, 3)"
                .series=${DATA}
            ></hmi-heatmap>`,
        );
        expect(getComputedStyle(all(el, 'cell')[0] as Element).fill).toBe(
            'rgb(1, 2, 3)',
        );
        const red = await fixture(
            html`<hmi-heatmap color="rgb(255, 0, 0)" .series=${DATA}></hmi-heatmap>`,
        );
        expect(getComputedStyle(all(red, 'cell')[0] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
    });

    it('labels the rows on the left and the columns below, making room for both', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                .series=${DATA.map((row, i) => ({ ...row, label: `r${i + 1}` }))}
                .labels=${['a', 'b', 'c']}
            ></hmi-heatmap>`,
        );
        const labels = all(el, 'axis-label');
        expect(labels.map((l) => l.textContent?.trim())).toEqual([
            'r1',
            'r2',
            'a',
            'b',
            'c',
        ]);
        // A 64px gutter on the left, 24px of room below: 84 + 24 high.
        expect(all(el, 'base')[0]?.getAttribute('viewBox')).toBe('0 0 300 108');
        // Row labels end 8px before the cells, centred on the row.
        expect(num(labels[0], 'x')).toBe(56);
        expect(num(labels[0], 'y')).toBe(20);
        expect(labels[0]?.getAttribute('text-anchor')).toBe('end');
        // Column labels are centred under the column, 16px below the cells.
        expect(num(labels[2], 'x')).toBe(64 + 20);
        expect(num(labels[2], 'y')).toBe(84 + 16);
        // The cells move over by the gutter.
        expect(num(all(el, 'cell')[0], 'x')).toBe(64);
    });

    it('prints each value at its cell centre only with show-values', async () => {
        const none = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        expect(all(none, 'value')).toHaveLength(0);
        const el = await fixture(
            html`<hmi-heatmap show-values .series=${DATA}></hmi-heatmap>`,
        );
        const values = all(el, 'value');
        expect(values.map((v) => v.textContent?.trim())).toEqual([
            '0',
            '50',
            '100',
            '25',
            '75',
            '100',
        ]);
        expect(num(values[1], 'x')).toBe(44 + 20);
        expect(num(values[1], 'y')).toBe(20);
        expect(values[1]?.getAttribute('text-anchor')).toBe('middle');
    });

    it('draws a ragged matrix as it is, sized by its longest row', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([[1], [1, 2, 3]])}></hmi-heatmap>`,
        );
        expect(all(el, 'cell')).toHaveLength(4);
        expect(all(el, 'base')[0]?.getAttribute('viewBox')).toBe('0 0 300 84');
    });

    it('shrinks the cells to fit the columns into a narrow box', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
            100,
        );
        // Three columns and two gaps of 4 in 100.
        const cell = (100 + 4) / 3 - 4;
        expect(num(all(el, 'cell')[0], 'width')).toBeCloseTo(cell, 3);
        expect(num(all(el, 'cell')[1], 'x')).toBeCloseTo(cell + 4, 3);
        const svg = all(el, 'base')[0] as SVGElement;
        expect(Number(svg.getAttribute('height'))).toBeCloseTo(2 * cell + 4, 3);
        expect(el.getBoundingClientRect().height).toBeCloseTo(2 * cell + 4, 1);
    });

    it('fits the rows into the height the page gives it with fit-height', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'width: 300px; height: 50px; display: flex';
        document.body.append(host);
        render(
            html`<hmi-heatmap fit-height style="flex: 1" .series=${DATA}></hmi-heatmap>`,
            host,
        );
        const el = host.querySelector('hmi-heatmap') as HmiHeatmap;
        await el.updateComplete;
        await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        await el.updateComplete;
        // Two rows and a gap of 4 in 50.
        expect(num(all(el, 'cell')[0], 'height')).toBeCloseTo(23, 3);
        expect(all(el, 'base')[0]?.getAttribute('viewBox')).toBe('0 0 300 50');
    });

    it('fills a row from its own colour, over color', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                color="rgb(0, 0, 255)"
                .series=${[
                    { label: '', data: [1, 2], color: 'rgb(255, 0, 0)' },
                    { label: '', data: [3, 4] },
                ]}
            ></hmi-heatmap>`,
        );
        expect(all(el, 'cell').map((c) => getComputedStyle(c).fill)).toEqual([
            'rgb(255, 0, 0)',
            'rgb(255, 0, 0)',
            'rgb(0, 0, 255)',
            'rgb(0, 0, 255)',
        ]);
    });

    it('places values that carry their column, and names itself by the columns', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                .series=${[
                    {
                        label: 'Morning',
                        data: [
                            { label: 'Tue', value: 8 },
                            { label: 'Mon', value: 4 },
                        ],
                    },
                    { label: 'Evening', data: [{ label: 'Wed', value: 2 }] },
                ]}
            ></hmi-heatmap>`,
        );
        expect(all(el, 'axis-label').map((l) => l.textContent?.trim())).toEqual(
            ['Morning', 'Evening', 'Tue', 'Mon', 'Wed'],
        );
        const cells = all(el, 'cell');
        expect(cells).toHaveLength(3);
        // Evening's one value is in the third column.
        expect(num(cells[2], 'x')).toBe(64 + 2 * 44);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Heatmap, 2 rows, Tue to Wed',
        );
    });

    it('updates when the data changes', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        el.series = rows([[1]]);
        await el.updateComplete;
        expect(all(el, 'cell')).toHaveLength(1);
    });
});

describe('Heatmap (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(Heatmap, {
                    series: DATA,
                    labels: ['a', 'b', 'c'],
                    label: 'Activity',
                    showValues: true,
                }),
            );
        });
        const el = host.querySelector('hmi-heatmap') as HmiHeatmap;
        await el.updateComplete;
        expect(el.showValues).toBe(true);
        expect(figure(el).getAttribute('aria-label')).toBe('Activity');
        expect(all(el, 'cell')).toHaveLength(6);
        await act(async () => root.unmount());
    });
});

describe('hmi-heatmap values', () => {
    it('leaves the cell of a null or NaN value empty', async () => {
        const el = await fixture(
            html`<hmi-heatmap show-values .series=${rows([
                [1, null],
                [Number.NaN, 4],
            ])}></hmi-heatmap>`,
        );
        expect(all(el, 'cell')).toHaveLength(2);
        expect(all(el, 'value').map((v) => v.textContent?.trim())).toEqual([
            '1',
            '4',
        ]);
    });

    it('keeps a value past max as solid as max', async () => {
        const el = await fixture(
            html`<hmi-heatmap max="10" .series=${rows([[0, 10, 40]])}></hmi-heatmap>`,
        );
        expect(all(el, 'cell').map((c) => num(c, 'fill-opacity'))).toEqual([
            0.12, 1, 1,
        ]);
    });

    it('writes the values in the page language', async () => {
        const el = await fixture(
            html`<div lang="it"><hmi-heatmap show-values .series=${rows([[12_345.5]])}></hmi-heatmap></div>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(all(el, 'value')[0]?.textContent?.trim()).toBe('12.345,5');
    });
});
