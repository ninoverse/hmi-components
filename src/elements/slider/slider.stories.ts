import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import './slider.js';
import type { HmiSlider, SliderMark } from './slider.js';

type Args = Pick<
    HmiSlider,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'min'
    | 'max'
    | 'step'
    | 'showValue'
    | 'formatValue'
    | 'disabled'
>;

const meta = {
    title: 'Components/Forms/Slider',
    component: 'hmi-slider',
    tags: ['autodocs'],
    args: {
        label: 'Volume',
        value: 40,
        min: 0,
        max: 100,
        step: 1,
        showValue: true,
        formatValue: '{value}%',
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        step: { control: 'number' },
        showValue: { control: 'boolean' },
        formatValue: { control: 'text' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-slider
            style="max-width: calc(var(--hmi-base, 8px) * 60)"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            value=${ifDefined(args.value)}
            min=${ifDefined(args.min)}
            max=${ifDefined(args.max)}
            step=${ifDefined(args.step)}
            format-value=${ifDefined(
                typeof args.formatValue === 'string'
                    ? args.formatValue
                    : undefined,
            )}
            ?show-value=${args.showValue}
            ?disabled=${args.disabled}
        ></hmi-slider>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Slider } from \'@ninoverse/hmi-components/react/slider\'` — `<Slider label="Volume" value={vol} onInput={(e) => setVol(e.detail.value as number)} showValue formatValue="{value}%" marks={[0, 50, 100]} />`. `onInput` is v5\'s `onChange` (while moving); `onChange` fires on release. `formatValue` is a `{value}` template string or, as a property, a function. `marks` takes numbers or `{ value, label }` objects; `snapToMarks` keeps the value on them and `stopIndicator` puts a dot at the end of the track.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Stepped: Story = {
    args: { label: 'Contrast', step: 5, value: 50, formatValue: undefined },
};

export const WithHint: Story = {
    args: { hint: 'Drag, or use the arrow keys.' },
};

export const WithError: Story = { args: { error: 'Too loud for night mode.' } };

export const Disabled: Story = { args: { disabled: true, value: 30 } };

export const NoValue: Story = { args: { showValue: false } };

const LEVELS: SliderMark[] = [
    { value: 0, label: 'Empty' },
    { value: 30, label: 'Low' },
    { value: 70, label: 'High' },
    { value: 100, label: 'Full' },
];

const column =
    'display: grid; gap: var(--space-8); max-width: calc(var(--hmi-base, 8px) * 60)';

/** `step="any"` drops the step grid, for a value as fine as the track. */
export const AnyStep: Story = {
    render: () =>
        html`<hmi-slider style="max-width: calc(var(--hmi-base, 8px) * 60)" label="Opacity" step="any" max="1" value="0.35" show-value></hmi-slider>`,
};

/** Named without `label`: a host `aria-label`, a `<label for>` or a wrapping `<label>`. */
export const Naming: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-slider aria-label="Balance" value="50"></hmi-slider>
            <label for="sl-story-for">Treble</label>
            <hmi-slider id="sl-story-for" value="30"></hmi-slider>
            <label>Brightness <hmi-slider value="70"></hmi-slider></label>
        </div>`,
};

/** In a form: the value goes out under `name`, and a reset brings back the value it started with. */
export const InAForm: Story = {
    render: () =>
        html`<form style=${column} @submit=${(event: Event) => event.preventDefault()}>
            <hmi-slider name="volume" label="Volume" value="40" show-value format-value="{value}%"></hmi-slider>
            <div style="display: flex; gap: var(--space-4)">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** `marks` puts a dot on the track at each value, and a label under it when it has one. The value reads with the label when it sits on a mark. Crowded labels drop out, keeping the ends. */
export const Marks: Story = {
    render: () =>
        html`<hmi-slider style="max-width: calc(var(--hmi-base, 8px) * 60)" label="Tank" value="70" show-value format-value="{value}%" .marks=${LEVELS}></hmi-slider>`,
};

/** `snap-to-marks` keeps the value on the marks: dragging lands on the nearest one, and the arrow keys go from one to the next. */
export const SnapToMarks: Story = {
    render: () =>
        html`<hmi-slider style="max-width: calc(var(--hmi-base, 8px) * 60)" label="Fan" value="60" snap-to-marks .marks=${[
            { value: 0, label: 'Off' },
            { value: 25, label: 'Low' },
            { value: 60, label: 'Medium' },
            { value: 100, label: 'High' },
        ]}></hmi-slider>`,
};

/** `stop-indicator` puts a dot at the end of the track, so its end shows where the track fades into the surface. */
export const StopIndicator: Story = {
    render: () =>
        html`<hmi-slider style="max-width: calc(var(--hmi-base, 8px) * 60)" label="Brightness" value="30" stop-indicator></hmi-slider>`,
};

/** On an `ink` or `accent` card the label, the value, the fill and the dots take the card's colours. */
export const OnACard: Story = {
    render: () =>
        html`<hmi-card variant="ink" style="max-width: calc(var(--hmi-base, 8px) * 60)">
            <hmi-slider label="Volume" value="40" show-value format-value="{value}%" .marks=${[0, 50, 100]}></hmi-slider>
        </hmi-card>`,
};

/** In a narrow column a long value stays in the label row, and the track keeps the column's full width. */
export const Narrow: Story = {
    render: () =>
        html`<div style="width: 200px">
            <hmi-slider label="Delivery window" value="40" show-value format-value="{value} minutes after noon" .marks=${LEVELS}></hmi-slider>
        </div>`,
};

/** Right to left: the track fills from the right, the marks mirror, and Left raises the value. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: calc(var(--hmi-base, 8px) * 60)">
            <hmi-slider label="الصوت" value="30" show-value .marks=${[
                { value: 0, label: 'صامت' },
                { value: 50, label: 'متوسط' },
                { value: 100, label: 'عالٍ' },
            ]}></hmi-slider>
        </div>`,
};

const PRICES: SliderMark[] = [0, 50, 100, 150, 200].map((value) => ({
    value,
    label: `€${value}`,
}));

/** `range` gives two thumbs for a span. They meet but never cross, each has its own Tab stop and keys, and the form gets `price-start` and `price-end`. A press on the track moves the nearer thumb. `hmi-input` and `hmi-change` carry `{ value: { start, end } }`. React: `<Slider range label="Price" valueStart={lo} valueEnd={hi} onInput={(e) => { const { start, end } = e.detail.value as SliderRange; setLo(start); setHi(end); }} />`. */
export const Range: Story = {
    render: () =>
        html`<form style=${column} @submit=${(event: Event) => event.preventDefault()}>
            <hmi-slider range name="price" label="Price" value-start="40" value-end="120" max="200" step="5" show-value format-value="€{value}" .marks=${PRICES}></hmi-slider>
            <hmi-slider range name="band" label="Alarm band (°C)" label-start="Low alarm" label-end="High alarm" value-start="18" value-end="26" min="10" max="34" .marks=${[
                { value: 18, label: '18' },
                { value: 26, label: '26' },
            ]}></hmi-slider>
            <hmi-slider range label="Shift" snap-to-marks value-start="8" value-end="16" max="24" .marks=${[0, 6, 8, 12, 16, 18, 24].map((value) => ({ value, label: `${value}:00` }))}></hmi-slider>
            <hmi-slider range label="Off" disabled value-start="20" value-end="60"></hmi-slider>
            <div style="display: flex; gap: var(--space-4)">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** A range in right-to-left text: the fill and the thumbs mirror, and the pointer follows. */
export const RangeRightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: calc(var(--hmi-base, 8px) * 60)">
            <hmi-slider range label="السعر" value-start="40" value-end="120" max="200" show-value></hmi-slider>
        </div>`,
};
