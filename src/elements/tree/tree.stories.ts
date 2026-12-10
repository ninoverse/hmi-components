import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
import '../tree-item/tree-item.js';
import type { HmiTreeItem } from '../tree-item/tree-item.js';
import './tree.js';
import type { HmiTree } from './tree.js';

type Args = Pick<HmiTree, 'selected' | 'label'>;

const log = (e: CustomEvent) => console.log(e.type, e.detail);

const files = html`<hmi-tree-item value="src" label="src" expanded>
        <hmi-tree-item value="src/components" label="components" expanded>
            <hmi-tree-item value="button.tsx" label="button.tsx"></hmi-tree-item>
            <hmi-tree-item value="tree.tsx" label="tree.tsx"></hmi-tree-item>
        </hmi-tree-item>
        <hmi-tree-item value="src/index.ts" label="index.ts"></hmi-tree-item>
    </hmi-tree-item>
    <hmi-tree-item value="public" label="public">
        <hmi-tree-item value="public/themes" label="themes">
            <hmi-tree-item value="default.css" label="default.css"></hmi-tree-item>
        </hmi-tree-item>
    </hmi-tree-item>
    <hmi-tree-item value="package.json" label="package.json"></hmi-tree-item>
    <hmi-tree-item value="node_modules" label="node_modules" disabled>
        <hmi-tree-item value="nm/react" label="react"></hmi-tree-item>
    </hmi-tree-item>`;

