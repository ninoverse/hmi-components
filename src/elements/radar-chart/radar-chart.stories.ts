import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../legend/legend.js';
import './radar-chart.js';
import type { HmiRadarChart, RadarChartSeries } from './radar-chart.js';

type Args = Pick<
    HmiRadarChart,
    | 'labels'
    | 'series'
    | 'width'
    | 'min'
    | 'max'
    | 'rings'
    | 'label'
    | 'showTable'
>;

const SERIES: RadarChartSeries[] = [
    {
        label: 'Alpha',
        data: [80, 65, 70, 55, 90, 60],
        color: 'var(--primary)',
    },
    {
        label: 'Beta',
        data: [55, 80, 45, 75, 60, 85],
        color: 'var(--tertiary)',
    },
];

const meta = {
    title: 'Charts/RadarChart',
    component: 'hmi-radar-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        labels: ['Speed', 'Power', 'Range', 'Defense', 'Control', 'Stamina'],
        series: SERIES,
        width: 340,
        min: undefined,
        max: undefined,
        rings: 4,
        label: 'Skill assessment by candidate',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        labels: { control: 'object' },
        series: { control: 'object' },
        width: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        rings: { control: 'number' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-radar-chart
            ?show-table=${args.showTable}
            .labels=${args.labels}
            .series=${args.series}
            .width=${args.width}
            .min=${args.min}
            .max=${args.max}
            rings=${args.rings}
            label=${args.label}
        ></hmi-radar-chart>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { RadarChart } from \'@ninoverse/hmi-components/react/radar-chart\'` — `<RadarChart label="Skill assessment" labels={axes} series={series} />`. `labels`, the axes, and `series` are properties. Without `width` it fills the width of its box, drawn square.',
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
    args: { series: [SERIES[0] as RadarChartSeries] },
};

/** Fewer rings, and a fixed scale so the polygons keep their size when the data changes. */
export const FixedScale: Story = {
    args: { rings: 2, min: 0, max: 100 },
};

/** Without `width` it fills the width of its box, drawn square, and with `fit-height` it is centred in the height the page gives it. */
export const FillsItsBox: Story = {
    render: (args) =>
        html`<div style="width: 100%; max-width: 640px; height: 280px; display: flex">
            <hmi-radar-chart
                fit-height
                style="flex: 1"
                .labels=${args.labels}
                .series=${args.series}
                label=${args.label}
            ></hmi-radar-chart>
        </div>`,
};

/** Each value can carry its axis, `{ label, value }`: the axes then come from the data. */
export const ValuesWithTheirAxes: Story = {
    args: {
        labels: [],
        series: [
            {
                label: 'Alpha',
                data: [
                    { label: 'Speed', value: 80 },
                    { label: 'Power', value: 65 },
                    { label: 'Range', value: 70 },
                    { label: 'Control', value: 90 },
                ],
            },
        ],
    },
};

/** A chart usually comes with a legend. */
export const WithLegend: Story = {
    render: (args) =>
        html`<div>
            <hmi-radar-chart
                .labels=${args.labels}
                .series=${args.series}
                .width=${args.width}
                label=${args.label}
            ></hmi-radar-chart>
            <hmi-legend
                align="start"
                .items=${[
                    { label: 'Alpha', color: 'var(--primary)' },
                    { label: 'Beta', color: 'var(--tertiary)' },
                ]}
            ></hmi-legend>
        </div>`,
};
