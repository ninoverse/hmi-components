import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../legend/legend.js';
import './line-chart.js';
import type { HmiLineChart, LineChartSeries } from './line-chart.js';

type Args = Pick<
    HmiLineChart,
    | 'series'
    | 'labels'
    | 'width'
    | 'height'
    | 'aspect'
    | 'min'
    | 'max'
    | 'yTicks'
    | 'showDots'
    | 'label'
    | 'description'
    | 'showTable'
>;

const SERIES: LineChartSeries[] = [
    {
        label: 'Revenue',
        data: [32, 40, 38, 50, 47, 60],
        color: 'var(--primary)',
    },
    {
        label: 'Costs',
        data: [28, 30, 33, 31, 36, 38],
        color: 'var(--tertiary)',
    },
];

const meta = {
    title: 'Charts/LineChart',
    component: 'hmi-line-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        series: SERIES,
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        width: undefined,
        height: 280,
        aspect: undefined,
        min: undefined,
        max: undefined,
        yTicks: 4,
        showDots: false,
        label: 'Monthly revenue and costs',
        description: '',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        series: { control: 'object' },
        labels: { control: 'object' },
        width: { control: 'number' },
        height: { control: 'number' },
        aspect: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        yTicks: { control: 'number' },
        showDots: { control: 'boolean' },
        label: { control: 'text' },
        description: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-line-chart
            ?show-table=${args.showTable}
            .series=${args.series}
            .labels=${args.labels}
            width=${ifDefined(args.width)}
            height=${args.height}
            aspect=${ifDefined(args.aspect)}
            .min=${args.min}
            .max=${args.max}
            y-ticks=${args.yTicks}
            ?show-dots=${args.showDots}
            label=${args.label}
            description=${args.description}
        ></hmi-line-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { LineChart } from \'@ninoverse/hmi-components/react/line-chart\'` — `<LineChart label="Monthly revenue" labels={labels} series={series} showDots />`. `series` and `labels` are properties: each series’ `data` is a list of numbers, or of `{ label, value }`, which brings its categories with it. Without `label` the chart names itself by its data. Without `width` it fills the width of its box; the height is `height`, `aspect` or `fit-height`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

export const WithDots: Story = { args: { showDots: true } };

/** `min` and `max` fix the value range. */
export const FixedRange: Story = { args: { min: 0, max: 100, yTicks: 5 } };

/** A chart usually comes with a legend. */
export const WithLegend: Story = {
    render: (args) =>
        html`<div>
            <hmi-line-chart
                .series=${args.series}
                .labels=${args.labels}
                width=${ifDefined(args.width)}
                height=${args.height}
                label=${args.label}
            ></hmi-line-chart>
            <hmi-legend
                align="start"
                .items=${[
                    { label: 'Revenue', color: 'var(--primary)' },
                    { label: 'Costs', color: 'var(--tertiary)' },
                ]}
            ></hmi-legend>
        </div>`,
};

/** A set `width` is drawn as it is; without one the chart fills its box. */
export const FixedWidth: Story = { args: { width: 400 } };

/** `aspect` derives the height from the width the chart fills. */
export const Aspect: Story = { args: { aspect: 3 } };

/** Charts in a flex row share it, and shrink with it. */
export const InAFlexRow: Story = {
    render: (args) =>
        html`<div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3)">
            ${['Sales', 'Returns'].map(
                (label) =>
                    html`<hmi-line-chart
                        style="flex: 1"
                        .series=${args.series}
                        .labels=${args.labels}
                        height="200"
                        label=${label}
                    ></hmi-line-chart>`,
            )}
        </div>`,
};

/** `fit-height` takes the height the page gives the chart: here a 320px box. */
export const FitHeight: Story = {
    render: (args) =>
        html`<div style="display: flex; flex-direction: column; height: 320px">
            <hmi-line-chart
                fit-height
                style="flex: 1"
                .series=${args.series}
                .labels=${args.labels}
                label=${args.label}
            ></hmi-line-chart>
        </div>`,
};

/**
 * Each value can carry its category, `{ label, value }`: the categories then
 * come from the data, in the order they first appear, and a category a series
 * has no value for is a gap. Here `labels` only sets the order, and Revenue
 * has no value for May. Without `label`, the chart names itself: “Line chart,
 * 2 series, Jan to Jun”.
 */
export const ValuesWithTheirCategories: Story = {
    args: {
        label: '',
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        series: [
            {
                label: 'Revenue',
                data: [
                    { label: 'Mar', value: 38 },
                    { label: 'Jan', value: 32 },
                    { label: 'Feb', value: 40 },
                    { label: 'Apr', value: 50 },
                    { label: 'Jun', value: 60 },
                ],
            },
            {
                label: 'Costs',
                data: [
                    { label: 'Jan', value: 28 },
                    { label: 'Feb', value: 30 },
                    { label: 'Apr', value: 31 },
                    { label: 'May', value: 36 },
                    { label: 'Jun', value: 38 },
                ],
            },
        ],
    },
};
