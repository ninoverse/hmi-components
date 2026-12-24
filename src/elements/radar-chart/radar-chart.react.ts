import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiRadarChart,
    type RadarChartHiddenSeriesChangeDetail,
    type RadarChartPointFocusDetail,
} from './radar-chart.js';

export type {
    RadarChartHiddenSeriesChangeDetail,
    RadarChartPointFocusDetail,
    RadarChartSeries,
    RadarChartValue,
} from './radar-chart.js';

/**
 * React wrapper for `<hmi-radar-chart>`.
 *
 * `labels`, the axes, and `series` are properties. A series' `data` is a list
 * of numbers, or of `{ label, value }` that place themselves, and `name` is
 * now `label`. `aria-label` is now `label`, and `size` is gone: without
 * `width` it fills the width of its box, square unless `aspect` says
 * otherwise.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each series: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <RadarChart label="Skill assessment" labels={['Speed', 'Power', 'Range']} series={[{ label: 'Alpha', data: [80, 65, 70] }]} />
 */
export const RadarChart = createComponent({
    tagName: 'hmi-radar-chart',
    elementClass: HmiRadarChart,
    react: React,
    displayName: 'RadarChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<RadarChartPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<RadarChartHiddenSeriesChangeDetail>
        >,
    },
});
