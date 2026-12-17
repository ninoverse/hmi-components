import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import './color-picker.js';
import type {
    ColorPickerChangeDetail,
    ColorPickerInputDetail,
    HmiColorPicker,
} from './color-picker.js';

type Args = Pick<
    HmiColorPicker,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'swatches'
    | 'swatchesOnly'
    | 'alpha'
    | 'required'
    | 'open'
    | 'disabled'
>;

const meta = {
    title: 'Components/Forms/ColorPicker',
    component: 'hmi-color-picker',
    tags: ['autodocs'],
    args: {
        label: 'Brand color',
        value: '#e87a5d',
        swatchesOnly: false,
        alpha: false,
        required: false,
        open: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'text' },
        swatches: { control: 'object' },
        swatchesOnly: { control: 'boolean' },
        alpha: { control: 'boolean' },
        required: { control: 'boolean' },
        open: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<div style="padding-bottom: 420px; width: min(320px, 100%)">
            <hmi-color-picker
                name="color"
                label=${ifDefined(args.label)}
                hint=${ifDefined(args.hint)}
                error=${ifDefined(args.error)}
                value=${ifDefined(args.value)}
                .swatches=${args.swatches ?? undefined}
                ?swatches-only=${args.swatchesOnly}
                ?alpha=${args.alpha}
                ?required=${args.required}
                ?open=${args.open}
                ?disabled=${args.disabled}
                @hmi-input=${(e: CustomEvent<ColorPickerInputDetail>) =>
                    console.log('hmi-input', e.detail)}
                @hmi-change=${(e: CustomEvent<ColorPickerChangeDetail>) =>
                    console.log('hmi-change', e.detail)}
            ></hmi-color-picker>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { ColorPicker } from '@ninoverse/hmi-components/react/color-picker'` — `<ColorPicker label=\"Brand color\" value={color} onChange={(e) => setColor(e.detail.value)} />`. The field reads any CSS colour (`teal`, `rgb()`, `oklch()`, hex with or without `#`); the picker holds `#rrggbb` in lower case, `#rrggbbaa` with `alpha`, or `''` for no colour, the default. `onInput` fires as it changes and `onChange` when it is committed. The picker owns its value: set `value` back from the listener to veto a choice.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** No colour, the default: the field is empty and its swatch crossed out. */
export const NoColor: Story = { args: { value: '' } };

/** The panel open from the start, as set from code: the colour area, the hue slider, the swatches and Clear. */
export const Open: Story = { args: { open: true } };

/** `alpha` adds an opacity slider, and the colour is `#rrggbbaa` when it isn't opaque. */
export const WithAlpha: Story = {
    args: { alpha: true, value: '#6b86b3b3', open: true },
};

/** `swatches-only` reduces the panel to the preset swatches. */
export const SwatchesOnly: Story = {
    args: { value: '#5c9a6a', swatchesOnly: true, open: true },
};

/** `swatches` takes colours, or `{ value, label }` to name one; a swatch without a name is described by its colour. */
export const CustomSwatches: Story = {
    args: {
        value: '#0ea5e9',
        swatches: [
            { value: '#0ea5e9', label: 'Sky' },
            { value: '#22c55e', label: 'Grass' },
            '#eab308',
            '#f97316',
            'tomato',
            'oklch(0.6 0.2 300)',
        ],
        swatchesOnly: true,
        open: true,
    },
};

export const WithHint: Story = {
    args: { hint: 'Used for buttons and links.', value: '#6b86b3' },
};

export const WithError: Story = {
    args: { error: 'That colour is too light.', value: '#ffffff' },
};

export const Disabled: Story = { args: { disabled: true, value: '#6b86b3' } };

/** Named by the host's `aria-label`, or by a `<label for>` on the page, as a native field is. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style="display: flex; flex-direction: column; gap: 16px; width: min(320px, 100%)">
            <hmi-color-picker aria-label="Text colour" value="#2b2520"></hmi-color-picker>
            <label for="story-bg">Background</label>
            <hmi-color-picker id="story-bg" value="#ffffff"></hmi-color-picker>
        </div>`,
};

/** In right to left the field's swatch and the panel mirror; the hex reads left to right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="padding-bottom: 420px; width: min(320px, 100%)">
            <hmi-color-picker label="اللون" value="#c0524c" open></hmi-color-picker>
        </div>`,
};

/** A form field: it submits `name=value`, `required` asks for a colour, and `form.reset()` restores `default-value`. */
export const InAForm: Story = {
    render: () =>
        html`<form
            style="padding-bottom: 420px; display: flex; flex-direction: column; gap: 16px; width: min(320px, 100%)"
            @submit=${(e: SubmitEvent) => {
                e.preventDefault();
                console.log(
                    'submitted',
                    Object.fromEntries(
                        new FormData(e.currentTarget as HTMLFormElement),
                    ),
                );
            }}
        >
            <hmi-color-picker
                name="brand"
                label="Brand color"
                default-value="#5c9a6a"
            ></hmi-color-picker>
            <hmi-color-picker
                name="accent"
                label="Accent color"
                required
            ></hmi-color-picker>
            <div style="display: flex; gap: 8px">
                <hmi-button type="submit">Submit</hmi-button>
                <hmi-button type="reset" variant="secondary">Reset</hmi-button>
            </div>
        </form>`,
};
