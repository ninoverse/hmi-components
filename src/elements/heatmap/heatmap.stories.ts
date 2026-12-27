import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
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
    | 'colorBelow'
    | 'pivot'
    | 'min'
    | 'max'
    | 'cellSize'
    | 'gap'
    | 'showValues'
    | 'noLegend'
    | 'legendOrientation'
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
        colorBelow: 'var(--chart-2, var(--tertiary))',
        pivot: undefined,
        min: undefined,
        max: undefined,
        cellSize: 40,
        gap: 4,
        showValues: true,
        noLegend: false,
        legendOrientation: 'horizontal',
        label: 'Weekly activity by hour',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        series: { control: 'object' },
        labels: { control: 'object' },
        color: { control: 'text' },
        colorBelow: { control: 'text' },
        pivot: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        cellSize: { control: 'number' },
        gap: { control: 'number' },
        showValues: { control: 'boolean' },
        noLegend: { control: 'boolean' },
        legendOrientation: {
            control: 'inline-radio',
            options: ['horizontal', 'vertical'],
        },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-heatmap
            ?show-table=${args.showTable}
            .series=${args.series}
            .labels=${args.labels}
            color=${args.color}
            color-below=${args.colorBelow}
            .pivot=${args.pivot}
            .min=${args.min}
            .max=${args.max}
            cell-size=${args.cellSize}
            gap=${args.gap}
            ?show-values=${args.showValues}
            ?no-legend=${args.noLegend}
            legend-orientation=${args.legendOrientation}
            label=${args.label}
        ></hmi-heatmap>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Heatmap } from \'@ninoverse/hmi-components/react/heatmap\'` — `<Heatmap label="Weekly activity" showValues series={rows} labels={days} />`. `series`, the rows, and `labels`, the columns, are properties. Each cell is a solid shade of `color` mixed into the surface, a missing value an empty outline, and a colour key under the grid numbers the scale. Without `width` it fills the width of its box, the cells shrinking to fit, up to `cellSize`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its data under it, the one screen readers read. */
export const WithTable: Story = { args: { showTable: true } };

/** Without labels or the key, the chart is just the cells. */
export const NoLabels: Story = {
    args: {
        series: SERIES.map((s) => ({ ...s, label: '' })),
        labels: [],
        showValues: false,
        noLegend: true,
    },
};

/** Another colour, and a fixed scale: the shades don't depend on the data's extent. */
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

/** Every value the same takes the middle shade; `min` above `max` is the same scale the right way round; a row with no values keeps its row, its cells empty; and with no value at all the chart keeps a row's room, named as having no data. */
export const EdgeData: Story = {
    render: () =>
        html`<div style="display: grid; gap: 24px; max-width: 520px">
            <hmi-heatmap
                show-values
                label="Every value the same"
                .labels=${['Mon', 'Tue', 'Wed']}
                .series=${[
                    { label: 'A', data: [5, 5, 5] },
                    { label: 'B', data: [5, 5, 5] },
                ]}
            ></hmi-heatmap>
            <hmi-heatmap
                show-values
                min="50"
                max="0"
                label="min above max"
                .labels=${['Mon', 'Tue', 'Wed']}
                .series=${[
                    { label: 'A', data: [0, 25, 50] },
                    { label: 'No values', data: [null, null, null] },
                ]}
            ></hmi-heatmap>
            <hmi-heatmap .series=${[]}></hmi-heatmap>
        </div>`,
};

/** A value that is `null`, `NaN` or missing leaves its cell an empty outline, which can't be taken for a low value, and the key says “No data”. */
export const MissingValues: Story = {
    args: {
        series: [
            { label: 'Morning', data: [4, null, 6, Number.NaN, 0] },
            { label: 'Midday', data: [null, 18] },
            { label: 'Evening', data: [7, 11, 9, 15, 24] },
        ],
    },
};

