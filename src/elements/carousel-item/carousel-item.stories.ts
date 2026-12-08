import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../carousel/carousel.js';
import './carousel-item.js';
import type { HmiCarouselItem } from './carousel-item.js';

type Args = Pick<HmiCarouselItem, 'label'>;

const box = (text: string, role: string) =>
    html`<div
        style="aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; font-weight: 600; background: var(--${role}-container); color: var(--on-${role}-container)"
    >
        ${text}
    </div>`;

const meta = {
    title: 'Components/Data display/CarouselItem',
    component: 'hmi-carousel-item',
    tags: ['autodocs'],
    args: { label: 'Line 1 at dawn' },
    argTypes: { label: { control: 'text' } },
    render: (args) =>
        html`<hmi-carousel label="Plant photos" style="max-width: 640px"
            ><hmi-carousel-item label=${ifDefined(args.label || undefined)}>${box('Line 1', 'primary')}</hmi-carousel-item
            ><hmi-carousel-item>${box('Line 2', 'secondary')}</hmi-carousel-item
        ></hmi-carousel>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { CarouselItem } from \'@ninoverse/hmi-components/react/carousel-item\'` — `<CarouselItem label="Line 1 at dawn"><img src="line-1.jpg" alt="" /></CarouselItem>`. One slide of `hmi-carousel`: a group described as a slide, named by `label`, or by its place, "2 of 5", without one. While another slide is shown it is `inert`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** Without a label, the slide is named by its place: "1 of 2". */
export const ByPlace: Story = { args: { label: '' } };
