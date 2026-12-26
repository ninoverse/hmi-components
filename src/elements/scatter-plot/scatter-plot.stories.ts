import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './scatter-plot.js';
import type { HmiScatterPlot, ScatterPlotSeries } from './scatter-plot.js';

type Args = Pick<
    HmiScatterPlot,
    | 'series'
    | 'width'
    | 'height'
    | 'xMin'
    | 'xMax'
    | 'yMin'
    | 'yMax'
    | 'zero'
    | 'xTicks'
    | 'yTicks'
    | 'xLabel'
    | 'yLabel'
    | 'radius'
    | 'shapes'
    | 'label'
    | 'showTable'
    | 'legend'
>;

const SERIES: ScatterPlotSeries[] = [
    {
        label: 'Group A',
        data: [
            { x: 12, y: 22 },
            { x: 20, y: 35 },
            { x: 28, y: 30 },
            { x: 35, y: 48 },
            { x: 42, y: 44 },
            { x: 50, y: 60 },
        ],
    },
    {
        label: 'Group B',
        data: [
            { x: 15, y: 12 },
            { x: 24, y: 18 },
            { x: 30, y: 16 },
            { x: 38, y: 26 },
            { x: 46, y: 22 },
            { x: 55, y: 33 },
        ],
    },
];

const COUNTRIES: ScatterPlotSeries[] = [
    {
        label: 'Europe',
        data: [
            { x: 45000, y: 81.3, label: 'Germany' },
            { x: 52000, y: 82.1, label: 'Netherlands' },
            { x: 38000, y: 80.6, label: 'Italy' },
            { x: 31000, y: 77.4, label: 'Poland' },
            { x: 18000, y: 75.8, label: 'Bulgaria' },
        ],
    },
    {
        label: 'Asia',
        data: [
            { x: 42000, y: 84.5, label: 'Japan' },
            { x: 12000, y: 76.9, label: 'China' },
            { x: 2300, y: 70.2, label: 'India' },
            { x: 9000, y: 73.6, label: 'Thailand' },
            { x: 60000, y: 83.4, label: 'Singapore' },
        ],
    },
    {
        label: 'Africa',
        data: [
            { x: 2100, y: 63.7, label: 'Kenya' },
            { x: 6500, y: 71.4, label: 'Morocco' },
            { x: 900, y: 61.2, label: 'Uganda' },
            { x: 4000, y: 66.8, label: 'Egypt' },
        ],
    },
];

/** A cloud of `count` points around `cx`, `cy`, the same every time. */
const cloud = (seed: number, cx: number, cy: number, count = 300) => {
    let s = seed;
    const next = () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
    return Array.from({ length: count }, () => {
        const a = next() * 2 * Math.PI;
        const d = Math.sqrt(-2 * Math.log(next() + 1e-9)) * 9;
        return {
            x: Number((cx + d * Math.cos(a)).toFixed(1)),
            y: Number((cy + d * Math.sin(a)).toFixed(1)),
        };
    });
};

