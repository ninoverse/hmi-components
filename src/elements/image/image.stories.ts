import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './image.js';
import type { HmiImage } from './image.js';

type Args = Pick<
    HmiImage,
    | 'src'
    | 'alt'
    | 'ratio'
    | 'fit'
    | 'position'
    | 'radius'
    | 'placeholder'
    | 'width'
    | 'height'
>;

const COVER =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='480' height='360'%3E%3Crect width='480' height='360' fill='%23e87a5d'/%3E%3Ccircle cx='240' cy='180' r='90' fill='%23fff' fill-opacity='.35'/%3E%3C/svg%3E";
const LOGO =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Ccircle cx='100' cy='100' r='70' fill='none' stroke='%237a3cc2' stroke-width='18'/%3E%3Cpath d='M60 100h80' stroke='%237a3cc2' stroke-width='18'/%3E%3C/svg%3E";
/* A source with its spaces escaped, as a srcset candidate needs. */
const COVER_SOURCE = COVER.replaceAll(' ', '%20');
/* An 8 by 6 preview, as a blurred low-quality placeholder would be. */
const PREVIEW =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='6'%3E%3Crect width='8' height='6' fill='%23e87a5d'/%3E%3Ccircle cx='4' cy='3' r='1.5' fill='%23f3b9a8'/%3E%3C/svg%3E";
/* A slotted image the browser never fetches, lazy and not displayed, which
   holds the shell in its loading state for as long as the story is open. */
const held = html`<img src="/never-fetched.jpg" alt="" loading="lazy" style="display: none" />`;

const TALL =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='420'%3E%3Crect width='300' height='420' fill='%231f5b58'/%3E%3Crect x='60' y='90' width='180' height='240' fill='%23fff' fill-opacity='.3'/%3E%3C/svg%3E";

const meta = {
    title: 'Components/Data display/Image',
    component: 'hmi-image',
    tags: ['autodocs'],
    args: {
        src: COVER,
        alt: 'Cover',
        ratio: '4/3',
        fit: 'cover',
        radius: 'medium',
        placeholder: 'shimmer',
        width: 280,
    },
    argTypes: {
        src: { control: 'text' },
        alt: { control: 'text' },
        ratio: { control: 'text' },
        fit: {
            control: 'select',
            options: ['cover', 'contain', 'fill', 'none', 'scale-down'],
        },
        position: { control: 'text' },
        radius: {
            control: 'select',
            options: ['none', 'small', 'medium', 'large', 'full'],
        },
        placeholder: { control: 'text' },
        width: { control: 'text' },
        height: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-image
            src=${ifDefined(args.src)}
            alt=${ifDefined(args.alt)}
            ratio=${ifDefined(args.ratio)}
            fit=${ifDefined(args.fit)}
            position=${ifDefined(args.position)}
            radius=${ifDefined(args.radius)}
            placeholder=${ifDefined(args.placeholder)}
            width=${ifDefined(args.width)}
            height=${ifDefined(args.height)}
        ></hmi-image>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Image } from \'@ninoverse/hmi-components/react/image\'` — `<Image src="/cover.jpg" alt="Cover" ratio="16/9" radius="large" />`. Give every image that means something an `alt`, and `alt=""` to one that only decorates: left out, the image has none and the console warns. A failed image keeps its alt, drawn under the icon and read as the image\'s name. Give a `ratio` so the page doesn\'t move when the image arrives; without one or a `height`, the box is 16:9 until it loads. `sources` takes `{ srcset, type, media, sizes }` entries for AVIF, WebP and art direction. To render the image yourself, for example with `next/image`, pass it as a child: `<Image ratio="16/9"><NextImage src={src} alt="" fill sizes="100vw" /></Image>`; the shell still shows the placeholder and the fallback. Or pass the props of Next\'s `getImageProps()` (`src`, `srcset`, `sizes`) to the built-in image.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Contain: Story = { args: { src: TALL, fit: 'contain' } };

export const Circle: Story = {
    args: { ratio: undefined, width: 180, height: 180, radius: 'full' },
};

export const TopAligned: Story = {
    args: { position: 'top', placeholder: '#1f5b58', radius: 'large' },
};

/** A failed image keeps its alt: drawn under the icon, and read as the image's name. */
export const Missing: Story = {
    args: {
        src: '/this-image-does-not-exist.png',
        alt: 'Q3 sales by region',
        radius: 'large',
    },
};

/** The shimmer while the image loads: the skeleton's, still under reduced motion. */
export const Loading: Story = {
    render: (args) =>
        html`<hmi-image ratio=${ifDefined(args.ratio)} width=${ifDefined(args.width)}>${held}</hmi-image>`,
};

/** A `url()` placeholder, such as a tiny preview, covers the box until the image loads. */
export const PreviewPlaceholder: Story = {
    render: (args) =>
        html`<hmi-image ratio=${ifDefined(args.ratio)} width=${ifDefined(args.width)} placeholder=${`url("${PREVIEW}")`}>${held}</hmi-image>`,
};

/** The surface clears once the image loads, so a transparent image shows the page behind it. */
export const Transparent: Story = {
    args: { src: LOGO, alt: 'Logo', ratio: '1', width: 180 },
};

/** `sources` wraps the image in a `<picture>`: the browser takes the first format it supports. */
export const Sources: Story = {
    render: (args) =>
        html`<hmi-image
            src="/this-image-does-not-exist.png"
            alt="Cover, from a picture source"
            ratio=${ifDefined(args.ratio)}
            width=${ifDefined(args.width)}
            radius="large"
            .sources=${[{ srcset: COVER_SOURCE, type: 'image/svg+xml' }]}
        ></hmi-image>`,
};

/** Your own `<img>` in the default slot; the shell hears its `load` and `error`. */
export const SlottedImage: Story = {
    render: (args) =>
        html`<hmi-image ratio=${ifDefined(args.ratio)} width=${ifDefined(args.width)} radius="large">
            <img src=${TALL} alt="Custom-rendered image" style="object-fit: cover" />
        </hmi-image>`,
};

/** `slot="fallback"` replaces the broken-image icon. */
export const CustomFallback: Story = {
    render: (args) =>
        html`<hmi-image src="/this-image-does-not-exist.png" alt="Q3 sales by region" ratio=${ifDefined(args.ratio)} width=${ifDefined(args.width)} radius="large">
            <span slot="fallback" style="text-align: center">Image unavailable</span>
        </hmi-image>`,
};
