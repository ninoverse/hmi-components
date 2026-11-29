import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './scroll-area.js';
import type { HmiScrollArea } from './scroll-area.js';

type Args = Pick<HmiScrollArea, 'orientation' | 'maxHeight'>;

const orientations = ['vertical', 'horizontal', 'both'] as const;

const unit = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const frame = `outline: 1px dashed var(--outline-variant)`;

const lines = (count = 20) =>
    Array.from(
        { length: count },
        (_, i) =>
            html`<p style="margin: ${unit(1)} 0">Line ${i + 1} of the scrollable content.</p>`,
    );

const meta = {
    title: 'Components/Layout/ScrollArea',
    component: 'hmi-scroll-area',
    tags: ['autodocs'],
    args: { orientation: 'vertical', maxHeight: 160 },
    argTypes: {
        orientation: { control: 'inline-radio', options: orientations },
        maxHeight: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-scroll-area
            orientation=${args.orientation}
            .maxHeight=${args.maxHeight}
            style="width: ${unit(48)}; max-width: 100%; ${frame}"
        >
            ${lines()}
        </hmi-scroll-area>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { ScrollArea } from \'@ninoverse/hmi-components/react/scroll-area\'` — `<ScrollArea maxHeight={160}>…</ScrollArea>`. A number is pixels, a string any CSS length. The element is itself the scroll container: `height`, `max-height`, `flex: 1` and padding on it work as on a `<div>`, and so do `scrollTop`, `scrollTo()` and its `scroll` events. On a server-rendered page give the limit as CSS `max-height` (React\'s `style`), which wins over `maxHeight`. An area whose content has nothing focusable takes `tabindex="0"`, `role="region"` and `aria-label`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** A string is any CSS length. */
export const CssLength: Story = { args: { maxHeight: '12em' } };

export const Horizontal: Story = {
    args: { orientation: 'horizontal' },
    render: (args) =>
        html`<hmi-scroll-area
            orientation=${args.orientation}
            style="width: ${unit(40)}; max-width: 100%; ${frame}"
        >
            <div style="width: ${unit(120)}; padding: ${unit(2)}">A very wide row of content that scrolls sideways.</div>
        </hmi-scroll-area>`,
};

export const Both: Story = {
    args: { orientation: 'both', maxHeight: 140 },
    render: (args) =>
        html`<hmi-scroll-area
            orientation=${args.orientation}
            .maxHeight=${args.maxHeight}
            style="width: ${unit(40)}; max-width: 100%; ${frame}"
        >
            <div style="width: ${unit(100)}; height: ${unit(40)}; padding: ${unit(2)}">Scrolls in both directions.</div>
        </hmi-scroll-area>`,
};

/** `flex: 1` with `min-height: 0` fills what a fixed-height column leaves, and scrolls. */
export const FillHeight: Story = {
    render: () =>
        html`<div
            style="display: flex; flex-direction: column; height: ${unit(32)}; width: ${unit(40)}; max-width: 100%; ${frame}"
        >
            <p style="margin: 0; padding: ${unit(1)}; font-weight: 600">Inbox</p>
            <hmi-scroll-area style="flex: 1; min-height: 0; padding-inline: ${unit(1)}">
                ${lines(12)}
            </hmi-scroll-area>
        </div>`,
};

/** Content with nothing focusable: a tab stop with a name, which the arrow keys scroll. */
export const LabelledRegion: Story = {
    render: () =>
        html`<hmi-scroll-area
            max-height="160"
            tabindex="0"
            role="region"
            aria-label="Release notes"
            style="width: ${unit(48)}; max-width: 100%; ${frame}"
        >
            ${lines(12)}
        </hmi-scroll-area>`,
};

/** The scroll API is the host's: a log that keeps its newest line in view. */
export const StickToBottom: Story = {
    render: () => {
        const add = (event: Event) => {
            const area = (event.currentTarget as HTMLElement)
                .nextElementSibling as HmiScrollArea;
            const atBottom =
                area.scrollHeight - area.scrollTop - area.clientHeight < 2;
            const line = document.createElement('p');
            line.style.margin = `${unit(1)} 0`;
            line.textContent = `Entry ${area.childElementCount + 1}`;
            area.append(line);
            if (atBottom) area.scrollTop = area.scrollHeight;
        };
        return html`<button type="button" @click=${add}>Add an entry</button>
            <hmi-scroll-area
                max-height="120"
                tabindex="0"
                role="log"
                aria-label="Activity"
                style="width: ${unit(40)}; max-width: 100%; margin-top: ${unit(1)}; ${frame}"
            >
                ${lines(6)}
            </hmi-scroll-area>`;
    },
};
