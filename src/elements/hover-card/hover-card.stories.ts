import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../avatar/avatar.js';
import '../button/button.js';
import '../heading/heading.js';
import '../link/link.js';
import '../text/text.js';
import './hover-card.js';
import type {
    HmiHoverCard,
    HoverCardAlign,
    HoverCardSide,
} from './hover-card.js';

type Args = Pick<
    HmiHoverCard,
    'side' | 'align' | 'openDelay' | 'closeDelay' | 'width' | 'open'
>;

// The hover card owns `open`: the pointer and focus change it, so a story needs
// no wiring.
const meta = {
    title: 'Components/Overlays/HoverCard',
    component: 'hmi-hover-card',
    tags: ['autodocs'],
    args: {
        side: 'bottom' as HoverCardSide,
        align: 'center' as HoverCardAlign,
        openDelay: 300,
        closeDelay: 150,
        width: undefined,
        open: false,
    },
    argTypes: {
        side: {
            control: 'inline-radio',
            options: ['top', 'bottom', 'left', 'right'],
        },
        align: {
            control: 'inline-radio',
            options: ['start', 'center', 'end'],
        },
        openDelay: { control: 'number' },
        closeDelay: { control: 'number' },
        width: { control: 'text' },
        open: { control: 'boolean' },
    },
    render: (args) =>
        html`<div style="padding: 64px 32px 160px; display: flex; justify-content: center">
            <hmi-hover-card
                side=${args.side}
                align=${args.align}
                open-delay=${args.openDelay}
                close-delay=${args.closeDelay}
                .width=${args.width}
                ?open=${args.open}
            >
                <hmi-button slot="trigger" variant="ghost">Hover me</hmi-button>
                <span>Anchored below the trigger and centred on it.</span>
            </hmi-hover-card>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { HoverCard } from \'@ninoverse/hmi-components/react/hover-card\'` — `<HoverCard><Link slot="trigger" href="#">@ada</Link><div>Content</div></HoverCard>`. The trigger is the `trigger` slot, and must take focus: a link or a button. Put the content in an element: the trigger points at it with `aria-details`, which `Link` and `Button` pass on. The card adds to its trigger, so what it holds must be reachable another way too. The host has no box, so layout styles go on the trigger. The element owns `open`: it follows the pointer and focus.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** The card stays open while the pointer moves into it, and Tab reaches the content from the trigger. A press on Follow keeps it open; Escape closes it and gives focus back to the trigger. The trigger points at the content with `aria-details`. */
export const RichContent: Story = {
    args: { align: 'start' },
    render: (args) =>
        html`<div style="padding: 64px 32px 160px">
            <hmi-hover-card side=${args.side} align=${args.align}>
                <hmi-link slot="trigger" href="#hovercard">@nino</hmi-link>
                <div style="display: flex; gap: 12px; align-items: center">
                    <hmi-avatar name="Nino Verse" size="large"></hmi-avatar>
                    <div style="display: flex; flex-direction: column; gap: 4px">
                        <hmi-heading level="3" size="small">Nino Verse</hmi-heading>
                        <hmi-text size="small" tone="muted">
                            Building the HMI component library. Hover and move in —
                            this card stays open so you can click inside.
                        </hmi-text>
                        <div style="display: flex; gap: 8px; align-items: center">
                            <hmi-link href="#profile">Profile</hmi-link>
                            <hmi-button size="small">Follow</hmi-button>
                        </div>
                    </div>
                </div>
            </hmi-hover-card>
        </div>`,
};

/** `side` and `align` place the card against the trigger; `width` fixes its width, up to the screen's. Without `width` the card is at most 40 base units wide. */
export const Sides: Story = {
    render: () =>
        html`<div style="display: flex; gap: 64px; flex-wrap: wrap; align-items: center; justify-content: center; padding: 96px 32px">
            <hmi-hover-card side="top" align="start">
                <hmi-button slot="trigger" variant="ghost">Top</hmi-button>
                <span>Above the trigger, aligned to its left edge.</span>
            </hmi-hover-card>
            <hmi-hover-card side="right" width="280">
                <hmi-button slot="trigger" variant="ghost">Right</hmi-button>
                <span>To the right, centred, with a fixed 280px width.</span>
            </hmi-hover-card>
            <hmi-hover-card side="left" align="end">
                <hmi-button slot="trigger" variant="ghost">Left</hmi-button>
                <span>To the left, end-aligned.</span>
            </hmi-hover-card>
        </div>`,
};

/** `open-delay` and `close-delay` default to 300 ms and 150 ms. With no close delay the pointer still has 100 ms to cross from the trigger onto the card. */
export const NoDelay: Story = {
    args: { openDelay: 0, closeDelay: 0 },
    render: (args) =>
        html`<div style="padding: 64px 32px 160px; display: flex; justify-content: center">
            <hmi-hover-card open-delay=${args.openDelay} close-delay=${args.closeDelay}>
                <hmi-button slot="trigger" variant="ghost">Snappy</hmi-button>
                <span>Zero open and close delay.</span>
            </hmi-hover-card>
        </div>`,
};

/** With no room on its side the card flips to the other one, and at the screen's edge it slides along. A card taller than its room scrolls inside. */
export const NearTheEdges: Story = {
    render: () =>
        html`<div style="display: flex; justify-content: space-between; align-items: flex-start; min-height: 320px">
            <hmi-hover-card side="top" open>
                <hmi-button slot="trigger" variant="secondary" size="small">At the top</hmi-button>
                <span>No room above: below instead.</span>
            </hmi-hover-card>
            <hmi-hover-card open>
                <hmi-button slot="trigger" variant="secondary" size="small">Tall</hmi-button>
                <div style="display: flex; flex-direction: column; gap: 4px">
                    ${Array.from(
                        { length: 30 },
                        (_, i) =>
                            html`<span>Stop ${i + 1}: guard opened</span>`,
                    )}
                </div>
            </hmi-hover-card>
            <hmi-hover-card side="right" open>
                <hmi-button slot="trigger" variant="secondary" size="small">i</hmi-button>
                <span>No room on the right or the left: below, sliding along the edge.</span>
            </hmi-hover-card>
        </div>`,
};

/** In right-to-left text, `start` and `end` follow the text: `align="start"` lines the card up with the trigger's right edge. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" style="padding: 32px 32px 160px; display: flex; justify-content: center">
            <hmi-hover-card align="start">
                <hmi-button slot="trigger" variant="ghost">ملف</hmi-button>
                <span>بطاقة تظهر عند التمرير فوق الزر.</span>
            </hmi-hover-card>
        </div>`,
};

/** A card can hold another: the inner one opens beside it, and Escape closes the innermost first. */
export const Nested: Story = {
    render: () =>
        html`<div style="padding: 32px 32px 200px">
            <hmi-hover-card align="start">
                <hmi-link slot="trigger" href="#team">#press-team</hmi-link>
                <div style="display: flex; flex-direction: column; gap: 4px">
                    <span>Press team, 6 people. Lead:</span>
                    <hmi-hover-card side="right">
                        <hmi-link slot="trigger" href="#grace">@grace</hmi-link>
                        <span>Grace Hopper, shift lead.</span>
                    </hmi-hover-card>
                </div>
            </hmi-hover-card>
        </div>`,
};
