import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../timeline/timeline.js';
import './timeline-item.js';
import type { HmiTimelineItem } from './timeline-item.js';

type Args = Pick<
    HmiTimelineItem,
    'heading' | 'time' | 'datetime' | 'variant' | 'variantLabel'
>;

const meta = {
    title: 'Components/Data display/TimelineItem',
    component: 'hmi-timeline-item',
    tags: ['autodocs'],
    args: {
        heading: 'Deploy rolled back',
        time: '12:15',
        datetime: '2026-12-09T12:15',
        variant: 'danger',
        variantLabel: '',
    },
    argTypes: {
        heading: { control: 'text' },
        time: { control: 'text' },
        datetime: { control: 'text' },
        variant: {
            control: { type: 'select' },
            options: [
                'default',
                'primary',
                'info',
                'success',
                'warning',
                'danger',
            ],
        },
        variantLabel: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-timeline style="max-width: 40rem"
            ><hmi-timeline-item
                heading=${args.heading}
                time=${args.time}
                datetime=${args.datetime}
                variant=${args.variant}
                variant-label=${args.variantLabel}
                >Production deploy reverted after an error spike.</hmi-timeline-item
            ><hmi-timeline-item heading="Awaiting review" time="13:30"></hmi-timeline-item
        ></hmi-timeline>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { TimelineItem } from \'@ninoverse/hmi-components/react/timeline-item\'` — `<TimelineItem heading="CI pipeline green" time="10:02" datetime="2026-12-09T10:02" variant="success">Lint, build and tests passing.</TimelineItem>`. One event of `hmi-timeline`; its children are the description. A rich heading, time or marker icon is a child with `slot="heading"`, `slot="time"` or `slot="icon"`. The status variants draw a glyph and are read with their tone first, "Info:", "Success:", "Warning:" or "Error:", which `variant-label` rewords.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** Every variant: the status ones draw a glyph, a triangle for `warning`. */
export const Variants: Story = {
    render: () =>
        html`<hmi-timeline style="max-width: 40rem">
            ${(
                [
                    'default',
                    'primary',
                    'info',
                    'success',
                    'warning',
                    'danger',
                ] as const
            ).map(
                (variant) =>
                    html`<hmi-timeline-item heading=${variant} variant=${variant}></hmi-timeline-item>`,
            )}
        </hmi-timeline>`,
};

/** Markup in the heading, the time and the description, and an icon in the marker. */
export const RichContent: Story = {
    render: () =>
        html`<hmi-timeline style="max-width: 40rem"
            ><hmi-timeline-item variant="success"
                ><span slot="heading">CI on <code>main</code> green</span
                ><time slot="time" datetime="2026-12-09T10:02">10:02</time
                ><svg slot="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg
                ><p style="margin: 0">Lint, build and tests pass. <a href="#run">See the run</a>.</p></hmi-timeline-item
            ><hmi-timeline-item heading="Awaiting review"></hmi-timeline-item
        ></hmi-timeline>`,
};

/** A long heading wraps, and a long word or URL breaks rather than overflow. */
export const LongContent: Story = {
    render: () =>
        html`<div style="width: 220px"
            ><hmi-timeline
                ><hmi-timeline-item heading="Production deploy rolled back after the error spike" time="Yesterday at 23:59 UTC" variant="danger"
                    >https://example.com/a/very/long/path/without/any/spaces/at/all</hmi-timeline-item
                ><hmi-timeline-item heading="After"></hmi-timeline-item
            ></hmi-timeline
        ></div>`,
};
