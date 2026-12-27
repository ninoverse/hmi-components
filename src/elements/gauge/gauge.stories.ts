import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import './gauge.js';
import type { HmiGauge } from './gauge.js';

type Args = Pick<
    HmiGauge,
    | 'min'
    | 'max'
    | 'color'
    | 'trackColor'
    | 'thickness'
    | 'width'
    | 'hideValue'
    | 'hideScale'
    | 'label'
> & {
    value: number;
    low: number | undefined;
    high: number | undefined;
    optimum: number | undefined;
};

const meta = {
    title: 'Charts/Gauge',
    component: 'hmi-gauge',
    tags: ['autodocs'],
    args: {
        value: 72,
        min: 0,
        max: 100,
        low: undefined,
        high: undefined,
        optimum: undefined,
        color: '',
        trackColor: 'var(--on-panel-track, var(--surface-container-highest))',
        thickness: 0.22,
        width: 200,
        hideValue: false,
        hideScale: false,
        label: '',
    },
    argTypes: {
        value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
        min: { control: 'number' },
        max: { control: 'number' },
        low: { control: 'number' },
        high: { control: 'number' },
        optimum: { control: 'number' },
        color: { control: 'text' },
        trackColor: { control: 'text' },
        thickness: {
            control: { type: 'range', min: 0.05, max: 0.5, step: 0.01 },
        },
        width: { control: 'number' },
        hideValue: { control: 'boolean' },
        hideScale: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-gauge
            value=${args.value}
            min=${args.min}
            max=${args.max}
            low=${ifDefined(args.low)}
            high=${ifDefined(args.high)}
            optimum=${ifDefined(args.optimum)}
            color=${args.color}
            track-color=${args.trackColor}
            thickness=${args.thickness}
            .width=${args.width}
            ?hide-value=${args.hideValue}
            ?hide-scale=${args.hideScale}
            label=${args.label}
        ></hmi-gauge>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Gauge } from \'@ninoverse/hmi-components/react/gauge\'` — `<Gauge value={72} high={85} optimum={0} label="CPU load" />`. The value is written inside the dial, and `min` and `max` under its ends; `hideScale` drops them. The `caption` slot replaces the value; `hideValue` shows just the dial. `low`, `high` and `optimum` colour the arc as on the meter. Without `width` it fills the width of its box, 1.6 times as wide as tall.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** The value inside the dial, and the scale's ends under it. */
export const Default: Story = {};

/** The `caption` slot replaces the value, such as with a unit `Intl` doesn't have. Put the number in it: screen readers hear it after the value. */
export const WithCaption: Story = {
    render: (args) =>
        html`<hmi-gauge value="4.2" max="6" .width=${args.width} label="Line pressure">
            <span slot="caption">4.2 bar</span>
        </hmi-gauge>`,
};

/** `hide-value` and `hide-scale`: just the dial. */
export const DialOnly: Story = {
    args: { hideValue: true, hideScale: true },
};

/** A scale that doesn't start at 0. */
export const CustomRange: Story = {
    render: () =>
        html`<hmi-gauge value="40" min="20" max="80" width="200" label="Oil temperature"></hmi-gauge>`,
};

/** `value-format` writes the value and the scale's ends with a unit or as a percentage. */
export const Units: Story = {
    render: () =>
        html`<div style="display: flex; gap: 32px; flex-wrap: wrap">
            <hmi-gauge value="21.5" min="-20" max="40" width="200" value-format='{"style":"unit","unit":"celsius"}' label="Outside"></hmi-gauge>
            <hmi-gauge value="0.72" max="1" width="200" value-format='{"style":"percent"}' label="Disk"></hmi-gauge>
        </div>`,
};

/** `low`, `high` and `optimum`, as on `hmi-meter`: here the lower the better, so up to 70 is green, to 85 amber, and from 85 red. Say the level in words too. */
export const Thresholds: Story = {
    render: () =>
        html`<div style="display: flex; gap: 32px; flex-wrap: wrap">
            ${[45, 78, 92].map(
                (v) =>
                    html`<hmi-gauge value=${v} low="70" high="85" optimum="0" width="160" label="Spindle load"
                        ><span slot="caption">${v}%${v >= 85 ? ', high' : ''}</span></hmi-gauge
                    >`,
            )}
        </div>`,
};

export const Colours: Story = {
    render: () =>
        html`<div style="display: flex; gap: 32px; align-items: flex-end">
            <hmi-gauge value="72" width="200"></hmi-gauge>
            <hmi-gauge value="45" color="var(--success)" width="160"></hmi-gauge>
            <hmi-gauge value="88" color="var(--error)" thickness="0.34" width="160"></hmi-gauge>
        </div>`,
};

/** Right to left the dial fills from the right, and the scale mirrors. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar">
            <hmi-gauge value="30" width="200" label="الحمل"></hmi-gauge>
        </div>`,
};

export const InCard: Story = {
    render: () =>
        html`<hmi-card style="max-width: 280px">
            <hmi-gauge value="64" label="CPU load"></hmi-gauge>
        </hmi-card>`,
};

/** Without `width` it fills its box, and the value grows with the dial. */
export const FillsItsBox: Story = {
    render: () =>
        html`<div style="width: min(100%, 480px)">
            <hmi-gauge value="72" label="Load"></hmi-gauge>
        </div>`,
};
