import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './number-input.js';
import type { HmiNumberInput } from './number-input.js';

type Args = Pick<
    HmiNumberInput,
    | 'label'
    | 'hint'
    | 'error'
    | 'placeholder'
    | 'value'
    | 'min'
    | 'max'
    | 'step'
    | 'required'
    | 'disabled'
    | 'readonly'
    | 'steppers'
>;

/* Sizes in multiples of --hmi-base, as the elements size themselves. */
const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(2)}; width: ${space(32)}; max-width: 100%`;

const meta = {
    title: 'Components/Forms/NumberInput',
    component: 'hmi-number-input',
    tags: ['autodocs'],
    args: {
        label: 'Quantity',
        value: 3,
        min: 1,
        max: 99,
        step: 1,
        required: false,
        disabled: false,
        readonly: false,
        steppers: 'plus-minus',
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        placeholder: { control: 'text' },
        value: { control: 'number' },
        min: { control: 'number' },
        max: { control: 'number' },
        step: { control: 'number' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' },
        steppers: {
            control: 'inline-radio',
            options: ['plus-minus', 'chevrons'],
        },
    },
    render: (args) =>
        html`<hmi-number-input
            style="width: ${space(32)}; max-width: 100%"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            placeholder=${ifDefined(args.placeholder)}
            .value=${args.value ?? null}
            .min=${args.min}
            .max=${args.max}
            .step=${args.step}
            ?required=${args.required}
            ?disabled=${args.disabled}
            ?readonly=${args.readonly}
            steppers=${ifDefined(args.steppers)}
        ></hmi-number-input>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { NumberInput } from \'@ninoverse/hmi-components/react/number-input\'` — `<NumberInput label="Quantity" min={1} max={99} value={qty} onInput={(e) => setQty(e.detail.value)} />`. The value is a number or `null` when empty. `onInput` is the per-edit callback (v5\'s `onChange`) and gets the event, so read `e.detail.value`; `onChange` fires on commit, with the value clamped to `min` and `max`. `error` is the message text, not a boolean. A native form control: `name` and `value` reach `FormData`, and Enter submits the form. The field is a spin button: it reads and writes the page language\'s decimal separator ("2,5" on an Italian page), takes Up/Down, Page Up/Down and Home/End, and the wheel steps it while focused. Named by `label`, or by `aria-label`, `aria-labelledby` or a `<label>` on the page. `steppers` draws − and + buttons, or `chevrons`, a stacked column.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const WithHint: Story = { args: { hint: 'Between 1 and 99' } };

/** Commit clamps to `min` and `max`; the stepper stops at the bounds. */
export const AtTheMaximum: Story = { args: { value: 99 } };

export const Decimals: Story = {
    args: { label: 'Price', value: 0.1, min: 0, max: 1, step: 0.1 },
};

export const Empty: Story = {
    args: { value: null, placeholder: 'Quantity' },
};

export const WithError: Story = {
    args: { error: 'Quantity unavailable.', value: 120 },
};

export const Required: Story = {
    args: { required: true, value: null, hint: 'Marked with an asterisk' },
};

export const Disabled: Story = { args: { disabled: true, value: 5 } };

export const Readonly: Story = { args: { readonly: true, value: 5 } };

/** `steppers="chevrons"`: a compact column of stacked chevrons, for dense forms. The default − and + buttons are 32px targets. */
export const Chevrons: Story = {
    args: {
        steppers: 'chevrons',
        label: 'Price',
        value: 19.99,
        min: 0,
        max: 100,
        step: 0.01,
    },
};

/** The page language's decimal separator, read and written: "19,99" on an Italian page; "19.99" there is bad input. */
export const InThePageLanguage: Story = {
    render: () =>
        html`<div lang="it" style=${column}>
            <hmi-number-input label="Prezzo" value="19.99" min="0" step="0.01"></hmi-number-input>
        </div>`,
};

/** Named as a native field: by `aria-label` or `aria-labelledby` on the host, or by a `<label>` on the page. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-number-input aria-label="Quantity" value="1" min="1"></hmi-number-input>
            <label for="story-guests">Guests</label>
            <hmi-number-input id="story-guests" min="1" max="8"></hmi-number-input>
        </div>`,
};

/**
 * In a form: the number reaches FormData, and Enter in a field commits it,
 * clamped, and submits through the form's first submit button. A failed submit,
 * or a committed value off the `step` grid, draws the field invalid until it is
 * valid; reset restores the values and clears it.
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
            <hmi-number-input name="guests" label="Guests" min="1" max="8" required></hmi-number-input>
            <hmi-number-input name="tickets" label="Tickets, in fives" min="0" step="5" value="5"></hmi-number-input>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};
