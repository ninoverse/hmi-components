import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiTimelineItem } from './timeline-item.js';

export type { TimelineItemVariant } from './timeline-item.js';

/**
 * React wrapper for `<hmi-timeline-item>`, an event of `Timeline`.
 *
 * The children are the event's description. A rich heading, time or marker
 * icon is a child with `slot="heading"`, `slot="time"` or `slot="icon"`.
 *
 * @example
 * <TimelineItem heading="CI pipeline green" time="10:02" datetime="2026-12-09T10:02" variant="success">Lint, build and tests passing.</TimelineItem>
 */
export const TimelineItem = createComponent({
    tagName: 'hmi-timeline-item',
    elementClass: HmiTimelineItem,
    react: React,
    displayName: 'TimelineItem',
});
