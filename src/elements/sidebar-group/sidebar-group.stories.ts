import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../sidebar/sidebar.js';
import '../sidebar-item/sidebar-item.js';
import './sidebar-group.js';
import type { HmiSidebarGroup } from './sidebar-group.js';

type Args = Pick<HmiSidebarGroup, 'label'>;

const meta = {
    title: 'Components/Navigation/SidebarGroup',
    component: 'hmi-sidebar-group',
    tags: ['autodocs'],
    args: { label: 'Workspace' },
    argTypes: { label: { control: 'text' } },
    render: (args) =>
        html`<hmi-sidebar current="team">
            <hmi-sidebar-group label="Mail">
                <hmi-sidebar-item href="#inbox" value="inbox">Inbox</hmi-sidebar-item>
            </hmi-sidebar-group>
            <hmi-sidebar-group label=${args.label}>
                <hmi-sidebar-item href="#team" value="team">Team</hmi-sidebar-item>
                <hmi-sidebar-item href="#settings" value="settings">Settings</hmi-sidebar-item>
            </hmi-sidebar-group>
        </hmi-sidebar>`,
    parameters: {
        docs: {
            description: {
                component:
                    'A named list of links in `hmi-sidebar`, here the second one. React: `import { SidebarGroup } from \'@ninoverse/hmi-components/react/sidebar-group\'` — `<SidebarGroup label="Workspace">…</SidebarGroup>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** A `label` slot takes rich content for the heading; the list is named by its text. */
export const LabelSlot: Story = {
    render: () =>
        html`<hmi-sidebar>
            <hmi-sidebar-group>
                <span slot="label">Workspace <b>beta</b></span>
                <hmi-sidebar-item href="#team">Team</hmi-sidebar-item>
            </hmi-sidebar-group>
        </hmi-sidebar>`,
};
