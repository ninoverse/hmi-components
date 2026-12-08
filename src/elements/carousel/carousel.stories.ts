import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import '../carousel-item/carousel-item.js';
import './carousel.js';
import type { HmiCarousel } from './carousel.js';

type Args = Pick<
    HmiCarousel,
    | 'index'
    | 'noLoop'
    | 'autoPlay'
    | 'variant'
    | 'indicator'
    | 'placement'
    | 'surface'
    | 'arrows'
    | 'peek'
    | 'label'
>;

const slide = (text: string, role: string, label?: string) =>
    html`<hmi-carousel-item label=${ifDefined(label)}
        ><div
            style="aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; font-size: calc(var(--hmi-base, 8px) * 3); font-weight: 600; background: var(--${role}-container); color: var(--on-${role}-container)"
        >
            ${text}
        </div></hmi-carousel-item
    >`;

const three = html`${slide('First', 'primary', 'First')}${slide('Second', 'secondary', 'Second')}${slide('Third', 'tertiary', 'Third')}`;

/* One carousel per value of an axis, each named by it. */
const each = (attr: string, values: readonly string[]) =>
    html`<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px">
        ${values.map(
            (value) =>
                html`<figure style="margin: 0">
                    <figcaption style="font: 600 13px/1.3 monospace; margin-bottom: 8px">${attr}="${value}"</figcaption>
                    <hmi-carousel label=${`${attr} ${value}`} index="1" .${attr}=${value}>${three}</hmi-carousel>
                </figure>`,
        )}
    </div>`;

const meta = {
    title: 'Components/Data display/Carousel',
    component: 'hmi-carousel',
    tags: ['autodocs'],
    args: {
        index: 0,
        noLoop: false,
        variant: 'ghost',
        indicator: 'dots',
        placement: 'center',
        surface: 'none',
        arrows: 'always',
        peek: false,
        label: 'Highlights',
    },
    argTypes: {
        index: { control: 'number' },
        noLoop: { control: 'boolean' },
        autoPlay: { control: 'number' },
        variant: {
            control: 'select',
            options: ['ghost', 'ring', 'tonal', 'split', 'inline'],
        },
        indicator: {
            control: 'select',
            options: [
                'dots',
                'counter',
                'numbers',
                'segments',
                'scrubber',
                'labels',
                'none',
            ],
        },
        placement: {
            control: 'select',
            options: ['center', 'edges', 'end', 'sides'],
        },
        surface: { control: 'select', options: ['none', 'pill', 'bar'] },
        arrows: { control: 'select', options: ['always', 'pointer', 'none'] },
        peek: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-carousel
            style="max-width: 640px"
            label=${ifDefined(args.label)}
            index=${ifDefined(args.index)}
            auto-play=${ifDefined(args.autoPlay)}
            ?no-loop=${args.noLoop}
            variant=${ifDefined(args.variant)}
            indicator=${ifDefined(args.indicator)}
            placement=${ifDefined(args.placement)}
            surface=${ifDefined(args.surface)}
            arrows=${ifDefined(args.arrows)}
            ?peek=${args.peek}
        >
            ${three}
        </hmi-carousel>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Carousel } from \'@ninoverse/hmi-components/react/carousel\'` and `CarouselItem` from `./react/carousel-item` — `<Carousel label="Highlights" onIndexChange={(e) => setIndex(e.detail.index)}><CarouselItem>…</CarouselItem><CarouselItem>…</CarouselItem></Carousel>`. Each `hmi-carousel-item` is a slide, announced as one and named by its `label` or "2 of 3". The slides sit in a native scroller that snaps to each, so swipes, trackpads and right-to-left text work. The controls sit in one row under the slides, first in the Tab order. With `auto-play`, a stop/start button comes first; focus entering the carousel stops rotation until that button starts it again, and reduced motion starts it stopped. Give the carousel a `label`, which makes it a region landmark. The controls\' look is set on independent axes: `variant` (the arrows: ghost, ring, tonal, split, inline), `indicator` (dots, counter, numbers, segments, scrubber, labels, none), `placement` (center, edges, end, sides), `surface` (none, pill, bar), `arrows` (always, pointer, none) and `peek`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const SecondSlide: Story = { args: { index: 1 } };

export const NoLoop: Story = { args: { noLoop: true } };

/** A stop/start button comes first; focus entering stops rotation. */
export const AutoPlay: Story = { args: { autoPlay: 3000 } };

/** How the arrows look; `inline` puts them in the current mark. */
export const Variants: Story = {
    render: () =>
        each('variant', ['ghost', 'ring', 'tonal', 'split', 'inline']),
};

/** What shows the shown slide, and picks another. */
export const Indicators: Story = {
    render: () =>
        each('indicator', [
            'dots',
            'counter',
            'numbers',
            'segments',
            'scrubber',
            'labels',
            'none',
        ]),
};

/** `inline` with each indicator: the current mark holds the arrows. */
export const InlineIndicators: Story = {
    render: () =>
        html`<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px">
            ${(
                [
                    'dots',
                    'counter',
                    'numbers',
                    'segments',
                    'scrubber',
                    'labels',
                    'none',
                ] as const
            ).map(
                (indicator) =>
                    html`<hmi-carousel label=${`Inline ${indicator}`} index="1" variant="inline" indicator=${indicator}>${three}</hmi-carousel>`,
            )}
        </div>`,
};

/** Where the arrows sit. */
export const Placements: Story = {
    render: () => each('placement', ['center', 'edges', 'end', 'sides']),
};

/** What holds the controls; `bar` also shows the slide's label. */
export const Surfaces: Story = {
    render: () => each('surface', ['none', 'pill', 'bar']),
};

/** `pointer` draws the arrows only with a mouse or trackpad; `none` never. */
export const Arrows: Story = {
    render: () => each('arrows', ['always', 'pointer', 'none']),
};

/** The neighbours show at the edges; pressing one goes to it. */
export const Peek: Story = { args: { peek: true, index: 1 } };

/** Each slide named by its `label`: the dots take the same names. */
export const NamedSlides: Story = {
    render: () =>
        html`<hmi-carousel label="Plant photos" style="max-width: 640px"
            >${slide('Line 1', 'primary', 'Line 1 at dawn')}${slide('Control room', 'secondary', 'The control room')}</hmi-carousel
        >`,
};

/** Right to left: the slides run from the right, and left is next. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 640px">
            <hmi-carousel label="أبرز">${three}</hmi-carousel>
        </div>`,
};

/** In a card: the scroller paints nothing, and the controls take the card's colours. */
export const InCards: Story = {
    render: () =>
        html`<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px">
            ${(['default', 'ink', 'accent'] as const).map(
                (variant) =>
                    html`<hmi-card variant=${variant}
                        ><hmi-carousel label=${`In a ${variant} card`}
                            ><hmi-carousel-item><p style="margin: 0">Line 2 ran at 96% this week, up 4 points.</p></hmi-carousel-item
                            ><hmi-carousel-item><p style="margin: 0">Two stops, 14 minutes in all.</p></hmi-carousel-item
                        ></hmi-carousel></hmi-card
                    >`,
            )}
        </div>`,
};
