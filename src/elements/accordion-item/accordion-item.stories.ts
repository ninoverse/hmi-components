import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../accordion/accordion.js';
import './accordion-item.js';
import type { HmiAccordionItem } from './accordion-item.js';

type Args = Pick<HmiAccordionItem, 'heading' | 'open' | 'disabled' | 'level'>;

const meta = {
    title: 'Components/Data display/AccordionItem',
    component: 'hmi-accordion-item',
    tags: ['autodocs'],
    args: { heading: 'Shipping', open: true, disabled: false, level: 3 },
    argTypes: {
        heading: { control: 'text' },
        open: { control: 'boolean' },
        disabled: { control: 'boolean' },
        level: { control: { type: 'select' }, options: [2, 3, 4, 5, 6] },
    },
    render: (args) =>
        html`<hmi-accordion style="max-width: 40rem"
            ><hmi-accordion-item
                heading=${args.heading}
                ?open=${args.open}
                ?disabled=${args.disabled}
                level=${args.level}
                >Orders ship within two working days, with tracking by email.</hmi-accordion-item
            ><hmi-accordion-item heading="Returns">Free for 30 days.</hmi-accordion-item
        ></hmi-accordion>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { AccordionItem } from \'@ninoverse/hmi-components/react/accordion-item\'` — `<AccordionItem heading="Shipping" open={open} onOpenChange={(e) => setOpen(e.detail.open)}>Ships in two days.</AccordionItem>`. One section of `hmi-accordion`. A rich heading is a child with `slot="heading"`. A closed panel is `hidden="until-found"`, so find in page opens it and fires `hmi-open-change`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Closed: Story = { args: { open: false } };

/** A disabled section can't be toggled, and stays as it is. */
export const Disabled: Story = { args: { open: false, disabled: true } };

/** A long heading wraps, and a long word or URL breaks rather than overflow. */
export const LongContent: Story = {
    render: () =>
        html`<div style="width: 220px"
            ><hmi-accordion
                ><hmi-accordion-item heading="Weekly production summary for every line in the plant" open
                    >https://example.com/a/very/long/path/without/any/spaces/at/all</hmi-accordion-item
                ></hmi-accordion
            ></div
        >`,
};
