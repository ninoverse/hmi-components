import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../tree/tree.js';
import './tree-item.js';
import type { HmiTreeItem } from './tree-item.js';

type Args = Pick<
    HmiTreeItem,
    | 'label'
    | 'href'
    | 'badge'
    | 'badgeVariant'
    | 'disabled'
    | 'hasChildren'
    | 'loading'
>;

const meta = {
    title: 'Components/Navigation/Tree Item',
    component: 'hmi-tree-item',
    tags: ['autodocs'],
    args: {
        label: 'components',
        href: '',
        badge: '2',
        badgeVariant: undefined,
        disabled: false,
        hasChildren: false,
        loading: false,
    },
    argTypes: {
        label: { control: 'text' },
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
        hasChildren: { control: 'boolean' },
        loading: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            label="Project files"
            selected="index.ts"
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                console.log('hmi-nav', e.detail);
            }}
        >
            <hmi-tree-item value="src" label="src" expanded>
                <hmi-tree-item
                    value="components"
                    label=${args.label ?? ''}
                    href=${args.href || undefined}
                    badge=${args.badge || undefined}
                    badge-variant=${args.badgeVariant ?? undefined}
                    ?disabled=${args.disabled}
                    ?has-children=${args.hasChildren}
                    ?loading=${args.loading}
                ></hmi-tree-item>
                <hmi-tree-item value="index.ts" label="index.ts"></hmi-tree-item>
            </hmi-tree-item>
        </hmi-tree>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One node of `hmi-tree`, here `components`. React: `import { TreeItem } from \'@ninoverse/hmi-components/react/tree-item\'` — `<TreeItem value="src" label="src" expanded><TreeItem value="main" label="main.ts" badge="M" /></TreeItem>`. Child nodes are its children; an icon is a child with `slot="icon"`, rich text one with `slot="label"`, and content after the label one with `slot="end"`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** With `href` the node is a link, firing `hmi-nav`. */
export const Link: Story = { args: { href: '#components' } };

/** `has-children` draws the arrow before any child exists; `loading` shows a spinner and reads as busy. */
export const Loading: Story = {
    args: { hasChildren: true, loading: true, badge: '' },
};

export const Disabled: Story = { args: { disabled: true } };
