import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type AreaChartHiddenSeriesChangeDetail,
    type AreaChartPointFocusDetail,
    HmiAreaChart,
} from './area-chart.js';

export type {
    AreaChartDash,
    AreaChartHiddenSeriesChangeDetail,
    AreaChartPointFocusDetail,
    AreaChartSeries,
    AreaChartStack,
    AreaChartValue,
} from './area-chart.js';

/**
 * React wrapper for `<hmi-area-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`. Without
 * `width` it fills the width of its box and follows it; the height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`. The series overlap from zero, or pile up with `stack`:
 * `normal`, so the top line is the total, or `percent`, each series' share. A
 * series' `dash` draws its line dashed, dotted or dash-dot, and `patterns`
 * hands the series those patterns in turn.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each series: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <AreaChart label="Monthly active users" labels={['Jan', 'Feb']} series={[{ label: 'Pro', data: [20, 28] }]} />
 */
export const AreaChart = createComponent({
    tagName: 'hmi-area-chart',
    elementClass: HmiAreaChart,
    react: React,
    displayName: 'AreaChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<AreaChartPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<AreaChartHiddenSeriesChangeDetail>
        >,
    },
});
