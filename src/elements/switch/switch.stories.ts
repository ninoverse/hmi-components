import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './switch.js';
import type { HmiSwitch } from './switch.js';

type Args = Pick<
    HmiSwitch,
    'label' | 'hint' | 'error' | 'checked' | 'required' | 'disabled'
>;

const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(1)}; width: ${space(40)}; max-width: 100%`;

const meta = {
    title: 'Components/Forms/Switch',
    component: 'hmi-switch',
    tags: ['autodocs'],
    args: {
        label: 'Notifications',
        checked: false,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        checked: { control: 'boolean' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-switch
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            ?checked=${args.checked}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-switch>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Switch } from \'@ninoverse/hmi-components/react/switch\'` — `<Switch label="Notifications" checked={on} onChange={(e) => setOn(e.detail.checked)} />`. `hmi-change` carries `{ checked }`; `value` is the string an on switch submits.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Checked: Story = { args: { checked: true } };

export const WithHint: Story = {
    args: { hint: 'Takes effect on reload.' },
};

/**
 * The page's message when a toggle can't take effect: the switch is set back
 * and keeps its colour, with an error ring around the track.
 */
export const WithError: Story = {
    args: { error: 'Notifications are blocked in this browser.' },
};

export const Disabled: Story = { args: { disabled: true } };

export const DisabledChecked: Story = {
    args: { disabled: true, checked: true },
};

/** The default slot takes richer label content than the `label` text. */
export const RichLabel: Story = {
    args: { label: '' },
    render: () =>
        html`<hmi-switch>Notify me about <b>everything</b></hmi-switch>`,
};

/** A long label wraps beside the track, which stays on its first line. */
export const LongLabel: Story = {
    args: {
        label: 'Tell me when a machine on my line stops for more than five minutes',
        hint: 'At most one message a day.',
    },
    render: (args) =>
        html`<div style=${column}>
            <hmi-switch label=${ifDefined(args.label)} hint=${ifDefined(args.hint)}></hmi-switch>
        </div>`,
};

/** A group of settings: a fieldset and its legend, each switch its own name. */
export const Group: Story = {
    render: () =>
        html`<fieldset style=${column}>
            <legend>Alerts</legend>
            <hmi-switch name="stops" label="Line stops" checked></hmi-switch>
            <hmi-switch name="stock" label="Low stock"></hmi-switch>
            <hmi-switch name="handover" label="Shift handover reminders" checked></hmi-switch>
        </fieldset>`,
};

/** Named by `aria-label`, or by a `<label>` on the page, with no `label`. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-switch aria-label="Dark mode"></hmi-switch>
            <div style="display: flex; gap: ${space(1)}; align-items: center">
                <label for="story-sound">Sound</label>
                <hmi-switch id="story-sound" checked></hmi-switch>
            </div>
        </div>`,
};

/** In a form: an on switch reaches FormData; Enter submits; reset restores it. */
export const InAForm: Story = {
    render: () =>
        html`<form
            style=${column}
            @submit=${(e: SubmitEvent) => {
                e.preventDefault();
                console.log([
                    ...new FormData(e.target as HTMLFormElement).entries(),
                ]);
            }}
        >
            <hmi-switch name="digest" label="Weekly digest" checked></hmi-switch>
            <hmi-switch name="beta" label="Beta features"></hmi-switch>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Send</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the thumb slides to the inline end, on the left, when on. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style=${column}>
            <hmi-switch label="الإشعارات" hint="يمكنك تغيير ذلك لاحقا" checked></hmi-switch>
            <hmi-switch label="الوضع الداكن"></hmi-switch>
        </div>`,
};
