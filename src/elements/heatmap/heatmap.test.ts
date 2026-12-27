/// <reference types="vite/client" />
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import blackColour from '../../../public/css/themes/color/black.css?inline';
import defaultColour from '../../../public/css/themes/color/default.css?inline';
import forestColour from '../../../public/css/themes/color/forest.css?inline';
import oceanColour from '../../../public/css/themes/color/ocean.css?inline';
import type { HmiChartTooltip } from '../chart-tooltip/chart-tooltip.js';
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

/** Each cell's fill, as the chart sets it. */
const fills = (el: HmiHeatmap) =>
    all(el, 'cell').map((c) => (c as SVGElement).style.fill);

/** Each cell's share of its colour, in percent. */
const shares = (el: HmiHeatmap) =>
    fills(el).map((f) => {
        if (f === 'var(--_chart-surface)') return 0;
        const share = / ([\d.]+)%/.exec(f)?.[1];
        return share === undefined ? 100 : Number(share);
    });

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

    it('keeps a row of room with nothing to draw, named as having no data and out of the tab order', async () => {
        for (const series of [[], rows([[], []]), rows([[null, Number.NaN]])]) {
            const el = await fixture(
                html`<hmi-heatmap .series=${series}></hmi-heatmap>`,
            );
            expect(all(el, 'cell')).toHaveLength(0);
            expect(all(el, 'legend')).toHaveLength(0);
            expect(figure(el).getAttribute('aria-label')).toBe(
                'Heatmap, no data',
            );
            expect(figure(el).hasAttribute('tabindex')).toBe(false);
            expect(el.getBoundingClientRect().height).toBeGreaterThanOrEqual(
                40,
            );
        }
    });

    it('takes series and labels as properties only: attributes are ignored', async () => {
        const el = await fixture(
            html`<hmi-heatmap series='[{"label":"a","data":[1,2]}]' labels='["a","b"]'></hmi-heatmap>`,
        );
        expect(all(el, 'cell')).toHaveLength(0);
    });

    it('counts in its name only the rows with a value, and draws the others empty', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                .labels=${['A', 'B']}
                .series=${[
                    { label: 'One', data: [1, 2] },
                    { label: 'Two', data: [null, null] },
                ]}
            ></hmi-heatmap>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Heatmap, 1 row, A to B',
        );
        expect(all(el, 'empty')).toHaveLength(2);
        expect(
            all(el, 'axis-label').map((l) => l.textContent?.trim()),
        ).toContain('Two');
    });

    it('draws a named image as wide as its box, as tall as its cells', async () => {
        const el = await fixture(
            html`<hmi-heatmap no-legend .series=${DATA}></hmi-heatmap>`,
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
    });

    it('rounds the cells by the theme, at most a quarter of a cell', async () => {
        const rx = async (style: string, size: number) => {
            const el = await fixture(
                html`<hmi-heatmap style=${style} cell-size=${size} .series=${DATA}></hmi-heatmap>`,
            );
            return getComputedStyle(all(el, 'cell')[0] as Element).rx;
        };
        expect(await rx('--corner-extra-small: 4px', 40)).toBe('4px');
        expect(await rx('--corner-extra-small: 4px', 8)).toBe('2px');
        expect(await rx('--corner-extra-small: 0px', 40)).toBe('0px');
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

    it('shades each value solid, from 18% of the colour in the surface to the full colour', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        // 0..100: the lowest value is a faint tint, the highest the colour.
        expect(shares(el)).toEqual([18, 59, 100, 38.5, 79.5, 100]);
        expect(fills(el)[0]).toBe(
            'color-mix(in oklab, var(--on-panel-chart-1, var(--primary)) 18%, var(--_chart-surface))',
        );
        expect(fills(el)[2]).toBe('var(--on-panel-chart-1, var(--primary))');
        for (const cell of all(el, 'cell')) {
            expect(cell.hasAttribute('fill-opacity')).toBe(false);
            expect(getComputedStyle(cell).fillOpacity).toBe('1');
        }
    });

    it('takes the scale from min and max, swapped where min is the larger', async () => {
        const set = await fixture(
            html`<hmi-heatmap min="0" max="200" .series=${DATA}></hmi-heatmap>`,
        );
        expect(shares(set)[2]).toBe(59);
        const swapped = await fixture(
            html`<hmi-heatmap min="200" max="0" .series=${DATA}></hmi-heatmap>`,
        );
        expect(shares(swapped)).toEqual(shares(set));
    });

    it('shades every cell the middle shade when every value is the same', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([[5, 5], [5]])}></hmi-heatmap>`,
        );
        expect(shares(el)).toEqual([59, 59, 59]);
    });

    it('fills the cells from color, defaulting to the primary token', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                style="--primary: rgb(1, 2, 3)"
                .series=${DATA}
            ></hmi-heatmap>`,
        );
        expect(getComputedStyle(all(el, 'cell')[2] as Element).fill).toBe(
            'rgb(1, 2, 3)',
        );
        const red = await fixture(
            html`<hmi-heatmap color="rgb(255, 0, 0)" .series=${DATA}></hmi-heatmap>`,
        );
        expect(getComputedStyle(all(red, 'cell')[2] as Element).fill).toBe(
            'rgb(255, 0, 0)',
        );
        const empty = await fixture(
            html`<hmi-heatmap color="" .series=${DATA}></hmi-heatmap>`,
        );
        expect(fills(empty)[2]).toBe('var(--on-panel-chart-1, var(--primary))');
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
        // Room for the longest row name, two characters of 7.44px and a gap
        // of 8, on the left, and 24px below: 84 + 24 high.
        const left = Math.ceil(2 * 7.44) + 8;
        expect(all(el, 'base')[0]?.getAttribute('viewBox')).toBe('0 0 300 108');
        // Row labels end 8px before the cells, centred on the row.
        expect(num(labels[0], 'x')).toBe(left - 8);
        expect(num(labels[0], 'y')).toBe(20);
        expect(labels[0]?.getAttribute('text-anchor')).toBe('end');
        // Column labels are centred under the column, 16px below the cells.
        expect(num(labels[2], 'x')).toBe(left + 20);
        expect(num(labels[2], 'y')).toBe(84 + 16);
        // The cells move over by the room.
        expect(num(all(el, 'cell')[0], 'x')).toBe(left);
        // At the axis labels' size, as the other charts have them.
        expect(getComputedStyle(labels[0] as Element).fontSize).toBe('12px');
    });

    it('gives the row names what the longest needs, up to a third of the width, cutting a longer one', async () => {
        const el = await fixture(
            html`<hmi-heatmap
                .series=${[
                    { label: 'Customer support tickets opened', data: [1, 2] },
                    { label: 'Sales', data: [3, 4] },
                ]}
            ></hmi-heatmap>`,
        );
        const [long, short] = all(el, 'axis-label').map((l) =>
            l.textContent?.trim(),
        );
        expect(long?.endsWith('…')).toBe(true);
        expect(short).toBe('Sales');
        expect(num(all(el, 'cell')[0], 'x')).toBe(100);
        for (const label of all(el, 'axis-label')) {
            expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(
                el.getBoundingClientRect().left - 0.5,
            );
        }
    });

    it('shows only the column and row names that fit, the first and the last kept', async () => {
        const months = Array.from(
            { length: 12 },
            (_, i) => `Month ${String(i + 1).padStart(2, '0')} 2026`,
        );
        const el = await fixture(
            html`<hmi-heatmap
                .labels=${months}
                .series=${Array.from({ length: 12 }, (_, r) => ({
                    label: `Row ${r + 1}`,
                    data: months.map((_, c) => r + c),
                }))}
            ></hmi-heatmap>`,
            240,
        );
        const names = all(el, 'axis-label').map((l) => l.textContent?.trim());
        const columns = names.filter((n) => n?.startsWith('Month'));
        const rowNames = names.filter((n) => n?.startsWith('Row'));
        expect(columns.length).toBeLessThan(12);
        expect(columns[0]).toBe(months[0]);
        expect(columns.at(-1)).toBe(months[11]);
        expect(rowNames.length).toBeLessThan(12);
        expect(rowNames[0]).toBe('Row 1');
        expect(rowNames.at(-1)).toBe('Row 12');
        // None of them overlap, or leave the drawing.
        const boxes = all(el, 'axis-label').map((l) =>
            l.getBoundingClientRect(),
        );
        const host = el.getBoundingClientRect();
        for (const [i, a] of boxes.entries()) {
            expect(a.left).toBeGreaterThanOrEqual(host.left - 0.5);
            expect(a.right).toBeLessThanOrEqual(host.right + 0.5);
            for (const b of boxes.slice(i + 1)) {
                const apart =
                    a.right <= b.left ||
                    b.right <= a.left ||
                    a.bottom <= b.top ||
                    b.bottom <= a.top;
                expect(apart).toBe(true);
            }
        }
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
            html`<hmi-heatmap no-legend .series=${DATA}></hmi-heatmap>`,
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
            html`<hmi-heatmap fit-height no-legend style="flex: 1" .series=${DATA}></hmi-heatmap>`,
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

    it('takes the default for a cell size or a gap that is not a number, and keeps the gap to half a cell', async () => {
        const errors: unknown[] = [];
        const onError = (e: ErrorEvent) => errors.push(e.message);
        window.addEventListener('error', onError);
        try {
            for (const [size, gap, cell, step] of [
                ['abc', '4', 40, 44],
                ['0', '4', 40, 44],
                ['-10', '4', 40, 44],
                ['40', 'abc', 40, 44],
                ['40', '-3', 40, 44],
                ['20', '30', 20, 30],
            ] as const) {
                const el = await fixture(
                    html`<hmi-heatmap cell-size=${size} gap=${gap} .series=${DATA}></hmi-heatmap>`,
                );
                const cells = all(el, 'cell');
                expect(cells).toHaveLength(6);
                expect(num(cells[0], 'width')).toBe(cell);
                expect(num(cells[1], 'x')).toBe(step);
            }
        } finally {
            window.removeEventListener('error', onError);
        }
        expect(errors).toEqual([]);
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
        expect(fills(el)).toEqual([
            'color-mix(in oklab, rgb(255, 0, 0) 18%, var(--_chart-surface))',
            'color-mix(in oklab, rgb(255, 0, 0) 45.3%, var(--_chart-surface))',
            'color-mix(in oklab, rgb(0, 0, 255) 72.7%, var(--_chart-surface))',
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
        // Evening's one value is in the third column, after room for
        // "Morning", seven characters.
        expect(num(cells[2], 'x')).toBe(Math.ceil(7 * 7.44) + 8 + 2 * 44);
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

    it('draws a missing value as an empty outline, not as a low one', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([
                [1, null, 3],
                [Number.NaN, 4],
            ])}></hmi-heatmap>`,
        );
        // The second row's third cell is missing too.
        const empty = all(el, 'empty');
        expect(empty).toHaveLength(3);
        expect(getComputedStyle(empty[0] as Element).fill).toBe('none');
        expect(getComputedStyle(empty[0] as Element).strokeDasharray).not.toBe(
            'none',
        );
        expect(num(empty[0], 'x')).toBeCloseTo(44.5, 3);
    });

    it('keeps a value past max as solid as max', async () => {
        const el = await fixture(
            html`<hmi-heatmap max="10" .series=${rows([[0, 10, 40]])}></hmi-heatmap>`,
        );
        expect(shares(el)).toEqual([18, 100, 100]);
    });

    it('ignores a min or a max that is not a number', async () => {
        const el = await fixture(
            html`<hmi-heatmap min="abc" .series=${rows([[0, 5, 10]])}></hmi-heatmap>`,
        );
        expect(shares(el)).toEqual([18, 59, 100]);
    });

    it('writes a wide value in the compact form, and leaves out one that still does not fit', async () => {
        const el = await fixture(
            html`<hmi-heatmap show-values .series=${rows([[3_400_000_000, 7, 123_456]])}></hmi-heatmap>`,
        );
        expect(all(el, 'value').map((v) => v.textContent?.trim())).toEqual([
            '3.4B',
            '7',
            '120K',
        ]);
        const small = await fixture(
            html`<hmi-heatmap show-values cell-size="16" .series=${rows([[3_400_000_000, 7]])}></hmi-heatmap>`,
        );
        expect(all(small, 'value').map((v) => v.textContent?.trim())).toEqual([
            '7',
        ]);
        // A notation of the page's own is kept, and one too wide left out.
        const own = await fixture(
            html`<hmi-heatmap show-values cell-size="60" value-format='{"notation":"scientific"}' .series=${rows([[3_400_000_000]])}></hmi-heatmap>`,
        );
        expect(all(own, 'value').map((v) => v.textContent?.trim())).toEqual([
            '3.4E9',
        ]);
    });

    it('writes the values in the page language', async () => {
        const el = await fixture(
            html`<div lang="it"><hmi-heatmap show-values cell-size="80" .series=${rows([[12_345.5]])}></hmi-heatmap></div>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(all(el, 'value')[0]?.textContent?.trim()).toBe('12.345,5');
    });
});

/** Presses `keys` on the chart, one by one; the points it went to. */
async function press(el: HmiHeatmap, keys: string[]) {
    const seen: { series: number; index: number }[] = [];
    const on = (e: Event) => {
        const { series, index } = (
            e as CustomEvent<{ series: number; index: number }>
        ).detail;
        seen.push({ series, index });
    };
    el.addEventListener('hmi-point-focus', on);
    figure(el).focus();
    for (const key of keys) {
        figure(el).dispatchEvent(
            new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                composed: true,
            }),
        );
        await el.updateComplete;
    }
    el.removeEventListener('hmi-point-focus', on);
    return seen.slice(-keys.length);
}

