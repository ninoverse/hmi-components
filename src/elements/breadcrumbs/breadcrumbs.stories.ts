import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../breadcrumb-item/breadcrumb-item.js';
import '../card/card.js';
import '../heading/heading.js';
import './breadcrumbs.js';
import type { HmiBreadcrumbs } from './breadcrumbs.js';

type Args = Pick<
    HmiBreadcrumbs,
    'separator' | 'label' | 'maxItems' | 'moreLabel'
>;

const house = html`<svg
    slot="icon"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linejoin="round"
    aria-hidden="true"
    ><path d="M2 7.5 8 2l6 5.5V14H2z" /></svg>`;

const meta = {
    title: 'Components/Navigation/Breadcrumbs',
    component: 'hmi-breadcrumbs',
    tags: ['autodocs'],
    args: {
        separator: '/',
        label: 'Breadcrumb',
        maxItems: 0,
        moreLabel: 'Show {count} more',
    },
    argTypes: {
        separator: { control: 'text' },
        label: { control: 'text' },
        maxItems: { control: { type: 'number', min: 0 } },
        moreLabel: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-breadcrumbs
            separator=${args.separator}
            label=${args.label}
            max-items=${args.maxItems}
            more-label=${args.moreLabel}
        >
            <hmi-breadcrumb-item href="#home">Home</hmi-breadcrumb-item>
            <hmi-breadcrumb-item href="#library">Library</hmi-breadcrumb-item>
            <hmi-breadcrumb-item href="#components">Components</hmi-breadcrumb-item>
            <hmi-breadcrumb-item href="#navigation">Navigation</hmi-breadcrumb-item>
            <hmi-breadcrumb-item>Breadcrumbs</hmi-breadcrumb-item>
        </hmi-breadcrumbs>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Breadcrumbs } from '@ninoverse/hmi-components/react/breadcrumbs'` and `import { BreadcrumbItem } from '@ninoverse/hmi-components/react/breadcrumb-item'` — `<Breadcrumbs onNav={(e) => { e.preventDefault(); router.push(e.detail.href); }}><BreadcrumbItem href=\"/\">Home</BreadcrumbItem><BreadcrumbItem>Settings</BreadcrumbItem></Breadcrumbs>`. The last crumb is the current page; a crumb without `href` is a button that only fires `hmi-nav`.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `separator="chevron"` draws a chevron that mirrors in right-to-left text; any other value is drawn as text. */
export const Chevron: Story = { args: { separator: 'chevron' } };

export const CustomSeparator: Story = { args: { separator: '›' } };

/** `max-items` keeps the first crumb and the last `max-items - 1`; the "…" button shows the rest and moves focus to them. */
export const Collapsed: Story = { args: { maxItems: 3 } };

/** An `<svg>` or `<img>` slotted as `icon` sits before the text, centred on its capitals. */
export const WithIcon: Story = {
    render: (args) =>
        html`<hmi-breadcrumbs separator=${args.separator}>
            <hmi-breadcrumb-item href="#home">${house}Home</hmi-breadcrumb-item>
            <hmi-breadcrumb-item href="#library">Library</hmi-breadcrumb-item>
            <hmi-breadcrumb-item>Settings</hmi-breadcrumb-item>
        </hmi-breadcrumbs>`,
};

/** Crumbs without `href` are buttons that fire `hmi-nav`, for an app that changes view without a URL. */
export const WithoutHref: Story = {
    render: () =>
        html`<hmi-breadcrumbs
            @hmi-nav=${(e: CustomEvent) => console.log('hmi-nav', e.detail)}
        >
            <hmi-breadcrumb-item value="home">Home</hmi-breadcrumb-item>
            <hmi-breadcrumb-item value="library">Library</hmi-breadcrumb-item>
            <hmi-breadcrumb-item>Settings</hmi-breadcrumb-item>
        </hmi-breadcrumbs>`,
};

/** Above a page heading, the first crumb's text lines up with the heading's. */
export const PageHead: Story = {
    render: (args) =>
        html`<hmi-breadcrumbs separator=${args.separator}>
                <hmi-breadcrumb-item href="#line-3">Line 3</hmi-breadcrumb-item>
                <hmi-breadcrumb-item>Inbox</hmi-breadcrumb-item>
            </hmi-breadcrumbs>
            <hmi-heading level="1" size="xlarge">Inbox</hmi-heading>`,
};

/** In an ink card, the crumbs take the card's text colours. */
export const InInkCard: Story = {
    render: (args) =>
        html`<hmi-card variant="ink">
            <hmi-breadcrumbs separator=${args.separator}>
                <hmi-breadcrumb-item href="#home">Home</hmi-breadcrumb-item>
                <hmi-breadcrumb-item>Settings</hmi-breadcrumb-item>
            </hmi-breadcrumbs>
        </hmi-card>`,
};

export const RightToLeft: Story = {
    args: { separator: 'chevron' },
    render: (args) =>
        html`<div dir="rtl" lang="ar">
            <hmi-breadcrumbs separator=${args.separator} label="مسار التنقل">
                <hmi-breadcrumb-item href="#home">الرئيسية</hmi-breadcrumb-item>
                <hmi-breadcrumb-item href="#library">المكتبة</hmi-breadcrumb-item>
                <hmi-breadcrumb-item>الإعدادات</hmi-breadcrumb-item>
            </hmi-breadcrumbs>
        </div>`,
};
