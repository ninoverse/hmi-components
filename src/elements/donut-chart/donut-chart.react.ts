import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type DonutChartHiddenSeriesChangeDetail,
    type DonutChartPointFocusDetail,
    HmiDonutChart,
} from './donut-chart.js';

export type {
    DonutChartHiddenSeriesChangeDetail,
    DonutChartItem,
    DonutChartPointFocusDetail,
} from './donut-chart.js';

/**
 * React wrapper for `<hmi-donut-chart>`.
 *
 * `items`, the segments, is a property. `aria-label` is now `label`. The
 * `centerLabel` prop is now a child with `slot="center"`. `size` is gone:
 * without `width` it fills the width of its box, square unless `aspect` says
 * otherwise. `gap` is in px, not degrees. Past `maxItems`, 8 by default, the
 * smallest items fold into one “Other” segment, its index in `hiddenSeries`
 * and the events `items.length`.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each segment: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <DonutChart label="Traffic by source" items={[{ label: 'Direct', value: 45 }, { label: 'Search', value: 30 }]}>
 *   <span slot="center">1.2k visits</span>
 * </DonutChart>
 */
export const DonutChart = createComponent({
    tagName: 'hmi-donut-chart',
    elementClass: HmiDonutChart,
    react: React,
    displayName: 'DonutChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<DonutChartPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<DonutChartHiddenSeriesChangeDetail>
        >,
    },
});
