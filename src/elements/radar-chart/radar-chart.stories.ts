import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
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
    | 'legend'
    | 'maxFills'
    | 'patterns'
    | 'showDots'
>;

const SERIES: RadarChartSeries[] = [
    { label: 'Alpha', data: [80, 65, 70, 55, 90, 60] },
    { label: 'Beta', data: [55, 80, 45, 75, 60, 85] },
];

const AXES = ['Speed', 'Power', 'Range', 'Defense', 'Control', 'Stamina'];

/** Five laptops, scored on six things. */
const LAPTOPS: RadarChartSeries[] = [
    { label: 'Alpha', data: [80, 65, 70, 55, 90, 60] },
    { label: 'Beta', data: [55, 85, 60, 75, 50, 80] },
    { label: 'Gamma', data: [90, 50, 85, 40, 65, 70] },
    { label: 'Delta', data: [60, 75, 45, 85, 70, 55] },
    { label: 'Epsilon', data: [70, 60, 75, 65, 40, 90] },
];

const meta = {
    title: 'Charts/RadarChart',
    component: 'hmi-radar-chart',
    tags: ['autodocs'],
    args: {
        showTable: false,
        legend: false,
        maxFills: 3,
        patterns: false,
        showDots: false,
        labels: AXES,
        series: SERIES,
        width: 340,
        min: undefined,
        max: undefined,
        rings: 4,
        label: 'Skill assessment by candidate',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        legend: { control: 'boolean' },
        maxFills: { control: 'number' },
        patterns: { control: 'boolean' },
        showDots: { control: 'boolean' },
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
            ?legend=${args.legend}
            ?patterns=${args.patterns}
            ?show-dots=${args.showDots}
            max-fills=${args.maxFills}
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
                    'React: `import { RadarChart } from \'@ninoverse/hmi-components/react/radar-chart\'` — `<RadarChart label="Skill assessment" labels={axes} series={series} />`. `labels`, the axes, and `series` are properties. Without `width` it fills the width of its box, drawn square. The rings sit on round numbers, with their values on chips on the top spoke; up to `max-fills` series (3) are filled, outlines past it, and the series the reader is on comes forward.',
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

/** About two rings, and a fixed scale so the outlines keep their size when the data changes. */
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

/** `legend` names each series under the chart, and a press on an entry hides or shows it. */
export const WithLegend: Story = { args: { legend: true } };

/** Past `max-fills` series shown, 3 by default, outlines only: the series the reader is on, by pointer or key, comes forward, filled, and the others fade. */
export const ManySeries: Story = {
    args: { series: LAPTOPS, legend: true, label: 'Laptops compared' },
};

/** `patterns` gives each series an outline pattern besides its colour, keyed in the legend. */
export const Patterns: Story = {
    args: { series: LAPTOPS, legend: true, patterns: true },
};

/** A missing value breaks the outline either side of its axis, and the series is drawn unfilled, with a dot at each value; a value outside `min` and `max` stops at the edge, its number kept in the tooltip and table. */
export const EdgeData: Story = {
    args: {
        min: 0,
        max: 100,
        showTable: true,
        series: [
            { label: 'Gap', data: [80, null, 70, 55, 90, 60] },
            { label: 'Clipped', data: [55, 140, 45, -20, 60, 85] },
        ],
    },
};

/** Long axis names end in “…”, and with many axes only the names that fit show; the tooltip and table keep them all. */
export const ManyAxes: Story = {
    args: {
        width: 420,
        labels: Array.from({ length: 36 }, (_, i) => `Week ${i + 1}`),
        series: [
            {
                label: 'Visits',
                data: Array.from({ length: 36 }, (_, i) =>
                    Math.round(50 + 40 * Math.sin(i / 3)),
                ),
            },
        ],
    },
};

/** On a right-to-left page the axes run anticlockwise, and the arrow keys with them. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-radar-chart
                legend
                width="340"
                .labels=${['السرعة', 'القوة', 'المدى', 'الدفاع', 'التحكم']}
                .series=${[
                    { label: 'ألف', data: [80, 65, 70, 55, 90] },
                    { label: 'باء', data: [55, 80, 45, 75, 60] },
                ]}
                label=${args.label}
            ></hmi-radar-chart>
        </div>`,
};

/** Ring values and the table in the page's language and `value-format`, here percentages in German. */
export const Formats: Story = {
    render: () =>
        html`<div lang="de">
            <hmi-radar-chart
                width="340"
                show-table
                value-format='{"style":"percent"}'
                .labels=${['Qualität', 'Preis', 'Service', 'Lieferung']}
                .series=${[{ label: 'Anteil', data: [0.42, 0.8, 0.15, 0.6] }]}
            ></hmi-radar-chart>
        </div>`,
};

/** In a card. */
export const InACard: Story = {
    render: (args) =>
        html`<hmi-card style="max-width: 420px">
            <hmi-radar-chart
                legend
                .labels=${args.labels}
                .series=${args.series}
                label=${args.label}
            ></hmi-radar-chart>
        </hmi-card>`,
};

/** With no values, it keeps its square and names itself “Radar chart, no data”. */
export const NoData: Story = { args: { series: [] } };
