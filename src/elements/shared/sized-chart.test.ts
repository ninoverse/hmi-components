// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, commands, userEvent } from 'vitest/browser';
import '../area-chart/area-chart.js';
import '../bar-chart/bar-chart.js';
import '../bullet-chart/bullet-chart.js';
import '../donut-chart/donut-chart.js';
import '../funnel-chart/funnel-chart.js';
import '../gauge/gauge.js';
import '../heatmap/heatmap.js';
import '../line-chart/line-chart.js';
import '../radar-chart/radar-chart.js';
import '../scatter-plot/scatter-plot.js';
import '../sparkline/sparkline.js';
import type { HmiSizedChart } from './sized-chart.js';

type Sized = HmiSizedChart;

/** A node of the accessibility tree Chromium builds, as vitest.config.ts's `accessibilityTree` returns it. */
interface AxNode {
    role: string;
    name: string;
    description?: string;
    value?: string;
    min?: number;
    max?: number;
    children: AxNode[];
}

declare module 'vitest/browser' {
    interface BrowserCommands {
        accessibilityTree: (selector: string) => Promise<AxNode[]>;
    }
}

/** Every node of `nodes` and under them, in order. */
const everyNode = (nodes: readonly AxNode[]): AxNode[] =>
    nodes.flatMap((n) => [n, ...everyNode(n.children)]);

/** The tree's tables, each as its rows' cells' names. */
const tables = (nodes: readonly AxNode[]) =>
    everyNode(nodes)
        .filter((n) => n.role === 'table')
        .map((table) => ({
            name: table.name,
            description: table.description,
            rows: everyNode(table.children)
                .filter((n) => n.role === 'row')
                .map((row) => row.children.map((cell) => cell.name)),
        }));

const SERIES = [{ label: 'A', data: [1, 4, 2, 5] }];

/** Two frames: the `ResizeObserver` reports, then the chart renders. */
const frames = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/** Render `template` in a parent styled `parentStyle`, and wait for the chart to measure. */
async function fixture(
    template: ReturnType<typeof html>,
    parentStyle = 'width: 400px',
) {
    const parent = document.createElement('div');
    parent.style.cssText = parentStyle;
    document.body.append(parent);
    render(template, parent);
    const el = parent.firstElementChild as Sized;
    await el.updateComplete;
    await frames();
    await el.updateComplete;
    return { el, parent };
}

/** The drawn size: the `<svg>`'s width and height attributes. */
const drawn = (el: Sized) => {
    const svg = el.shadowRoot?.querySelector('[part~="base"]') as SVGElement;
    return {
        width: Number(svg.getAttribute('width')),
        height: Number(svg.getAttribute('height')),
    };
};

const settle = async (el: Sized) => {
    await frames();
    await el.updateComplete;
};

afterEach(() => {
    document.body.replaceChildren();
});

