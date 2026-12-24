import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../legend/legend.js';
import './donut-chart.js';
import type { DonutChartItem, HmiDonutChart } from './donut-chart.js';

type Args = Pick<
    HmiDonutChart,
    'items' | 'width' | 'thickness' | 'gap' | 'label' | 'showTable'
>;

const ITEMS: DonutChartItem[] = [
    { label: 'Direct', value: 45 },
    { label: 'Search', value: 30 },
    { label: 'Social', value: 15 },
    { label: 'Referral', value: 10 },
];

const meta = {
    title: 'Charts/DonutChart',
    component: 'hmi-donut-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        items: ITEMS,
        width: 220,
        thickness: 0.32,
        gap: 2,
        label: 'Traffic by source',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        items: { control: 'object' },
        width: { control: 'number' },
        thickness: {
            control: { type: 'range', min: 0.05, max: 0.9, step: 0.01 },
        },
        gap: { control: { type: 'range', min: 0, max: 12, step: 1 } },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-donut-chart
            ?show-table=${args.showTable}
            .items=${args.items}
            .width=${args.width}
            thickness=${args.thickness}
            gap=${args.gap}
            label=${args.label}
        ></hmi-donut-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { DonutChart } from \'@ninoverse/hmi-components/react/donut-chart\'` — `<DonutChart label="Traffic by source" items={segments}><span slot="center">1.2k</span></DonutChart>`. `items`, the segments, is a property. The hole is the `center` slot. Without `width` it fills the width of its box, drawn square.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

/** The `center` slot fills the hole: a total, or a headline figure. */
export const WithCenter: Story = {
    render: (args) =>
        html`<hmi-donut-chart
            .items=${args.items}
            .width=${args.width}
            label=${args.label}
        >
            <span slot="center">1.2k<br />visits</span>
        </hmi-donut-chart>`,
};

/** A thicker ring and no gap between the segments. */
export const ThickAndTight: Story = {
    args: { thickness: 0.55, gap: 0 },
};

/** Without `width` it fills the width of its box, drawn square, and with `fit-height` it is centred in the height the page gives it. */
export const FillsItsBox: Story = {
    render: (args) =>
        html`<div style="width: 100%; max-width: 640px; height: 240px; display: flex">
            <hmi-donut-chart
                fit-height
                style="flex: 1"
                .items=${args.items}
                label=${args.label}
            >
                <span slot="center">1.2k<br />visits</span>
            </hmi-donut-chart>
        </div>`,
};

/** A chart usually comes with a legend, in the colours of the default palette. */
export const WithLegend: Story = {
    render: (args) =>
        html`<div style="display: flex; gap: 32px; align-items: center">
            <hmi-donut-chart
                .items=${args.items}
                .width=${args.width}
                label=${args.label}
            >
                <span slot="center">1.2k<br />visits</span>
            </hmi-donut-chart>
            <hmi-legend
                align="start"
                .items=${[
                    { label: 'Direct', color: 'var(--chart-1)' },
                    { label: 'Search', color: 'var(--chart-2)' },
                    { label: 'Social', color: 'var(--chart-3)' },
                    { label: 'Referral', color: 'var(--chart-4)' },
                ]}
            ></hmi-legend>
        </div>`,
};
