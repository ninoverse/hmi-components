import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type FunnelChartPointFocusDetail,
    HmiFunnelChart,
} from './funnel-chart.js';

export type {
    FunnelChartItem,
    FunnelChartOrientation,
    FunnelChartPointFocusDetail,
    FunnelChartShape,
} from './funnel-chart.js';

/**
 * React wrapper for `<hmi-funnel-chart>`.
 *
 * `items`, the stages, is a property. `aria-label` is now `label`.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`.
 *
 * @example
 * <FunnelChart label="Signup funnel" showValues items={[{ label: 'Visited', value: 1200 }, { label: 'Signed up', value: 820 }]} />
 */
export const FunnelChart = createComponent({
    tagName: 'hmi-funnel-chart',
    elementClass: HmiFunnelChart,
    react: React,
    displayName: 'FunnelChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<FunnelChartPointFocusDetail>
        >,
    },
});
