import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './password-input.js';
import type { HmiPasswordInput } from './password-input.js';

type Args = Pick<
    HmiPasswordInput,
    | 'label'
    | 'hint'
    | 'error'
    | 'placeholder'
    | 'value'
    | 'required'
    | 'disabled'
    | 'readonly'
    | 'revealed'
    | 'showLabel'
    | 'counter'
    | 'maxlength'
>;

/* Sizes in multiples of --hmi-base, as the elements size themselves. */
const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: flex; flex-direction: column; gap: ${space(2)}; width: ${space(44)}; max-width: 100%`;

const meta = {
    title: 'Components/Forms/PasswordInput',
    component: 'hmi-password-input',
    tags: ['autodocs'],
    args: {
        label: 'Password',
        placeholder: '••••••••',
        value: 'super-secret',
        required: false,
        disabled: false,
        readonly: false,
        revealed: false,
        showLabel: 'Show password',
        counter: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        placeholder: { control: 'text' },
        value: { control: 'text' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' },
        revealed: { control: 'boolean' },
        showLabel: { control: 'text' },
        counter: { control: 'boolean' },
        maxlength: { control: 'number' },
    },
    render: (args) =>
        html`<hmi-password-input
            style="width: ${space(44)}; max-width: 100%"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            placeholder=${ifDefined(args.placeholder)}
            value=${ifDefined(args.value)}
            show-label=${ifDefined(args.showLabel)}
            maxlength=${ifDefined(args.maxlength)}
            ?required=${args.required}
            ?disabled=${args.disabled}
            ?readonly=${args.readonly}
            ?revealed=${args.revealed}
            ?counter=${args.counter}
        ></hmi-password-input>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { PasswordInput } from \'@ninoverse/hmi-components/react/password-input\'` — `<PasswordInput name="password" label="Password" value={pw} onInput={(e) => setPw(e.detail.value)} />`. Extends `hmi-input`: the `type` property is ignored (the field is `password`, or `text` while `revealed`) and the eye toggle replaces the right icon. The toggle is always named `show-label` and is pressed while the password shows. The password hides again when its form submits or resets, and spell checking, capitals and autocorrect are off. `error` is the message text, not a boolean.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** The trailing eye button toggles between `type="password"` and `type="text"`. */
export const Default: Story = {};

export const WithHint: Story = { args: { hint: 'Click the eye to reveal.' } };

export const WithError: Story = {
    args: { value: 'letters-only', error: 'Must include a number.' },
};

export const Required: Story = {
    args: { required: true, value: '', hint: 'Marked with an asterisk' },
};

export const Disabled: Story = { args: { disabled: true } };

/** `revealed` shows the password as text; the toggle sets it, and a submit or reset of the form clears it. */
export const Revealed: Story = { args: { revealed: true } };

/** `counter` with `maxlength` counts the characters used, as in `hmi-input`. */
export const CharacterCounter: Story = {
    args: {
        label: 'Passphrase',
        hint: 'Four words or more',
        counter: true,
        maxlength: 64,
        value: 'correct horse battery staple',
    },
};

/** `show-label` names the toggle in the page's language. */
export const ToggleLabel: Story = {
    args: { showLabel: 'Mostrar contraseña', label: 'Contraseña' },
};

/** Named as a native field: by `aria-label` on the host, or by a `<label>` on the page, around it or pointing at it. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-password-input aria-label="PIN"></hmi-password-input>
            <label for="story-passphrase">Passphrase</label>
            <hmi-password-input id="story-passphrase"></hmi-password-input>
            <label>Secret <hmi-password-input></hmi-password-input></label>
        </div>`,
};