describe('a sized chart', () => {
    it('fills the width of its box without width', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 260 });
        expect(el.width).toBeUndefined();
    });

    it('follows its box when it is resized', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        parent.style.width = '250px';
        await settle(el);
        expect(drawn(el).width).toBe(250);
        parent.style.width = '600px';
        await settle(el);
        expect(drawn(el).width).toBe(600);
    });

    it('draws a set width as it is, whatever its box', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart width="300" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 300, height: 260 });
        parent.style.width = '600px';
        await settle(el);
        expect(drawn(el).width).toBe(300);
        el.width = undefined;
        await settle(el);
        expect(drawn(el).width).toBe(600);
    });

    it('derives the height from aspect and the width', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart aspect="2" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
        parent.style.width = '300px';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 300, height: 150 });
    });

    it('takes its height from the page with fit-height', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart fit-height style="flex: 1" .series=${SERIES}></hmi-line-chart>`,
            'width: 400px; height: 500px; display: flex; flex-direction: column',
        );
        expect(el.hasAttribute('fit-height')).toBe(true);
        expect(drawn(el)).toEqual({ width: 400, height: 500 });
        expect(el.getBoundingClientRect().height).toBe(500);
        parent.style.height = '300px';
        await settle(el);
        expect(drawn(el).height).toBe(300);
        expect(el.getBoundingClientRect().height).toBe(300);
    });

    it('takes its height from a grid row with fit-height', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height .series=${SERIES}></hmi-line-chart><div style="height: 320px"></div>`,
            'width: 800px; display: grid; grid-template-columns: 1fr 1fr',
        );
        expect(drawn(el)).toEqual({ width: 400, height: 320 });
    });

    it('keeps its own height with fit-height where the page sets none', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height height="180" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 180 });
        expect(el.getBoundingClientRect().height).toBe(180);
        el.height = 120;
        await settle(el);
        expect(drawn(el).height).toBe(120);
        expect(el.getBoundingClientRect().height).toBe(120);
    });

    it('treats a width, height or aspect that is not a usable number as unset', async () => {
        for (const [attrs, size] of [
            [{ width: 'abc' }, { width: 400, height: 260 }],
            [{ width: '-10' }, { width: 400, height: 260 }],
            [{ height: 'abc' }, { width: 400, height: 260 }],
            [{ height: '-50' }, { width: 400, height: 260 }],
            [{ aspect: '-2' }, { width: 400, height: 260 }],
            [{ aspect: '0' }, { width: 400, height: 260 }],
            [{ aspect: 'abc' }, { width: 400, height: 260 }],
            [{ aspect: 'Infinity' }, { width: 400, height: 260 }],
        ] as const) {
            const { el } = await fixture(
                html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
            );
            for (const [name, value] of Object.entries(attrs)) {
                el.setAttribute(name, value);
            }
            await settle(el);
            expect(drawn(el), JSON.stringify(attrs)).toEqual(size);
            document.body.replaceChildren();
        }
    });

    it('keeps its last size while hidden', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart aspect="2" .series=${SERIES}></hmi-line-chart>`,
        );
        parent.style.display = 'none';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
        parent.style.display = '';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
    });

    it('lets a flex row shrink past the width it drew', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart height="100" style="flex: 1" .series=${SERIES}></hmi-line-chart
                ><hmi-line-chart height="100" style="flex: 1" .series=${SERIES}></hmi-line-chart>`,
            'width: 800px; display: flex; gap: 0',
        );
        expect(drawn(el).width).toBe(400);
        parent.style.width = '400px';
        await settle(el);
        expect(el.getBoundingClientRect().width).toBe(200);
        expect(drawn(el).width).toBe(200);
    });

    it('stops measuring when it is removed', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        el.remove();
        parent.style.width = '123px';
        parent.append(document.createElement('span'));
        await frames();
        await el.updateComplete;
        expect(drawn(el).width).toBe(400);
    });
});

describe('a sized chart with fit-height', () => {
    it("leaves the host's style attribute alone", async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height height="180" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(el.getBoundingClientRect().height).toBe(180);
        expect(el.hasAttribute('style')).toBe(false);
    });
});

const LABELS = ['Jan', 'Feb', 'Mar'];
const TWO = [
    { label: 'Revenue', data: [10, 20, 30] },
    { label: 'Costs', data: [5, 15, 25] },
];
const ITEMS = [
    { label: 'Visited', value: 20 },
    { label: 'Bought', value: 5 },
];

/**
 * Every chart, the data it is given, the name it gives itself, its size in a
 * 400px box, and what assistive technology reads of it: the rows of its table,
 * or its value as a meter.
 */
