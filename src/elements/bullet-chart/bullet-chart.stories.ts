import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import './bullet-chart.js';
import type { HmiBulletChart } from './bullet-chart.js';

type Args = { caption: string } & Pick<
    HmiBulletChart,
    | 'target'
    | 'min'
    | 'max'
    | 'ranges'
    | 'rangeLabels'
    | 'color'
    | 'label'
    | 'description'
    | 'width'
    | 'captionWidth'
    | 'hideScale'
    | 'locale'
> & { value: number };

const meta = {
    title: 'Charts/BulletChart',
    component: 'hmi-bullet-chart',
    tags: ['autodocs'],
    args: {
        value: 78,
        target: 85,
        min: undefined,
        max: 100,
        ranges: [50, 75],
        rangeLabels: [],
        color: '',
        caption: 'Revenue',
        label: '',
        description: '',
        width: undefined,
        captionWidth: undefined,
        hideScale: false,
        locale: '',
    },
    argTypes: {
        value: { control: 'number' },
        target: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        ranges: { control: 'object' },
        rangeLabels: { control: 'object' },
        color: { control: 'text' },
        caption: {
            control: 'text',
            description: 'The text of the `caption` slot.',
        },
        label: { control: 'text' },
        description: { control: 'text' },
        width: { control: 'number' },
        captionWidth: { control: 'number' },
        hideScale: { control: 'boolean' },
        locale: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-bullet-chart
            value=${args.value}
            target=${ifDefined(args.target)}
            min=${ifDefined(args.min)}
            max=${ifDefined(args.max)}
            .ranges=${args.ranges}
            .rangeLabels=${args.rangeLabels}
            color=${args.color}
            label=${args.label}
            description=${args.description}
            width=${ifDefined(args.width)}
            caption-width=${ifDefined(args.captionWidth)}
            ?hide-scale=${args.hideScale}
            locale=${args.locale}
            >${args.caption ? html`<span slot="caption">${args.caption}</span>` : ''}</hmi-bullet-chart
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    "One measure against a target, on bands of poor, fair and good. React: `import { BulletChart } from '@ninoverse/hmi-components/react/bullet-chart'` — `<BulletChart value={78} target={85} max={100} ranges={[50, 75]} rangeLabels={['Poor', 'Fair', 'Good']}><span slot=\"caption\">Revenue</span></BulletChart>`. The bar runs from zero to the value, the tick marks the target, and the bands shade darker toward the end of the scale. `ranges` and `range-labels` take JSON in the attribute too. The scale under the track takes round numbers from the data, or from `min` and `max`; `hide-scale` drops it. The visible text at the start is the `caption` slot, above the track where the chart is narrow; `label` is the accessible name. Without `width` it fills the width of its box.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** The bar to the value, the tick at the target, three bands, and the scale under them. */
export const Default: Story = {};

/** `range-labels` names the bands under the scale, where each name fits its band, and the readout says the band the value is in. */
export const NamedBands: Story = {
    args: { rangeLabels: ['Poor', 'Fair', 'Good'] },
};

export const WithoutTarget: Story = {
    args: { target: undefined },
};

export const NoCaption: Story = {
    args: { caption: '', label: 'Revenue against target' },
};

/** A stack of KPIs, each with its own scale. The caption column keeps their tracks aligned; `caption-width` widens it. */
export const KpiStack: Story = {
    render: () =>
        html`<div style="display: flex; flex-direction: column; gap: 16px; max-width: 560px">
            <hmi-bullet-chart caption-width="120" value="78" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">Revenue, % of plan</span></hmi-bullet-chart
            >
            <hmi-bullet-chart caption-width="120" value="62" target="55" max="100" ranges="[40, 70]" color="var(--chart-2)"
                ><span slot="caption">Profit, % of plan</span></hmi-bullet-chart
            >
            <hmi-bullet-chart caption-width="120" value="4.1" target="4.5" max="5" ranges="[3, 4]" color="var(--chart-3)"
                ><span slot="caption">Satisfaction</span></hmi-bullet-chart
            >
            <hmi-bullet-chart caption-width="120" value="1840" target="1500" max="2500" ranges="[1000, 2000]" color="var(--chart-4)"
                ><span slot="caption">New customers</span></hmi-bullet-chart
            >
        </div>`,
};

/** `value-format` writes the scale and the readout with a currency or a unit; `locale` sets the language. */
export const Currency: Story = {
    render: () =>
        html`<hmi-bullet-chart
            locale="de"
            value="78250"
            target="85000"
            max="100000"
            ranges="[50000, 75000]"
            value-format='{"style":"currency","currency":"EUR","maximumFractionDigits":0}'
            ><span slot="caption">Umsatz</span></hmi-bullet-chart
        >`,
};

/** Data at the edges: a value past the scale ends in an arrow, a target past it is a wedge, a negative value runs left of zero, and one that isn't a number draws no bar. */
export const EdgeData: Story = {
    render: () =>
        html`<div style="display: flex; flex-direction: column; gap: 16px; max-width: 560px">
            <hmi-bullet-chart value="150" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">Over</span></hmi-bullet-chart
            >
            <hmi-bullet-chart value="60" target="130" max="100" ranges="[50, 75]"
                ><span slot="caption">Target past</span></hmi-bullet-chart
            >
            <hmi-bullet-chart value="-20" target="10" min="-50" max="50" ranges="[0, 25]"
                ><span slot="caption">Margin</span></hmi-bullet-chart
            >
            <hmi-bullet-chart value="abc" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">No value</span></hmi-bullet-chart
            >
        </div>`,
};

/** Right to left, the caption sits on the right, the bar grows leftwards, and the scale mirrors. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 560px">
            <hmi-bullet-chart value="78" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">الإيرادات</span></hmi-bullet-chart
            >
        </div>`,
};

/** Narrow, as in a card, the caption goes above the track. */
export const InCard: Story = {
    render: () =>
        html`<hmi-card style="max-width: 280px">
            <hmi-bullet-chart value="78" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >
        </hmi-card>`,
};

/** Without `width` it fills its box, and follows it. */
export const FillsItsBox: Story = {
    render: () =>
        html`<div style="width: min(100%, 720px)">
            <hmi-bullet-chart value="78" target="85" max="100" ranges="[50, 75]"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >
        </div>`,
};
