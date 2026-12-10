import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../tabs/tabs.js';
import './tab.js';
import type { HmiTab } from './tab.js';

type Args = Pick<HmiTab, 'href' | 'badge' | 'badgeVariant' | 'disabled'>;

const meta = {
    title: 'Components/Navigation/Tab',
    component: 'hmi-tab',
    tags: ['autodocs'],
    args: { href: '', badge: '12', badgeVariant: undefined, disabled: false },
    argTypes: {
        href: { control: 'text' },
        badge: { control: 'text' },
        badgeVariant: {
            control: 'select',
            options: [
                undefined,
                'default',
                'primary',
                'success',
                'warning',
                'danger',
                'info',
            ],
        },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-tabs
            value="sent"
            label="Folders"
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                console.log('hmi-nav', e.detail);
            }}
            @hmi-change=${(e: CustomEvent) => console.log('hmi-change', e.detail)}
        >
            <hmi-tab
                value="inbox"
                href=${args.href || undefined}
                badge=${args.badge || undefined}
                badge-variant=${args.badgeVariant ?? undefined}
                ?disabled=${args.disabled}
                >Inbox</hmi-tab
            >
            <hmi-tab value="sent" href=${args.href ? '#sent' : undefined}
                >Sent</hmi-tab
            >
            <hmi-tab value="archive" href=${args.href ? '#archive' : undefined}
                >Archive</hmi-tab
            >
        </hmi-tabs>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One tab of `hmi-tabs`, here the first. React: `import { Tab } from \'@ninoverse/hmi-components/react/tab\'` — `<Tab value="inbox" badge="12">Inbox</Tab>`. An icon is a child with `slot="icon"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** A tab is a button that moves the tabs' `value`. */
export const Button: Story = {};

/** With `href`, a tab is a link that fires `hmi-nav`. */
export const Link: Story = { args: { href: '#inbox' } };

export const Disabled: Story = { args: { disabled: true } };