const meta = {
    title: 'Components/Navigation/Tree',
    component: 'hmi-tree',
    tags: ['autodocs'],
    args: { selected: 'button.tsx', label: 'Project files' },
    argTypes: {
        selected: { control: 'text' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            selected=${args.selected ?? ''}
            label=${args.label ?? ''}
            @hmi-select=${log}
            @hmi-expanded-change=${log}
            >${files}</hmi-tree
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Tree } from \'@ninoverse/hmi-components/react/tree\'`, with `TreeItem` from `./react/tree-item` — `<Tree label="Files" selected={selected} onSelect={(e) => setSelected(e.detail.value)}><TreeItem value="src" label="src" expanded><TreeItem value="main" label="main.ts" /></TreeItem></Tree>`. The nodes are `hmi-tree-item` children, nested to any depth. The tree owns `selected` and each node\'s `expanded`: set them for the initial state, and cancel `hmi-select` or `hmi-expanded-change` to veto a change.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** A node takes `badge` text and a `badge-variant`. */
export const WithBadges: Story = {
    args: { selected: 'a.ts' },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            selected=${args.selected ?? ''}
            label=${args.label ?? ''}
        >
            <hmi-tree-item value="src" label="src" badge="3" expanded>
                <hmi-tree-item value="a.ts" label="a.ts" badge="M" badge-variant="warning"></hmi-tree-item>
                <hmi-tree-item value="b.ts" label="b.ts" badge="A" badge-variant="success"></hmi-tree-item>
                <hmi-tree-item value="c.ts" label="c.ts" badge="D" badge-variant="danger"></hmi-tree-item>
            </hmi-tree-item>
        </hmi-tree>`,
};

/** An icon is a child slotted as `icon`, rich text one slotted as `label`, and content slotted as `end` takes the badge's place. */
export const Slots: Story = {
    args: { selected: 'tree.tsx' },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            selected=${args.selected ?? ''}
            label=${args.label ?? ''}
        >
            <hmi-tree-item value="src" expanded>
                <svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h4l2 2h6v7H2z" /></svg>
                <span slot="label"><b>src</b> <small>(3 items)</small></span>
                <hmi-tree-item value="button.tsx" label="button.tsx"><span slot="end">🔥 2</span></hmi-tree-item>
                <hmi-tree-item value="tree.tsx" label="tree.tsx"><span slot="end" style="color: var(--success)" role="img" aria-label="saved">●</span></hmi-tree-item>
            </hmi-tree-item>
            <hmi-tree-item value="package.json" label="package.json">
                <svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2h7l3 3v9H3z" /></svg>
            </hmi-tree-item>
        </hmi-tree>`,
};

/** Nodes with `href` are links: activating one fires `hmi-nav`, and the page sets `selected` from its route. The selected link is the current page. */
export const Links: Story = {
    args: { selected: 'install', label: 'Documentation' },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            selected=${args.selected ?? ''}
            label=${args.label ?? ''}
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                (e.currentTarget as HmiTree).selected = e.detail.value;
                log(e);
            }}
        >
            <hmi-tree-item value="start" label="Getting started" href="#start" expanded>
                <hmi-tree-item value="install" label="Installation" href="#install"></hmi-tree-item>
                <hmi-tree-item value="theme" label="Theming" href="#theme"></hmi-tree-item>
            </hmi-tree-item>
            <hmi-tree-item value="elements" label="Elements" href="#elements">
                <hmi-tree-item value="button" label="Button" href="#button"></hmi-tree-item>
                <hmi-tree-item value="tree" label="Tree" href="#tree"></hmi-tree-item>
            </hmi-tree-item>
        </hmi-tree>`,
};

/** `has-children` draws the arrow before a node has children: the page appends them on `hmi-expanded-change`, with `loading` set while it fetches. */
export const LoadOnDemand: Story = {
    args: { selected: undefined },
    render: (args) =>
        html`<hmi-tree
            style="width: 320px"
            label=${args.label ?? ''}
            @hmi-expanded-change=${(e: CustomEvent) => {
                const node = (e.target as HTMLElement).querySelector(
                    `hmi-tree-item[value="${e.detail.value}"]`,
                ) as HmiTreeItem | null;
                if (!node?.hasChildren || !e.detail.expanded) return;
                node.loading = true;
                setTimeout(() => {
                    for (const name of ['a.ts', 'b.ts', 'c.ts']) {
                        const child = document.createElement('hmi-tree-item');
                        child.value = `${e.detail.value}/${name}`;
                        child.label = name;
                        node.append(child);
                    }
                    node.hasChildren = false;
                    node.loading = false;
                }, 1200);
            }}
        >
            <hmi-tree-item value="remote" label="remote (opens slowly)" has-children></hmi-tree-item>
            <hmi-tree-item value="cache" label="cache" has-children></hmi-tree-item>
        </hmi-tree>`,
};

/** Long labels wrap, and a long word breaks; the arrow stays on the first line. */
export const Narrow: Story = {
    args: { selected: 'cert' },
    render: (args) =>
        html`<hmi-tree
            style="width: 220px"
            selected=${args.selected ?? ''}
            label=${args.label ?? ''}
        >
            <hmi-tree-item value="docs" label="Documentation for the project" expanded>
                <hmi-tree-item value="proxy" label="Network and proxy errors" expanded>
                    <hmi-tree-item value="cert" label="Certificate verification failed behind a corporate proxy"></hmi-tree-item>
                    <hmi-tree-item value="long" label="averyveryverylongfilenamewithoutanybreaks.config.ts" badge="12"></hmi-tree-item>
                </hmi-tree-item>
            </hmi-tree-item>
        </hmi-tree>`,
};

/** In an ink card, the tree reads the card's own text and link colours. */
export const InkCard: Story = {
    render: (args) =>
        html`<hmi-card variant="ink" style="width: 360px"
            ><hmi-tree selected=${args.selected ?? ''} label=${args.label ?? ''}
                >${files}</hmi-tree
            ></hmi-card
        >`,
};

/** Right to left: the nodes indent from the right, a closed arrow points left, and Left opens while Right closes. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl">
            <hmi-tree
                style="width: 320px"
                selected=${args.selected ?? ''}
                label=${args.label ?? ''}
                >${files}</hmi-tree
            >
        </div>`,
};
