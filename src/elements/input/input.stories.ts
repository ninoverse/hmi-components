import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './input.js';
import type { HmiInput } from './input.js';

type Args = Pick<
    HmiInput,
    | 'label'
    | 'hint'
    | 'error'
    | 'placeholder'
    | 'type'
    | 'value'
    | 'required'
    | 'disabled'
    | 'readonly'
    | 'counter'
    | 'maxlength'
>;

const types = ['text', 'email', 'url', 'tel', 'search', 'password'] as const;

/* Sizes in multiples of --hmi-base, as the elements size themselves. */
const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: flex; flex-direction: column; gap: ${space(2)}; width: ${space(44)}; max-width: 100%`;

const searchIcon = html`<svg slot="left-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>`;

const meta = {
    title: 'Components/Forms/Input',
    component: 'hmi-input',
    tags: ['autodocs'],
    args: {
        label: 'Full name',
        placeholder: 'Alex Morgan',
        type: 'text',
        required: false,
        disabled: false,
        readonly: false,
        counter: false,
    },
    argTypes: {
        type: { control: 'select', options: types },
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        placeholder: { control: 'text' },
        value: { control: 'text' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' },
        counter: { control: 'boolean' },
        maxlength: { control: 'number' },
    },
    render: (args) =>
        html`<hmi-input
            style="width: ${space(44)}; max-width: 100%"
            label=${args.label}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            placeholder=${ifDefined(args.placeholder)}
            type=${args.type}
            value=${ifDefined(args.value)}
            ?required=${args.required}
            ?disabled=${args.disabled}
            ?readonly=${args.readonly}
            ?counter=${args.counter}
            maxlength=${ifDefined(args.maxlength)}
        ></hmi-input>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Input } from \'@ninoverse/hmi-components/react/input\'` — `<Input name="email" label="Email" value={email} onInput={(e) => setEmail(e.detail.value)} />`. `onInput` is the per-keystroke callback (v5\'s `onChange`) and gets the event, so read `e.detail.value`; `onChange` fires on commit. `error` is the message text, not a boolean. A native form control: `name` and `value` reach `FormData`, and Enter submits the form. Named by `label`, or by `aria-label`, `aria-labelledby` or a `<label>` on the page.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const WithHint: Story = { args: { hint: 'As it appears on documents' } };

/** A non-empty `error` shows the message, sets `aria-invalid` and invalidates the form. */
export const WithError: Story = {
    args: {
        label: 'Email',
        type: 'email',
        value: 'not-an-email',
        error: "Hmm, that doesn't look right.",
    },
};

export const Required: Story = {
    args: { required: true, hint: 'Marked with an asterisk' },
};

export const Disabled: Story = {
    args: { disabled: true, value: 'Already filled' },
};

export const Readonly: Story = {
    args: { readonly: true, value: 'Copy me, but you cannot edit me' },
};

/** Icons are slots. An unused one takes no space. */
export const WithIcon: Story = {
    args: { label: 'Search', placeholder: 'Search…' },
    render: (args) =>
        html`<hmi-input style="width: ${space(44)}; max-width: 100%" label=${args.label} placeholder=${ifDefined(args.placeholder)}>
            ${searchIcon}
        </hmi-input>`,
};

export const Types: Story = {
    render: () =>
        html`<div style=${column}>
            ${types.map((type) => html`<hmi-input type=${type} label=${type} placeholder=${type}></hmi-input>`)}
        </div>`,
};

/** `counter` with `maxlength` counts the characters used, and tells a screen reader what is left once typing pauses near the limit. */
export const CharacterCounter: Story = {
    args: {
        label: 'Display name',
        hint: 'Shown on your posts',
        counter: true,
        maxlength: 30,
        value: 'Ada',
    },
};

/** Named as a native field: by `aria-label` or `aria-labelledby` on the host, or by a `<label>` on the page. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-input aria-label="Search the catalogue" placeholder="Search…">${searchIcon}</hmi-input>
            <label for="story-postcode">Postcode</label>
            <hmi-input id="story-postcode"></hmi-input>
        </div>`,
};

/**
 * In a form: values reach FormData, and Enter in a field submits through the
 * form's first submit button. A failed submit draws the empty required fields as
 * invalid until they are filled; reset restores the values and clears it.
 */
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
            <hmi-input name="name" label="Name" value="Ada" required></hmi-input>
            <hmi-input name="email" type="email" label="Email" required></hmi-input>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};
