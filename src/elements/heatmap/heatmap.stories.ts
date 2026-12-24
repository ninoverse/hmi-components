import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './heatmap.js';
import type { HeatmapSeries, HmiHeatmap } from './heatmap.js';

const SERIES: HeatmapSeries[] = [
    { label: 'Morning', data: [4, 8, 6, 12, 9] },
    { label: 'Midday', data: [14, 18, 22, 20, 16] },
    { label: 'Evening', data: [7, 11, 9, 15, 24] },
];

type Args = Pick<
    HmiHeatmap,
    | 'series'
    | 'labels'
    | 'color'
    | 'min'
    | 'max'
    | 'cellSize'
    | 'gap'
    | 'showValues'
    | 'label'
    | 'showTable'
>;

const meta = {
    title: 'Charts/Heatmap',
    component: 'hmi-heatmap',
    tags: ['autodocs'],
    args: {
        showTable: false,
        series: SERIES,
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        color: 'var(--primary)',
        min: undefined,
        max: undefined,
        cellSize: 40,
        gap: 4,
        showValues: true,
        label: 'Weekly activity by hour',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        series: { control: 'object' },
        labels: { control: 'object' },
        color: { control: 'text' },
        min: { control: 'number' },
        max: { control: 'number' },
        cellSize: { control: 'number' },
        gap: { control: 'number' },
        showValues: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-heatmap
            ?show-table=${args.showTable}
            .series=${args.series}
            .labels=${args.labels}
            color=${args.color}
            .min=${args.min}
            .max=${args.max}
            cell-size=${args.cellSize}
            gap=${args.gap}
            ?show-values=${args.showValues}
            label=${args.label}
        ></hmi-heatmap>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Heatmap } from \'@ninoverse/hmi-components/react/heatmap\'` — `<Heatmap label="Weekly activity" showValues series={rows} labels={days} />`. `series`, the rows, and `labels`, the columns, are properties. Without `width` it fills the width of its box, the cells shrinking to fit, up to `cellSize`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

/** Without labels, the chart is just the cells. */
export const NoLabels: Story = {
    args: {
        series: SERIES.map((s) => ({ ...s, label: '' })),
        labels: [],
        showValues: false,
    },
};

/** Another colour, and a fixed scale: the opacity does not depend on the data's extent. */
export const FixedScale: Story = {
    args: { color: 'var(--tertiary)', min: 0, max: 50, cellSize: 48, gap: 6 },
};

/** In a narrow box the cells shrink to fit the columns in. */
export const Narrow: Story = {
    render: (args) =>
        html`<div style="width: 240px">
            <hmi-heatmap
                .series=${args.series}
                .labels=${args.labels}
                label=${args.label}
            ></hmi-heatmap>
        </div>`,
};
