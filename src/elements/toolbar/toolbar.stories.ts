import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, svg } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import '../divider/divider.js';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import '../popover/popover.js';
import '../toggle-group/toggle-group.js';
import '../tooltip/tooltip.js';
import './toolbar.js';
import type { HmiToolbar } from './toolbar.js';

type Args = Pick<HmiToolbar, 'label' | 'orientation'>;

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

const STYLE = [
    ['bold', 'Bold', 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z'],
    ['italic', 'Italic', 'M14 5h-4M14 19h-4M14 5l-4 14'],
    ['underline', 'Underline', 'M7 4v7a5 5 0 0 0 10 0V4M5 21h14'],
] as const;

const ALIGN = [
    ['left', 'Align left', 'M4 6h16M4 12h10M4 18h14'],
    ['center', 'Align centre', 'M4 6h16M7 12h10M5 18h14'],
    ['right', 'Align right', 'M4 6h16M10 12h10M6 18h14'],
] as const;

const LINK = 'M9 7H6a5 5 0 0 0 0 10h3M15 7h3a5 5 0 0 1 0 10h-3M8 12h8';
const MORE = 'M12 5h.01M12 12h.01M12 19h.01';

const toggles = (set: typeof STYLE | typeof ALIGN) =>
    set.map(
        ([value, label, path]) =>
            html`<hmi-button variant="ghost" as-icon value=${value} label=${label}
                >${icon(path)}</hmi-button
            >`,
    );

/* The mockup's bar: text style, a separator, alignment, a separator, a
   link with a tooltip and a menu button. */
const formatting = (args: Args) => {
    const across = args.orientation === 'vertical' ? 'horizontal' : 'vertical';
    return html`<hmi-toolbar label=${ifDefined(args.label)} orientation=${args.orientation}>
        <hmi-toggle-group label="Text style" multiple .value=${['bold', 'italic']}
            >${toggles(STYLE)}</hmi-toggle-group
        >
        <hmi-divider orientation=${across}></hmi-divider>
        <hmi-toggle-group label="Alignment" value="left">${toggles(ALIGN)}</hmi-toggle-group>
        <hmi-divider orientation=${across}></hmi-divider>
        <hmi-tooltip label="Insert link">
            <hmi-button slot="trigger" variant="ghost" as-icon>${icon(LINK)}</hmi-button>
        </hmi-tooltip>
        <hmi-popover>
            <hmi-button slot="trigger" variant="ghost" as-icon label="More"
                >${icon(MORE)}</hmi-button
            >
            <hmi-menu>
                <hmi-menu-item>Clear formatting</hmi-menu-item>
                <hmi-menu-item>Strikethrough</hmi-menu-item>
            </hmi-menu>
        </hmi-popover>
    </hmi-toolbar>`;
};

const meta = {
    title: 'Components/Forms/Toolbar',
    component: 'hmi-toolbar',
    tags: ['autodocs'],
    args: { label: 'Formatting', orientation: 'horizontal' },
    argTypes: {
        label: { control: 'text' },
        orientation: {
            control: 'inline-radio',
            options: ['horizontal', 'vertical'],
        },
    },
    render: formatting,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Toolbar } from \'@ninoverse/hmi-components/react/toolbar\'` — `<Toolbar label="Formatting"><ToggleGroup label="Text style" multiple>…</ToggleGroup><Divider orientation="vertical" /><Button variant="ghost" asIcon label="Insert link">…</Button></Toolbar>`. Tab reaches the toolbar once; the arrow keys move between its tools, Home and End to the first and last, and disabled tools are passed over.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** The formatting bar of the mockup: independent and one-at-a-time toggles, separators, a tooltip and a menu. */
export const Default: Story = {};

/** `orientation="vertical"` stacks the tools; Up and Down move between them. */
export const Vertical: Story = { args: { orientation: 'vertical' } };

/** Disabled tools are passed over by the arrow keys. */
export const WithDisabledTools: Story = {
    render: () =>
        html`<hmi-toolbar label="Edit">
            <hmi-button variant="ghost">Cut</hmi-button>
            <hmi-button variant="ghost" disabled>Copy</hmi-button>
            <hmi-button variant="ghost">Paste</hmi-button>
        </hmi-toolbar>`,
};
