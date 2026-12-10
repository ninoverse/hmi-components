import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './sidebar.js';
import '../badge/badge.js';
import '../sidebar-group/sidebar-group.js';
import '../sidebar-item/sidebar-item.js';
import '../visually-hidden/visually-hidden.js';
import type { HmiSidebar } from './sidebar.js';

type Args = Pick<HmiSidebar, 'current' | 'label' | 'variant'>;

const icon = (d: string) =>
    html`<svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;

const INBOX = 'M2 9l1.5-5.5h9L14 9v4H2zM2 9h3l1 2h4l1-2h3';
const STAR =
    'M8 2l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.8 4.2 13.8l.7-4.3-3.1-3 4.3-.6z';
const SEND = 'M14 2L7 9M14 2L9.5 14 7 9 2 6.5z';

/* Controlled: the page sets `current` back from `hmi-nav`. */
const follow = (e: CustomEvent) => {
    e.preventDefault();
    (e.currentTarget as HmiSidebar).current = e.detail.value;
};

const meta = {
    title: 'Components/Navigation/Sidebar',
    component: 'hmi-sidebar',
    tags: ['autodocs'],
    args: { current: 'inbox', label: 'Sidebar', variant: 'default' },
    argTypes: {
        current: { control: 'text' },
        label: { control: 'text' },
        variant: {
            control: 'inline-radio',
            options: ['default', 'plain', 'ink', 'accent'],
        },
    },
    render: (args) =>
        html`<hmi-sidebar
            current=${args.current ?? ''}
            label=${args.label}
            variant=${args.variant}
            @hmi-nav=${follow}
        >
            <hmi-sidebar-group label="Mail">
                <hmi-sidebar-item href="#inbox" value="inbox"
                    >Inbox<hmi-badge slot="end" variant="primary"
                        >12<hmi-visually-hidden> unread</hmi-visually-hidden></hmi-badge
                    ></hmi-sidebar-item
                >
                <hmi-sidebar-item href="#starred" value="starred">Starred</hmi-sidebar-item>
                <hmi-sidebar-item href="#sent" value="sent">Sent</hmi-sidebar-item>
            </hmi-sidebar-group>
            <hmi-sidebar-group label="Workspace">
                <hmi-sidebar-item href="#team" value="team"
                    >Team<hmi-badge slot="end" variant="success">New</hmi-badge></hmi-sidebar-item
                >
                <hmi-sidebar-item href="#settings" value="settings">Settings</hmi-sidebar-item>
            </hmi-sidebar-group>
        </hmi-sidebar>`,
    parameters: {
        docs: {
            description: {
                component:
                    'A column of links: `hmi-sidebar-item` children, or a router\'s own `<a>`, straight in the sidebar or in `hmi-sidebar-group`s, each a named list. React: `import { Sidebar } from \'@ninoverse/hmi-components/react/sidebar\'`, with `SidebarGroup` and `SidebarItem` from `react/sidebar-group` and `react/sidebar-item` — `<Sidebar current={page} onNav={(e) => setPage(e.detail.value)}><SidebarGroup label="Mail"><SidebarItem href="/inbox" value="inbox">Inbox</SidebarItem></SidebarGroup></Sidebar>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** An item takes an icon before its text and content after it, such as a badge. */
export const WithIcons: Story = {
    render: (args) =>
        html`<hmi-sidebar current=${args.current ?? ''} @hmi-nav=${follow}>
            <hmi-sidebar-item href="#inbox" value="inbox"
                >${icon(INBOX)}Inbox<hmi-badge slot="end" variant="primary"
                    >12<hmi-visually-hidden> unread</hmi-visually-hidden></hmi-badge
                ></hmi-sidebar-item
            >
            <hmi-sidebar-item href="#starred" value="starred">${icon(STAR)}Starred</hmi-sidebar-item>
            <hmi-sidebar-item href="#sent" value="sent">${icon(SEND)}Sent</hmi-sidebar-item>
        </hmi-sidebar>`,
};

/** A router's own `<a>` is styled like an item. The page marks the current one with `aria-current="page"`. */
export const RouterLinks: Story = {
    render: () =>
        html`<hmi-sidebar>
            <hmi-sidebar-group label="Guides">
                <a href="#start" aria-current="page">Getting started</a>
                <a href="#theming">Theming</a>
                <a href="#routers">Links and routers</a>
            </hmi-sidebar-group>
        </hmi-sidebar>`,
};

/** An item without `href` is a button that only fires `hmi-nav`, for an app that changes view without a URL. */
export const Buttons: Story = {
    render: (args) =>
        html`<hmi-sidebar current=${args.current ?? ''} @hmi-nav=${follow}>
            <hmi-sidebar-item value="inbox">Inbox</hmi-sidebar-item>
            <hmi-sidebar-item value="sent">Sent</hmi-sidebar-item>
        </hmi-sidebar>`,
};

/** A long name wraps inside its link, which keeps its padding and corner. */
export const LongNames: Story = {
    render: () =>
        html`<hmi-sidebar current="report" style="max-width: 200px">
            <hmi-sidebar-group label="Quarterly operations and maintenance">
                <hmi-sidebar-item href="#report" value="report"
                    >Line 3 downtime and maintenance report</hmi-sidebar-item
                >
                <hmi-sidebar-item href="#plan">Preventive maintenance plan</hmi-sidebar-item>
            </hmi-sidebar-group>
        </hmi-sidebar>`,
};

/** `variant` picks the surface, as a card's does: the panel, `plain` for none, `ink` for the inverse surface, `accent` for the primary tonal fill, where the current page is solid primary. */
export const Variants: Story = {
    render: (args) =>
        html`<div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start">
            ${(['default', 'plain', 'ink', 'accent'] as const).map(
                (variant) =>
                    html`<hmi-sidebar
                        variant=${variant}
                        label=${variant}
                        current=${args.current ?? ''}
                        style="width: 200px"
                        @hmi-nav=${follow}
                    >
                        <hmi-sidebar-group label=${variant}>
                            <hmi-sidebar-item href="#inbox" value="inbox"
                                >${icon(INBOX)}Inbox<hmi-badge slot="end" variant="primary"
                                    >12<hmi-visually-hidden> unread</hmi-visually-hidden></hmi-badge
                                ></hmi-sidebar-item
                            >
                            <hmi-sidebar-item href="#starred" value="starred"
                                >${icon(STAR)}Starred</hmi-sidebar-item
                            >
                            <hmi-sidebar-item href="#sent" value="sent">${icon(SEND)}Sent</hmi-sidebar-item>
                        </hmi-sidebar-group>
                    </hmi-sidebar>`,
            )}
        </div>`,
};
