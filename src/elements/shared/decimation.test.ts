import { html, render, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../area-chart/area-chart.js';
import '../bar-chart/bar-chart.js';
import '../line-chart/line-chart.js';
import '../sparkline/sparkline.js';

/** A chart as these tests reach into it. */
type Chart = HTMLElement & {
    updateComplete: Promise<boolean>;
    noDecimate: boolean;
    requestUpdate(): void;
};

async function fixture(template: TemplateResult): Promise<Chart> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as Chart;
    await el.updateComplete;
    return el;
}

afterEach(() => {
    document.body.replaceChildren();
});

const parts = (el: Element, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGGraphicsElement>(
            `[part~="${name}"]`,
        ) ?? [],
    );

/** How many vertices a path's `d` has. */
const vertices = (d: string) => d.match(/[ML]/g)?.length ?? 0;

/** The vertices of a path's `d`, as `[x, y]`. */
const points = (d: string) =>
    [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(
        (m) => [Number(m[1]), Number(m[2])] as const,
    );

const rows = (el: Element) =>
    Array.from(el.shadowRoot?.querySelectorAll('tbody tr') ?? []);

const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

/**
 * `n` values that wave between 0 and 100, with one far low at `low` and one far
 * high at `high`, so a chart that thins them must keep both.
 */
function wave(n: number, low: number, high: number): number[] {
    return Array.from({ length: n }, (_, i) =>
        i === low ? -500 : i === high ? 1500 : 50 + 50 * Math.sin(i / 50),
    );
}

const N = 100_000;
const LOW = 31_337;
const HIGH = 77_777;
const DATA = wave(N, LOW, HIGH);
const LABELS = DATA.map((_, i) => `t${i}`);

/** The left and right of the plot: the x of the first and last vertex. */
const plotWidth = (d: string) => {
    const xs = points(d).map(([x]) => x);
    return Math.max(...xs) - Math.min(...xs);
};

for (const tag of ['hmi-line-chart', 'hmi-area-chart']) {
    const chart = (attrs = '', data = DATA, labels = LABELS) => {
        const host = document.createElement('div');
        document.body.append(host);
        const el = document.createElement(tag) as Chart;
        el.setAttribute('width', '600');
        for (const attr of attrs.split(' ').filter(Boolean)) {
            el.setAttribute(attr, '');
        }
        Object.assign(el, {
            series: [{ label: 'Load', data }],
            labels,
        });
        host.append(el);
        return el.updateComplete.then(() => el);
    };

    describe(`${tag} with large data`, () => {
        it('takes no-decimate as a boolean attribute', async () => {
            const el = await fixture(
                tag === 'hmi-line-chart'
                    ? html`<hmi-line-chart no-decimate></hmi-line-chart>`
                    : html`<hmi-area-chart no-decimate></hmi-area-chart>`,
            );
            expect(el.noDecimate).toBe(true);
            el.removeAttribute('no-decimate');
            expect(el.noDecimate).toBe(false);
        });

        it('draws about one point a pixel, keeping the lowest and highest value', async () => {
            const el = await chart();
            const d = parts(el, 'line')[0]?.getAttribute('d') ?? '';
            const width = plotWidth(d);
            expect(width).toBeGreaterThan(400);
            // Up to two a pixel, a column's lowest and highest, and the ends.
            expect(vertices(d)).toBeLessThanOrEqual(2 * width + 2);
            const full = await chart('no-decimate');
            const all = parts(full, 'line')[0]?.getAttribute('d') ?? '';
            expect(vertices(all)).toBe(N);
            // The same shape: the same highest and lowest point, and the same ends.
            const ys = points(d).map(([, y]) => y);
            const allYs = points(all).map(([, y]) => y);
            expect(Math.min(...ys)).toBeCloseTo(Math.min(...allYs), 6);
            expect(Math.max(...ys)).toBeCloseTo(Math.max(...allYs), 6);
            expect(points(d)[0]).toEqual(points(all)[0]);
            expect(points(d).at(-1)).toEqual(points(all).at(-1));
        });

        it('renders 100,000 points faster than 20,000 it does not thin', async () => {
            const time = async (attrs: string, n: number) => {
                const [data, labels] = [DATA.slice(0, n), LABELS.slice(0, n)];
                const start = performance.now();
                await chart(attrs, data, labels);
                return performance.now() - start;
            };
            // The first render of the module's templates is not the data's cost.
            await time('', 10);
            const times = [
                await time('', N),
                await time('', N),
                await time('', N),
            ];
            times.sort((a, b) => a - b);
            // Against the same machine, not a fixed time a slow one misses.
            expect(times[1]).toBeLessThan(await time('no-decimate', 20_000));
        });

        it('lists the categories drawn in its table, the first and last among them', async () => {
            const el = await chart();
            const d = parts(el, 'line')[0]?.getAttribute('d') ?? '';
            const listed = rows(el);
            expect(listed).toHaveLength(vertices(d));
            const heads = listed.map((r) => r.querySelector('th')?.textContent);
            expect(heads[0]).toBe('t0');
            expect(heads.at(-1)).toBe(`t${N - 1}`);
            expect(heads).toContain(`t${LOW}`);
            expect(heads).toContain(`t${HIGH}`);
            const full = await chart('no-decimate');
            expect(rows(full)).toHaveLength(N);
        });

        it('reports a point by its place in the series, by keyboard and pointer', async () => {
            const el = await chart();
            const events: CustomEvent[] = [];
            el.addEventListener('hmi-point-focus', (e) =>
                events.push(e as CustomEvent),
            );
            figure(el).focus();
            await el.updateComplete;
            expect(events.at(-1)?.detail.index).toBe(0);
            await userEvent.keyboard('{End}');
            await el.updateComplete;
            expect(events.at(-1)?.detail).toEqual({
                series: 0,
                index: N - 1,
                value: DATA[N - 1],
            });
            await userEvent.keyboard('{ArrowLeft}');
            await el.updateComplete;
            const before = events.at(-1)?.detail.index;
            expect(before).toBeLessThan(N - 1);
            expect(before).toBeGreaterThan(N - 1 - (2 * N) / 400);
            figure(el).blur();
            await el.updateComplete;
            events.length = 0;
            // The pointer at the middle of the plot is on a point near the middle.
            const box = (
                parts(el, 'line')[0] as SVGGraphicsElement
            ).getBoundingClientRect();
            const svg = parts(el, 'base')[0] as SVGGraphicsElement;
            svg.dispatchEvent(
                new PointerEvent('pointermove', {
                    clientX: box.x + box.width / 2,
                    clientY: box.y + box.height / 2,
                    bubbles: true,
                    composed: true,
                    pointerType: 'mouse',
                }),
            );
            await el.updateComplete;
            const { index } = events.at(-1)?.detail ?? {};
            expect(Math.abs(index - N / 2)).toBeLessThan(N / 100);
        });

        it('draws every value with no more than one a pixel', async () => {
            const few = DATA.slice(0, 300);
            const el = await chart('', few, LABELS.slice(0, 300));
            const d = parts(el, 'line')[0]?.getAttribute('d') ?? '';
            expect(vertices(d)).toBe(300);
            expect(rows(el)).toHaveLength(300);
        });

        it('reads data changed in place again on requestUpdate()', async () => {
            const data = DATA.slice(0, 5000);
            const el = await chart('', data, LABELS.slice(0, 5000));
            const before = parts(el, 'line')[0]?.getAttribute('d');
            data.fill(10, 0, 2500);
            el.requestUpdate();
            await el.updateComplete;
            expect(parts(el, 'line')[0]?.getAttribute('d')).not.toBe(before);
        });
    });
}

describe('hmi-sparkline with large data', () => {
    const spark = async (attrs = '', data = DATA) => {
        const el = await fixture(
            html`<hmi-sparkline width="200"></hmi-sparkline>`,
        );
        for (const attr of attrs.split(' ').filter(Boolean)) {
            el.setAttribute(attr, '');
        }
        Object.assign(el, { data });
        await el.updateComplete;
        return el;
    };

    it('takes no-decimate as a boolean attribute', async () => {
        const el = await fixture(
            html`<hmi-sparkline no-decimate></hmi-sparkline>`,
        );
        expect(el.noDecimate).toBe(true);
        el.removeAttribute('no-decimate');
        expect(el.noDecimate).toBe(false);
    });

    it('draws about one value a pixel, keeping the lowest and highest, and lists them by their place', async () => {
        const el = await spark();
        const d = parts(el, 'line')[0]?.getAttribute('d') ?? '';
        expect(vertices(d)).toBeLessThanOrEqual(2 * 200);
        const full = await spark('no-decimate');
        const all = parts(full, 'line')[0]?.getAttribute('d') ?? '';
        expect(vertices(all)).toBe(N);
        const ys = points(d).map(([, y]) => y);
        const allYs = points(all).map(([, y]) => y);
        expect(Math.min(...ys)).toBeCloseTo(Math.min(...allYs), 6);
        expect(Math.max(...ys)).toBeCloseTo(Math.max(...allYs), 6);
        const heads = rows(el).map((r) => r.querySelector('th')?.textContent);
        expect(heads).toHaveLength(vertices(d));
        expect(heads[0]).toBe('1');
        expect(heads.at(-1)).toBe(String(N));
        expect(heads).toContain(String(LOW + 1));
        expect(heads).toContain(String(HIGH + 1));
    });

    it('draws every value with no more than one a pixel', async () => {
        const el = await spark('', DATA.slice(0, 150));
        const d = parts(el, 'line')[0]?.getAttribute('d') ?? '';
        expect(vertices(d)).toBe(150);
    });
});

describe('x-axis labels', () => {
    const many = Array.from({ length: 500 }, (_, i) => `Day ${i + 1}`);
    const xLabels = (el: Element) =>
        parts(el, 'axis-label').filter(
            (t) => t.getAttribute('text-anchor') === 'middle',
        );

    for (const tag of ['hmi-line-chart', 'hmi-area-chart', 'hmi-bar-chart']) {
        it(`draws only the labels that fit, the first and last among them: ${tag}`, async () => {
            const host = document.createElement('div');
            document.body.append(host);
            const el = document.createElement(tag) as Chart;
            el.setAttribute('width', '520');
            // The bar chart thins to each run's peak: every bar drawn, so
            // the first and the last label are candidates.
            if (tag === 'hmi-bar-chart') el.setAttribute('no-decimate', '');
            Object.assign(el, {
                series: [{ label: 'Visits', data: many.map((_, i) => i % 7) }],
                labels: many,
            });
            host.append(el);
            await el.updateComplete;
            const drawn = xLabels(el);
            expect(drawn.length).toBeGreaterThan(2);
            expect(drawn.length).toBeLessThan(40);
            expect(drawn[0]?.textContent).toBe('Day 1');
            expect(drawn.at(-1)?.textContent).toBe('Day 500');
            const boxes = drawn.map((t) => t.getBoundingClientRect());
            // Each inside the drawing, the last too.
            const frame = (
                parts(el, 'base')[0] as Element
            ).getBoundingClientRect();
            for (const box of boxes) {
                expect(box.left).toBeGreaterThanOrEqual(frame.left);
                expect(box.right).toBeLessThanOrEqual(frame.right);
            }
            for (let i = 1; i < boxes.length; i++) {
                const a = boxes[i - 1] as DOMRect;
                const b = boxes[i] as DOMRect;
                expect(b.left, `label ${i}`).toBeGreaterThanOrEqual(a.right);
            }
        });
    }

    it('keeps every label that fits', async () => {
        const el = await fixture(
            html`<hmi-line-chart
                width="520"
                .labels=${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']}
                .series=${[{ label: 'A', data: [1, 2, 3, 4, 5, 6] }]}
            ></hmi-line-chart>`,
        );
        expect(xLabels(el).map((t) => t.textContent)).toEqual([
            'Jan',
            'Feb',
            'Mar',
            'Apr',
            'May',
            'Jun',
        ]);
    });
});
