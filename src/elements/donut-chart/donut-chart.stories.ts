import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './donut-chart.js';
import type { DonutChartItem, HmiDonutChart } from './donut-chart.js';

type Args = Pick<
    HmiDonutChart,
    | 'items'
    | 'width'
    | 'thickness'
    | 'gap'
    | 'label'
    | 'showTable'
    | 'legend'
    | 'patterns'
    | 'maxItems'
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
        legend: false,
        patterns: false,
        maxItems: 8,
        items: ITEMS,
        width: 220,
        thickness: 0.32,
        gap: 2,
        label: 'Traffic by source',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        legend: { control: 'boolean' },
        patterns: { control: 'boolean' },
        maxItems: { control: { type: 'number', min: 0 } },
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
            ?legend=${args.legend}
            ?patterns=${args.patterns}
            max-items=${args.maxItems}
            .items=${args.items}
            .width=${args.width}
            thickness=${args.thickness}
            gap=${args.gap}
            label=${args.label}
        >
            <span slot="center">100<br />visits</span>
        </hmi-donut-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { DonutChart } from \'@ninoverse/hmi-components/react/donut-chart\'` — `<DonutChart label="Traffic by source" items={segments}><span slot="center">1.2k</span></DonutChart>`. `items`, the segments, is a property. The hole is the `center` slot. Without `width` it fills the width of its box, drawn square. `gap` is in px, a quarter of `--hmi-base` by default.',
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

/** `legend` names each segment under the chart, and a press on an entry hides or shows it. */
export const WithLegend: Story = { args: { legend: true } };

/** `patterns` gives each segment a texture as well as a colour, so the segments stay apart without colour; an item's `pattern` picks its own. */
export const Patterns: Story = { args: { legend: true, patterns: true } };

/** Past `max-items`, 8 by default, the smallest items fold into one “Other” segment, last and in the outline colour; its tooltip names what it holds, and the table keeps every item. `max-items="0"` draws them all. */
export const ManyItems: Story = {
    args: {
        legend: true,
        items: [
            'Direct',
            'Search',
            'Social',
            'Referral',
            'Email',
            'Ads',
            'Partners',
            'Video',
            'Podcasts',
            'Print',
            'Events',
            'Other apps',
        ].map((label, i) => ({ label, value: 120 - i * 10 })),
    },
};

/** An item of zero, a negative value or none draws nothing but keeps its row in the table; a share under 1% is written to a decimal; a lone item is a whole ring, and with every segment hidden an empty ring keeps the chart's place. */
export const EdgeData: Story = {
    render: (args) =>
        html`<div style="display: flex; flex-wrap: wrap; gap: 24px">
            <hmi-donut-chart
                show-table
                width="180"
                label="Uneven"
                .items=${[
                    { label: 'Most', value: 994 },
                    { label: 'Tiny', value: 3 },
                    { label: 'Tiny too', value: 3 },
                    { label: 'None', value: 0 },
                    { label: 'Refunds', value: -5 },
                ]}
            ></hmi-donut-chart>
            <hmi-donut-chart
                width="180"
                label="One item"
                .items=${[{ label: 'All', value: 10 }]}
            >
                <span slot="center">100%</span>
            </hmi-donut-chart>
            <hmi-donut-chart
                legend
                width="180"
                label="All hidden"
                .hiddenSeries=${[0, 1, 2, 3]}
                .items=${args.items}
            ></hmi-donut-chart>
        </div>`,
};

/** Right to left, the legend and the table mirror, and the centre stays over the hole. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl" lang="ar" style="width: 320px">
            <hmi-donut-chart
                legend
                width="200"
                .items=${args.items}
                label=${args.label}
            >
                <span slot="center">١٠٠</span>
            </hmi-donut-chart>
        </div>`,
};

/** `value-format` and `locale` write the values, in the tooltip and the table alike. */
export const Currency: Story = {
    render: (args) =>
        html`<hmi-donut-chart
            show-table
            locale="de-DE"
            .valueFormat=${{ style: 'currency', currency: 'EUR' }}
            .items=${args.items}
            .width=${args.width}
            label="Revenue by source"
        >
            <span slot="center">100 €</span>
        </hmi-donut-chart>`,
};

/** In a small card, the centre text shrinks with the hole, from 1.5 to 4 times `--hmi-base`. */
export const InCard: Story = {
    render: (args) =>
        html`<div
            style="display: inline-flex; gap: 16px; align-items: center; padding: 16px; border-radius: 12px; background: var(--surface-container)"
        >
            <hmi-donut-chart width="96" .items=${args.items} label=${args.label}>
                <span slot="center">1.2k</span>
            </hmi-donut-chart>
            <span>Traffic by source</span>
        </div>`,
};
