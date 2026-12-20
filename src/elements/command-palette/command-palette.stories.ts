import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import './command-palette.js';
import type {
    CommandPaletteActionDetail,
    CommandPaletteCommand,
    HmiCommandPalette,
} from './command-palette.js';

type Args = Pick<
    HmiCommandPalette,
    | 'commands'
    | 'filter'
    | 'hotkey'
    | 'headingLine'
    | 'loading'
    | 'placeholder'
    | 'emptyMessage'
    | 'loadingMessage'
    | 'label'
>;

const COMMANDS: CommandPaletteCommand[] = [
    {
        value: 'new-doc',
        label: 'New document',
        description: 'Start a blank page',
        group: 'Create',
        keywords: ['create', 'blank'],
    },
    {
        value: 'new-folder',
        label: 'New folder',
        group: 'Create',
        keywords: ['directory'],
    },
    {
        value: 'open-recent',
        label: 'Open recent',
        description: 'Browse the last 20 files',
        group: 'Navigation',
    },
    {
        value: 'go-settings',
        label: 'Go to settings',
        group: 'Navigation',
        shortcut: '⌘,',
    },
    {
        value: 'go-archive',
        label: 'Go to the archive',
        description: 'Only for administrators',
        group: 'Navigation',
        disabled: true,
    },
    { value: 'export-pdf', label: 'Export as PDF', group: 'Share' },
    {
        value: 'cafe',
        label: 'Order from the café',
        group: 'Share',
        keywords: ['coffee', 'lunch'],
    },
];

// A story opens the palette from a button, or with Ctrl+K (⌘K on Apple systems)
// through hmi-open; it closes itself on Escape, a press outside, the hotkey and a
// chosen command. Closed by default, so the autodocs page, which mounts every
// story at once, does not stack scrims.
const open = (event: Event) => {
    const palette = (event.currentTarget as HTMLElement)
        .nextElementSibling as HmiCommandPalette;
    palette.open = true;
};
const reopen = (event: Event) => {
    (event.currentTarget as HmiCommandPalette).open = true;
};
const close = (event: Event) => {
    (event.currentTarget as HmiCommandPalette).open = false;
};
const log = (event: Event) =>
    console.log(
        'hmi-action',
        (event as CustomEvent<CommandPaletteActionDetail>).detail,
    );

const meta = {
    title: 'Components/Overlays/CommandPalette',
    component: 'hmi-command-palette',
    tags: ['autodocs'],
    args: {
        commands: COMMANDS,
        filter: 'fuzzy',
        hotkey: 'mod+k',
        headingLine: false,
        loading: false,
        placeholder: 'Type a command or search…',
        emptyMessage: 'No matches',
        loadingMessage: 'Searching…',
        label: 'Command palette',
    },
    argTypes: {
        commands: { control: 'object' },
        filter: { control: 'inline-radio', options: ['fuzzy', 'none'] },
        hotkey: { control: 'text' },
        headingLine: { control: 'boolean' },
        loading: { control: 'boolean' },
        placeholder: { control: 'text' },
        emptyMessage: { control: 'text' },
        loadingMessage: { control: 'text' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-button @click=${open}>Open command palette (Ctrl+K)</hmi-button>
            <hmi-command-palette
                filter=${args.filter as string}
                hotkey=${args.hotkey}
                ?heading-line=${args.headingLine}
                ?loading=${args.loading}
                placeholder=${args.placeholder}
                empty-message=${args.emptyMessage}
                loading-message=${args.loadingMessage}
                label=${args.label}
                .commands=${args.commands}
                @hmi-action=${log}
                @hmi-open=${reopen}
                @hmi-close=${close}
            ></hmi-command-palette>`,
    parameters: {
        docs: {
            description: {
                component:
                    'Typing is fuzzy: the letters of each word, in order, anywhere in the label, keywords or description, ignoring case and accents (`gtst` finds Go to settings, `cafe` finds the café), ranked best first with the matched letters marked. `hotkey="mod+k"` opens it with Ctrl+K, or ⌘K on Apple systems, after the cancelable `hmi-open`. React: `import { CommandPalette } from \'@ninoverse/hmi-components/react/command-palette\'` — `<CommandPalette open={open} hotkey="mod+k" commands={commands} onOpen={() => setOpen(true)} onAction={(e) => run(e.detail.value)} onClose={() => setOpen(false)} />`. Escape, a press outside, the hotkey and a chosen command close it after the cancelable `hmi-close` (`reason` is `select` for a command): set `open` to `false` from `onClose` so the prop follows, or call `preventDefault()` to keep it open.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `heading-line` draws a line after each group's heading instead of the divider above the group, as `hmi-menu-group`'s `heading-line` does. */
export const HeadingLine: Story = { args: { headingLine: true } };

/** `empty-message` replaces the default "No matches"; the `empty` slot takes richer content. */
export const CustomEmptyMessage: Story = {
    args: {
        emptyMessage: 'Nothing matches: try a shorter query.',
        placeholder: 'Search commands…',
    },
};

/** An icon, a shortcut, a label and a description can each be a slotted element named for the command's `value`. */
export const RichCommands: Story = {
    render: (args) =>
        html`<hmi-button @click=${open}>Open command palette</hmi-button>
            <hmi-command-palette
                .commands=${args.commands}
                @hmi-action=${log}
                @hmi-close=${close}
            >
                <svg slot="icon-new-doc" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2h5l3 3v9H4z" /><path d="M9 2v3h3" /></svg>
                <svg slot="icon-go-settings" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="2.5" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2" /></svg>
                <b slot="label-export-pdf">Export as <i>PDF</i></b>
                <kbd slot="shortcut-new-doc">⌘N</kbd>
            </hmi-command-palette>`,
};

/** `filter="none"` leaves the filtering to the page, such as a server search: set `loading` while it runs, and `commands` with its answer. Here the answer takes 600 ms. */
export const PageFiltered: Story = {
    args: { filter: 'none' },
    render: (args) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        return html`<hmi-button @click=${open}>Open command palette</hmi-button>
            <hmi-command-palette
                filter="none"
                .commands=${args.commands}
                @hmi-input=${(event: CustomEvent<{ value: string }>) => {
                    const palette = event.currentTarget as HmiCommandPalette;
                    const text = event.detail.value.toLowerCase();
                    palette.loading = true;
                    clearTimeout(timer);
                    timer = setTimeout(() => {
                        palette.commands = COMMANDS.filter((command) =>
                            command.label.toLowerCase().startsWith(text),
                        );
                        palette.loading = false;
                    }, 600);
                }}
                @hmi-action=${log}
                @hmi-close=${close}
            ></hmi-command-palette>`;
    },
};

/** The page's own label names the dialog, its field and its list through `aria-labelledby`; in right-to-left text the shortcuts still read left to right. */
export const NamedRightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl">
            <span id="palette-name">انتقل إلى</span>
            <hmi-button @click=${(event: Event) => {
                const palette = (
                    event.currentTarget as HTMLElement
                ).parentElement?.querySelector(
                    'hmi-command-palette',
                ) as HmiCommandPalette;
                palette.open = true;
            }}>افتح</hmi-button>
            <hmi-command-palette
                aria-labelledby="palette-name"
                .commands=${args.commands}
                @hmi-action=${log}
                @hmi-close=${close}
            ></hmi-command-palette>
        </div>`,
};
