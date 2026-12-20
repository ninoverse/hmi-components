import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import '../menu-separator/menu-separator.js';
import './menu-group.js';
import type { HmiMenuGroup } from './menu-group.js';

type Args = Pick<HmiMenuGroup, 'label' | 'hideSeparators' | 'headingLine'>;

const meta = {
    title: 'Components/Overlays/MenuGroup',
    component: 'hmi-menu-group',
    tags: ['autodocs'],
    args: { label: 'Sort by', hideSeparators: false, headingLine: false },
    argTypes: {
        label: { control: 'text' },
        hideSeparators: { control: 'boolean' },
        headingLine: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-menu label="View" style="width: 260px">
                <hmi-menu-item shortcut="⌘R">Refresh</hmi-menu-item>
                <hmi-menu-group
                    label=${args.label}
                    ?hide-separators=${args.hideSeparators}
                    ?heading-line=${args.headingLine}
                >
                    <hmi-menu-item type="radio" checked>Name</hmi-menu-item>
                    <hmi-menu-item type="radio">Date modified</hmi-menu-item>
                    <hmi-menu-item type="radio">Size</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-item type="checkbox" checked>Show hidden files</hmi-menu-item>
        </hmi-menu>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { MenuGroup } from \'@ninoverse/hmi-components/react/menu-group\'` — `<MenuGroup label="Sort by"><MenuItem type="radio" checked>Name</MenuItem></MenuGroup>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** A group of radio items under its heading: the group draws its own dividers against the rows around it, and its radio items are one choice. */
export const Default: Story = {};

/** `hide-separators` turns the group's dividers off; the heading still sets it apart. */
export const HideSeparators: Story = { args: { hideSeparators: true } };

/** `heading-line` draws a line after the heading instead of the divider above the group, as the command palette's `heading-line` does. */
export const HeadingLine: Story = { args: { headingLine: true } };

/** Several sets in one menu: each group keeps its own choice, and adjacent groups share one divider. */
export const SeveralSets: Story = {
    render: () =>
        html`<hmi-menu label="View" style="width: 260px">
                <hmi-menu-group label="Sort by">
                    <hmi-menu-item type="radio" checked>Name</hmi-menu-item>
                    <hmi-menu-item type="radio">Date modified</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-group label="Order">
                    <hmi-menu-item type="radio" checked>Ascending</hmi-menu-item>
                    <hmi-menu-item type="radio">Descending</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-group label="Show">
                    <hmi-menu-item type="checkbox" checked>Hidden files</hmi-menu-item>
                    <hmi-menu-item type="checkbox">File extensions</hmi-menu-item>
                </hmi-menu-group>
        </hmi-menu>`,
};
