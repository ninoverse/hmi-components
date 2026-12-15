import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../menu-group/menu-group.js';
import '../menu-item/menu-item.js';
import '../menu-separator/menu-separator.js';
import '../popover/popover.js';
import './menu.js';
import type { HmiMenu, MenuActionDetail } from './menu.js';

type Args = Pick<HmiMenu, 'label'>;

/* Menu is the content an overlay holds, not an overlay itself, and it paints no
   surface: on its own it is a transparent column. Every story composes label,
   item and separator children. */
const meta = {
    title: 'Components/Overlays/Menu',
    component: 'hmi-menu',
    tags: ['autodocs'],
    args: { label: 'Actions' },
    argTypes: { label: { control: 'text' } },
    render: (args) =>
        html`<div style="width: 260px">
            <hmi-menu label=${args.label}>
                <hmi-menu-group label="Workspace">
                    <hmi-menu-item value="new" shortcut="⌘N">New file</hmi-menu-item>
                    <hmi-menu-item value="open" shortcut="⌘O">Open…</hmi-menu-item>
                    <hmi-menu-item value="save" shortcut="⌘S">Save</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-group label="Danger zone">
                    <hmi-menu-item value="delete" danger shortcut="⌫">Delete file</hmi-menu-item>
                </hmi-menu-group>
            </hmi-menu>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Menu } from '@ninoverse/hmi-components/react/menu'`, with `MenuItem`, `MenuGroup` and `MenuSeparator` from their own subpaths; `onAction` receives the chosen item's `value`. The menu is one Tab stop; the arrow keys, Home, End and typed letters move between the items.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** The column on its own, so the item and group styling is visible without hovering. Each `hmi-menu-group` draws its heading and the divider between them. */
export const Standalone: Story = {};

/** The usual pairing: a popover supplies the trigger and the surface. Enter, Space or ArrowDown on the trigger open it on the first item; choosing one fires `hmi-action` with its `value` and closes the popover. */
export const InPopover: Story = {
    render: (args) =>
        html`<div style="padding: 24px 0 220px">
            <hmi-popover width="260">
                <hmi-button slot="trigger" variant="secondary" aria-haspopup="menu">Actions ▾</hmi-button>
                <hmi-menu label=${args.label} @hmi-action=${(event: CustomEvent<MenuActionDetail>) => console.log('hmi-action', event.detail.value)}>
                    <hmi-menu-group label="Workspace">
                        <hmi-menu-item value="new" shortcut="⌘N">New file</hmi-menu-item>
                        <hmi-menu-item value="open" shortcut="⌘O">Open…</hmi-menu-item>
                    </hmi-menu-group>
                    <hmi-menu-item value="delete" danger shortcut="⌫">Delete file</hmi-menu-item>
                </hmi-menu>
            </hmi-popover>
        </div>`,
};

/** A disabled item reads as unavailable: the arrow keys reach it, so a screen reader announces it, but choosing it does nothing. */
export const WithDisabledItem: Story = {
    render: (args) =>
        html`<div style="width: 260px">
            <hmi-menu label=${args.label}>
                <hmi-menu-item>Cut</hmi-menu-item>
                <hmi-menu-item disabled>Copy</hmi-menu-item>
                <hmi-menu-item>Paste</hmi-menu-item>
            </hmi-menu>
        </div>`,
};

/** A long menu scrolls inside the popover. Typing a letter moves to the next item that starts with it; typing quickly matches more letters. */
export const LongMenuWithTypeahead: Story = {
    render: (args) =>
        html`<div style="padding: 24px 0 360px">
            <hmi-popover>
                <hmi-button slot="trigger" variant="secondary" aria-haspopup="menu">Country ▾</hmi-button>
                <hmi-menu label=${args.label}>
                    ${[
                        'Austria',
                        'Belgium',
                        'Bulgaria',
                        'Croatia',
                        'Cyprus',
                        'Czechia',
                        'Denmark',
                        'Estonia',
                        'Finland',
                        'France',
                        'Germany',
                        'Greece',
                        'Hungary',
                        'Ireland',
                        'Italy',
                        'Latvia',
                        'Lithuania',
                        'Luxembourg',
                        'Malta',
                        'Netherlands',
                        'Poland',
                        'Portugal',
                        'Romania',
                        'Slovakia',
                        'Slovenia',
                        'Spain',
                        'Sweden',
                    ].map(
                        (name) =>
                            html`<hmi-menu-item value=${name.toLowerCase()}>${name}</hmi-menu-item>`,
                    )}
                </hmi-menu>
            </hmi-popover>
        </div>`,
};
