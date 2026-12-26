import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import './funnel-chart.js';
import type { FunnelChartItem, HmiFunnelChart } from './funnel-chart.js';

type Args = Pick<
    HmiFunnelChart,
    | 'items'
    | 'shape'
    | 'orientation'
    | 'width'
    | 'height'
    | 'gap'
    | 'labelWidth'
    | 'showValues'
    | 'label'
    | 'showTable'
>;

const ITEMS: FunnelChartItem[] = [
    { label: 'Visited', value: 1200 },
    { label: 'Signed up', value: 820 },
    { label: 'Activated', value: 540 },
    { label: 'Subscribed', value: 210 },
];

const meta = {
    title: 'Charts/FunnelChart',
    component: 'hmi-funnel-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        items: ITEMS,
        width: 500,
        showValues: true,
        label: 'Signup conversion funnel',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        items: { control: 'object' },
        shape: { control: 'inline-radio', options: ['bars', 'trapezoids'] },
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal'],
        },
        width: { control: 'number' },
        height: { control: 'number' },
        gap: { control: 'number' },
        labelWidth: { control: 'number' },
        showValues: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-funnel-chart
            ?show-table=${args.showTable}
            .items=${args.items}
            shape=${ifDefined(args.shape)}
            orientation=${ifDefined(args.orientation)}
            width=${ifDefined(args.width)}
            height=${ifDefined(args.height)}
            gap=${ifDefined(args.gap)}
            label-width=${ifDefined(args.labelWidth)}
            ?show-values=${args.showValues}
            label=${args.label}
        ></hmi-funnel-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { FunnelChart } from \'@ninoverse/hmi-components/react/funnel-chart\'` — `<FunnelChart label="Signup funnel" showValues items={stages} />`. `items`, the stages, is a property.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

/** Without `show-values`, each label is just the stage's name. */
export const NamesOnly: Story = {
    args: { showValues: false },
};

/** One cone, opted into with `shape="trapezoids"`: each stage runs from its own width down to the next one's. Bars, the default, keep each stage's size true to its own value. */
export const Trapezoids: Story = { args: { shape: 'trapezoids' } };

/** With `orientation="horizontal"` the stages run along the line, for a wide and short space such as a dashboard's strip, each label under its column; right to left, from the right. */
export const Horizontal: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: 24px; max-width: 900px">
            <hmi-funnel-chart
                orientation="horizontal"
                height="180"
                show-values
                .items=${args.items}
                label=${args.label}
            ></hmi-funnel-chart>
            <hmi-funnel-chart
                orientation="horizontal"
                shape="trapezoids"
                height="180"
                show-values
                .items=${args.items}
                label="As trapezoids"
            ></hmi-funnel-chart>
            <div dir="rtl" lang="ar">
                <hmi-funnel-chart
                    orientation="horizontal"
                    height="180"
                    show-values
                    label="مسار التسجيل"
                    .items=${[
                        { label: 'زيارة', value: 1200 },
                        { label: 'تسجيل', value: 820 },
                        { label: 'اشتراك', value: 210 },
                    ]}
                ></hmi-funnel-chart>
            </div>
        </div>`,
};

/** Every stage takes the first chart colour; a stage's own `color` picks it out. */
export const Highlighted: Story = {
    args: {
        items: [
            { label: 'Visited', value: 1200 },
            { label: 'Signed up', value: 820 },
            { label: 'Activated', value: 540, color: 'var(--chart-2)' },
            { label: 'Subscribed', value: 210 },
        ],
    },
};

/** A stage with no value, zero or a negative one draws no bar and keeps its row; a stage above zero is at least 1px wide, its share under 0.1% written “<0.1%”; a stage bigger than the first is shared against it; and with no stage above zero the chart keeps its height, named as having no data. */
export const EdgeData: Story = {
    render: () =>
        html`<div style="display: grid; gap: 24px; max-width: 520px">
            <hmi-funnel-chart
                show-values
                show-table
                height="200"
                label="Gaps"
                .items=${[
                    { label: 'Visited', value: 1200 },
                    { label: 'Not tracked', value: null },
                    { label: 'Refunds', value: -40 },
                    { label: 'Bought', value: 3 },
                ]}
            ></hmi-funnel-chart>
            <hmi-funnel-chart
                show-values
                height="160"
                label="A stage bigger than the first"
                .items=${[
                    { label: 'Visited', value: 500 },
                    { label: 'Viewed', value: 900 },
                    { label: 'Bought', value: 120 },
                ]}
            ></hmi-funnel-chart>
            <hmi-funnel-chart
                height="120"
                .items=${[{ label: 'Visited', value: 0 }]}
            ></hmi-funnel-chart>
        </div>`,
};

/** Without `height`, the chart grows with its stages, each bar at least 3 times `--hmi-base`, so every label has room; with a `height` too small, the labels thin out and the tooltip names every stage. */
export const ManyStages: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: 24px; max-width: 520px">
            <hmi-funnel-chart
                show-values
                label="Onboarding, 16 steps"
                .items=${Array.from({ length: 16 }, (_, i) => ({
                    label: `Step ${i + 1}`,
                    value: Math.round(1000 * 0.88 ** i),
                }))}
            ></hmi-funnel-chart>
            <hmi-funnel-chart
                height="160"
                label=${args.label}
                .items=${Array.from({ length: 16 }, (_, i) => ({
                    label: `Step ${i + 1}`,
                    value: Math.round(1000 * 0.88 ** i),
                }))}
            ></hmi-funnel-chart>
        </div>`,
};

/** The label column fits the longest name up to a third of the chart, cutting a longer one with an ellipsis; the tooltip and the table keep it whole. */
export const LongNames: Story = {
    args: {
        width: 360,
        items: [
            { label: 'Visited the landing page from a campaign', value: 1200 },
            { label: 'Started the free trial', value: 820 },
            { label: 'Paid', value: 210 },
        ],
    },
};

/** Without `width` it fills the width of its box, the label column included, and with `fit-height` it takes the height the page gives it. */
export const FillsItsBox: Story = {
    render: (args) =>
        html`<div style="width: 100%; max-width: 720px; height: 220px; display: flex">
            <hmi-funnel-chart
                fit-height
                show-values
                style="flex: 1"
                .items=${args.items}
                label=${args.label}
            ></hmi-funnel-chart>
        </div>`,
};

/** Right to left, the label column is on the left, and the table mirrors. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 480px">
            <hmi-funnel-chart
                show-values
                show-table
                label="مسار التسجيل"
                .items=${[
                    { label: 'زيارة', value: 1200 },
                    { label: 'تسجيل', value: 820 },
                    { label: 'اشتراك', value: 210 },
                ]}
            ></hmi-funnel-chart>
        </div>`,
};

/** `value-format` and `locale` write the values, in the labels, the tooltip and the table alike. */
export const Currency: Story = {
    render: (args) =>
        html`<hmi-funnel-chart
            show-values
            show-table
            locale="de-DE"
            .valueFormat=${{ style: 'currency', currency: 'EUR' }}
            .items=${[
                { label: 'Pipeline', value: 480000 },
                { label: 'Proposals', value: 210000 },
                { label: 'Won', value: 96000 },
            ]}
            .width=${args.width}
            label="Sales pipeline"
        ></hmi-funnel-chart>`,
};

/** In a card, the chart fills the card's width. */
export const InCard: Story = {
    render: (args) =>
        html`<hmi-card style="max-width: 520px">
            <strong slot="header">Sign-ups this month</strong>
            <hmi-funnel-chart
                show-values
                .items=${args.items}
                label=${args.label}
            ></hmi-funnel-chart>
        </hmi-card>`,
};
