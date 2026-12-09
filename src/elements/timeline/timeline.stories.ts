import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
import '../timeline-item/timeline-item.js';
import './timeline.js';
import type { HmiTimeline } from './timeline.js';

type Args = Pick<HmiTimeline, 'divider'>;

const events = html`<hmi-timeline-item
        heading="Project created"
        time="09:24"
        datetime="2026-12-09T09:24"
        variant="primary"
        >Repository scaffolded and first commit pushed.</hmi-timeline-item
    ><hmi-timeline-item heading="Design review booked" time="09:40" variant="info"
        >Thursday, with the platform team.</hmi-timeline-item
    ><hmi-timeline-item heading="CI pipeline green" time="10:02" variant="success"
        >Lint, build, and tests all passing.</hmi-timeline-item
    ><hmi-timeline-item heading="Flaky test detected" time="11:47" variant="warning"
        >Intermittent failure in the carousel autoplay spec.</hmi-timeline-item
    ><hmi-timeline-item heading="Deploy rolled back" time="12:15" variant="danger"
        >Production deploy reverted after error spike.</hmi-timeline-item
    ><hmi-timeline-item heading="Awaiting review" time="13:30"></hmi-timeline-item>`;

const meta = {
    title: 'Components/Data display/Timeline',
    component: 'hmi-timeline',
    tags: ['autodocs'],
    args: { divider: false },
    argTypes: {
        divider: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-timeline style="max-width: 40rem" ?divider=${args.divider}
            >${events}</hmi-timeline
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Timeline } from \'@ninoverse/hmi-components/react/timeline\'` and `import { TimelineItem } from \'@ninoverse/hmi-components/react/timeline-item\'` — `<Timeline divider>{events.map((e) => <TimelineItem key={e.id} heading={e.title} time={e.time} variant={e.variant}>{e.text}</TimelineItem>)}</Timeline>`. The events are `hmi-timeline-item` children, in reading order: oldest first for a history, newest first for a log. The status variants draw a glyph and are read with their tone, such as "Error:". For a live log, put the timeline in a container with `role="log"` and a name.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** `divider` draws a hairline between events. */
export const WithDivider: Story = { args: { divider: true } };

/** Headings alone, with no time or description. */
export const Minimal: Story = {
    render: () =>
        html`<hmi-timeline
            ><hmi-timeline-item heading="Started"></hmi-timeline-item
            ><hmi-timeline-item heading="Finished"></hmi-timeline-item
        ></hmi-timeline>`,
};

/** A log grows at the top, newest first, in a `role="log"` container, so a screen reader reads each new event. */
export const LiveLog: Story = {
    render: () =>
        html`<div role="log" aria-label="Event log" style="max-width: 40rem"
            ><hmi-timeline
                ><hmi-timeline-item heading="Emergency stop" time="10:15:02" variant="danger"
                    >The part in the die is scrapped.</hmi-timeline-item
                ><hmi-timeline-item heading="Started" time="10:14:40" variant="success"
                    >Auto mode, 60 mm/s.</hmi-timeline-item
                ></hmi-timeline
            ></div
        >`,
};

/** In each card variant the text and markers read the card's panel colours. */
export const InCards: Story = {
    render: () =>
        html`<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: 1rem">
            ${['default', 'flat', 'ink', 'accent'].map(
                (variant) =>
                    html`<hmi-card variant=${variant}
                        ><hmi-timeline divider>${events}</hmi-timeline></hmi-card
                    >`,
            )}
        </div>`,
};

/** In right-to-left text the rail sits at the inline start, on the right. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style="max-width: 40rem"
            ><hmi-timeline divider
                ><hmi-timeline-item heading="تم إنشاء المشروع" time="09:24" variant="primary"
                    >تم إعداد المستودع.</hmi-timeline-item
                ><hmi-timeline-item heading="نجح خط التكامل" time="10:02" variant="success"
                ></hmi-timeline-item
                ><hmi-timeline-item heading="بانتظار المراجعة" time="13:30"></hmi-timeline-item
            ></hmi-timeline
        ></div>`,
};
