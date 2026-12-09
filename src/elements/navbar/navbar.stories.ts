import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './navbar.js';
import '../badge/badge.js';
import '../button/button.js';
import '../navbar-item/navbar-item.js';
import type { HmiNavbar } from './navbar.js';

type Args = Pick<
    HmiNavbar,
    'brand' | 'brandHref' | 'monogram' | 'current' | 'label' | 'toggleLabel'
>;

const items = html`<hmi-navbar-item href="#overview" value="overview">Overview</hmi-navbar-item>
    <hmi-navbar-item href="#reports" value="reports">Reports</hmi-navbar-item>
    <hmi-navbar-item href="#people" value="people">People</hmi-navbar-item>
    <hmi-navbar-item href="#settings" value="settings">Settings</hmi-navbar-item>`;

/* Controlled: the page sets `current` back from `hmi-nav`. */
const follow = (e: CustomEvent) => {
    e.preventDefault();
    const bar = e.currentTarget as HmiNavbar;
    bar.current = e.detail.value || 'overview';
};

const meta = {
    title: 'Components/Navigation/Navbar',
    component: 'hmi-navbar',
    tags: ['autodocs'],
    args: {
        brand: 'Ninoverse',
        brandHref: '#overview',
        monogram: true,
        current: 'reports',
        label: 'Main',
        toggleLabel: 'Menu',
    },
    argTypes: {
        brand: { control: 'text' },
        brandHref: { control: 'text' },
        monogram: { control: 'boolean' },
        current: { control: 'text' },
        label: { control: 'text' },
        toggleLabel: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-navbar
            brand=${args.brand}
            brand-href=${args.brandHref || undefined}
            ?monogram=${args.monogram}
            current=${args.current ?? ''}
            label=${args.label}
            toggle-label=${args.toggleLabel}
            @hmi-nav=${follow}
        >
            ${items}
            <hmi-button slot="actions" size="small" variant="primary">Get started</hmi-button>
        </hmi-navbar>`,
    parameters: {
        docs: {
            description: {
                component:
                    'The page\'s main navigation: a brand, its links as `hmi-navbar-item` or plain `<a>` children, and actions at the end. When the links don\'t fit on one line, they fold behind a Menu button. React: `import { Navbar } from \'@ninoverse/hmi-components/react/navbar\'` and `NavbarItem` from `react/navbar-item` — `<Navbar brand="Ninoverse" current={tab} onNav={(e) => setTab(e.detail.value)}><NavbarItem href="/reports" value="reports">Reports</NavbarItem></Navbar>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** Without `monogram`, the brand is its text alone. */
export const TextBrand: Story = { args: { monogram: false } };

/** An image or `<svg>` slotted as `logo` sits before the brand text, in place of the monogram. */
export const Logo: Story = {
    render: (args) =>
        html`<hmi-navbar brand=${args.brand} brand-href=${args.brandHref} current=${args.current ?? ''} @hmi-nav=${follow}>
            <svg slot="logo" viewBox="0 0 24 24" aria-hidden="true"
                ><circle cx="12" cy="12" r="10" fill="var(--primary)" /></svg
            >
            ${items}
        </hmi-navbar>`,
};

/** An item takes an icon before its text and content after it, such as a badge. */
export const IconsAndBadges: Story = {
    render: (args) =>
        html`<hmi-navbar brand=${args.brand} current=${args.current ?? ''} @hmi-nav=${follow}>
            <hmi-navbar-item href="#overview" value="overview"
                ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"
                    ><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor" /></svg
                >Overview</hmi-navbar-item
            >
            <hmi-navbar-item href="#reports" value="reports"
                >Reports<hmi-badge slot="end" variant="primary">12</hmi-badge></hmi-navbar-item
            >
            <hmi-navbar-item href="#people" value="people"
                >People<hmi-badge slot="end">new</hmi-badge></hmi-navbar-item
            >
        </hmi-navbar>`,
};

/** A router's own `<a>` is styled like an item. The page marks the current one with `aria-current="page"`. */
export const RouterLinks: Story = {
    render: (args) =>
        html`<hmi-navbar brand=${args.brand}>
            <a href="#overview" aria-current="page">Overview</a>
            <a href="#reports">Reports</a>
            <a href="#people">People</a>
        </hmi-navbar>`,
};

/** An item without `href` is a button that only fires `hmi-nav`, for an app that changes view without a URL. */
export const Buttons: Story = {
    render: (args) =>
        html`<hmi-navbar brand=${args.brand} current="overview" @hmi-nav=${follow}>
            <hmi-navbar-item value="overview">Overview</hmi-navbar-item>
            <hmi-navbar-item value="reports">Reports</hmi-navbar-item>
        </hmi-navbar>`,
};

/** A `brand` slot replaces the brand whole. */
export const BrandSlot: Story = {
    render: (args) =>
        html`<hmi-navbar current=${args.current ?? ''} @hmi-nav=${follow}>
            <strong slot="brand">★ Custom brand</strong>
            ${items}
        </hmi-navbar>`,
};

/** In a narrow column the links fold behind the Menu button. */
export const Folded: Story = {
    render: (args) =>
        html`<div style="max-width: 360px">
            <hmi-navbar brand=${args.brand} monogram current=${args.current ?? ''} @hmi-nav=${follow}>
                ${items}
                <hmi-button slot="actions" size="small" variant="primary">Get started</hmi-button>
            </hmi-navbar>
        </div>`,
};
