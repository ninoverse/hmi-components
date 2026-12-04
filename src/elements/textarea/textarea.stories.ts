import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './textarea.js';
import type { HmiTextarea } from './textarea.js';

type Args = Pick<
    HmiTextarea,
    | 'label'
    | 'hint'
    | 'error'
    | 'placeholder'
    | 'value'
    | 'rows'
    | 'resize'
    | 'required'
    | 'disabled'
    | 'readonly'
    | 'counter'
    | 'maxlength'
>;

/* Sizes in multiples of --hmi-base, as the elements size themselves. */
const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: flex; flex-direction: column; gap: ${space(2)}; width: ${space(44)}; max-width: 100%`;

const meta = {
    title: 'Components/Forms/Textarea',
    component: 'hmi-textarea',
    tags: ['autodocs'],
    args: {
        label: 'About you',
        placeholder: 'Tell us a bit about yourself…',
        required: false,
        disabled: false,
        readonly: false,
        counter: false,
        resize: 'vertical',
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        placeholder: { control: 'text' },
        value: { control: 'text' },
        rows: { control: 'number' },
        resize: {
            control: 'inline-radio',
            options: ['vertical', 'none', 'auto'],
        },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' },
        counter: { control: 'boolean' },
        maxlength: { control: 'number' },
    },
    render: (args) =>
        html`<hmi-textarea
            style="width: ${space(44)}; max-width: 100%"
            label=${args.label}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            placeholder=${ifDefined(args.placeholder)}
            value=${ifDefined(args.value)}
            .rows=${args.rows ?? 3}
            resize=${args.resize}
            ?required=${args.required}
            ?disabled=${args.disabled}
            ?readonly=${args.readonly}
            ?counter=${args.counter}
            maxlength=${ifDefined(args.maxlength)}
        ></hmi-textarea>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Textarea } from \'@ninoverse/hmi-components/react/textarea\'` — `<Textarea name="bio" label="About you" value={bio} onInput={(e) => setBio(e.detail.value)} rows={4} />`. `onInput` is the per-keystroke callback (v5\'s `onChange`) and gets the event, so read `e.detail.value`; `onChange` fires on commit. `error` is the message text, not a boolean. A native form control: `name` and `value` reach `FormData`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const WithHint: Story = { args: { hint: 'A short bio, 240 chars max' } };

/** A non-empty `error` shows the message, sets `aria-invalid` and invalidates the form. */
export const WithError: Story = {
    args: { label: 'Feedback', error: 'Please describe the issue.' },
};

export const Required: Story = {
    args: { required: true, hint: 'Marked with an asterisk' },
};

export const Rows: Story = { args: { rows: 8 } };

export const Disabled: Story = {
    args: { disabled: true, value: 'Already filled' },
};

export const Readonly: Story = {
    args: {
        readonly: true,
        value: 'You can select and copy this text, but not edit it.',
    },
};

/** `resize="auto"` grows the field with its text from `rows`, where the browser supports `field-sizing`. */
export const GrowsWithItsText: Story = {
    args: {
        label: 'Reply',
        rows: 2,
        resize: 'auto',
        placeholder: 'Write a reply…',
    },
};

/** `counter` with `maxlength` counts the characters used, and tells a screen reader what is left once typing pauses near the limit. */
export const CharacterCounter: Story = {
    args: {
        label: 'Bio',
        hint: 'Shown to the other operators on your line',
        counter: true,
        maxlength: 280,
        value: 'Night shift on line three.',
    },
};

/** Named by `aria-label` on the host, or by a `<label>` on the page. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-textarea aria-label="Comments" placeholder="Anything else?"></hmi-textarea>
            <label for="story-directions">Directions</label>
            <hmi-textarea id="story-directions"></hmi-textarea>
        </div>`,
};

/** A failed submit marks every field that fails the browser's rules, until its value is valid. */
export const InAForm: Story = {
    render: () =>
        html`<form
            style=${column}
            @submit=${(e: SubmitEvent) => {
                e.preventDefault();
                console.log(
                    Object.fromEntries(
                        new FormData(e.target as HTMLFormElement),
                    ),
                );
            }}
        >
            <hmi-textarea name="summary" label="Summary" required></hmi-textarea>
            <hmi-textarea
                name="steps"
                label="Steps to reproduce"
                minlength="20"
                hint="At least 20 characters"
            ></hmi-textarea>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};