const CHARTS: {
    tag: string;
    props: Record<string, unknown>;
    name: string;
    /** The description a chart writes itself where the page sets none. */
    summary?: string;
    size: { width: number; height: number };
    table?: string[][];
    meter?: { value: string; text: string; min: number; max: number };
}[] = [
    {
        tag: 'hmi-line-chart',
        props: { series: TWO, labels: LABELS },
        name: 'Line chart, 2 series, Jan to Mar',
        size: { width: 400, height: 260 },
        table: [
            ['', 'Revenue', 'Costs'],
            ['Jan', '10', '5'],
            ['Feb', '20', '15'],
            ['Mar', '30', '25'],
        ],
    },
    {
        tag: 'hmi-area-chart',
        props: { series: TWO, labels: LABELS },
        name: 'Area chart, 2 series, Jan to Mar',
        size: { width: 400, height: 260 },
        table: [
            ['', 'Revenue', 'Costs'],
            ['Jan', '10', '5'],
            ['Feb', '20', '15'],
            ['Mar', '30', '25'],
        ],
    },
    {
        tag: 'hmi-bar-chart',
        props: { series: [TWO[0]], labels: LABELS },
        name: 'Bar chart, Revenue, Jan to Mar',
        size: { width: 400, height: 260 },
        table: [
            ['', 'Revenue'],
            ['Jan', '10'],
            ['Feb', '20'],
            ['Mar', '30'],
        ],
    },
    {
        tag: 'hmi-scatter-plot',
        props: {
            series: [
                {
                    label: 'A',
                    data: [
                        { x: 1, y: 2 },
                        { x: 3, y: 4 },
                    ],
                },
            ],
        },
        name: 'Scatter plot, A, 2 points',
        size: { width: 400, height: 260 },
        table: [
            ['', 'x', 'y'],
            ['A', '1', '2'],
            ['A', '3', '4'],
        ],
    },
    {
        tag: 'hmi-radar-chart',
        props: {
            series: TWO,
            labels: ['Speed', 'Power', 'Range'],
        },
        name: 'Radar chart, 2 series, 3 axes',
        size: { width: 400, height: 400 },
        table: [
            ['', 'Revenue', 'Costs'],
            ['Speed', '10', '5'],
            ['Power', '20', '15'],
            ['Range', '30', '25'],
        ],
    },
    {
        tag: 'hmi-heatmap',
        props: { series: TWO, labels: LABELS },
        // Cells of 40, the most they take, two rows and the column labels.
        name: 'Heatmap, 2 rows, Jan to Mar',
        size: { width: 400, height: 2 * 44 - 4 + 24 },
        table: [
            ['', 'Jan', 'Feb', 'Mar'],
            ['Revenue', '10', '20', '30'],
            ['Costs', '5', '15', '25'],
        ],
    },
    {
        tag: 'hmi-donut-chart',
        props: { items: ITEMS },
        name: 'Donut chart, 2 segments',
        size: { width: 400, height: 400 },
        table: [
            ['Visited', '20 (80%)'],
            ['Bought', '5 (20%)'],
        ],
    },
    {
        tag: 'hmi-funnel-chart',
        props: { items: ITEMS },
        name: 'Funnel chart, 2 stages, Visited to Bought',
        size: { width: 400, height: 280 },
        table: [
            ['', 'Value', 'Share of Visited', 'Share of the stage before'],
            ['Visited', '20', '', ''],
            ['Bought', '5', '25%', '25%'],
        ],
    },
    {
        tag: 'hmi-gauge',
        props: { value: 72 },
        name: 'Gauge',
        // The dial and its scale at 1.6:1.
        size: { width: 400, height: 250 },
        meter: { value: '72', text: '72', min: 0, max: 100 },
    },
    {
        tag: 'hmi-bullet-chart',
        props: { value: 270, target: 250, max: 300 },
        name: 'Bullet chart',
        // The track's 6 base and the scale's 2.
        size: { width: 400, height: 64 },
        meter: {
            value: '270',
            text: '270 of 300, target 250',
            min: 0,
            max: 300,
        },
    },
    {
        tag: 'hmi-sparkline',
        props: { data: [1, 3, 2], style: 'width: 100%' },
        name: 'Sparkline, 3 values',
        summary: 'From 1 to 2, lowest 1, highest 3.',
        size: { width: 400, height: 20 },
        table: [
            ['1', '1'],
            ['2', '3'],
            ['3', '2'],
        ],
    },
];

/** `chart`'s element, its properties set, in a 400px box once it has measured. */
async function chart({ tag, props }: (typeof CHARTS)[number]) {
    const el = document.createElement(tag) as Sized;
    for (const [key, value] of Object.entries(props)) {
        if (key === 'style') el.setAttribute('style', String(value));
        else Object.assign(el, { [key]: value });
    }
    const parent = document.createElement('div');
    parent.style.width = '400px';
    parent.append(el);
    document.body.append(parent);
    await el.updateComplete;
    await settle(el);
    return el;
}

const base = (el: Element) =>
    el.shadowRoot?.querySelector('[part~="base"]') as SVGSVGElement;

