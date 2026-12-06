import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './multi-input.js';
import type { HmiMultiInput } from './multi-input.js';

type Args = Pick<
    HmiMultiInput,
    | 'label'
    | 'hint'
    | 'error'
    | 'length'
    | 'groupSize'
    | 'separator'
    | 'value'
    | 'type'
    | 'letterCase'
    | 'mask'
    | 'required'
    | 'readonly'
    | 'disabled'
>;

const meta = {
    title: 'Components/Forms/MultiInput',
    component: 'hmi-multi-input',
    tags: ['autodocs'],
    args: {
        label: 'Verification code',
        length: 6,
        separator: '–',
        value: '',
        type: 'numeric',
        letterCase: 'upper',
        mask: false,
        required: false,
        readonly: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        length: { control: 'number' },
        groupSize: { control: 'number' },
        separator: { control: 'text' },
        value: { control: 'text' },
        type: { control: 'inline-radio', options: ['numeric', 'text'] },
        letterCase: { control: 'inline-radio', options: ['upper', 'as-typed'] },
        mask: { control: 'boolean' },
        required: { control: 'boolean' },
        readonly: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-multi-input
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            length=${ifDefined(args.length)}
            group-size=${ifDefined(args.groupSize)}
            separator=${ifDefined(args.separator)}
            value=${ifDefined(args.value)}
            type=${ifDefined(args.type)}
            letter-case=${ifDefined(args.letterCase)}
            ?mask=${args.mask}
            ?required=${args.required}
            ?readonly=${args.readonly}
            ?disabled=${args.disabled}
        ></hmi-multi-input>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { MultiInput } from '@ninoverse/hmi-components/react/multi-input'` — `<MultiInput length={6} onInput={(e) => setCode(e.detail.value)} onComplete={(e) => verify(e.detail.value)} />`. `onInput` is v5's `onChange`. One text field lies over the drawn cells: one Tab stop, named and read as one field, filled whole by a paste or a one-time-code autofill. Click a cell, or use the arrow keys, to replace one character; Backspace empties a cell without moving the others. `value` is the characters typed, without empty cells, and a code with an empty cell is invalid. Letters are kept in capitals unless `letter-case=\"as-typed\"`. The cells run left to right on any page. Named by `label`, or by `aria-label`, `aria-labelledby` or a `<label>` on the page. The `pattern` attribute is the source of a one-character regular expression; the property also takes a `RegExp`.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** Typing fills the next cell; click a cell to replace its character; paste fills from the selected cell, or a whole code from the first. */
export const Default: Story = {};

export const Grouped: Story = {
    args: {
        label: 'License key',
        length: 12,
        groupSize: 4,
        type: 'text',
        value: 'ABCD1234WXYZ',
    },
};

export const Masked: Story = {
    args: { label: 'PIN', length: 4, mask: true, value: '1234' },
};

export const WithHint: Story = {
    args: { hint: 'Paste a code to fill the cells.' },
};

export const WithError: Story = {
    args: { value: '123', error: 'That code has expired.' },
};

export const Required: Story = { args: { required: true } };

export const ReadOnly: Story = { args: { value: '123456', readonly: true } };

export const Disabled: Story = { args: { value: '123456', disabled: true } };

/** Letters kept as they are typed, rather than in capitals. */
export const AsTyped: Story = {
    args: {
        label: 'Recovery code',
        length: 8,
        groupSize: 4,
        type: 'text',
        letterCase: 'as-typed',
        value: 'ab12Cd34',
    },
};

const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(2)}; width: ${space(32)}; max-width: 100%`;

/** Named as a native field: by `aria-label` or `aria-labelledby` on the host, or by a `<label>` on the page. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-multi-input aria-label="Verification code" length="6"></hmi-multi-input>
            <label for="story-pin">PIN</label>
            <hmi-multi-input id="story-pin" length="4" mask></hmi-multi-input>
        </div>`,
};

/**
 * In a form: the code reaches FormData, and Enter submits. An incomplete
 * code, or an empty required one, draws invalid once the user leaves it or a
 * submit fails; reset restores the value and clears it.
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
            <hmi-multi-input name="code" label="Verification code" length="6" required autocomplete="one-time-code"></hmi-multi-input>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Verify</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the label and hint follow the page, the code runs left to right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" style=${column}>
            <hmi-multi-input label="رمز التحقق" hint="أرسلناه برسالة نصية" length="6" group-size="3" value="123456"></hmi-multi-input>
        </div>`,
};

/** A long grouped key in a narrow column: the cells shrink, and the row wraps between groups. */
export const Narrow: Story = {
    render: () =>
        html`<div style="width: ${space(30)}">
            <hmi-multi-input label="Licence key" type="text" length="12" group-size="4" value="ABCD1234WXYZ"></hmi-multi-input>
        </div>`,
};
