import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './radio.js';
import type { HmiRadio } from './radio.js';

const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(1.5)}; width: ${space(40)}; max-width: 100%`;

type Args = Pick<
    HmiRadio,
    'label' | 'hint' | 'error' | 'checked' | 'required' | 'disabled'
>;

const meta = {
    title: 'Components/Forms/Radio',
    component: 'hmi-radio',
    tags: ['autodocs'],
    args: {
        label: 'Small',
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
        html`<hmi-radio
            name="size"
            value="sm"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            ?checked=${args.checked}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-radio>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Radio } from \'@ninoverse/hmi-components/react/radio\'` — `<Radio name="size" value="md" label="Medium" onChange={() => setSize(\'md\')} />`. Radios sharing a `name` (in the same form and root) are one group, run as native radios run theirs: the element unchecks the others, the arrow keys move and check, and the group has one tab stop. Name the choice with a `<fieldset>` and `<legend>`, which carries the required `*`, or use `hmi-radio-group`. `hmi-change` fires with `{ checked: true }` when the user checks a radio.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Checked: Story = { args: { checked: true } };

export const WithHint: Story = { args: { hint: 'The default size.' } };

export const WithError: Story = {
    args: { required: true, error: 'Choose a size.' },
};

export const Disabled: Story = { args: { disabled: true } };

export const DisabledChecked: Story = {
    args: { disabled: true, checked: true },
};

/** The default slot takes richer label content than the `label` text. */
export const RichLabel: Story = {
    render: () =>
        html`<hmi-radio name="ship" value="express">Express, <b>next day</b></hmi-radio>`,
};

/** A long label wraps beside the circle, which stays on its first line. */
export const LongLabel: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-radio
                name="stop"
                value="five"
                label="Stop the line when a sensor reports a fault for more than five minutes"
                hint="The shift lead is told."
            ></hmi-radio>
        </div>`,
};

/**
 * A group: radios that share a `name`, in a fieldset whose legend names the
 * choice. One tab stop, the checked radio; the arrow keys move and check,
 * skipping the disabled one.
 */
export const Group: Story = {
    render: () =>
        html`<fieldset style=${column}>
            <legend>Size</legend>
            <hmi-radio name="size" value="sm" label="Small" checked></hmi-radio>
            <hmi-radio name="size" value="md" label="Medium"></hmi-radio>
            <hmi-radio name="size" value="lg" label="Large"></hmi-radio>
            <hmi-radio name="size" value="xl" label="Extra large (disabled)" disabled></hmi-radio>
        </fieldset>`,
};

/** Named by `aria-label`, or by a `<label>` on the page, with no `label`. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style="display: flex; gap: ${space(2)}; align-items: center">
            <hmi-radio name="align" value="start" aria-label="Align start" checked></hmi-radio>
            <hmi-radio name="align" value="end" id="story-end"></hmi-radio>
            <label for="story-end">Align end</label>
        </div>`,
};

/**
 * In a form: the checked radio reaches FormData under the shared name. A
 * required group draws invalid once a submit fails, until the user checks
 * one; the legend carries the `*`. Enter submits; reset restores the group.
 */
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
            <fieldset style=${column}>
                <legend>Shift <span aria-hidden="true">*</span></legend>
                <hmi-radio name="shift" value="early" label="Early" required></hmi-radio>
                <hmi-radio name="shift" value="late" label="Late" required></hmi-radio>
                <hmi-radio name="shift" value="night" label="Night" required></hmi-radio>
            </fieldset>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Send</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the circle, the label and the hint follow the page, and Left moves to the next radio. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style=${column}>
            <hmi-radio name="rtl" value="sm" label="صغير" hint="الحجم الافتراضي" checked></hmi-radio>
            <hmi-radio name="rtl" value="lg" label="كبير"></hmi-radio>
        </div>`,
};
