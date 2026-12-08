import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../accordion-item/accordion-item.js';
import '../card/card.js';
import './accordion.js';
import type { HmiAccordion } from './accordion.js';

type Args = Pick<HmiAccordion, 'multiple' | 'level'>;

const sections = html`<hmi-accordion-item heading="How do I install the library?" open
        >Run <code>pnpm add @ninoverse/hmi-components</code>, then import the elements and the stylesheet.</hmi-accordion-item
    ><hmi-accordion-item heading="What about the theme?"
        >Import the theme CSS: constants, a colour and a structure file. Elements read the tokens at runtime.</hmi-accordion-item
    ><hmi-accordion-item heading="Can I disable a section?" disabled
        >Yes: set <code>disabled</code> on the item.</hmi-accordion-item
    >`;

const meta = {
    title: 'Components/Data display/Accordion',
    component: 'hmi-accordion',
    tags: ['autodocs'],
    args: { multiple: false, level: 3 },
    argTypes: {
        multiple: { control: 'boolean' },
        level: { control: { type: 'select' }, options: [2, 3, 4, 5, 6] },
    },
    render: (args) =>
        html`<hmi-accordion style="max-width: 40rem" ?multiple=${args.multiple} level=${args.level}
            >${sections}</hmi-accordion
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Accordion } from '@ninoverse/hmi-components/react/accordion'` and `import { AccordionItem } from '@ninoverse/hmi-components/react/accordion-item'` — `<Accordion><AccordionItem heading=\"Shipping\" open={open} onOpenChange={(e) => setOpen(e.detail.open)}>Ships in two days.</AccordionItem></Accordion>`. The sections are `hmi-accordion-item` children; each fires `hmi-open-change` with `{ open }`, which bubbles to the accordion. Each heading is an `<h3>` unless `level` says otherwise, and find in page opens a closed section.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `multiple` lets several sections stay open. */
export const Multiple: Story = {
    args: { multiple: true },
    render: (args) =>
        html`<hmi-accordion style="max-width: 40rem" ?multiple=${args.multiple}
            ><hmi-accordion-item heading="Keyboard" open>Tab moves between triggers; Enter or Space toggles a section.</hmi-accordion-item
            ><hmi-accordion-item heading="Animation" open>Panels grow from 0fr to 1fr, with no height measured.</hmi-accordion-item
            ><hmi-accordion-item heading="Reduced motion">Panels open at once under reduced motion.</hmi-accordion-item
        ></hmi-accordion>`,
};

/** `level` sets the headings' level, here `<h2>`, for an accordion that starts a page's sections. */
export const HeadingLevel: Story = { args: { level: 2 } };

/** A rich heading in the `heading` slot: text and inline markup only, since it sits in the trigger button. Links and buttons go in the body. */
export const RichContent: Story = {
    render: () =>
        html`<hmi-accordion style="max-width: 40rem"
            ><hmi-accordion-item open
                ><span slot="heading">Install with <code>pnpm add</code></span>
                <p style="margin: 0">See the <a href="#install">install guide</a>, or copy the command.</p></hmi-accordion-item
            ><hmi-accordion-item heading="Theme">Import the theme CSS.</hmi-accordion-item
        ></hmi-accordion>`,
};

/** In an ink and an accent card, the text takes the card's own colours. */
export const InCards: Story = {
    render: () =>
        html`<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 20rem)); gap: 1rem">
            <hmi-card variant="ink"><hmi-accordion>${sections}</hmi-accordion></hmi-card>
            <hmi-card variant="accent"><hmi-accordion>${sections}</hmi-accordion></hmi-card>
        </div>`,
};

/** Right to left: the heading starts at the right, the chevron sits at the left. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 24rem">
            <hmi-accordion
                ><hmi-accordion-item heading="كيف أثبّت المكتبة؟" open>شغّل pnpm add ثم استورد العناصر وملف الأنماط.</hmi-accordion-item
                ><hmi-accordion-item heading="ماذا عن السمة؟">استورد ملفات CSS الخاصة بالسمة.</hmi-accordion-item
            ></hmi-accordion>
        </div>`,
};
