import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../kbd/kbd.js';
import '../text/text.js';
import './tooltip.js';
import type { HmiTooltip, TooltipSide } from './tooltip.js';

type Args = Pick<HmiTooltip, 'label' | 'side' | 'delay' | 'open'>;

// The tooltip owns `open`: the pointer and focus change it, so a story needs no
// wiring.
const meta = {
    title: 'Components/Overlays/Tooltip',
    component: 'hmi-tooltip',
    tags: ['autodocs'],
    args: {
        label: 'On top',
        side: 'top' as TooltipSide,
        delay: 200,
        open: false,
    },
    argTypes: {
        label: { control: 'text' },
        side: {
            control: 'inline-radio',
            options: ['top', 'bottom', 'left', 'right'],
        },
        delay: { control: 'number' },
        open: { control: 'boolean' },
    },
    render: (args) =>
        html`<div style="padding: 64px 32px; display: flex; justify-content: center">
            <hmi-tooltip
                label=${args.label}
                side=${args.side}
                delay=${args.delay}
                ?open=${args.open}
            >
                <hmi-button slot="trigger" variant="secondary">Hover me</hmi-button>
            </hmi-tooltip>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Tooltip } from \'@ninoverse/hmi-components/react/tooltip\'` — `<Tooltip label="Copy"><Button slot="trigger">Copy</Button></Tooltip>`. The trigger is the `trigger` slot, and rich content is the `label` slot. The element owns `open`: it follows the pointer and focus.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `side` puts the bubble above, below, left or right of the trigger. */
export const Sides: Story = {
    render: () =>
        html`<div style="display: flex; gap: 48px; flex-wrap: wrap; align-items: center; justify-content: center; padding: 64px 32px">
            <hmi-tooltip label="On top" side="top">
                <hmi-button slot="trigger" variant="secondary">Top</hmi-button>
            </hmi-tooltip>
            <hmi-tooltip label="Below" side="bottom">
                <hmi-button slot="trigger" variant="secondary">Bottom</hmi-button>
            </hmi-tooltip>
            <hmi-tooltip label="To the left" side="left">
                <hmi-button slot="trigger" variant="secondary">Left</hmi-button>
            </hmi-tooltip>
            <hmi-tooltip label="To the right" side="right">
                <hmi-button slot="trigger" variant="secondary">Right</hmi-button>
            </hmi-tooltip>
        </div>`,
};

/** `delay` is the dwell before the bubble shows, in ms. */
export const NoDelay: Story = {
    args: { label: 'Snappy (0ms delay)', delay: 0 },
};

/** The `label` slot holds rich content: text and inline elements, which read in the ink card's colours. The trigger is described by its text. */
export const RichLabel: Story = {
    render: () =>
        html`<div style="padding: 64px 32px; display: flex; justify-content: center">
            <hmi-tooltip>
                <hmi-button slot="trigger" variant="secondary">Save</hmi-button>
                <span slot="label"
                    >Saves the file
                    <hmi-text size="small" tone="muted">Shortcut</hmi-text>
                    <hmi-kbd>Ctrl</hmi-kbd> <hmi-kbd>S</hmi-kbd></span
                >
            </hmi-tooltip>
        </div>`,
};

/** An icon-only trigger with no name of its own takes the label as its name: the tooltip is all it needs. */
export const IconButton: Story = {
    render: () =>
        html`<div style="padding: 64px 32px; display: flex; gap: 8px; justify-content: center">
            ${['Bold', 'Italic', 'Underline'].map(
                (name) =>
                    html`<hmi-tooltip label=${name}>
                        <hmi-button slot="trigger" variant="ghost"
                            ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                <text x="3" y="13" font-size="13" fill="currentColor">${name[0]}</text>
                            </svg></hmi-button
                        >
                    </hmi-tooltip>`,
            )}
        </div>`,
};

/** A long label wraps at 40 base units. Moving along a row, the next tooltip opens at once for 300 ms after one closes. */
export const LongLabel: Story = {
    args: {
        label: 'Stops the press at the end of the current stroke. The ram returns to the top and the clutch lets go, which can take four seconds.',
    },
};

/** With no room on its side, the bubble flips to the other one, and its arrow follows; at the screen's edge it slides along, the arrow still on the trigger. */
export const Flipped: Story = {
    render: () =>
        html`<div style="display: flex; justify-content: space-between; align-items: flex-start; min-height: 120px">
            <hmi-tooltip label="No room above: below instead" side="top" open>
                <hmi-button slot="trigger" variant="secondary" size="small">At the top</hmi-button>
            </hmi-tooltip>
            <hmi-tooltip label="Slides along the edge" side="top" open>
                <hmi-button slot="trigger" variant="secondary" size="small">i</hmi-button>
            </hmi-tooltip>
        </div>`,
};
