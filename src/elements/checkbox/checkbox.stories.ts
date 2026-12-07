import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './checkbox.js';
import type { HmiCheckbox } from './checkbox.js';

type Args = Pick<
    HmiCheckbox,
    | 'label'
    | 'hint'
    | 'error'
    | 'checked'
    | 'indeterminate'
    | 'required'
    | 'disabled'
>;

const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(1)}; width: ${space(40)}; max-width: 100%`;

const meta = {
    title: 'Components/Forms/Checkbox',
    component: 'hmi-checkbox',
    tags: ['autodocs'],
    args: {
        label: 'Accept terms',
        checked: false,
        indeterminate: false,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        checked: { control: 'boolean' },
        indeterminate: { control: 'boolean' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-checkbox
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            ?checked=${args.checked}
            ?indeterminate=${args.indeterminate}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-checkbox>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Checkbox } from \'@ninoverse/hmi-components/react/checkbox\'` — `<Checkbox label="Subscribe" checked={on} onChange={(e) => setOn(e.detail.checked)} />`. `hmi-change` carries `{ checked }`; `value` is the string a checked box submits.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Checked: Story = { args: { checked: true } };

/** Mixed: a dash, read as mixed, until the user's next toggle. */
export const Indeterminate: Story = {
    args: { label: 'Select all', indeterminate: true },
};

export const WithHint: Story = {
    args: { hint: 'You can change this later.' },
};

export const WithError: Story = {
    args: { required: true, error: 'You must accept the terms.' },
};

export const Required: Story = { args: { required: true } };

export const Disabled: Story = { args: { disabled: true } };

export const DisabledChecked: Story = {
    args: { disabled: true, checked: true },
};

/** The default slot takes richer label content than the `label` text. */
export const RichLabel: Story = {
    args: { label: '' },
    render: () =>
        html`<hmi-checkbox>I agree to the <a href="#terms">terms</a></hmi-checkbox>`,
};

/** A long label wraps beside the box, which stays on its first line. */
export const LongLabel: Story = {
    args: {
        label: 'Send me a summary of the week every Monday morning, with the open tasks and what changed',
        hint: 'You can change this later.',
    },
    render: (args) =>
        html`<div style=${column}>
            <hmi-checkbox label=${ifDefined(args.label)} hint=${ifDefined(args.hint)}></hmi-checkbox>
        </div>`,
};

/**
 * A group: a fieldset and its legend, with a "select all" box that is mixed
 * while only some boxes are checked.
 */
export const Group: Story = {
    render: () => {
        const sync = (e: Event) => {
            const set = (
                e.currentTarget as HTMLElement
            ).querySelectorAll<HmiCheckbox>('hmi-checkbox[name]');
            const all = (
                e.currentTarget as HTMLElement
            ).querySelector<HmiCheckbox>('hmi-checkbox:not([name])');
            if (!all) return;
            if (e.target === all) {
                for (const box of set) box.checked = all.checked;
                return;
            }
            const on = [...set].filter((box) => box.checked).length;
            all.checked = on === set.length;
            all.indeterminate = on > 0 && on < set.length;
        };
        return html`<fieldset style=${column} @hmi-change=${sync}>
            <legend>Notify me about</legend>
            <hmi-checkbox label="All" indeterminate></hmi-checkbox>
            <hmi-checkbox name="notify" value="mentions" label="Mentions" checked></hmi-checkbox>
            <hmi-checkbox name="notify" value="replies" label="Replies"></hmi-checkbox>
            <hmi-checkbox name="notify" value="digest" label="Weekly digest"></hmi-checkbox>
        </fieldset>`;
    },
};

/** Named by `aria-label`, or by a `<label>` on the page, with no `label`. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-checkbox aria-label="Select row 1"></hmi-checkbox>
            <div style="display: flex; gap: ${space(1)}; align-items: center">
                <hmi-checkbox id="story-terms"></hmi-checkbox>
                <label for="story-terms">Accept terms</label>
            </div>
        </div>`,
};

/**
 * In a form: a checked box reaches FormData. An unchecked required box draws
 * invalid once a submit fails; Enter on a box submits; reset restores it.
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
            <hmi-checkbox name="news" label="Send me news"></hmi-checkbox>
            <hmi-checkbox name="terms" label="Accept terms" required></hmi-checkbox>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Send</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the box, the label and the hint follow the page. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style=${column}>
            <hmi-checkbox label="أوافق على الشروط" hint="يمكنك تغيير ذلك لاحقا" checked></hmi-checkbox>
            <hmi-checkbox label="اختر الكل" indeterminate></hmi-checkbox>
        </div>`,
};
