import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../menu/menu.js';
import '../menu-group/menu-group.js';
import './menu-item.js';
import type { HmiMenuItem } from './menu-item.js';

type Args = Pick<
    HmiMenuItem,
    'checked' | 'danger' | 'disabled' | 'href' | 'shortcut' | 'type'
>;

const plus = html`<svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>`;
const trash = html`<svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 4h10M6 4V3h4v1M5 4l.5 9h5L11 4" /></svg>`;
const pin = html`<svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 2h4l-1 4 3 3H4l3-3zM8 9v5" /></svg>`;

const meta = {
    title: 'Components/Overlays/MenuItem',
    component: 'hmi-menu-item',
    tags: ['autodocs'],
    args: {
        type: 'normal',
        checked: false,
        danger: false,
        disabled: false,
        shortcut: '⌘S',
        href: undefined,
    },
    argTypes: {
        type: {
            control: 'inline-radio',
            options: ['normal', 'checkbox', 'radio'],
        },
        checked: { control: 'boolean' },
        danger: { control: 'boolean' },
        disabled: { control: 'boolean' },
        shortcut: { control: 'text' },
        href: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-menu label="Story" style="width: 260px">
                <hmi-menu-item type=${args.type} ?checked=${args.checked} ?danger=${args.danger} ?disabled=${args.disabled} shortcut=${args.shortcut} href=${ifDefined(args.href || undefined)}>Save</hmi-menu-item>
        </hmi-menu>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { MenuItem } from \'@ninoverse/hmi-components/react/menu-item\'` — `<MenuItem value="save" shortcut="⌘S">Save</MenuItem>`, or `<MenuItem type="checkbox" checked={grid} onChange={(e) => setGrid(e.detail.checked)}>Show grid</MenuItem>`. Activation is the native `click`, and the menu around it fires `hmi-action` (`onAction`). `icon` is a child with `slot="icon"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `danger` styles a destructive action, on hover and keyboard focus alike. */
export const Danger: Story = {
    args: { danger: true, shortcut: '⌫' },
};

/** A disabled item reads as unavailable and lets no click out, but the menu's arrows still reach it: its contents dim, its focus ring doesn't. */
export const Disabled: Story = {
    args: { disabled: true },
};

/** `type="checkbox"` makes a toggle: choosing it flips `checked` and fires `hmi-change { checked }`, and Space toggles it without closing the menu. The check mark sits in the leading column, in place of an icon, which every row of the menu keeps. */
export const Checkbox: Story = {
    render: () =>
        html`<hmi-menu label="View" style="width: 260px">
                <hmi-menu-item type="checkbox" checked shortcut="⌘G">Show grid</hmi-menu-item>
                <hmi-menu-item type="checkbox">Show rulers</hmi-menu-item>
                <hmi-menu-item type="checkbox" disabled>Word wrap</hmi-menu-item>
                <hmi-menu-item shortcut="⌘0">Reset zoom</hmi-menu-item>
        </hmi-menu>`,
};

/** `type="radio"` makes one choice of a group, marked with a dot: choosing one checks it and unchecks the radio items with the same parent, such as an `hmi-menu-group`. */
export const Radio: Story = {
    render: () =>
        html`<hmi-menu label="View" style="width: 260px">
                <hmi-menu-group label="Sort by">
                    <hmi-menu-item type="radio" checked>Name</hmi-menu-item>
                    <hmi-menu-item type="radio">Date modified</hmi-menu-item>
                    <hmi-menu-item type="radio">Size</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-item shortcut="⌘R">Refresh</hmi-menu-item>
        </hmi-menu>`,
};

/** An `<svg slot="icon">` is sized to the row's text; when any item of a menu has an icon, every row keeps its column, so the labels line up. The `shortcut` slot takes rich content. */
export const WithIcon: Story = {
    render: () =>
        html`<hmi-menu label="File" style="width: 260px">
                <hmi-menu-item shortcut="⌘N">${plus}New file</hmi-menu-item>
                <hmi-menu-item shortcut="⌘O">Open…</hmi-menu-item>
                <hmi-menu-item danger>${trash}Delete<kbd slot="shortcut">⌫</kbd></hmi-menu-item>
        </hmi-menu>`,
};

/** A row whose content isn't a name, such as an icon alone, takes `label`. The shortcut is not part of the name: it describes the row. */
export const IconOnly: Story = {
    render: () =>
        html`<hmi-menu label="Tab" style="width: 120px">
                <hmi-menu-item label="Pin tab">${pin}</hmi-menu-item>
                <hmi-menu-item label="Delete tab" danger>${trash}</hmi-menu-item>
        </hmi-menu>`,
};

/** `href` makes the row a link: middle-click, Ctrl+click and opening in a new tab work, and the menu still fires `hmi-action`. A disabled link row has no `href`. */
export const Link: Story = {
    render: () =>
        html`<hmi-menu label="Help" style="width: 260px">
                <hmi-menu-item href="https://github.com/ninoverse/hmi-components" target="_blank">Source on GitHub</hmi-menu-item>
                <hmi-menu-item href="#changelog">Changelog</hmi-menu-item>
                <hmi-menu-item href="#status" disabled>Status page</hmi-menu-item>
        </hmi-menu>`,
};

/** In right-to-left text the row mirrors, and the shortcut still reads left to right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl"><hmi-menu label="קובץ" style="width: 220px">
                <hmi-menu-item shortcut="⌘N">${plus}חדש</hmi-menu-item>
                <hmi-menu-item shortcut="⌘S">שמור</hmi-menu-item>
                <hmi-menu-item type="checkbox" checked>הצג רשת</hmi-menu-item>
        </hmi-menu></div>`,
};
