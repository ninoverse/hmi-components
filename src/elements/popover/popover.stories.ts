import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../input/input.js';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import './popover.js';
import type { HmiPopover, PopoverAlign } from './popover.js';

type Args = Pick<HmiPopover, 'align' | 'width' | 'open'>;

// The popover owns `open`: a press on the trigger, an outside click, Escape and
// focus leaving it change it, so a story needs no wiring.
const meta = {
    title: 'Components/Overlays/Popover',
    component: 'hmi-popover',
    tags: ['autodocs'],
    args: { align: 'start' as PopoverAlign, width: undefined, open: false },
    argTypes: {
        align: { control: 'inline-radio', options: ['start', 'end'] },
        width: { control: 'text' },
        open: { control: 'boolean' },
    },
    render: (args) =>
        html`<div style="padding: 24px 0 160px; display: flex; justify-content: center">
            <hmi-popover align=${args.align} .width=${args.width} ?open=${args.open}>
                <hmi-button slot="trigger" variant="secondary">Open popover</hmi-button>
                <div style="display: flex; flex-direction: column; gap: 6px">
                    <strong>Anchored to the trigger</strong>
                    <span style="color: var(--on-surface-variant)">
                        Click outside, press Escape or tab away to dismiss.
                    </span>
                </div>
            </hmi-popover>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Popover } from '@ninoverse/hmi-components/react/popover'` — `<Popover open={open} onOpenChange={(e) => setOpen(e.detail.open)}><Button slot=\"trigger\">Open</Button>Content</Popover>`. The trigger is the `trigger` slot, and gets `aria-expanded`; a trigger that opens a menu or a dialog adds its own `aria-haspopup`. The element owns `open`, so the browser's outside click, Escape and focus leaving the popover close it. The panel stays on the screen: it opens above when there is more room there, slides along the edge, and scrolls inside when it is taller than the room it has.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `align="end"` ends the panel at the trigger's end edge. */
export const AlignEnd: Story = {
    args: { align: 'end', width: 320 },
    render: (args) =>
        html`<div style="padding: 24px 0 160px; display: flex; justify-content: flex-end">
            <hmi-popover align=${args.align} .width=${args.width}>
                <hmi-button slot="trigger" variant="secondary">Open (end)</hmi-button>
                <div style="display: flex; flex-direction: column; gap: 6px">
                    <strong>End aligned</strong>
                    <span style="color: var(--on-surface-variant)">
                        Anchored to the trigger's end edge, with a minimum width.
                    </span>
                </div>
            </hmi-popover>
        </div>`,
};

/** `width` is the panel's minimum width: a number of px, or any CSS length. */
export const CustomWidth: Story = {
    args: { width: '30em' },
};

/** A menu: the trigger says so with `aria-haspopup="menu"`, and the page closes the popover when an item is chosen. Focus goes back to the trigger. */
export const Menu: Story = {
    args: { width: 240 },
    render: (args) =>
        html`<div style="padding: 24px 0 220px">
            <hmi-popover .width=${args.width}>
                <hmi-button slot="trigger" variant="secondary" aria-haspopup="menu">Actions ▾</hmi-button>
                <hmi-menu
                    label="Actions"
                    @click=${(event: Event) => {
                        const popover = (
                            event.currentTarget as Element
                        ).closest('hmi-popover');
                        if (
                            popover &&
                            (event.target as Element).closest('hmi-menu-item')
                        )
                            popover.open = false;
                    }}
                >
                    <hmi-menu-item>Rename</hmi-menu-item>
                    <hmi-menu-item>Duplicate</hmi-menu-item>
                    <hmi-menu-item danger>Delete</hmi-menu-item>
                </hmi-menu>
            </hmi-popover>
        </div>`,
};

/** A form: `autofocus` puts focus in the field as the panel opens, and Escape gives it back to the trigger. */
export const Form: Story = {
    args: { width: 300 },
    render: (args) =>
        html`<div style="padding: 24px 0 240px">
            <hmi-popover .width=${args.width}>
                <hmi-button slot="trigger">Filters</hmi-button>
                <div style="display: flex; flex-direction: column; gap: 12px">
                    <hmi-input label="Name contains" autofocus></hmi-input>
                    <hmi-button size="small">Apply</hmi-button>
                </div>
            </hmi-popover>
        </div>`,
};

/** Near the bottom and the end of the screen, the panel opens above the trigger and slides in from the edge. */
export const NearTheEdges: Story = {
    args: { width: 320 },
    render: (args) =>
        html`<div style="height: 360px; display: flex; align-items: flex-end; justify-content: flex-end">
            <hmi-popover .width=${args.width} ?open=${args.open}>
                <hmi-button slot="trigger" variant="secondary">Near the corner</hmi-button>
                <div style="display: flex; flex-direction: column; gap: 6px">
                    <strong>Still on the screen</strong>
                    <span style="color: var(--on-surface-variant)">Opened above the trigger, and slid in from the edge.</span>
                </div>
            </hmi-popover>
        </div>`,
};

/** In right-to-left text, `start` is the trigger's right edge. */
export const RightToLeft: Story = {
    args: { width: 260 },
    render: (args) =>
        html`<div dir="rtl" style="padding: 24px 0 160px; display: flex; justify-content: space-between">
            <hmi-popover .width=${args.width}>
                <hmi-button slot="trigger" variant="secondary">البداية</hmi-button>
                <span>Lines up with the trigger's start (right) edge.</span>
            </hmi-popover>
            <hmi-popover align="end" .width=${args.width}>
                <hmi-button slot="trigger" variant="secondary">النهاية</hmi-button>
                <span>Lines up with the trigger's end (left) edge.</span>
            </hmi-popover>
        </div>`,
};
