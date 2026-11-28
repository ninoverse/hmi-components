import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './link.js';
import type { HmiLink } from './link.js';

type Args = Pick<
    HmiLink,
    'underline' | 'tone' | 'href' | 'target' | 'rel' | 'current' | 'label'
>;

const underlines = ['always', 'hover', 'none'] as const;
const tones = ['primary', 'muted'] as const;
const currents = ['page', 'step', 'location', 'date', 'time', 'true'] as const;

const column =
    'display: flex; flex-direction: column; gap: calc(var(--hmi-base, 8px) * 1)';

const meta = {
    title: 'Components/Typography/Link',
    component: 'hmi-link',
    tags: ['autodocs'],
    args: { underline: 'always', tone: 'primary', href: '#' },
    argTypes: {
        underline: { control: 'inline-radio', options: underlines },
        tone: { control: 'inline-radio', options: tones },
        href: { control: 'text' },
        target: { control: 'text' },
        rel: { control: 'text' },
        current: { control: 'select', options: [undefined, ...currents] },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<p style="margin: 0">
            Some text with
            <hmi-link
                underline=${args.underline}
                tone=${args.tone}
                href=${ifDefined(args.href)}
                target=${ifDefined(args.target)}
                rel=${ifDefined(args.rel)}
                current=${ifDefined(args.current)}
                label=${ifDefined(args.label)}
                >a link inside it</hmi-link
            >
            and more text after.
        </p>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Link } from '@ninoverse/hmi-components/react/link'` — `<Link href=\"/docs\">Read the docs</Link>`. The host's `style` and `class` set the colour and the underline's colour, thickness and offset; `underline` says whether the line shows. `href`, `target`, `rel`, `download`, `hreflang`, `referrerpolicy`, `ping` and `type` reach the inner anchor as given, `current` as `aria-current` and `label` as `aria-label`; other `aria-*` on the host does not.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** In running text keep `always`: the underline is what marks the link there. `hover` and `none` are for links whose place says they are links. */
export const Underlines: Story = {
    render: () =>
        html`<div style=${column}>
            ${underlines.map(
                (underline) =>
                    html`<span><hmi-link href="#" underline=${underline}>underline="${underline}"</hmi-link></span>`,
            )}
        </div>`,
};

export const Tones: Story = {
    render: () =>
        html`<div style=${column}>
            ${tones.map(
                (tone) =>
                    html`<span><hmi-link href="#" tone=${tone}>tone="${tone}"</hmi-link></span>`,
            )}
        </div>`,
};

/** `rel` is forwarded as given: browsers open a `_blank` link without an opener already. Add `rel="noreferrer"` to keep the referrer from the destination. */
export const OpensInNewTab: Story = {
    args: { href: 'https://example.com', target: '_blank' },
};

/** An icon-only link takes its accessible name from `label`. */
export const IconOnly: Story = {
    args: { href: '#', label: 'Home' },
    render: (args) =>
        html`<hmi-link href=${ifDefined(args.href)} label=${ifDefined(args.label)} underline="none">
            <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10l7-6 7 6M5 9v8h10V9" /></svg>
        </hmi-link>`,
};

/** `current="page"` marks the page a navigation is on, for assistive technology; style it from the host. Without `href`, a link is a placeholder, drawn as text. */
export const Navigation: Story = {
    render: () =>
        html`<nav
            aria-label="Settings"
            style="display: flex; flex-wrap: wrap; gap: calc(var(--hmi-base, 8px) * 2)"
        >
            <hmi-link href="#profile" underline="hover">Profile</hmi-link>
            <hmi-link
                href="#account"
                underline="hover"
                current="page"
                style="font-weight: 700"
                >Account</hmi-link
            >
            <hmi-link href="#billing" underline="hover">Billing</hmi-link>
            <hmi-link>Teams (soon)</hmi-link>
        </nav>`,
};

/** The host's `style` and `class` restyle the link like any element: its colour and font, and the underline's colour, thickness and offset. A long word, such as a URL, breaks inside its box. */
export const Styling: Story = {
    render: () =>
        html`<div style="${column}; max-width: calc(var(--hmi-base, 8px) * 30)">
            <span
                ><hmi-link href="#" style="color: var(--on-tertiary-container); font-weight: 700"
                    >A bold link in another colour</hmi-link
                ></span
            >
            <span
                ><hmi-link
                    href="#"
                    style="text-decoration-color: var(--outline); text-underline-offset: 0.35em"
                    >A quieter underline, further down</hmi-link
                ></span
            >
            <span
                ><hmi-link href="#" style="font-size: calc(var(--hmi-base, 8px) * 4)"
                    >A large link</hmi-link
                ></span
            >
            <span
                ><hmi-link href="#"
                    >https://example.com/a/very/long/path/that/breaks/inside/its/box</hmi-link
                ></span
            >
        </div>`,
};
