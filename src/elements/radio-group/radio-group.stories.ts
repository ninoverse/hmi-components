import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './radio-group.js';
import type { HmiRadioGroup, RadioOption } from './radio-group.js';

type Args = Pick<
    HmiRadioGroup,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'options'
    | 'orientation'
    | 'required'
    | 'disabled'
>;

const PLANS: RadioOption[] = [
    { value: 'free', label: 'Free' },
    { value: 'pro', label: 'Pro' },
    { value: 'team', label: 'Team (disabled)', disabled: true },
];

const meta = {
    title: 'Components/Forms/RadioGroup',
    component: 'hmi-radio-group',
    tags: ['autodocs'],
    args: {
        label: 'Plan',
        value: 'free',
        options: PLANS,
        orientation: 'vertical',
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'text' },
        options: { control: 'object' },
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal'],
        },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-radio-group
            name="plan"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            value=${ifDefined(args.value)}
            .options=${args.options}
            orientation=${ifDefined(args.orientation)}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-radio-group>`,
    parameters: {
        docs: {
            description: {
                component:
                    '`options` is a property only: in plain HTML, set it from a script. React: `import { RadioGroup } from \'@ninoverse/hmi-components/react/radio-group\'` — `<RadioGroup name="plan" options={plans} value={plan} onChange={(e) => setPlan(e.detail.value)} />`. A rich option label is a child with `slot="label-<value>"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const NothingChosen: Story = { args: { value: '' } };

export const WithHint: Story = { args: { hint: 'You can change plan later.' } };

export const WithError: Story = {
    args: { value: '', required: true, error: 'Choose a plan.' },
};

export const Disabled: Story = { args: { disabled: true } };

/** `slot="label-<value>"` replaces an option's text label. */
export const RichLabel: Story = {
    render: (args) =>
        html`<hmi-radio-group name="plan" label="Plan" value="pro" .options=${args.options}>
            <span slot="label-pro"><strong>Pro</strong> — most popular</span>
        </hmi-radio-group>`,
};

/** `orientation="horizontal"`: a row that wraps, for a short choice. */
export const Horizontal: Story = {
    args: {
        label: 'Shift',
        value: 'late',
        orientation: 'horizontal',
        options: [
            { value: 'early', label: 'Early' },
            { value: 'late', label: 'Late' },
            { value: 'night', label: 'Night' },
        ],
    },
};

/** An option's `hint` draws under its label and describes that radio. */
export const OptionHints: Story = {
    args: {
        value: 'pro',
        options: [
            { value: 'free', label: 'Free', hint: 'Up to 3 projects.' },
            {
                value: 'pro',
                label: 'Pro',
                hint: 'Unlimited projects, priority support.',
            },
            {
                value: 'team',
                label: 'Team',
                hint: 'Ask your admin.',
                disabled: true,
            },
        ],
    },
};

/** Named without `label`: a host `aria-label`, a `<label for>` or a wrapping `<label>`. */
export const Naming: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: var(--space-8)">
            <hmi-radio-group name="billing" aria-label="Billing" value="free" .options=${args.options}></hmi-radio-group>
            <div>
                <label for="story-units">Units</label>
                <hmi-radio-group id="story-units" name="units" value="free" .options=${args.options}></hmi-radio-group>
            </div>
        </div>`,
};

/** In a form: submit with nothing chosen and the group draws and reads as invalid, and focus goes to its first enabled option, until a choice or a reset. */
export const InAForm: Story = {
    render: (args) =>
        html`<form
            style="display: grid; gap: var(--space-8); justify-items: start"
            @submit=${(event: Event) => event.preventDefault()}
        >
            <hmi-radio-group name="plan" label="Plan" required .options=${args.options}></hmi-radio-group>
            <div style="display: flex; gap: var(--space-4)">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: Left and Right swap, and a horizontal row starts on the right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="display: grid; gap: var(--space-8)">
            <hmi-radio-group name="plan-ar" label="الخطة" value="pro" .options=${[
                { value: 'free', label: 'مجاني' },
                { value: 'pro', label: 'احترافي' },
            ]}></hmi-radio-group>
            <hmi-radio-group name="shift-ar" label="الوردية" orientation="horizontal" value="late" .options=${[
                { value: 'early', label: 'صباحية' },
                { value: 'late', label: 'مسائية' },
                { value: 'night', label: 'ليلية' },
            ]}></hmi-radio-group>
        </div>`,
};
