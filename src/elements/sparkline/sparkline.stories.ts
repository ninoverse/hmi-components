import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './sparkline.js';
import type { HmiSparkline } from './sparkline.js';

type Args = Pick<
    HmiSparkline,
    | 'data'
    | 'width'
    | 'height'
    | 'color'
    | 'strokeWidth'
    | 'area'
    | 'marks'
    | 'noDecimate'
    | 'min'
    | 'max'
    | 'label'
    | 'description'
    | 'showTable'
>;

const meta = {
    title: 'Charts/Sparkline',
    component: 'hmi-sparkline',
    tags: ['autodocs'],
    args: {
        showTable: false,
        data: [4, 8, 5, 10, 7, 12, 9, 14],
        color: 'var(--primary)',
        area: false,
        marks: '',
        noDecimate: false,
        label: 'Upward trend',
        description: '',
    },
    argTypes: {
        showTable: { control: 'boolean' },
        data: { control: 'object' },
        width: { control: 'number' },
        height: { control: 'number' },
        color: { control: 'text' },
        strokeWidth: { control: 'number' },
        area: { control: 'boolean' },
        marks: {
            control: 'select',
            options: ['', 'last', 'high low', 'high low last', 'first last'],
        },
        noDecimate: { control: 'boolean' },
        min: { control: 'number' },
        max: { control: 'number' },
        label: { control: 'text' },
        description: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-sparkline
            ?show-table=${args.showTable}
            .data=${args.data}
            .width=${args.width}
            .height=${args.height ?? Number.NaN}
            color=${args.color}
            .strokeWidth=${args.strokeWidth}
            ?area=${args.area}
            marks=${args.marks}
            ?no-decimate=${args.noDecimate}
            .min=${args.min}
            .max=${args.max}
            label=${args.label ?? ''}
            description=${args.description ?? ''}
        ></hmi-sparkline>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Sparkline } from \'@ninoverse/hmi-components/react/sparkline\'` — `<Sparkline data={values} label="Upward trend" area marks="last" />`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `show-table` shows the table of its values under it, the one screen readers read, after its summary. */
export const WithTable: Story = { args: { showTable: true } };

/** `marks` puts a dot on the first, last, highest or lowest value. */
export const DownwardWithAreaAndMarks: Story = {
    args: {
        data: [14, 9, 11, 6, 8, 4, 5, 2],
        color: 'var(--error)',
        area: true,
        marks: 'high low last',
        label: 'Downward trend with area',
    },
};

/** A steady line runs through the middle. */
export const LargerFlat: Story = {
    args: {
        data: [6, 6, 7, 6, 8, 6, 7, 6],
        width: 200,
        height: 48,
        color: 'var(--tertiary)',
        strokeWidth: 3,
        area: true,
        label: 'Flat trend, larger',
    },
};

/** `min` and `max` fix the range, so several sparklines share a scale. */
export const FixedRange: Story = { args: { min: 0, max: 20 } };

/** `null` is a gap, and a value with a gap on each side is a dot. */
export const Gaps: Story = {
    args: {
        data: [3, 5, null, 8, null, 6, 4, 7, null, 9],
        label: 'Sign-ups, with days missing',
    },
};

/** Values may be named, such as by their month: the names head the table's rows and the summary's ends. */
export const NamedValues: Story = {
    args: {
        data: [
            { label: 'Jan', value: 32 },
            { label: 'Feb', value: 40 },
            { label: 'Mar', value: 36 },
            { label: 'Apr', value: 48 },
            { label: 'May', value: 44 },
            { label: 'Jun', value: 55 },
        ],
        marks: 'last',
        showTable: true,
        label: 'Revenue, Jan to Jun',
    },
};

/** In a sentence it is about as tall as a line of text, so the lines around it keep their spacing. */
export const InText: Story = {
    render: () =>
        html`<p style="max-width: 40ch">
            Orders held steady through the morning. Sign-ups
            <hmi-sparkline
                .data=${[4, 8, 5, 10, 7, 12, 9, 14]}
                marks="last"
                label="Sign-ups today"
            ></hmi-sparkline>
            rose to 14 by the evening, the best day this month, and the queue
            cleared before close.
        </p>`,
};

/** In a table column, one `min` and `max` give every row the same scale. */
export const InTable: Story = {
    render: () => {
        const rows: [string, number[]][] = [
            ['North', [3, 5, 4, 7, 8, 6, 9, 10, 12, 11, 13, 14]],
            ['South', [8, 9, 7, 9, 10, 8, 9, 8, 10, 9, 9, 9]],
            ['East', [5, 3, 4, 1, 2, 0, -1, -2, 0, -1, -3, -3]],
        ];
        return html`<table>
            <thead>
                <tr><th>Region</th><th>Last 12 weeks</th><th>Now</th></tr>
            </thead>
            <tbody>
                ${rows.map(
                    ([name, data]) =>
                        html`<tr>
                            <td>${name}</td>
                            <td>
                                <hmi-sparkline
                                    .data=${data}
                                    min="-3"
                                    max="14"
                                    marks="last"
                                    label=${`${name}, last 12 weeks`}
                                ></hmi-sparkline>
                            </td>
                            <td>${data[data.length - 1]}</td>
                        </tr>`,
                )}
            </tbody>
        </table>`;
    },
};

/** Right to left, time still runs left to right, and the shown table mirrors. */
export const RightToLeft: Story = {
    args: { showTable: true, area: true, marks: 'last' },
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-sparkline
                ?show-table=${args.showTable}
                .data=${args.data}
                ?area=${args.area}
                marks=${args.marks}
                label=${args.label ?? ''}
            ></hmi-sparkline>
        </div>`,
};

const walk = (count: number) => {
    let seed = 9;
    let value = 50;
    return Array.from({ length: count }, () => {
        seed = (seed * 16807) % 2147483647;
        value += (seed / 2147483647 - 0.5) * 4;
        return Math.round(value * 10) / 10;
    });
};

/** 10,000 values draw about one a pixel, each pixel keeping its lowest and highest value. */
export const LargeData: Story = {
    args: {
        data: walk(10000),
        width: 240,
        area: true,
        marks: 'high low',
        label: 'Load, last 10,000 samples',
    },
};