/** The node assistive technology reads as the chart: its figure or its meter. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('every chart', () => {
    for (const entry of CHARTS) {
        it(`fills the width of its box: ${entry.tag}`, async () => {
            const el = await chart(entry);
            expect(drawn(el)).toEqual(entry.size);
            expect(el.getBoundingClientRect().width).toBe(400);
        });

        it(`names itself by its data without label: ${entry.tag}`, async () => {
            const el = await chart(entry);
            expect(el.label).toBe('');
            expect(figure(el).getAttribute('role')).toBe(
                entry.meter ? 'meter' : 'figure',
            );
            expect(figure(el).getAttribute('aria-label')).toBe(entry.name);
            expect(base(el).getAttribute('aria-hidden')).toBe('true');
        });

        it(`takes its name from label, and a description: ${entry.tag}`, async () => {
            const el = await chart(entry);
            if (entry.summary) {
                // A chart that sums itself up is described by that summary.
                expect(
                    el.shadowRoot?.getElementById('description')?.textContent,
                ).toBe(entry.summary);
            } else {
                expect(figure(el).hasAttribute('aria-describedby')).toBe(false);
                expect(el.shadowRoot?.getElementById('description')).toBeNull();
            }
            el.label = 'Sales';
            el.description = 'Sales rose all year.';
            await el.updateComplete;
            expect(figure(el).getAttribute('aria-label')).toBe('Sales');
            const id = figure(el).getAttribute('aria-describedby') ?? '';
            const desc = el.shadowRoot?.getElementById(id);
            expect(desc?.hidden).toBe(true);
            expect(desc?.textContent).toBe('Sales rose all year.');
        });

        it(`gives assistive technology its values, not its drawing: ${entry.tag}`, async () => {
            const el = await chart(entry);
            el.id = 'chart';
            el.label = 'Sales';
            el.description = 'Sales rose all year.';
            await el.updateComplete;
            const nodes = await commands.accessibilityTree('#chart');
            const tree = everyNode(nodes);
            expect(tree.some((n) => n.role === 'image')).toBe(false);
            // The host is a plain element: the chart is what it holds.
            const top = tree.find((n) => n.role !== 'generic');
            if (entry.meter) {
                const { text, ...meter } = entry.meter;
                expect(top).toMatchObject({
                    role: 'meter',
                    name: 'Sales',
                    description: 'Sales rose all year.',
                    ...meter,
                });
                // Chromium's tree doesn't report the value text it reads.
                expect(figure(el).getAttribute('aria-valuetext')).toBe(text);
                return;
            }
            expect(top).toMatchObject({
                role: 'figure',
                name: 'Sales',
                description: 'Sales rose all year.',
            });
            expect(tables(nodes)).toEqual([
                { name: 'Sales', description: undefined, rows: entry.table },
            ]);
        });
    }

    it('keeps the sparkline at 120 by 20 in the line of text where the page sets no width', async () => {
        const el = await chart({
            ...(CHARTS.at(-1) as (typeof CHARTS)[number]),
            props: { data: [1, 3, 2] },
        });
        expect(drawn(el)).toEqual({ width: 120, height: 20 });
        expect(el.getBoundingClientRect().width).toBe(120);
        el.width = 200;
        await settle(el);
        expect(drawn(el).width).toBe(200);
        expect(el.getBoundingClientRect().width).toBe(200);
    });

    it('draws a round chart square, centred in a wider box with fit-height', async () => {
        const { el } = await fixture(
            html`<hmi-donut-chart fit-height style="height: 200px" .items=${ITEMS}></hmi-donut-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
        const ring = el.shadowRoot
            ?.querySelector('[part~="segment"]')
            ?.getBoundingClientRect() as DOMRect;
        const box = el.getBoundingClientRect();
        expect(ring.top).toBeGreaterThanOrEqual(box.top);
        expect(ring.bottom).toBeLessThanOrEqual(box.bottom);
    });
});

describe('a chart’s table', () => {
    const tableOf = (el: Element) =>
        el.shadowRoot?.querySelector('[part~="table"]') as HTMLTableElement;

    it('is out of sight without show-table, and shows under the drawing with it', async () => {
        const { el } = await fixture(
            html`<hmi-bar-chart label="Units" .series=${TWO} .labels=${LABELS}></hmi-bar-chart>`,
        );
        // Clipped to a pixel, out of the flow, as visually-hidden does.
        const hidden = (
            tableOf(el).parentElement as HTMLElement
        ).getBoundingClientRect();
        expect(hidden.width * hidden.height).toBeLessThanOrEqual(1);
        expect(el.getBoundingClientRect().height).toBe(260);
        el.setAttribute('show-table', '');
        await settle(el);
        const shown = tableOf(el).getBoundingClientRect();
        expect(shown.width).toBeGreaterThan(100);
        expect(shown.top).toBeGreaterThanOrEqual(
            base(el).getBoundingClientRect().bottom,
        );
        expect(tableOf(el).caption?.textContent).toBe('Units');
        expect(el.getBoundingClientRect().height).toBeCloseTo(
            260 + shown.height + 8,
            0,
        );
    });

    it('takes its room from the height the page gives with fit-height', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height show-table style="height: 400px" .series=${TWO} .labels=${LABELS}></hmi-line-chart>`,
        );
        const table = tableOf(el).getBoundingClientRect();
        const box = el.getBoundingClientRect();
        expect(table.bottom).toBeCloseTo(box.bottom, 0);
        expect(drawn(el).height).toBeCloseTo(400 - table.height - 8, 0);
        expect(base(el).getBoundingClientRect().bottom).toBeLessThanOrEqual(
            table.top,
        );
    });

    it('keeps a donut’s centre over the hole with the table under it', async () => {
        const { el } = await fixture(
            html`<hmi-donut-chart show-table width="200" .items=${ITEMS}><b slot="center">25</b></hmi-donut-chart>`,
        );
        const center = el.shadowRoot
            ?.querySelector('[part~="center"]')
            ?.getBoundingClientRect() as DOMRect;
        const ring = base(el).getBoundingClientRect();
        expect(center.top + center.height / 2).toBeCloseTo(
            ring.top + ring.height / 2,
            0,
        );
    });

    it('leaves a gap’s cell empty, and heads a category labels don’t name by its place', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart
                .series=${[{ label: 'A', data: [1, null, 3, 4] }]}
                .labels=${['Jan', 'Feb', 'Mar']}
            ></hmi-line-chart>`,
        );
        const rows = [
            ...(tableOf(el).tBodies[0] as HTMLTableSectionElement).rows,
        ].map((row) => [...row.cells].map((cell) => cell.textContent?.trim()));
        expect(rows).toEqual([
            ['Jan', '1'],
            ['Feb', ''],
            ['Mar', '3'],
            ['4', '4'],
        ]);
    });

    it('writes the values in locale, with value-format', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart
                locale="it"
                value-format='{"style":"percent"}'
                .series=${[{ label: 'A', data: [0.125, 1250] }]}
            ></hmi-line-chart>`,
        );
        const cells = [...tableOf(el).querySelectorAll('td')].map(
            (td) => td.textContent,
        );
        expect(cells).toEqual(['', '13%', '125.000%']);
    });

    it('has none on a meter, and none with nothing to draw', async () => {
        const { el: gauge } = await fixture(
            html`<hmi-gauge value="40"></hmi-gauge>`,
        );
        expect(tableOf(gauge)).toBeNull();
        const { el: empty } = await fixture(
            html`<hmi-line-chart label="Nothing yet"></hmi-line-chart>`,
        );
        expect(tableOf(empty)).toBeNull();
        expect(figure(empty).getAttribute('aria-label')).toBe('Nothing yet');
    });

    it('names a bullet chart’s meter by its caption without label', async () => {
        const { el } = await fixture(
            html`<hmi-bullet-chart id="bullet" value="270" target="250" max="300"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >`,
        );
        const [meter] = everyNode(
            await commands.accessibilityTree('#bullet'),
        ).filter((n) => n.role === 'meter');
        expect(meter).toMatchObject({ name: 'Revenue', value: '270' });
        expect(el.label).toBe('');
    });
});

type Step = [
    key: string,
    series: number,
    index: number,
    value: number,
    heading: string,
];

/**
 * The charts a reader explores, and where each key takes them from the point
 * focus starts at: the point's series, place and value, and its tooltip's heading.
 */
