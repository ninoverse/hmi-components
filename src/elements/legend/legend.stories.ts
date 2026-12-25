import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../line-chart/line-chart.js';
import './legend.js';
import type { HmiLegend, LegendItem } from './legend.js';

type Args = Pick<HmiLegend, 'items' | 'align' | 'toggleable' | 'label'>;

const ITEMS: LegendItem[] = [
    { label: 'Revenue', color: 'var(--chart-1)' },
    { label: 'Costs', color: 'var(--chart-2)' },
    { label: 'Forecast', color: 'var(--chart-3)', inactive: true },
];

const meta = {
    title: 'Charts/Legend',
    component: 'hmi-legend',
    tags: ['autodocs'],
    args: { items: ITEMS, align: 'center', toggleable: false, label: 'Legend' },
    argTypes: {
        items: { control: 'object' },
        align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
        toggleable: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-legend
            .items=${args.items}
            align=${args.align}
            label=${args.label}
            ?toggleable=${args.toggleable}
        ></hmi-legend>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Legend } from \'@ninoverse/hmi-components/react/legend\'` — `<Legend align="start" items={items} />`. Each `label` is a string; a child with `slot="label-<index>"` takes richer content. Under a chart, prefer the chart’s own `legend` attribute.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const AlignStart: Story = { args: { align: 'start' } };

export const AlignEnd: Story = { args: { align: 'end' } };

/** `toggleable` makes each entry a button: a press flips its `inactive` and fires `hmi-change`. The legend is one Tab stop: the arrow keys move between entries. A chart's own `legend` is one. */
export const Toggleable: Story = { args: { toggleable: true } };

/** `inactive` draws a hollow key and crosses out the name; a screen reader hears `hidden-text` after it. */
export const WithInactive: Story = {
    args: {
        items: [
            { label: 'Revenue', color: 'var(--chart-1)' },
            { label: 'Costs', color: 'var(--chart-2)', inactive: true },
        ],
    },
};

/** `marker` shapes each key like what the chart draws: a square for bars and areas, a short line for a line, a dot for points. */
export const Markers: Story = {
    args: {
        items: [
            { label: 'Bars', color: 'var(--chart-1)' },
            { label: 'Line', color: 'var(--chart-2)', marker: 'line' },
            { label: 'Points', color: 'var(--chart-3)', marker: 'circle' },
            {
                label: 'Hidden line',
                color: 'var(--chart-4)',
                marker: 'line',
                inactive: true,
            },
        ],
    },
};

/** A long name wraps from its start, with its key on the first line, whatever `align` says. */
export const LongLabels: Story = {
    args: {
        align: 'end',
        toggleable: true,
        items: [
            {
                label: 'Revenue from subscriptions in Europe',
                color: 'var(--chart-1)',
            },
            { label: 'Costs', color: 'var(--chart-2)' },
            {
                label: 'Forecast for the second half',
                color: 'var(--chart-3)',
                inactive: true,
            },
        ],
    },
    render: (args) =>
        html`<div style="max-width: 220px">
            <hmi-legend
                .items=${args.items}
                align=${args.align}
                ?toggleable=${args.toggleable}
            ></hmi-legend>
        </div>`,
};

/** A chart's own `legend` attribute draws this legend from its series, in the chart's colours and shapes, and its entries hide and show them. */
export const ChartLegend: Story = {
    render: () =>
        html`<hmi-line-chart
            legend
            show-dots
            label="Revenue and costs"
            .labels=${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']}
            .series=${[
                { label: 'Revenue', data: [32, 40, 38, 50, 47, 60] },
                { label: 'Costs', data: [28, 30, 33, 31, 36, 38] },
            ]}
        ></hmi-line-chart>`,
};

/** `label-<index>` replaces a label's text with any element. */
export const RichLabel: Story = {
    render: (args) =>
        html`<hmi-legend .items=${args.items}>
            <span slot="label-0">Revenue <strong>(USD)</strong></span>
        </hmi-legend>`,
};
