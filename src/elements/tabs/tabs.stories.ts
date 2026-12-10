import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
import '../tab/tab.js';
import '../tab-panel/tab-panel.js';
import './tabs.js';
import type { HmiTabs } from './tabs.js';

type Args = Pick<
    HmiTabs,
    'value' | 'variant' | 'orientation' | 'fullWidth' | 'label'
>;

const folders = html`<hmi-tab value="inbox" badge="12">Inbox</hmi-tab
    ><hmi-tab value="sent">Sent</hmi-tab
    ><hmi-tab value="archive" badge="3">Archive</hmi-tab>`;

const panels = html`<hmi-tab-panel slot="panel" value="inbox"
        ><p>Twelve unread messages.</p></hmi-tab-panel
    ><hmi-tab-panel slot="panel" value="sent"
        ><p>Everything you sent this week.</p></hmi-tab-panel
    ><hmi-tab-panel slot="panel" value="archive"
        ><p>Three archived threads.</p></hmi-tab-panel
    >`;

const log = (e: CustomEvent) => console.log(e.type, e.detail);

const meta = {
    title: 'Components/Navigation/Tabs',
    component: 'hmi-tabs',
    tags: ['autodocs'],
    args: {
        value: 'inbox',
        variant: 'pill',
        orientation: 'horizontal',
        fullWidth: false,
        label: 'Folders',
    },
    argTypes: {
        value: { control: 'text' },
        variant: { control: 'inline-radio', options: ['pill', 'underline'] },
        orientation: {
            control: 'inline-radio',
            options: ['horizontal', 'vertical'],
        },
        fullWidth: { control: 'boolean' },
        label: { control: 'text' },
    },
    // The element owns `value`: a click moves it, then fires `hmi-change`.
    render: (args) =>
        html`<hmi-tabs
            value=${args.value ?? ''}
            variant=${args.variant}
            orientation=${args.orientation}
            ?full-width=${args.fullWidth}
            label=${args.label ?? ''}
            @hmi-change=${log}
            >${folders}${panels}</hmi-tabs
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Tabs } from \'@ninoverse/hmi-components/react/tabs\'`, with `Tab` from `./react/tab` and `TabPanel` from `./react/tab-panel` — `<Tabs value={tab} onChange={(e) => setTab(e.detail.value)}><Tab value="inbox">Inbox</Tab>…<TabPanel slot="panel" value="inbox">…</TabPanel></Tabs>`. Panels are optional: without them the tabs are a strip, and the page switches its content on `value`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Pill: Story = {};

export const Underline: Story = { args: { variant: 'underline' } };

/** The tab list fills its container, each tab an equal share. */
export const FullWidth: Story = { args: { fullWidth: true } };

/** A column of tabs beside their panels. The arrow keys are Up and Down. */
export const Vertical: Story = {
    args: { orientation: 'vertical' },
};

/** Without panels, the tabs are a strip: the page shows what `value` names. */
export const StripOnly: Story = {
    render: (args) =>
        html`<hmi-tabs
            value=${args.value ?? ''}
            variant=${args.variant}
            label=${args.label ?? ''}
            @hmi-change=${log}
            >${folders}</hmi-tabs
        >`,
};

/** Tabs with `href` are links in a navigation list that fire `hmi-nav`; the page sets `value` from the route. */
export const Links: Story = {
    render: (args) =>
        html`<hmi-tabs
            value=${args.value ?? ''}
            variant=${args.variant}
            label=${args.label ?? ''}
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                log(e);
            }}
        >
            <hmi-tab value="inbox" href="#inbox" badge="12">Inbox</hmi-tab>
            <hmi-tab value="sent" href="#sent">Sent</hmi-tab>
            <hmi-tab value="archive" href="#archive">Archive</hmi-tab>
        </hmi-tabs>`,
};

/** `badge` is a pill's text, primary on the chosen tab; `badge-variant` sets it. A disabled tab can't be chosen, and the arrow keys skip it. */
export const BadgesAndDisabled: Story = {
    render: (args) =>
        html`<hmi-tabs value=${args.value ?? ''} label=${args.label ?? ''}>
            <hmi-tab value="inbox" badge="12">Inbox</hmi-tab>
            <hmi-tab value="errors" badge="4" badge-variant="danger"
                >Errors</hmi-tab
            >
            <hmi-tab value="done" badge="✓" badge-variant="success"
                >Done</hmi-tab
            >
            <hmi-tab value="spam" disabled>Spam</hmi-tab>
        </hmi-tabs>`,
};

/** An icon is an element slotted as `icon`; `badge` content replaces the badge's text. */
export const Slots: Story = {
    render: (args) =>
        html`<hmi-tabs value=${args.value ?? ''} label=${args.label ?? ''}>
            <hmi-tab value="inbox"
                ><svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9l1.5-5.5A1 1 0 014.5 3h7a1 1 0 011 .5L14 9v3.5a.5.5 0 01-.5.5h-11a.5.5 0 01-.5-.5V9z" /></svg
                >Inbox<span slot="badge">🔥 12</span></hmi-tab
            >
            <hmi-tab value="sent">Sent</hmi-tab>
        </hmi-tabs>`,
};

/** More tabs than fit: the strip scrolls, fades at the edge that hides tabs, and keeps the chosen tab in view. */
export const Overflow: Story = {
    args: { value: 'reports' },
    render: (args) =>
        html`<div style="max-width: 320px">
            <hmi-tabs
                value=${args.value ?? ''}
                variant=${args.variant}
                label=${args.label ?? ''}
                >${[
                    'Overview',
                    'Activity',
                    'Members',
                    'Billing',
                    'Reports',
                    'Settings',
                ].map(
                    (label) =>
                        html`<hmi-tab value=${label.toLowerCase()}
                            >${label}</hmi-tab
                        >`,
                )}</hmi-tabs
            >
        </div>`,
};

/** In an ink card, the tabs read the card's own track, fill and text colours. */
export const InkCard: Story = {
    render: (args) =>
        html`<hmi-card variant="ink"
            ><hmi-tabs
                value=${args.value ?? ''}
                variant=${args.variant}
                label=${args.label ?? ''}
                >${folders}${panels}</hmi-tabs
            ></hmi-card
        >`,
};

/** Right to left: the tabs run from the right, and Left and Right follow. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl">
            <hmi-tabs value=${args.value ?? ''} label=${args.label ?? ''}
                >${folders}</hmi-tabs
            >
            <br />
            <hmi-tabs
                variant="underline"
                value=${args.value ?? ''}
                label=${args.label ?? ''}
                >${folders}</hmi-tabs
            >
        </div>`,
};