const EXPLORED: { tag: string; steps: Step[] }[] = [
    ...['hmi-line-chart', 'hmi-area-chart', 'hmi-heatmap'].map((tag) => ({
        tag,
        steps: [
            ['', 0, 0, 10, 'Jan'],
            ['ArrowRight', 0, 1, 20, 'Feb'],
            ['ArrowDown', 1, 1, 15, 'Feb'],
            ['End', 1, 2, 25, 'Mar'],
            ['Home', 1, 0, 5, 'Jan'],
            ['ArrowUp', 0, 0, 10, 'Jan'],
            ['ArrowLeft', 0, 0, 10, 'Jan'],
        ] as Step[],
    })),
    {
        tag: 'hmi-radar-chart',
        steps: [
            ['', 0, 0, 10, 'Speed'],
            ['ArrowRight', 0, 1, 20, 'Power'],
            ['ArrowDown', 1, 1, 15, 'Power'],
            ['End', 1, 2, 25, 'Range'],
            ['ArrowUp', 0, 2, 30, 'Range'],
        ],
    },
    {
        // One series: up and down move along it too.
        tag: 'hmi-bar-chart',
        steps: [
            ['', 0, 0, 10, 'Jan'],
            ['ArrowRight', 0, 1, 20, 'Feb'],
            ['ArrowDown', 0, 2, 30, 'Mar'],
            ['ArrowRight', 0, 2, 30, 'Mar'],
            ['ArrowUp', 0, 1, 20, 'Feb'],
            ['Home', 0, 0, 10, 'Jan'],
        ],
    },
    {
        tag: 'hmi-scatter-plot',
        steps: [
            ['', 0, 0, 2, 'A'],
            ['ArrowRight', 0, 1, 4, 'A'],
            ['Home', 0, 0, 2, 'A'],
            ['End', 0, 1, 4, 'A'],
        ],
    },
    ...['hmi-donut-chart', 'hmi-funnel-chart'].map((tag) => ({
        tag,
        steps: [
            ['', 0, 0, 20, 'Visited'],
            ['ArrowRight', 1, 1, 5, 'Bought'],
            ['ArrowUp', 0, 0, 20, 'Visited'],
            ['End', 1, 1, 5, 'Bought'],
        ] as Step[],
    })),
];

