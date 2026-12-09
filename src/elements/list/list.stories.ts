import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './list.js';
import '../badge/badge.js';
import '../card/card.js';
import type { HmiList, ListItem, ListReorderDetail } from './list.js';

type Args = Pick<HmiList, 'items' | 'reorderable'>;

const PEOPLE: ListItem[] = [
    {
        id: 'ada',
        avatar: 'Ada Lovelace',
        title: 'Ada Lovelace',
        subtitle: 'Computing pioneer',
    },
    {
        id: 'alan',
        avatar: 'Alan Turing',
        title: 'Alan Turing',
        subtitle: 'Theoretical foundation',
    },
    {
        id: 'grace',
        avatar: 'Grace Hopper',
        title: 'Grace Hopper',
        subtitle: 'Compiler genealogy',
    },
];

const FOLDERS: ListItem[] = [
    { id: 1, title: 'Inbox', subtitle: '12 unread messages' },
    { id: 2, title: 'Drafts', subtitle: '3 unsent' },
    { id: 3, title: 'Archive', subtitle: 'Older than 30 days', end: '312' },
];

const TASKS: ListItem[] = [
    {
        id: 'seal',
        avatar: { name: 'Grace Hopper', label: 'Assigned to Grace Hopper' },
        title: 'Replace the pump seal',
        subtitle: 'Line 3, Thursday',
    },
    {
        id: 'drill',
        avatar: { name: 'Alan Turing', label: 'Assigned to Alan Turing' },
        title: 'Run the fire drill',
        subtitle: 'Friday, 10:30',
    },
];

const width = 'max-width: 40rem';

const meta = {
    title: 'Components/Data display/List',
    component: 'hmi-list',
    tags: ['autodocs'],
    args: { items: FOLDERS, reorderable: false },
    argTypes: {
        items: { control: 'object' },
        reorderable: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-list
            style=${width}
            .items=${args.items}
            ?reorderable=${args.reorderable}
        ></hmi-list>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { List } from \'@ninoverse/hmi-components/react/list\'` — `<List reorderable items={items} onReorder={(e) => setItems(e.detail.items)} />`. Rich content is a child with `slot="start-<id>"`, `slot="title-<id>"`, `slot="subtitle-<id>"`, `slot="end-<id>"`, or `slot="item-<id>"` for the whole row. Name the list with `aria-label` on the host. For a bulleted or numbered list in running text, use a native `<ul>` or `<ol>`, which `base.css` themes.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** An avatar whose name the row already says is hidden from screen readers. */
export const WithAvatars: Story = { args: { items: PEOPLE } };

/** `avatar: { name, label }`: the avatar says what it means, here who is assigned. `src` draws a photo. */
export const AvatarLabels: Story = { args: { items: TASKS } };

/** The handle is a menu: Move up, Move down, Move to top, Move to bottom. Alt with the arrows, Home and End moves the row from the handle, and a pointer drags it by the handle. The list reorders `items` and fires `hmi-reorder`; cancel it to keep the old order. */
export const Reorderable: Story = {
    args: { items: PEOPLE, reorderable: true },
    render: (args) =>
        html`<hmi-list
            style=${width}
            aria-label="Team"
            .items=${args.items}
            ?reorderable=${args.reorderable}
            @hmi-reorder=${(e: CustomEvent<ListReorderDetail>) =>
                console.log('hmi-reorder', e.detail)}
        ></hmi-list>`,
};

/** `start-<id>` and `end-<id>` take any element, and `item-<id>` replaces a whole row. */
export const Slots: Story = {
    render: (args) =>
        html`<hmi-list style=${width} .items=${args.items}>
            <svg slot="start-1" viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
                <path d="M2 4h12v8H2z" />
            </svg>
            <hmi-badge slot="end-1">Live</hmi-badge>
            <strong slot="item-2">A fully custom row</strong>
        </hmi-list>`,
};

/** In a narrow column the end content moves under the text, and long words wrap. */
export const Narrow: Story = {
    args: {
        items: [
            {
                id: 1,
                title: 'Weekly production summary for every line',
                subtitle: 'https://example.com/reports/weekly/line-3',
                end: 'Press, 16:30',
            },
            { id: 2, title: 'Short', end: '1,204,553 units' },
        ],
        reorderable: true,
    },
    render: (args) =>
        html`<hmi-list
            style="max-width: 15rem"
            .items=${args.items}
            ?reorderable=${args.reorderable}
        ></hmi-list>`,
};

/** In right-to-left text the handle, the avatar and the end content mirror. */
export const RightToLeft: Story = {
    args: { items: PEOPLE, reorderable: true },
    render: (args) =>
        html`<div dir="rtl">
            <hmi-list
                style=${width}
                .items=${args.items}
                ?reorderable=${args.reorderable}
            ></hmi-list>
        </div>`,
};

/** In a card, and in an ink card: the list keeps its own surface. */
export const InCards: Story = {
    args: { items: PEOPLE, reorderable: true },
    render: (args) =>
        html`<div style="display: grid; gap: 1rem; ${width}">
            <hmi-card
                ><hmi-list
                    .items=${args.items}
                    ?reorderable=${args.reorderable}
                ></hmi-list
            ></hmi-card>
            <hmi-card variant="ink"
                ><hmi-list
                    .items=${args.items}
                    ?reorderable=${args.reorderable}
                ></hmi-list
            ></hmi-card>
        </div>`,
};

/** Without rows the list draws nothing: show your own empty state. */
export const Empty: Story = { args: { items: [] } };
