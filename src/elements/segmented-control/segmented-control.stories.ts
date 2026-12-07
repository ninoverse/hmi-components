import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './segmented-control.js';
import type {
    HmiSegmentedControl,
    SegmentedControlOption,
} from './segmented-control.js';

type Args = Pick<
    HmiSegmentedControl,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'options'
    | 'size'
    | 'fullWidth'
    | 'required'
    | 'disabled'
>;

const VIEWS: SegmentedControlOption[] = [
    { value: 'list', label: 'List' },
    { value: 'board', label: 'Board' },
    { value: 'calendar', label: 'Calendar' },
    { value: 'map', label: 'Map', disabled: true },
];

const meta = {
    title: 'Components/Forms/SegmentedControl',
    component: 'hmi-segmented-control',
    tags: ['autodocs'],
    args: {
        label: 'View',
        value: 'list',
        options: VIEWS,
        size: 'medium',
        fullWidth: false,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'text' },
        options: { control: 'object' },
        size: {
            control: 'inline-radio',
            options: ['small', 'medium', 'large'],
        },
        fullWidth: { control: 'boolean' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-segmented-control
            name="view"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            value=${ifDefined(args.value)}
            size=${ifDefined(args.size)}
            .options=${args.options}
            ?full-width=${args.fullWidth}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-segmented-control>`,
    parameters: {
        docs: {
            description: {
                component:
                    'Each segment is a native radio, so the keyboard, the tab stop and the required message are the browser\'s own. `options` is a property only. React: `import { SegmentedControl } from \'@ninoverse/hmi-components/react/segmented-control\'` — `<SegmentedControl options={views} value={view} onChange={(e) => setView(e.detail.value)} />`. A rich label or an icon is a child with `slot="label-<value>"` or `slot="icon-<value>"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Small: Story = { args: { size: 'small' } };

export const Large: Story = { args: { size: 'large' } };

export const FullWidth: Story = { args: { fullWidth: true } };

export const NothingChosen: Story = { args: { value: '' } };

export const WithHint: Story = { args: { hint: 'Remembered per project.' } };

export const WithError: Story = {
    args: { value: '', required: true, error: 'Choose a view.' },
};

export const Disabled: Story = { args: { disabled: true } };

/** `slot="icon-<value>"` adds a leading icon. */
export const WithIcons: Story = {
    render: (args) =>
        html`<hmi-segmented-control label="View" value="list" .options=${args.options}>
            <svg slot="icon-list" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 4h10M3 8h10M3 12h10" /></svg>
            <svg slot="icon-board" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="4" height="10" /><rect x="9" y="3" width="4" height="6" /></svg>
        </hmi-segmented-control>`,
};

/** Named without `label`: a host `aria-label`, a `<label for>` or a wrapping `<label>`. */
export const Naming: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: var(--space-8); justify-items: start">
            <hmi-segmented-control aria-label="View" value="list" .options=${args.options}></hmi-segmented-control>
            <label for="sc-story-for">Layout</label>
            <hmi-segmented-control id="sc-story-for" value="board" .options=${args.options}></hmi-segmented-control>
            <label>Calendar view <hmi-segmented-control value="calendar" .options=${args.options}></hmi-segmented-control></label>
        </div>`,
};

/** In a form: submit with nothing chosen and the control draws and reads as invalid, with the browser's own message, and focus goes to its first enabled segment, until a choice or a reset. */
export const InAForm: Story = {
    render: (args) =>
        html`<form
            style="display: grid; gap: var(--space-8); justify-items: start"
            @submit=${(event: Event) => event.preventDefault()}
        >
            <hmi-segmented-control name="view" label="View" required .options=${args.options}></hmi-segmented-control>
            <div style="display: flex; gap: var(--space-4)">
                <button type="submit">Submit</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** In a narrow column the segments give up their side padding first, then wrap their labels, so the control stays inside. */
export const Narrow: Story = {
    render: () =>
        html`<div style="width: 200px">
            <hmi-segmented-control label="Delivery window" value="late" .options=${[
                { value: 'early', label: 'Early morning' },
                { value: 'late', label: 'Late afternoon' },
                { value: 'night', label: 'Overnight' },
            ]}></hmi-segmented-control>
        </div>`,
};

/** Right to left: the first segment sits on the right, and Left and Right swap. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar">
            <hmi-segmented-control label="العرض" value="board" .options=${[
                { value: 'list', label: 'قائمة' },
                { value: 'board', label: 'لوحة' },
                { value: 'calendar', label: 'تقويم' },
            ]}></hmi-segmented-control>
        </div>`,
};
