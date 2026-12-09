import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../badge/badge.js';
import '../navbar/navbar.js';
import './navbar-item.js';
import type { HmiNavbarItem } from './navbar-item.js';

type Args = Pick<HmiNavbarItem, 'href' | 'value'>;

const meta = {
    title: 'Components/Navigation/NavbarItem',
    component: 'hmi-navbar-item',
    tags: ['autodocs'],
    args: { href: '#reports', value: 'reports' },
    argTypes: {
        href: { control: 'text' },
        value: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-navbar
            brand="Ninoverse"
            current="reports"
            @hmi-nav=${(e: CustomEvent) => console.log('hmi-nav', e.detail)}
        >
            <hmi-navbar-item href="#overview" value="overview">Overview</hmi-navbar-item>
            <hmi-navbar-item href=${args.href || undefined} value=${args.value}
                >Reports<hmi-badge slot="end" variant="primary">12</hmi-badge></hmi-navbar-item
            >
            <hmi-navbar-item href="#people" value="people">People</hmi-navbar-item>
        </hmi-navbar>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One link of `hmi-navbar`, here the middle one. React: `import { NavbarItem } from \'@ninoverse/hmi-components/react/navbar-item\'` — `<NavbarItem href="/reports" value="reports">Reports</NavbarItem>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Link: Story = {};

/** Without `href`, the item is a button that only fires `hmi-nav`. */
export const Button: Story = { args: { href: '' } };
