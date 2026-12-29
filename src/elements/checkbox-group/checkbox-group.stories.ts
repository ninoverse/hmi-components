import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './checkbox-group.js';
import type { CheckboxOption, HmiCheckboxGroup } from './checkbox-group.js';

type Args = Pick<
    HmiCheckboxGroup,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'options'
    | 'orientation'
    | 'min'
    | 'max'
    | 'minMessage'
    | 'maxMessage'
    | 'selectAll'
    | 'required'
    | 'disabled'
>;

const CHANNELS: CheckboxOption[] = [
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'Text message' },
    { value: 'push', label: 'Push notification' },
    { value: 'fax', label: 'Fax (disabled)', disabled: true },
];

const meta = {
    title: 'Components/Forms/CheckboxGroup',
    component: 'hmi-checkbox-group',
    tags: ['autodocs'],
    args: {
        label: 'Notify me by',
        value: ['email', 'push'],
        options: CHANNELS,
        orientation: 'vertical',
        min: 0,
        max: 0,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'object' },
        options: { control: 'object' },
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal'],
        },
        min: { control: 'number' },
        max: { control: 'number' },
        minMessage: { control: 'text' },
        maxMessage: { control: 'text' },
        selectAll: { control: 'text' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-checkbox-group
            name="notify"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            .value=${args.value}
            .options=${args.options}
            orientation=${ifDefined(args.orientation)}
            min=${ifDefined(args.min)}
            max=${ifDefined(args.max)}
            min-message=${ifDefined(args.minMessage)}
            max-message=${ifDefined(args.maxMessage)}
            select-all=${ifDefined(args.selectAll ?? undefined)}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-checkbox-group>`,
    parameters: {
        docs: {
            description: {
                component:
                    '`options` and `value` are properties only: in plain HTML, set them from a script. The form gets one entry per ticked option under `name`. React: `import { CheckboxGroup } from \'@ninoverse/hmi-components/react/checkbox-group\'` — `<CheckboxGroup name="notify" options={channels} value={picked} onChange={(e) => setPicked(e.detail.value)} />`. A rich option label is a child with `slot="label-<value>"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const NothingTicked: Story = { args: { value: [] } };

export const WithHint: Story = { args: { hint: 'Pick at least one.' } };

export const WithError: Story = {
    args: {
        label: 'Alarm channels',
        value: [],
        required: true,
        error: 'Choose at least one channel.',
    },
};

export const Disabled: Story = { args: { disabled: true } };

/** `min` and `max`: tick a third box and "Choose at most 2." shows at once; leave the group with one ticked and "Choose at least 2." shows. */
export const MinAndMax: Story = {
    args: {
        label: 'Pick two channels',
        hint: 'Exactly two.',
        value: [],
        min: 2,
        max: 2,
    },
};

/** `min-message` and `max-message`, with `{min}` and `{max}` for the numbers. */
export const OwnMessages: Story = {
    args: {
        label: 'Shifts',
        value: ['early', 'late', 'night'],
        max: 2,
        maxMessage: 'No more than {max} shifts in a row.',
        options: [
            { value: 'early', label: 'Early' },
            { value: 'late', label: 'Late' },
            { value: 'night', label: 'Night' },
        ],
    },
};

/** `select-all` adds a box that ticks every enabled option, or clears them, with a dash while only some are. */
export const SelectAll: Story = {
    args: {
        label: 'Alarm channels',
        selectAll: 'All channels',
        value: ['sms'],
    },
};

/** `slot="label-<value>"` replaces an option's text label. */
export const RichLabel: Story = {
    render: (args) =>
        html`<hmi-checkbox-group name="notify" label="Notify me by" .value=${['email']} .options=${args.options}>
            <span slot="label-push"><strong>Push</strong> — fastest</span>
        </hmi-checkbox-group>`,
};

/** `orientation="horizontal"`: a row that wraps, for short options. */
export const Horizontal: Story = {
    args: {
        label: 'Days',
        value: ['mon', 'wed'],
        orientation: 'horizontal',
        options: [
            { value: 'mon', label: 'Mon' },
            { value: 'tue', label: 'Tue' },
            { value: 'wed', label: 'Wed' },
            { value: 'thu', label: 'Thu' },
            { value: 'fri', label: 'Fri' },
        ],
    },
};

/** An option's `hint` draws under its label and describes that box. */
export const OptionHints: Story = {
    args: {
        options: [
            { value: 'email', label: 'Email', hint: 'A digest every morning.' },
            {
                value: 'sms',
                label: 'Text message',
                hint: 'Standard rates apply.',
            },
            { value: 'push', label: 'Push notification' },
        ],
    },
};

/** Named without `label`: a host `aria-label`, or a `<label for>`. */
export const Naming: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: var(--space-8)">
            <hmi-checkbox-group name="extras" aria-label="Extras" .options=${args.options}></hmi-checkbox-group>
            <div>
                <label for="story-channels">Channels</label>
                <hmi-checkbox-group id="story-channels" name="channels" .options=${args.options}></hmi-checkbox-group>
            </div>
        </div>`,
};

/** In a form: submit with nothing ticked and the message shows, and focus goes to the first enabled box, until a tick or a reset. */
export const InAForm: Story = {
    render: (args) =>
        html`<form
            style="display: grid; gap: var(--space-8); justify-items: start"
            @submit=${(event: Event) => event.preventDefault()}
        >
            <hmi-checkbox-group name="notify" label="Notify me by" required .options=${args.options}></hmi-checkbox-group>
            <div style="display: flex; gap: var(--space-4)">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the boxes and the indent under "Select all" start on the right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar">
            <hmi-checkbox-group name="notify-ar" label="أبلغني عبر" select-all="الكل" .value=${['email']} .options=${[
                { value: 'email', label: 'البريد الإلكتروني' },
                { value: 'sms', label: 'رسالة نصية' },
            ]}></hmi-checkbox-group>
        </div>`,
};