/** The row names take what the longest needs, up to a third of the width, a longer one cut with “…”; the column names show where they fit, the first and the last kept. Every name is in the tooltip and the table. */
export const LongNames: Story = {
    args: {
        labels: [
            'January 2026',
            'February 2026',
            'March 2026',
            'April 2026',
            'May 2026',
        ],
        series: [
            { label: 'Customer support tickets', data: [4, 8, 6, 12, 9] },
            { label: 'Engineering on-call pages', data: [14, 18, 22, 20, 16] },
            { label: 'Sales', data: [7, 11, 9, 15, 24] },
        ],
        showValues: false,
    },
    render: (args) =>
        html`<div style="max-width: 420px">
            <hmi-heatmap
                .series=${args.series}
                .labels=${args.labels}
                label="Load by team"
            ></hmi-heatmap>
        </div>`,
};

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A year by day, 7 rows of 52 weeks, 364 cells: the cells shrink to fit the width, and the week names thin out. Merge the data where it is past about 2,000 cells. */
export const Calendar: Story = {
    render: () =>
        html`<hmi-heatmap
            label="Commits by day, 2026"
            .labels=${Array.from({ length: 52 }, (_, w) => `W${w + 1}`)}
            .series=${DAYS.map((label, d) => ({
                label,
                data: Array.from(
                    { length: 52 },
                    (_, w) => ((d * 7 + w * 13) % 11) + (d < 5 ? 2 : 0),
                ),
            }))}
        ></hmi-heatmap>`,
};

/** Right to left, the grid mirrors: the row names on the right, the first column next to them, the key's lowest end on the right, and the arrow keys follow the drawing. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 420px">
            <hmi-heatmap
                show-values
                show-table
                label="النشاط الأسبوعي"
                .labels=${['الإثنين', 'الثلاثاء', 'الأربعاء']}
                .series=${[
                    { label: 'صباحاً', data: [4, 8, 6] },
                    { label: 'مساءً', data: [14, 18, 22] },
                ]}
            ></hmi-heatmap>
        </div>`,
};

/** In a card, the chart fills the card's width, its shades mixed from the surface. */
export const InCard: Story = {
    render: (args) =>
        html`<hmi-card style="max-width: 420px">
            <strong slot="header">Weekly activity</strong>
            <hmi-heatmap
                show-values
                .series=${args.series}
                .labels=${args.labels}
                label=${args.label}
            ></hmi-heatmap>
        </hmi-card>`,
};

/** `value-format` and `locale` write the values, the key's ends, the tooltip and the table; a value too long for its cell takes the compact form, “1,2 Mio. €”, or is left to the tooltip and the table. */
export const Currency: Story = {
    render: () =>
        html`<hmi-heatmap
            show-values
            show-table
            cell-size="64"
            locale="de-DE"
            .valueFormat=${{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
            label="Revenue by region"
            .labels=${['Q1', 'Q2', 'Q3', 'Q4']}
            .series=${[
                { label: 'North', data: [480, 1_200_000, 96_000, 310_000] },
                { label: 'South', data: [62_000, 210_000, 8_400, 1_900_000] },
            ]}
        ></hmi-heatmap>`,
};

/** With `pivot`, the scale diverges: gains shade towards `color`, losses towards `color-below`, the farther the stronger, and the pivot itself is the plain surface, ringed. The key shows both sides. */
export const Diverging: Story = {
    args: {
        pivot: 0,
        label: 'Change on last year, %',
        labels: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'],
        series: [
            { label: 'East', data: [-20, -10, 0, 10, 20] },
            { label: 'West', data: [-5, 5, -15, 15, 0] },
        ],
    },
};

/** `legend-orientation="vertical"` stands the key upright beside the last column, its highest end at the top; the cells shrink to leave it room. */
export const UprightKey: Story = {
    args: {
        legendOrientation: 'vertical',
        series: [
            { label: 'Morning', data: [4, 8, null, 12, 9] },
            ...SERIES.slice(1),
        ],
    },
};
