import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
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
>;

const SERIES: AreaChartSeries[] = [
    { label: 'Pro', data: [20, 28, 26, 35, 40, 52], color: 'var(--primary)' },
    { label: 'Free', data: [12, 15, 18, 16, 22, 25], color: 'var(--tertiary)' },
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
        width: 560,
        height: 280,
        min: undefined,
        max: undefined,
        yTicks: 4,
        label: 'Monthly active users by tier',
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
    },
    render: (args) =>
        html`<hmi-area-chart
            ?show-table=${args.showTable}
            ?no-decimate=${args.noDecimate}
            ?legend=${args.legend}
            .series=${args.series}
            .labels=${args.labels}
            width=${args.width}
            height=${args.height}
            .min=${args.min}
            .max=${args.max}
            y-ticks=${args.yTicks}
            label=${args.label}
        ></hmi-area-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { AreaChart } from \'@ninoverse/hmi-components/react/area-chart\'` — `<AreaChart label="Monthly active users" labels={labels} series={series} />`. `series` and `labels` are properties. Without `width` it fills the width of its box; the height is `height`, `aspect` or `fit-height`.',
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
