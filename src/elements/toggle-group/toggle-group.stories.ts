import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, svg } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import '../tooltip/tooltip.js';
import './toggle-group.js';
import type { HmiToggleGroup } from './toggle-group.js';

type Args = Pick<
    HmiToggleGroup,
    'label' | 'value' | 'multiple' | 'disabled' | 'orientation'
>;

const icon = (path: string) =>
    html`<svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
    >
        ${svg`<path d=${path} />`}
    </svg>`;

const ALIGN = [
    ['left', 'Align left', 'M4 6h16M4 12h10M4 18h14'],
    ['center', 'Align centre', 'M4 6h16M7 12h10M5 18h14'],
    ['right', 'Align right', 'M4 6h16M10 12h10M6 18h14'],
] as const;

const STYLE = [
    ['bold', 'Bold', 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z'],
    ['italic', 'Italic', 'M14 5h-4M14 19h-4M14 5l-4 14'],
    ['underline', 'Underline', 'M7 4v7a5 5 0 0 0 10 0V4M5 21h14'],
] as const;

const toggles = (set: typeof ALIGN | typeof STYLE) =>
    set.map(
        ([value, label, path]) =>
            html`<hmi-button variant="ghost" as-icon value=${value} label=${label}
                >${icon(path)}</hmi-button
            >`,
    );

const meta = {
    title: 'Components/Forms/ToggleGroup',
    component: 'hmi-toggle-group',
    tags: ['autodocs'],
    args: {
        label: 'Alignment',
        value: 'left',
        multiple: false,
        disabled: false,
        orientation: undefined,
    },
    argTypes: {
        label: { control: 'text' },
        value: { control: 'text' },
        multiple: { control: 'boolean' },
        disabled: { control: 'boolean' },
        orientation: {
            control: 'inline-radio',
            options: [undefined, 'horizontal', 'vertical'],
        },
    },
    render: (args) =>
        html`<hmi-toggle-group
            label=${ifDefined(args.label)}
            .value=${args.value}
            orientation=${ifDefined(args.orientation)}
            ?multiple=${args.multiple}
            ?disabled=${args.disabled}
            >${toggles(ALIGN)}</hmi-toggle-group
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { ToggleGroup } from \'@ninoverse/hmi-components/react/toggle-group\'` — `<ToggleGroup label="Alignment" value={align} onChange={(e) => setAlign(e.detail.value)}><Button variant="ghost" asIcon value="left" label="Align left">…</Button></ToggleGroup>`. Each toggle is an `hmi-button` with a `value`; the group sets its `aria-pressed`. `onChange` can call `preventDefault()` to veto a press.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** One toggle pressed at a time, as text alignment is. */
export const Default: Story = {};

/** With `multiple`, each toggle turns on and off by itself; `value` is the list of pressed ones. */
export const Multiple: Story = {
    args: { label: 'Text style', multiple: true },
    render: (args) =>
        html`<hmi-toggle-group
            label=${ifDefined(args.label)}
            multiple
            .value=${['bold', 'italic']}
            ?disabled=${args.disabled}
            >${toggles(STYLE)}</hmi-toggle-group
        >`,
};

/** `orientation="vertical"` stacks the toggles. */
export const Vertical: Story = { args: { orientation: 'vertical' } };

/** `disabled` disables every toggle. */
export const Disabled: Story = { args: { disabled: true } };

/** A toggle can sit in a tooltip as its trigger: the group still reaches it. */
export const WithTooltips: Story = {
    render: () =>
        html`<hmi-toggle-group label="Alignment" value="center"
            >${ALIGN.map(
                ([value, label, path]) =>
                    html`<hmi-tooltip label=${label}
                        ><hmi-button slot="trigger" variant="ghost" as-icon value=${value}
                            >${icon(path)}</hmi-button
                        ></hmi-tooltip
                    >`,
            )}</hmi-toggle-group
        >`,
};
