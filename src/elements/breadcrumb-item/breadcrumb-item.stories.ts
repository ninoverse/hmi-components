import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../breadcrumbs/breadcrumbs.js';
import './breadcrumb-item.js';
import type { HmiBreadcrumbItem } from './breadcrumb-item.js';

type Args = Pick<HmiBreadcrumbItem, 'href' | 'value'>;

const meta = {
    title: 'Components/Navigation/BreadcrumbItem',
    component: 'hmi-breadcrumb-item',
    tags: ['autodocs'],
    args: { href: '#library', value: '' },
    argTypes: {
        href: { control: 'text' },
        value: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-breadcrumbs
            @hmi-nav=${(e: CustomEvent) => console.log('hmi-nav', e.detail)}
        >
            <hmi-breadcrumb-item href="#home">Home</hmi-breadcrumb-item>
            <hmi-breadcrumb-item href=${args.href || undefined} value=${args.value}
                >Library</hmi-breadcrumb-item
            >
            <hmi-breadcrumb-item>Settings</hmi-breadcrumb-item>
        </hmi-breadcrumbs>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One crumb of `hmi-breadcrumbs`, here the middle one. React: `import { BreadcrumbItem } from \'@ninoverse/hmi-components/react/breadcrumb-item\'` — `<BreadcrumbItem href="/library">Library</BreadcrumbItem>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Link: Story = {};

/** Without `href`, the crumb is a button that only fires `hmi-nav`. */
export const Button: Story = { args: { href: '', value: 'library' } };
