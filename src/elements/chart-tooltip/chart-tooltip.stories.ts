import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../line-chart/line-chart.js';
import './chart-tooltip.js';
import type { ChartTooltipItem, HmiChartTooltip } from './chart-tooltip.js';

type Args = Pick<HmiChartTooltip, 'heading' | 'items'>;

const ITEMS: ChartTooltipItem[] = [
    { label: 'Revenue', value: '$48.2k', color: 'var(--chart-1)' },
    { label: 'Costs', value: '$31.7k', color: 'var(--chart-2)' },
];

const meta = {
    title: 'Charts/ChartTooltip',
    component: 'hmi-chart-tooltip',
    tags: ['autodocs'],
    args: { heading: 'Jan 2026', items: ITEMS },
    argTypes: { heading: { control: 'text' }, items: { control: 'object' } },
    render: (args) =>
        html`<hmi-chart-tooltip
            heading=${args.heading ?? ''}
            .items=${args.items}
        ></hmi-chart-tooltip>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { ChartTooltip } from '@ninoverse/hmi-components/react/chart-tooltip'` — `<ChartTooltip heading=\"Jan 2026\" items={items} />`. It renders the card only: position it on hover yourself. The charts show their own, in the top layer, against the mark the reader is on. `heading`, and a row's label and value, take richer content through the `heading`, `label-<index>` and `value-<index>` slots; a row's `marker` draws its key as the chart's legend does.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const NoHeading: Story = { args: { heading: undefined } };

/** A row without a `color` has no swatch. */
export const WithoutSwatch: Story = {
    args: {
        items: [
            { label: 'Revenue', value: '$48.2k' },
            { label: 'Costs', value: '$31.7k' },
        ],
    },
};

export const RichValue: Story = {
    render: (args) =>
        html`<hmi-chart-tooltip heading=${args.heading ?? ''} .items=${args.items}>
            <b slot="value-0">$48.2k ▲</b>
        </hmi-chart-tooltip>`,
};

/** A long label wraps beside its key; the value stays on one line, inside the card. */
export const LongLabels: Story = {
    args: {
        heading: 'Revenue by region, first half of 2026',
        items: [
            {
                label: 'Revenue from enterprise subscriptions in Europe and Africa',
                value: '$1,248,200',
                color: 'var(--chart-1)',
            },
            { label: 'Costs', value: '$31.7k', color: 'var(--chart-2)' },
            {
                label: 'Forecast for the second half of the year',
                value: '$2.1M',
                color: 'var(--chart-3)',
            },
        ],
    },
    render: (args) =>
        html`<hmi-chart-tooltip
            style="max-width: 320px"
            heading=${args.heading ?? ''}
            .items=${args.items}
        ></hmi-chart-tooltip>`,
};

/** A row's `marker` draws its key as the chart's legend does: a square, a short line or a dot. */
export const Markers: Story = {
    args: {
        items: [
            { label: 'Bars', value: '42', color: 'var(--chart-1)' },
            {
                label: 'Line',
                value: '37',
                color: 'var(--chart-2)',
                marker: 'line',
            },
            {
                label: 'Dots',
                value: '18',
                color: 'var(--chart-3)',
                marker: 'circle',
            },
        ],
    },
};

/** A chart shows its own tooltip on hover, focus or touch, above the mark it describes. */
export const InAChart: Story = {
    render: () =>
        html`<hmi-line-chart
            label="Revenue and costs"
            show-dots
            .labels=${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']}
            .series=${[
                { label: 'Revenue', data: [32, 40, 38, 50, 47, 60] },
                { label: 'Costs', data: [28, 30, 33, 31, 36, 38] },
            ]}
        ></hmi-line-chart>`,
};
