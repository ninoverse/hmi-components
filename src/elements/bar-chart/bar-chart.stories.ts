import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './bar-chart.js';
import type { BarChartSeries, HmiBarChart } from './bar-chart.js';

type Args = Pick<
    HmiBarChart,
    | 'series'
    | 'labels'
    | 'width'
    | 'height'
    | 'min'
    | 'max'
    | 'yTicks'
    | 'label'
    | 'showTable'
    | 'noDecimate'
    | 'legend'
    | 'stack'
    | 'orientation'
    | 'patterns'
>;

const SERIES: BarChartSeries[] = [
    { label: 'Product A', data: [42, 55, 48, 63] },
    { label: 'Product B', data: [30, 38, 44, 40] },
];

const PLATFORMS: BarChartSeries[] = [
    { label: 'Web', data: [40, 42, 45, 48] },
    { label: 'iOS', data: [30, 33, 35, 36] },
    { label: 'Android', data: [25, 28, 30, 34] },
];

const REGIONS = [
    'North America',
    'South America',
    'Western Europe',
    'Middle East and North Africa',
    'Sub-Saharan Africa',
    'East Asia',
];

const meta = {
    title: 'Charts/BarChart',
    component: 'hmi-bar-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        noDecimate: false,
        legend: false,
        series: SERIES,
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        width: undefined,
        height: 280,
        min: undefined,
        max: undefined,
        yTicks: 4,
        label: 'Quarterly units by product',
        stack: undefined,
        orientation: 'vertical',
        patterns: false,
    },
    argTypes: {
        showTable: { control: 'boolean' },
        noDecimate: { control: 'boolean' },
        legend: { control: 'boolean' },
        series: { control: 'object' },
        labels: { control: 'object' },
        width: { control: 'number' },
        height: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        yTicks: { control: 'number' },
        label: { control: 'text' },
        stack: { control: 'select', options: [undefined, 'normal', 'percent'] },
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal'],
        },
        patterns: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-bar-chart
            ?show-table=${args.showTable}
            ?no-decimate=${args.noDecimate}
            ?legend=${args.legend}
            ?patterns=${args.patterns}
            .series=${args.series}
            .labels=${args.labels}
            width=${ifDefined(args.width)}
            height=${args.height}
            .min=${args.min}
            .max=${args.max}
            y-ticks=${args.yTicks}
            stack=${ifDefined(args.stack)}
            orientation=${ifDefined(args.orientation)}
            label=${args.label}
        ></hmi-bar-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { BarChart } from \'@ninoverse/hmi-components/react/bar-chart\'` — `<BarChart label="Quarterly units" labels={labels} series={series} stack="normal" />`. `series` and `labels` are properties: each series’ `data` is a list of numbers, or of `{ label, value }`, and its `pattern` a texture. The series stand side by side, or pile up with `stack`: `normal` for the total, `percent` for each series’ share. `orientation="horizontal"` runs the bars across. Without `width` it fills the width of its box; the height is `height`, `aspect` or `fit-height`.',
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
    args: { series: [SERIES[0] as BarChartSeries] },
};

/** A negative value hangs below the line at zero, its far end rounded. */
export const WithNegatives: Story = {
    args: {
        series: [{ label: 'Change', data: [12, -8, 20, -15] }],
        min: -20,
        max: 20,
    },
};

/** `legend` names each series under the chart, and a press on an entry hides or shows it. */
export const WithLegend: Story = { args: { legend: true } };

/**
 * A missing value leaves its slot empty, and a zero draws no bar: the
 * tooltip and the table tell them apart.
 */
export const GapsAndZeros: Story = {
    args: {
        label: 'Units with a missing quarter',
        series: [
            { label: 'Product A', data: [42, null, 48, 0] },
            { label: 'Product B', data: [30, 38, 0, 40] },
        ],
    },
};

/**
 * `stack="normal"` piles each series on those before it, one bar a category:
 * the bar's end is the total, which the tooltip ends with.
 */
export const Stacked: Story = {
    args: {
        label: 'Quarterly users by platform',
        series: PLATFORMS,
        stack: 'normal',
        legend: true,
    },
};

/** `stack="percent"` makes each category's pile 100%, so each segment is its series' share. */
export const PercentStacked: Story = {
    args: {
        label: 'Share of quarterly users by platform',
        series: PLATFORMS,
        stack: 'percent',
        legend: true,
    },
};

/**
 * `orientation="horizontal"` runs the bars across and the categories down
 * the side, where long names have room. A name longer than a third of the width ends in an
 * ellipsis; the tooltip and the table give it in full.
 */
export const Horizontal: Story = {
    args: {
        label: 'Units by region',
        orientation: 'horizontal',
        height: 320,
        labels: REGIONS,
        series: [{ label: 'Units', data: [64, 38, 52, 27, 18, 71] }],
    },
};

/** Long names under vertical bars take two lines, then end in an ellipsis. */
export const LongNames: Story = {
    args: {
        label: 'Units by region',
        labels: REGIONS,
        series: [{ label: 'Units', data: [64, 38, 52, 27, 18, 71] }],
    },
};

/**
 * A series' `pattern` fills its bars with stripes, dots or a cross-hatch, and
 * `patterns` hands the series those textures in turn, so the series stay
 * apart without colour, and past the eighth, where the colours start again.
 * The legend's keys and the tooltip show the same textures.
 */
export const ManySeries: Story = {
    args: {
        label: 'Ten series',
        legend: true,
        patterns: true,
        series: Array.from({ length: 10 }, (_, k) => ({
            label: `Series ${k + 1}`,
            data: [0, 1, 2, 3].map((i) => 10 + k * 4 + ((i * (k + 3)) % 7)),
        })),
    },
};

/**
 * Past 2px a bar, neighbouring categories merge, each run drawn as its peak,
 * so a spike among 2,000 days still shows. `no-decimate` draws every bar.
 */
export const Thinned: Story = {
    args: {
        label: 'Daily orders over 2,000 days',
        labels: Array.from({ length: 2000 }, (_, i) => `Day ${i + 1}`),
        series: [
            {
                label: 'Orders',
                data: Array.from({ length: 2000 }, (_, i) =>
                    i === 1337 ? 400 : 40 + ((i * 37) % 23),
                ),
            },
        ],
    },
};

/** The axes don't mirror right to left: the value labels stay left of the plot. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-bar-chart
                legend
                .series=${args.series}
                .labels=${args.labels}
                label=${args.label}
            ></hmi-bar-chart>
        </div>`,
};
