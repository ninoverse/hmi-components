import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import './value-scale-selector.js';
import type { HmiValueScaleSelector } from './value-scale-selector.js';

type Args = Pick<
    HmiValueScaleSelector,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'max'
    | 'allowHalf'
    | 'size'
    | 'readonly'
    | 'required'
    | 'disabled'
>;

const meta = {
    title: 'Components/Forms/ValueScaleSelector',
    component: 'hmi-value-scale-selector',
    tags: ['autodocs'],
    args: {
        label: 'Rating',
        value: 3,
        max: 5,
        allowHalf: false,
        size: 'medium',
        readonly: false,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'number' },
        max: { control: 'number' },
        allowHalf: { control: 'boolean' },
        size: {
            control: 'inline-radio',
            options: ['small', 'medium', 'large'],
        },
        readonly: { control: 'boolean' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-value-scale-selector
            name="rating"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            value=${ifDefined(args.value)}
            max=${ifDefined(args.max)}
            size=${ifDefined(args.size)}
            ?allow-half=${args.allowHalf}
            ?readonly=${args.readonly}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-value-scale-selector>`,
    parameters: {
        docs: {
            description: {
                component:
                    'Each value is a native radio: Tab reaches the chosen value, the arrow keys move and choose, mirrored in right-to-left text, and a click on the chosen icon clears the rating. Unrated submits nothing. React: `import { ValueScaleSelector } from \'@ninoverse/hmi-components/react/value-scale-selector\'` — `<ValueScaleSelector max={5} allowHalf value={rating} onChange={(e) => setRating(e.detail.value)} />`. A custom icon is one child with `slot="icon"`; `valueText` is a template string or, as a property, a function.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Unrated: Story = { args: { value: 0 } };

export const HalfSteps: Story = { args: { allowHalf: true, value: 3.5 } };

/** Small icons keep a 24px target each. */
export const Sizes: Story = {
    render: () =>
        html`<div style="display: grid; gap: var(--space-4)">
            <hmi-value-scale-selector label="Small" size="small" value="3"></hmi-value-scale-selector>
            <hmi-value-scale-selector label="Medium" value="3"></hmi-value-scale-selector>
            <hmi-value-scale-selector label="Large" size="large" value="3"></hmi-value-scale-selector>
        </div>`,
};

/** A display of an average, at any precision: an image named by its label and value. */
export const ReadOnly: Story = {
    args: { label: 'Average rating', readonly: true, value: 4.3 },
};

export const WithHint: Story = {
    args: { hint: 'Tap a star, or use the arrow keys.' },
};

export const WithError: Story = {
    args: { value: 0, required: true, error: 'Rate it first.' },
};

export const Disabled: Story = { args: { disabled: true } };

/** One element in the `icon` slot is copied into every position. An SVG without its own `fill` is solid when filled and an outline when empty; a line icon, `fill="none"`, keeps its strokes. */
export const CustomIcon: Story = {
    render: () =>
        html`<div style="display: grid; gap: var(--space-4)">
            <hmi-value-scale-selector label="Affinity" allow-half size="large" value="2.5">
                <svg slot="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.35-9.3-9.3C1.1 8 3 4 7 4c2.1 0 3.5 1.1 5 3 1.5-1.9 2.9-3 5-3 4 0 5.9 4 4.3 7.7C19 16.65 12 21 12 21z" /></svg>
            </hmi-value-scale-selector>
            <hmi-value-scale-selector label="Mood" value="3">
                <svg slot="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg>
            </hmi-value-scale-selector>
        </div>`,
};

/** `value-text` names each value for assistive technology. */
export const ValueText: Story = {
    render: () =>
        html`<hmi-value-scale-selector label="Pain" max="10" value="4" value-text="{value} of {max}, where 10 is the worst" hint="0 to 10"></hmi-value-scale-selector>`,
};

/** Named as a native field: a host `aria-label`, a `<label for>` or a wrapping `<label>`. */
export const Naming: Story = {
    render: () =>
        html`<div style="display: grid; gap: var(--space-4)">
            <hmi-value-scale-selector aria-label="Service" value="4"></hmi-value-scale-selector>
            <div><label for="vss-taste">Taste</label><hmi-value-scale-selector id="vss-taste" value="3"></hmi-value-scale-selector></div>
            <label>Comfort <hmi-value-scale-selector value="2"></hmi-value-scale-selector></label>
        </div>`,
};

/** Submits the value, nothing while unrated; after a failed submit, a required selector draws as invalid. */
export const InAForm: Story = {
    render: () =>
        html`<form
            style="display: grid; gap: var(--space-4)"
            @submit=${(e: Event) => {
                e.preventDefault();
                const data = new FormData(e.target as HTMLFormElement);
                (
                    (e.target as HTMLFormElement).querySelector(
                        'output',
                    ) as HTMLOutputElement
                ).value = JSON.stringify(Object.fromEntries(data));
            }}
        >
            <hmi-value-scale-selector name="service" label="Service" required></hmi-value-scale-selector>
            <hmi-value-scale-selector name="food" label="Food" allow-half value="3.5"></hmi-value-scale-selector>
            <button type="submit">Send</button>
            <output></output>
        </form>`,
};

/** The rows wrap in a narrow column. */
export const Narrow: Story = {
    render: () =>
        html`<div style="width: 160px"><hmi-value-scale-selector label="Pain (0 to 10)" max="10" value="6"></hmi-value-scale-selector></div>`,
};

/** The fill, the halves and the arrow keys mirror in right-to-left text. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl"><hmi-value-scale-selector label="التقييم" allow-half value="3.5"></hmi-value-scale-selector></div>`,
};

/** Inside an ink card, filled icons take `--on-panel-fill` and empty ones `--on-panel-outline`. */
export const InACard: Story = {
    render: () =>
        html`<div style="display: grid; grid-template-columns: repeat(2, 256px); gap: var(--space-4)">
            <hmi-card><hmi-value-scale-selector label="Rating" value="3" hint="A hint"></hmi-value-scale-selector></hmi-card>
            <hmi-card variant="ink"><hmi-value-scale-selector label="Rating" value="3" hint="A hint"></hmi-value-scale-selector></hmi-card>
        </div>`,
};
