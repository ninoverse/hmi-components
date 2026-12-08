import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../card/card.js';
import '../carousel-item/carousel-item.js';
import './carousel.js';
import type { HmiCarousel } from './carousel.js';

type Args = Pick<
    HmiCarousel,
    'index' | 'noLoop' | 'autoPlay' | 'hideArrows' | 'hideDots' | 'label'
>;

const slide = (text: string, role: string, label?: string) =>
    html`<hmi-carousel-item label=${ifDefined(label)}
        ><div
            style="aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; font-size: calc(var(--hmi-base, 8px) * 3); font-weight: 600; background: var(--${role}-container); color: var(--on-${role}-container)"
        >
            ${text}
        </div></hmi-carousel-item
    >`;

const three = html`${slide('First', 'primary')}${slide('Second', 'secondary')}${slide('Third', 'tertiary')}`;

const meta = {
    title: 'Components/Data display/Carousel',
    component: 'hmi-carousel',
    tags: ['autodocs'],
    args: {
        index: 0,
        noLoop: false,
        hideArrows: false,
        hideDots: false,
        label: 'Highlights',
    },
    argTypes: {
        index: { control: 'number' },
        noLoop: { control: 'boolean' },
        autoPlay: { control: 'number' },
        hideArrows: { control: 'boolean' },
        hideDots: { control: 'boolean' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-carousel
            style="max-width: 640px"
            label=${ifDefined(args.label)}
            index=${ifDefined(args.index)}
            auto-play=${ifDefined(args.autoPlay)}
            ?no-loop=${args.noLoop}
            ?hide-arrows=${args.hideArrows}
            ?hide-dots=${args.hideDots}
        >
            ${three}
        </hmi-carousel>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Carousel } from \'@ninoverse/hmi-components/react/carousel\'` and `CarouselItem` from `./react/carousel-item` — `<Carousel label="Highlights" onIndexChange={(e) => setIndex(e.detail.index)}><CarouselItem>…</CarouselItem><CarouselItem>…</CarouselItem></Carousel>`. Each `hmi-carousel-item` is a slide, announced as one and named by its `label` or "2 of 3". The slides sit in a native scroller that snaps to each, so swipes, trackpads and right-to-left text work. The controls sit in one row under the slides, first in the Tab order. With `auto-play`, a stop/start button comes first; focus entering the carousel stops rotation until that button starts it again, and reduced motion starts it stopped. Give the carousel a `label`, which makes it a region landmark. `noLoop`, `hideArrows` and `hideDots` turn the defaults off.',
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

export const NoArrows: Story = { args: { hideArrows: true } };

export const NoDots: Story = { args: { hideDots: true } };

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