/** `tag`'s entry in CHARTS, between two buttons, once it has measured. */
async function explored(tag: string) {
    const entry = CHARTS.find((c) => c.tag === tag) as (typeof CHARTS)[number];
    const el = await chart(entry);
    const before = document.createElement('button');
    const after = document.createElement('button');
    el.before(before);
    el.after(after);
    const events: CustomEvent[] = [];
    el.addEventListener('hmi-point-focus', (e) =>
        events.push(e as CustomEvent),
    );
    return { el, before, after, events };
}

const tooltipOf = (el: Element) =>
    el.shadowRoot?.querySelector('[part~="tooltip"]') as
        | (HTMLElement & { heading: string; items: { marker?: string }[] })
        | null;

const readOut = (el: Element) =>
    el.shadowRoot?.querySelector('[aria-live]')?.textContent ?? '';

/** The centre of the ring round the point the reader is at, on the screen. */
const ringCentre = (el: Element) => {
    const r = el.shadowRoot
        ?.querySelector('.active-ring')
        ?.getBoundingClientRect() as DOMRect;
    return { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
};

const pointer = (
    el: Element,
    type: string,
    at: { clientX: number; clientY: number },
) =>
    base(el).dispatchEvent(
        new PointerEvent(type, {
            ...at,
            bubbles: true,
            composed: true,
            pointerType: 'mouse',
        }),
    );

describe('exploring a chart', () => {
    for (const { tag, steps } of EXPLORED) {
        it(`is one tab stop, and the arrow keys move from point to point: ${tag}`, async () => {
            const { el, before, after, events } = await explored(tag);
            before.focus();
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(figure(el));
            for (const [key, series, index, value, heading] of steps) {
                if (key) await userEvent.keyboard(`{${key}}`);
                await el.updateComplete;
                expect(events.at(-1)?.detail, key).toEqual({
                    series,
                    index,
                    value,
                });
                expect(tooltipOf(el)?.heading, key).toBe(heading);
                expect(readOut(el), key).toContain(`${heading}: `);
                expect(
                    el.shadowRoot?.querySelector('.active-ring'),
                ).not.toBeNull();
            }
            // A key that stays put fires nothing more.
            const fired = events.length;
            await userEvent.keyboard(`{${steps.at(-1)?.[0]}}`);
            expect(events.length).toBe(fired);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(tooltipOf(el)).toBeNull();
            await userEvent.tab();
            expect(document.activeElement).toBe(after);
        });

        it(`picks up where the keyboard left off: ${tag}`, async () => {
            const { el, before, events } = await explored(tag);
            figure(el).focus();
            await userEvent.keyboard('{ArrowRight}');
            before.focus();
            await el.updateComplete;
            expect(tooltipOf(el)).toBeNull();
            figure(el).focus();
            await el.updateComplete;
            expect(events.at(-1)?.detail).toEqual(events[1]?.detail);
        });

        it(`shows the point the pointer is on, and puts it away when it leaves: ${tag}`, async () => {
            const { el, before, events } = await explored(tag);
            figure(el).focus();
            await userEvent.keyboard('{ArrowRight}');
            await el.updateComplete;
            const at = ringCentre(el);
            const { detail } = events.at(-1) as CustomEvent;
            before.focus();
            await el.updateComplete;
            events.length = 0;
            pointer(el, 'pointermove', at);
            await el.updateComplete;
            expect(events.map((e) => e.detail)).toEqual([detail]);
            expect(tooltipOf(el)?.heading).toBe(steps[1]?.[4]);
            // The pointer is not read out: only a key's move is.
            expect(readOut(el)).toBe('');
            base(el).dispatchEvent(
                new PointerEvent('pointerleave', { pointerType: 'mouse' }),
            );
            el.dispatchEvent(
                new PointerEvent('pointerleave', { pointerType: 'mouse' }),
            );
            await el.updateComplete;
            expect(tooltipOf(el)).toBeNull();
        });
    }

    it('keeps a touch’s point until a press elsewhere', async () => {
        const { el, before, events } = await explored('hmi-bar-chart');
        figure(el).focus();
        await userEvent.keyboard('{ArrowRight}');
        await el.updateComplete;
        const at = ringCentre(el);
        before.focus();
        await el.updateComplete;
        base(el).dispatchEvent(
            new PointerEvent('pointerdown', {
                ...at,
                bubbles: true,
                composed: true,
                pointerType: 'touch',
            }),
        );
        el.dispatchEvent(
            new PointerEvent('pointerleave', { pointerType: 'touch' }),
        );
        await el.updateComplete;
        expect(tooltipOf(el)?.heading).toBe('Feb');
        expect(events.at(-1)?.detail).toEqual({
            series: 0,
            index: 1,
            value: 20,
        });
        document.body.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, composed: true }),
        );
        await el.updateComplete;
        expect(tooltipOf(el)).toBeNull();
    });

    it('follows a finger dragged along the chart, and leaves the page to scroll up and down', async () => {
        const { el, events } = await explored('hmi-line-chart');
        expect(getComputedStyle(base(el)).touchAction).toBe('pan-y pinch-zoom');
        const box = base(el).getBoundingClientRect();
        // The tests run in a frame: a touch is placed on the runner's page.
        const frame = window.frameElement?.getBoundingClientRect();
        const at = (fraction: number) => ({
            x: (frame?.x ?? 0) + box.x + box.width * fraction,
            y: (frame?.y ?? 0) + box.y + box.height / 2,
        });
        const touch = (
            type: 'touchStart' | 'touchMove' | 'touchEnd',
            point?: { x: number; y: number },
        ) =>
            cdp().send('Input.dispatchTouchEvent', {
                type,
                touchPoints: point ? [point] : [],
            });
        await touch('touchStart', at(0.1));
        for (const fraction of [0.2, 0.4, 0.6, 0.8, 0.95]) {
            await touch('touchMove', at(fraction));
        }
        await touch('touchEnd');
        await el.updateComplete;
        const indexes = events.map((e) => e.detail.index);
        expect(indexes[0]).toBe(0);
        expect(indexes.at(-1)).toBe(2);
    });

    it('shows the tooltip in the top layer, inside the window, at the chart’s edges', async () => {
        const { el } = await explored('hmi-line-chart');
        figure(el).focus();
        await userEvent.keyboard('{End}');
        await el.updateComplete;
        await frames();
        const tip = tooltipOf(el) as HTMLElement;
        expect(tip.matches(':popover-open')).toBe(true);
        const box = tip.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(
            document.documentElement.clientWidth,
        );
        expect(box.top).toBeGreaterThanOrEqual(0);
    });

    it('never covers the mark it describes, and a box that clips the chart doesn’t cut it off', async () => {
        // A short bar chart in a clipping box at the top of the window: no
        // room above its bars, and none below them inside the box.
        const { el } = await fixture(
            html`<hmi-bar-chart
                height="120"
                .series=${[TWO[0], TWO[1]]}
                .labels=${LABELS}
            ></hmi-bar-chart>`,
            'position: fixed; top: 0; left: 0; width: 400px; overflow: hidden',
        );
        figure(el).focus();
        await userEvent.keyboard('{End}');
        await el.updateComplete;
        await frames();
        const tip = (tooltipOf(el) as HTMLElement).getBoundingClientRect();
        const mark = el.shadowRoot
            ?.querySelector('.active')
            ?.getBoundingClientRect() as DOMRect;
        const overlaps =
            tip.left < mark.right &&
            tip.right > mark.left &&
            tip.top < mark.bottom &&
            tip.bottom > mark.top;
        expect(overlaps).toBe(false);
        // In the top layer, past the box's edge and still drawn.
        expect((tooltipOf(el) as HTMLElement).matches(':popover-open')).toBe(
            true,
        );
        const clip = (el.parentElement as HTMLElement).getBoundingClientRect();
        expect(tip.bottom).toBeGreaterThan(clip.bottom);
    });

    it('keys its tooltip’s rows as its legend does: a line chart with short lines', async () => {
        const { el } = await explored('hmi-line-chart');
        figure(el).focus();
        await el.updateComplete;
        const tip = tooltipOf(el);
        expect(tip?.items.map((r) => r.marker)).toEqual(['line', 'line']);
    });

    for (const tag of ['hmi-sparkline', 'hmi-gauge', 'hmi-bullet-chart']) {
        it(`is no tab stop when there is nothing to explore: ${tag}`, async () => {
            const { el } = await explored(tag);
            expect(figure(el).hasAttribute('tabindex')).toBe(false);
        });
    }

    it('is no tab stop without data', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart .series=${[]}></hmi-line-chart>`,
        );
        expect(figure(el).hasAttribute('tabindex')).toBe(false);
    });
});

describe('a chart’s legend', () => {
    const legendOf = (el: Element) =>
        el.shadowRoot?.querySelector('[part~="legend"]') as HTMLElement | null;
    const toggles = (el: Element) => [
        ...(legendOf(el)?.shadowRoot?.querySelectorAll<HTMLButtonElement>(
            '[part~="toggle"]',
        ) ?? []),
    ];

    it('shows none without legend', async () => {
        const el = await chart(CHARTS[0] as (typeof CHARTS)[number]);
        expect(legendOf(el)).toBeNull();
    });

    for (const tag of [
        'hmi-line-chart',
        'hmi-area-chart',
        'hmi-bar-chart',
        'hmi-scatter-plot',
        'hmi-radar-chart',
        'hmi-donut-chart',
    ]) {
        it(`hides and shows a series from its legend, and the keys skip it: ${tag}`, async () => {
            const entry = CHARTS.find(
                (c) => c.tag === tag,
            ) as (typeof CHARTS)[number];
            const el = (await chart({
                ...entry,
                props: { ...entry.props, legend: true },
            })) as Sized & { hiddenSeries: number[] };
            const names = toggles(el).map((t) => t.textContent?.trim());
            const count = names.length;
            expect(count).toBeGreaterThan(0);
            expect(
                toggles(el).map((t) => t.getAttribute('aria-pressed')),
            ).toEqual(names.map(() => 'true'));
            const changes: unknown[] = [];
            el.addEventListener('hmi-hidden-series-change', (e) =>
                changes.push((e as CustomEvent).detail),
            );
            (toggles(el)[0] as HTMLButtonElement).click();
            await el.updateComplete;
            expect(el.hiddenSeries).toEqual([0]);
            expect(changes).toEqual([{ hiddenSeries: [0] }]);
            expect(toggles(el)[0]?.getAttribute('aria-pressed')).toBe('false');
            // The data table keeps it.
            const table = el.shadowRoot?.querySelector('[part~="table"]');
            expect(table?.textContent).toContain(names[0]);
            // The keyboard starts on a series that is shown.
            const seen: { series: number }[] = [];
            el.addEventListener('hmi-point-focus', (e) =>
                seen.push((e as CustomEvent).detail),
            );
            if (count > 1) {
                figure(el).focus();
                await userEvent.keyboard('{End}{ArrowUp}{ArrowDown}');
                expect(seen.length).toBeGreaterThan(0);
                expect(seen.every((d) => d.series !== 0)).toBe(true);
            }
            (toggles(el)[0] as HTMLButtonElement).click();
            await el.updateComplete;
            expect(el.hiddenSeries).toEqual([]);
        });
    }

    it('draws each legend key in the shape the chart draws', async () => {
        const shapes: Record<string, string> = {
            'hmi-line-chart': 'line',
            'hmi-area-chart': 'square',
            'hmi-bar-chart': 'square',
            'hmi-scatter-plot': 'circle',
            'hmi-radar-chart': 'line',
            'hmi-donut-chart': 'square',
        };
        for (const [tag, marker] of Object.entries(shapes)) {
            const entry = CHARTS.find(
                (c) => c.tag === tag,
            ) as (typeof CHARTS)[number];
            const el = await chart({
                ...entry,
                props: { ...entry.props, legend: true },
            });
            const keys = [
                ...(legendOf(el)?.shadowRoot?.querySelectorAll<HTMLElement>(
                    '[part~="swatch"]',
                ) ?? []),
            ];
            expect(keys.length, tag).toBeGreaterThan(0);
            expect(
                keys.map((k) => k.dataset.marker),
                tag,
            ).toEqual(keys.map(() => marker));
        }
    });

    it('keeps the series when the change is cancelled', async () => {
        const el = (await chart({
            ...(CHARTS[0] as (typeof CHARTS)[number]),
            props: { series: TWO, labels: LABELS, legend: true },
        })) as Sized & { hiddenSeries: number[] };
        el.addEventListener('hmi-hidden-series-change', (e) =>
            e.preventDefault(),
        );
        (toggles(el)[1] as HTMLButtonElement).click();
        await el.updateComplete;
        expect(el.hiddenSeries).toEqual([]);
        expect(toggles(el)[1]?.getAttribute('aria-pressed')).toBe('true');
    });
});
