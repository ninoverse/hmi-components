import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiLineChart,
    type LineChartHiddenSeriesChangeDetail,
    type LineChartPointFocusDetail,
} from './line-chart.js';

export type {
    LineChartDash,
    LineChartHiddenSeriesChangeDetail,
    LineChartPointFocusDetail,
    LineChartSeries,
    LineChartValue,
} from './line-chart.js';

/**
 * React wrapper for `<hmi-line-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`, and `showDots` is `show-dots` as an attribute. Without `width` it fills the width
 * of its box and follows it; the height is `height` in px, `width / aspect`
 * with `aspect`, or the height the page gives it with `fitHeight`. The value
 * axis fits the data; `zero` takes zero in. A series' `dash` draws its line
 * dashed, dotted or dash-dot, and `patterns` hands the series those patterns
 * in turn.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each series: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <LineChart label="Monthly revenue" labels={['Jan', 'Feb']} series={[{ label: 'Revenue', data: [32, 40] }]} showDots />
 */
export const LineChart = createComponent({
    tagName: 'hmi-line-chart',
    elementClass: HmiLineChart,
    react: React,
    displayName: 'LineChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<LineChartPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<LineChartHiddenSeriesChangeDetail>
        >,
    },
});
