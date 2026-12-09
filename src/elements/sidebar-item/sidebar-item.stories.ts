import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../badge/badge.js';
import '../sidebar/sidebar.js';
import './sidebar-item.js';
import type { HmiSidebarItem } from './sidebar-item.js';

type Args = Pick<HmiSidebarItem, 'href' | 'value'>;

const meta = {
    title: 'Components/Navigation/SidebarItem',
    component: 'hmi-sidebar-item',
    tags: ['autodocs'],
    args: { href: '#reports', value: 'reports' },
    argTypes: {
        href: { control: 'text' },
        value: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-sidebar
            current="reports"
            @hmi-nav=${(e: CustomEvent) => console.log('hmi-nav', e.detail)}
        >
            <hmi-sidebar-item href="#overview" value="overview">Overview</hmi-sidebar-item>
            <hmi-sidebar-item href=${args.href || undefined} value=${args.value}
                >Reports<hmi-badge slot="end" variant="primary">12</hmi-badge></hmi-sidebar-item
            >
            <hmi-sidebar-item href="#people" value="people">People</hmi-sidebar-item>
        </hmi-sidebar>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One link of `hmi-sidebar`, here the middle one. React: `import { SidebarItem } from \'@ninoverse/hmi-components/react/sidebar-item\'` — `<SidebarItem href="/reports" value="reports">Reports</SidebarItem>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Link: Story = {};

/** Without `href`, the item is a button that only fires `hmi-nav`. */
export const Button: Story = { args: { href: '' } };
