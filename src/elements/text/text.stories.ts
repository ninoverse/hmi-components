import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
import '../heading/heading.js';
import './text.js';
import type { HmiText } from './text.js';

type Args = Pick<
    HmiText,
    'size' | 'weight' | 'tone' | 'align' | 'truncate' | 'inline'
>;

const sizes = ['xsmall', 'small', 'medium', 'large', 'xlarge'] as const;
const weights = ['regular', 'medium', 'semibold', 'bold'] as const;
const tones = ['default', 'muted', 'primary', 'error', 'inherit'] as const;

const meta = {
    title: 'Components/Typography/Text',
    component: 'hmi-text',
    tags: ['autodocs'],
    args: {
        truncate: false,
        inline: false,
    },
    argTypes: {
        size: { control: 'select', options: [undefined, ...sizes] },
        weight: { control: 'select', options: [undefined, ...weights] },
        tone: { control: 'select', options: [undefined, ...tones] },
        align: {
            control: 'inline-radio',
            options: [undefined, 'start', 'center', 'end'],
        },
        truncate: { control: 'boolean' },
        inline: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-text
            .size=${args.size}
            .weight=${args.weight}
            .tone=${args.tone}
            .align=${args.align}
            ?truncate=${args.truncate}
            ?inline=${args.inline}
            style="max-width: calc(var(--hmi-base, 8px) * 56)"
            >Body copy in the UI font: the quick brown fox jumps over the lazy dog.</hmi-text
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Text } from \'@ninoverse/hmi-components/react/text\'` — `<Text size="small" tone="muted">Copy</Text>`. The host is the text: wrap it in a `<p>` (or give it `role="paragraph"`) where it is a paragraph; there is no `as` prop. With `inline` it is a run in a sentence, in the sentence\'s type.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Sizes: Story = {
    render: () =>
        html`${sizes.map((size) => html`<hmi-text size=${size}>${size}</hmi-text>`)}`,
};

export const Weights: Story = {
    render: () =>
        html`${weights.map((weight) => html`<hmi-text weight=${weight}>${weight}</hmi-text>`)}`,
};

/** `inherit` takes the parent's colour, here a teal. */
export const Tones: Story = {
    render: () =>
        html`<div style="color: teal">
            ${tones.map((tone) => html`<hmi-text tone=${tone}>${tone}</hmi-text>`)}
        </div>`,
};

/** In a card, the tones read the card's own colours, so they stay legible on an ink or accent surface. */
export const InACard: Story = {
    render: () =>
        html`<div
            style="display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--hmi-base, 8px) * 24), 1fr)); gap: calc(var(--hmi-base, 8px) * 2)"
        >
            ${['default', 'ink', 'accent'].map(
                (variant) =>
                    html`<hmi-card variant=${variant}>
                        ${tones
                            .filter((tone) => tone !== 'inherit')
                            .map(
                                (tone) =>
                                    html`<hmi-text tone=${tone}>${tone} in ${variant}</hmi-text>`,
                            )}
                    </hmi-card>`,
            )}
        </div>`,
};

export const Alignment: Story = {
    render: () =>
        html`<div
            style="width: calc(var(--hmi-base, 8px) * 40); outline: 1px dashed var(--outline-variant)"
        >
            <hmi-text align="start">start</hmi-text>
            <hmi-text align="center">center</hmi-text>
            <hmi-text align="end">end</hmi-text>
        </div>`,
};

/** One line, ending in an ellipsis; in a flex row it shrinks beside its neighbours. */
export const Truncated: Story = {
    args: { truncate: true },
    render: (args) =>
        html`<hmi-text
                ?truncate=${args.truncate}
                style="width: calc(var(--hmi-base, 8px) * 32); outline: 1px dashed var(--outline-variant)"
                >A line far too long to fit in the box it sits in.</hmi-text
            >
            <div
                style="display: flex; align-items: center; gap: calc(var(--hmi-base, 8px) * 1); width: calc(var(--hmi-base, 8px) * 32); margin-top: calc(var(--hmi-base, 8px) * 2)"
            >
                <hmi-text ?truncate=${args.truncate}>A title far too long for the row it sits in</hmi-text>
                <button style="flex: none">Open</button>
            </div>`,
};

/** A word too long for its line, such as a URL, breaks rather than overflowing. */
export const LongWords: Story = {
    render: () =>
        html`<hmi-text
            style="width: calc(var(--hmi-base, 8px) * 25); outline: 1px dashed var(--outline-variant)"
            >See https://example.com/a/very/long/path/that/never/breaks/on/its/own</hmi-text
        >`,
};

/**
 * `inline` makes the text a run inside a sentence: it keeps the sentence's
 * font, size, weight and colour, and changes only what it sets. A run that
 * truncates is clipped to its line.
 */
export const Inline: Story = {
    render: () =>
        html`<p style="margin: 0; font-size: calc(var(--hmi-base, 8px) * 2.25)">
                Plain text, then <hmi-text inline weight="bold" tone="primary">an inline run</hmi-text>,
                then plain text again. Updated <hmi-text inline tone="muted">2 minutes ago</hmi-text>.
            </p>
            <hmi-heading level="3">Line 3 <hmi-text inline tone="muted">(paused)</hmi-text></hmi-heading>
            <p style="width: calc(var(--hmi-base, 8px) * 30)">
                File <hmi-text inline truncate>quarterly-report-final-v3-reviewed.pdf</hmi-text> uploaded.
            </p>`,
};
