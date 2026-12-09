import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiTimeline } from './timeline.js';

export type { TimelineItemVariant } from './timeline.js';

/**
 * React wrapper for `<hmi-timeline>`.
 *
 * The children are `TimelineItem` events, in reading order: key them by the
 * event, so adding one at the top moves nothing else. `divider` adds a hairline
 * between events.
 *
 * @example
 * <Timeline divider>
 *   {events.map((e) => <TimelineItem key={e.id} heading={e.title} time={e.time} variant={e.variant}>{e.text}</TimelineItem>)}
 * </Timeline>
 */
export const Timeline = createComponent({
    tagName: 'hmi-timeline',
    elementClass: HmiTimeline,
    react: React,
    displayName: 'Timeline',
});