describe('hmi-heatmap exploring', () => {
    it('keeps to the column with Up and Down across a row with gaps', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([
                [1, 2, 3, 4, 5],
                [null, 7, null, null, null],
                [1, 2, 3, 4, 5],
            ])}></hmi-heatmap>`,
        );
        expect(
            await press(el, [
                'End',
                'ArrowDown',
                'ArrowDown',
                'ArrowUp',
                'ArrowUp',
            ]),
        ).toEqual([
            { series: 0, index: 4 },
            { series: 1, index: 1 },
            { series: 2, index: 4 },
            { series: 1, index: 1 },
            { series: 0, index: 4 },
        ]);
        // Left and Right choose the column anew.
        expect(
            await press(el, ['ArrowLeft', 'ArrowDown', 'ArrowDown']),
        ).toEqual([
            { series: 0, index: 3 },
            { series: 1, index: 1 },
            { series: 2, index: 3 },
        ]);
    });

    it('shows the cell its own shade in the tooltip', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
        );
        await press(el, ['Home']);
        const tip = el.shadowRoot?.querySelector('.tooltip') as HmiChartTooltip;
        expect(tip.items[0]?.color).toBe(fills(el)[0]);
    });

    it('mirrors right to left: row names on the right, the first column next to them, and Left goes on', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.width = '300px';
        document.body.append(host);
        render(
            html`<hmi-heatmap
                .labels=${['a', 'b', 'c']}
                .series=${DATA.map((row, i) => ({ ...row, label: `r${i + 1}` }))}
            ></hmi-heatmap>`,
            host,
        );
        const el = host.querySelector('hmi-heatmap') as HmiHeatmap;
        await el.updateComplete;
        await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        await el.updateComplete;
        const left = Math.ceil(2 * 7.44) + 8;
        const cells = all(el, 'cell');
        expect(num(cells[0], 'x')).toBe(300 - left - 40);
        expect(num(cells[1], 'x')).toBe(300 - left - 40 - 44);
        const [r1, , a] = all(el, 'axis-label');
        expect(num(r1, 'x')).toBe(300 - left + 8);
        expect(r1?.getAttribute('text-anchor')).toBe('start');
        expect(num(a, 'x')).toBe(300 - left - 20);
        // The key starts under the first column, on the right.
        const key = all(el, 'legend')[0]?.getBoundingClientRect() as DOMRect;
        expect(key.right).toBeCloseTo(
            el.getBoundingClientRect().right - left,
            0,
        );
        expect(
            await press(el, ['Home', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']),
        ).toEqual([
            { series: 0, index: 0 },
            { series: 0, index: 1 },
            { series: 0, index: 2 },
            { series: 0, index: 1 },
        ]);
    });
});

describe('hmi-heatmap diverging', () => {
    it('shades values above the pivot towards color, those below towards color-below, the pivot the plain surface', async () => {
        const el = await fixture(
            html`<hmi-heatmap pivot="0" .series=${rows([[-20, -10, 0, 10, 20]])}></hmi-heatmap>`,
        );
        expect(fills(el)).toEqual([
            'var(--on-panel-chart-2, var(--chart-2, var(--tertiary)))',
            'color-mix(in oklab, var(--on-panel-chart-2, var(--chart-2, var(--tertiary))) 50%, var(--_chart-surface))',
            'var(--_chart-surface)',
            'color-mix(in oklab, var(--on-panel-chart-1, var(--primary)) 50%, var(--_chart-surface))',
            'var(--on-panel-chart-1, var(--primary))',
        ]);
        expect(all(el, 'cell')[2]?.classList.contains('pivot')).toBe(true);
        const below = await fixture(
            html`<hmi-heatmap pivot="0" color-below="rgb(0, 0, 255)" .series=${rows([[-1, 1]])}></hmi-heatmap>`,
        );
        expect(fills(below)[0]).toBe('rgb(0, 0, 255)');
    });

    it('reaches as far either side as the data does on its farther side, unless min and max say', async () => {
        const el = await fixture(
            html`<hmi-heatmap pivot="0" .series=${rows([[-5, 20]])}></hmi-heatmap>`,
        );
        expect(shares(el)).toEqual([25, 100]);
        const set = await fixture(
            html`<hmi-heatmap pivot="0" min="-5" max="20" .series=${rows([[-5, 20]])}></hmi-heatmap>`,
        );
        expect(shares(set)).toEqual([100, 100]);
    });

    it('shows both sides in the key, the pivot between them', async () => {
        const el = await fixture(
            html`<hmi-heatmap pivot="0" .series=${rows([[-20, 20]])}></hmi-heatmap>`,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        expect(
            [...key.querySelectorAll('.ends span')].map((s) => s.textContent),
        ).toEqual(['-20', '0', '20']);
        expect(key.querySelector('.visually-hidden')?.textContent).toBe(
            'Scale: -20 to 20, 0 in the middle',
        );
    });
});

describe('hmi-heatmap colour key', () => {
    it('shows the scale under the grid, its ends numbered, read as a scale', async () => {
        const el = await fixture(
            html`<hmi-heatmap value-format='{"style":"percent"}' .series=${rows([[0.04, 0.24]])}></hmi-heatmap>`,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        expect(
            [...key.querySelectorAll('.ends span')].map((s) => s.textContent),
        ).toEqual(['4%', '24%']);
        expect(
            (key.querySelector('.strip') as HTMLElement).style.backgroundImage,
        ).toContain('linear-gradient');
        expect(key.querySelector('.no-data')).toBeNull();
        expect(key.querySelector('.visually-hidden')?.textContent).toBe(
            'Scale: 4% to 24%',
        );
    });

    it('says when a cell has no data', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([[1, null]])}></hmi-heatmap>`,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        expect(key.querySelector('.no-data')?.textContent?.trim()).toBe(
            'No data',
        );
        expect(key.querySelector('.visually-hidden')?.textContent).toBe(
            'Scale: 1 to 1, an empty cell has no data',
        );
    });

    it('sets “No data” level with the strip, its letters centred on its square', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([[1, null, 3]])}></hmi-heatmap>`,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        const box = (selector: string) =>
            (
                key.querySelector(selector) as HTMLElement
            ).getBoundingClientRect();
        const middle = (selector: string) =>
            box(selector).top + box(selector).height / 2;
        expect(box('.swatch').top).toBeCloseTo(box('.strip').top, 1);
        expect(box('.swatch').height).toBeCloseTo(box('.strip').height, 1);
        // The label is trimmed to its capitals, so its box is its letters.
        expect(box('.no-data-label').height).toBeLessThan(
            box('.swatch').height,
        );
        expect(middle('.no-data-label')).toBeCloseTo(middle('.swatch'), 0);
        expect(box('.no-data-label').left).toBeGreaterThan(
            box('.swatch').right,
        );
        el.legendOrientation = 'vertical';
        await el.updateComplete;
        expect(middle('.no-data-label')).toBeCloseTo(middle('.swatch'), 0);
    });

    it('shows one shade and one number when every value is the same', async () => {
        const el = await fixture(
            html`<hmi-heatmap .series=${rows([[5, 5]])}></hmi-heatmap>`,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        expect(
            [...key.querySelectorAll('.ends span')].map((s) => s.textContent),
        ).toEqual(['5']);
        expect(
            (key.querySelector('.strip') as HTMLElement).style.backgroundImage,
        ).toBe(
            'linear-gradient(color-mix(in oklab, var(--on-panel-chart-1, var(--primary)) 59%, var(--_chart-surface)), color-mix(in oklab, var(--on-panel-chart-1, var(--primary)) 59%, var(--_chart-surface)))',
        );
    });

    it('stands upright beside the grid with legend-orientation="vertical", the highest at the top, the cells making room', async () => {
        const flat = await fixture(
            html`<hmi-heatmap .series=${DATA}></hmi-heatmap>`,
            140,
        );
        const el = await fixture(
            html`<hmi-heatmap legend-orientation="vertical" .series=${rows([
                [0, 50, 100],
                [25, null, 100],
            ])}></hmi-heatmap>`,
            140,
        );
        const key = all(el, 'legend')[0] as HTMLElement;
        const box = key.getBoundingClientRect();
        const cells = all(el, 'cell').map((c) => c.getBoundingClientRect());
        const host = el.getBoundingClientRect();
        expect(num(all(el, 'cell')[0], 'width')).toBeLessThan(
            num(all(flat, 'cell')[0], 'width'),
        );
        // Beside the last column, two base away, inside the chart.
        expect(box.left).toBeCloseTo(
            Math.max(...cells.map((c) => c.right)) + 16,
            0,
        );
        expect(box.right).toBeLessThanOrEqual(host.right + 0.5);
        expect(box.top).toBeCloseTo(cells[0]?.top ?? 0, 0);
        const strip = (
            key.querySelector('.strip') as HTMLElement
        ).getBoundingClientRect();
        expect(strip.height).toBeGreaterThan(strip.width * 3);
        const [low, high] = [...key.querySelectorAll('.ends span')];
        expect(low?.textContent).toBe('0');
        expect(high?.getBoundingClientRect().top).toBeLessThan(
            low?.getBoundingClientRect().top ?? 0,
        );
        expect(key.querySelector('.no-data')).not.toBeNull();
        // The chart is as tall as the key, at least.
        expect(host.bottom).toBeGreaterThanOrEqual(box.bottom - 0.5);
        // Any other value is under the grid.
        el.setAttribute('legend-orientation', 'sideways');
        await el.updateComplete;
        expect(key.classList.contains('upright')).toBe(false);
    });

    it('stands on the left of the grid right to left', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.width = '300px';
        document.body.append(host);
        render(
            html`<hmi-heatmap legend-orientation="vertical" .series=${DATA}></hmi-heatmap>`,
            host,
        );
        const el = host.querySelector('hmi-heatmap') as HmiHeatmap;
        await el.updateComplete;
        await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        await el.updateComplete;
        const key = all(el, 'legend')[0]?.getBoundingClientRect() as DOMRect;
        const left = Math.min(
            ...all(el, 'cell').map((c) => c.getBoundingClientRect().left),
        );
        expect(key.right).toBeCloseTo(left - 16, 0);
    });

    it('is hidden with no-legend', async () => {
        const el = await fixture(
            html`<hmi-heatmap no-legend .series=${DATA}></hmi-heatmap>`,
        );
        expect(all(el, 'legend')).toHaveLength(0);
    });
});

/** A computed colour in sRGB, through a canvas. */
function rgb(color: string): [number, number, number] {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
}

function contrast(a: string, b: string): number {
    const lum = (c: string) => {
        const [r, g, b] = rgb(c).map((v) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        }) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
}

describe('hmi-heatmap values in every colour theme', () => {
    const themes = {
        default: defaultColour,
        black: blackColour,
        forest: forestColour,
        ocean: oceanColour,
    };
    const style = document.createElement('style');
    const root = document.documentElement;

    afterEach(() => {
        style.remove();
        root.removeAttribute('data-theme');
        root.removeAttribute('data-scheme');
    });

    // On some shades neither text colour reaches 4.5:1, such as the light
    // themes' chart colours at full strength, drawn to stand 3:1 from the
    // page: there the other text colour rings the number.
    it('writes each value at 4.5:1 or more on what is behind it, its cell or its ring, light and dark', async () => {
        style.textContent = Object.values(themes).join('\n');
        const colours = [
            'var(--on-panel-chart-1, var(--primary))',
            ...Array.from({ length: 8 }, (_, i) => `var(--chart-${i + 1})`),
        ];
        const series = colours.map((color) => ({
            label: '',
            color,
            data: Array.from({ length: 11 }, (_, i) => i),
        }));
        const worst: Record<string, number> = {};
        const short: string[] = [];
        let rings = 0;
        for (const theme of Object.keys(themes)) {
            document.head.append(style);
            root.dataset.theme = theme;
            root.dataset.scheme = 'light';
            const el = await fixture(
                html`<hmi-heatmap show-values .series=${series}></hmi-heatmap>`,
                600,
            );
            // Once drawn, the scheme switches on the page: the values follow.
            for (const scheme of ['light', 'dark']) {
                root.dataset.scheme = scheme;
                await new Promise((r) => setTimeout(r, 0));
                await el.updateComplete;
                await el.updateComplete;
                const cells = all(el, 'cell');
                const values = all(el, 'value');
                expect(values).toHaveLength(cells.length);
                const page = getComputedStyle(root);
                const inks = ['--surface', '--on-surface'].map((t) =>
                    page.getPropertyValue(t),
                );
                let low = 21;
                for (const [i, value] of values.entries()) {
                    const cell = getComputedStyle(cells[i] as Element).fill;
                    const text = getComputedStyle(value);
                    const best = Math.max(
                        ...inks.map((c) => contrast(c, cell)),
                    );
                    const ringed = value.classList.contains('ringed');
                    // A ring only where neither text colour would do.
                    if (ringed ? best >= 4.6 : best < 4.5)
                        short.push(
                            `${theme} ${scheme} ${colours[Math.floor(i / 11)]} ${i % 11}`,
                        );
                    low = Math.min(
                        low,
                        contrast(text.fill, ringed ? text.stroke : cell),
                    );
                }
                rings += all(el, 'value').filter((v) =>
                    v.classList.contains('ringed'),
                ).length;
                worst[`${theme} ${scheme}`] = Math.round(low * 100) / 100;
            }
        }
        expect(short).toEqual([]);
        // Few need one: about one number in eight.
        expect(rings).toBeGreaterThan(0);
        expect(rings).toBeLessThan((8 * 99) / 5);
        for (const [look, low] of Object.entries(worst)) {
            expect(low, look).toBeGreaterThanOrEqual(4.5);
        }
    });
});