const meta = {
    title: 'Charts/ScatterPlot',
    component: 'hmi-scatter-plot',
    tags: ['autodocs'],
    args: {
        showTable: false,
        legend: false,
        series: SERIES,
        width: 560,
        height: 280,
        xMin: undefined,
        xMax: undefined,
        yMin: undefined,
        yMax: undefined,
        zero: false,
        xTicks: 5,
        yTicks: 4,
        xLabel: '',
        yLabel: '',
        radius: undefined,
        shapes: false,
        label: 'Height versus weight by group',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        legend: { control: 'boolean' },
        series: { control: 'object' },
        width: { control: 'number' },
        height: { control: 'number' },
        xMin: { control: 'number' },
        xMax: { control: 'number' },
        yMin: { control: 'number' },
        yMax: { control: 'number' },
        zero: { control: 'boolean' },
        xTicks: { control: 'number' },
        yTicks: { control: 'number' },
        xLabel: { control: 'text' },
        yLabel: { control: 'text' },
        radius: { control: 'number' },
        shapes: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-scatter-plot
            ?show-table=${args.showTable}
            ?legend=${args.legend}
            ?zero=${args.zero}
            ?shapes=${args.shapes}
            .series=${args.series}
            width=${ifDefined(args.width)}
            height=${args.height}
            .xMin=${args.xMin}
            .xMax=${args.xMax}
            .yMin=${args.yMin}
            .yMax=${args.yMax}
            x-ticks=${args.xTicks}
            y-ticks=${args.yTicks}
            x-label=${args.xLabel}
            y-label=${args.yLabel}
            .radius=${args.radius}
            label=${args.label}
        ></hmi-scatter-plot>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { ScatterPlot } from \'@ninoverse/hmi-components/react/scatter-plot\'` — `<ScatterPlot label="Height versus weight" xLabel="Height" yLabel="Weight" series={series} />`. `series` is a property: each series’ `data` is a list of `{ x, y, label? }`, and its `shape` the shape of its points. Both axes fit the data, or take zero in with `zero`; `x-label` and `y-label` say what they measure, and `x-format` and `y-format` how each is written. Without `width` it fills the width of its box; the height is `height`, `aspect` or `fit-height`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

export const SingleSeries: Story = {
    args: { series: [SERIES[0] as ScatterPlotSeries] },
};

/** The `x-min`, `x-max`, `y-min` and `y-max` ends fix the ranges. */
export const FixedRanges: Story = {
    args: { xMin: 0, xMax: 100, yMin: 0, yMax: 100, radius: 6 },
};

/** `legend` names each series under the chart, and a press on an entry hides or shows it. */
export const WithLegend: Story = { args: { legend: true } };

/** `x-label` and `y-label` say what the axes measure, and a point's `label` names it, after its series, in the tooltip and the table. `x-format` writes GDP as dollars. */
export const AxisTitlesAndNames: Story = {
    args: {
        series: COUNTRIES,
        legend: true,
        xLabel: 'GDP per head',
        yLabel: 'Life expectancy (years)',
        label: 'GDP per head against life expectancy',
        height: 320,
    },
    render: (args) =>
        html`<hmi-scatter-plot
            ?legend=${args.legend}
            .series=${args.series}
            width=${ifDefined(args.width)}
            height=${args.height}
            x-label=${args.xLabel}
            y-label=${args.yLabel}
            x-format='{"style":"currency","currency":"USD","maximumFractionDigits":0}'
            label=${args.label}
        ></hmi-scatter-plot>`,
};

/** `shapes` gives the series circles, squares, triangles, diamonds, crosses and stars in turn, each the circle’s size, so colour is not the only cue; the legend’s keys draw the same shapes. */
export const Shapes: Story = {
    args: {
        shapes: true,
        legend: true,
        series: Array.from({ length: 10 }, (_, k) => ({
            label: `Series ${k + 1}`,
            data: Array.from({ length: 6 }, (_, i) => ({
                x: (i * 17 + k * 9) % 100,
                y: (i * 29 + k * 13) % 100,
            })),
        })),
        label: 'Ten series in shapes',
    },
};

/** Both axes fit the data, here 980 to 1,020 and 50 to 60; `zero` takes zero in. Years on x take `x-format` without grouping. */
export const EdgeData: Story = {
    render: () =>
        html`<div style="display: grid; gap: 16px">
            <hmi-scatter-plot
                label="Index, far from zero"
                height="200"
                .series=${[
                    {
                        label: 'Index',
                        data: [985, 1002, 996, 1018, 1009, 1012].map(
                            (y, i) => ({
                                x: 50 + i * 2,
                                y,
                            }),
                        ),
                    },
                ]}
            ></hmi-scatter-plot>
            <hmi-scatter-plot
                label="Births by year"
                height="200"
                x-label="Year"
                x-format='{"useGrouping":false}'
                .series=${[
                    {
                        label: 'Births',
                        data: [1990, 1995, 2000, 2005, 2010, 2015, 2020].map(
                            (x, i) => ({ x, y: 30 + i * 3 + (i % 2) * 4 }),
                        ),
                    },
                ]}
            ></hmi-scatter-plot>
            <hmi-scatter-plot
                label="Points on one spot, a gap and big numbers"
                height="200"
                .series=${[
                    {
                        label: 'Bytes',
                        data: [
                            { x: 1e6, y: 1.2e9 },
                            { x: 1e6, y: 1.2e9 },
                            { x: 3e6, y: null },
                            { x: 5e6, y: 3.1e9 },
                            { x: 9e6, y: 4e9 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>
        </div>`,
};

/** 2,000 points in two clouds: each dot is solid, with a thin edge in the surface’s colour, so touching dots stay apart. */
export const LargeData: Story = {
    args: {
        legend: true,
        series: [
            { label: 'Control', data: cloud(3, 45, 50, 1000) },
            { label: 'Treatment', data: cloud(11, 55, 58, 1000) },
        ],
        label: 'Two overlapping clouds',
        radius: 3,
    },
};

export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-scatter-plot
                legend
                .series=${args.series}
                label=${args.label}
            ></hmi-scatter-plot>
        </div>`,
};
