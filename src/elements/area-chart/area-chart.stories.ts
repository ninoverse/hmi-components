import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './area-chart.js';
import type { AreaChartSeries, HmiAreaChart } from './area-chart.js';

type Args = Pick<
    HmiAreaChart,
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
    | 'patterns'
>;

const SERIES: AreaChartSeries[] = [
    { label: 'Pro', data: [20, 28, 26, 35, 40, 52] },
    { label: 'Free', data: [12, 15, 18, 16, 22, 25] },
];

const PLATFORMS: AreaChartSeries[] = [
    { label: 'Web', data: [40, 42, 45, 48, 50, 55] },
    { label: 'iOS', data: [30, 33, 35, 36, 40, 42] },
    { label: 'Android', data: [25, 28, 30, 34, 37, 41] },
];

const meta = {
    title: 'Charts/AreaChart',
    component: 'hmi-area-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        noDecimate: false,
        legend: false,
        series: SERIES,
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        width: undefined,
        height: 280,
        min: undefined,
        max: undefined,
        yTicks: 4,
        label: 'Monthly active users by tier',
        stack: undefined,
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
        patterns: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-area-chart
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
            label=${args.label}
        ></hmi-area-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { AreaChart } from \'@ninoverse/hmi-components/react/area-chart\'` — `<AreaChart label="Monthly active users" labels={labels} series={series} stack="normal" />`. `series` and `labels` are properties: each series’ `data` is a list of numbers, or of `{ label, value }`, and its `dash` a line pattern. The series overlap from zero, or pile up with `stack`: `normal` for the total, `percent` for each series’ share. Without `width` it fills the width of its box; the height is `height`, `aspect` or `fit-height`.',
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
    args: { series: [SERIES[0] as AreaChartSeries] },
};

/** `legend` names each series under the chart, and a press on an entry hides or shows it. */
export const WithLegend: Story = { args: { legend: true } };

/**
 * `stack="normal"` piles each series on those before it: each band's
 * thickness is its series' value, and the top line is the total, which the
 * tooltip ends with.
 */
export const Stacked: Story = {
    args: {
        label: 'Monthly users by platform',
        series: PLATFORMS,
        stack: 'normal',
        legend: true,
    },
};

/** `stack="percent"` makes each month's pile 100%, so each band is its series' share. */
export const PercentStacked: Story = {
    args: {
        label: 'Share of monthly users by platform',
        series: PLATFORMS,
        stack: 'percent',
        legend: true,
    },
};

/** A value with no value beside it, alone between gaps or a single category, is drawn as a dot. */
export const Gaps: Story = {
    args: {
        label: 'Sensor readings with gaps',
        series: [{ label: 'Sensor', data: [5, null, 7, null, null, 4, 6] }],
        labels: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    },
};

/**
 * A series' `dash` draws its line dashed, dotted or dash-dot, and `patterns`
 * gives the series those patterns in turn, so equal series both show, and
 * series past the eighth, where the colours start again, stay apart. The
 * legend's keys draw the same lines. The more series overlap, the fainter
 * each fill, and every line is drawn over every fill.
 */
export const ManySeries: Story = {
    args: {
        label: 'Ten series',
        legend: true,
        patterns: true,
        series: Array.from({ length: 10 }, (_, k) => ({
            label: `Series ${k + 1}`,
            data: [0, 1, 2, 3, 4, 5].map(
                (i) => 10 + k * 4 + ((i * (k + 3)) % 7),
            ),
        })),
    },
};

/** The axes don't mirror right to left: the value labels stay left of the plot. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-area-chart
                legend
                .series=${args.series}
                .labels=${args.labels}
                label=${args.label}
            ></hmi-area-chart>
        </div>`,
};
