import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import './menu-separator.js';

const meta = {
    title: 'Components/Overlays/MenuSeparator',
    component: 'hmi-menu-separator',
    tags: ['autodocs'],
    render: () =>
        html`<hmi-menu label="File" style="width: 260px">
            <hmi-menu-item shortcut="⌘N">New file</hmi-menu-item>
            <hmi-menu-item shortcut="⌘O">Open…</hmi-menu-item>
            <hmi-menu-separator></hmi-menu-separator>
            <hmi-menu-item danger shortcut="⌫">Delete</hmi-menu-item>
        </hmi-menu>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { MenuSeparator } from '@ninoverse/hmi-components/react/menu-separator'` — `<MenuSeparator />`.",
            },
        },
    },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** A divider between two sets of items. In a popover or a context menu it meets the surface's border on both sides. */
export const Default: Story = {};

/** The menu draws a separator only between two shown rows: here "Share" and "Archive" are `hidden`, so of the three separators one draws, and none at the bottom. */
export const HiddenItems: Story = {
    render: () =>
        html`<hmi-menu label="File" style="width: 260px">
            <hmi-menu-item>Open</hmi-menu-item>
            <hmi-menu-separator></hmi-menu-separator>
            <hmi-menu-item hidden>Share</hmi-menu-item>
            <hmi-menu-separator></hmi-menu-separator>
            <hmi-menu-item>Rename</hmi-menu-item>
            <hmi-menu-separator></hmi-menu-separator>
            <hmi-menu-item hidden>Archive</hmi-menu-item>
        </hmi-menu>`,
};
