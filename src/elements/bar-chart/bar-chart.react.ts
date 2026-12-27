import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type BarChartHiddenSeriesChangeDetail,
    type BarChartPointFocusDetail,
    HmiBarChart,
} from './bar-chart.js';

export type {
    BarChartHiddenSeriesChangeDetail,
    BarChartOrientation,
    BarChartPattern,
    BarChartPointFocusDetail,
    BarChartSeries,
    BarChartStack,
    BarChartValue,
} from './bar-chart.js';

/**
 * React wrapper for `<hmi-bar-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`. Without
 * `width` it fills the width of its box and follows it; the height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`. The series stand side by side, or pile up with `stack`:
 * `normal`, so the bar's end is the total, or `percent`, each series' share.
 * `orientation="horizontal"` runs the bars across, the categories down the
 * side. A series' `pattern` fills its bars with stripes, dots or a
 * cross-hatch, and `patterns` hands the series those textures in turn. Past 2px a bar,
 * neighbouring categories merge into their peak; `noDecimate` draws every bar.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each series: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <BarChart label="Quarterly units" labels={['Q1', 'Q2']} series={[{ label: 'Product A', data: [42, 55] }]} />
 */
export const BarChart = createComponent({
    tagName: 'hmi-bar-chart',
    elementClass: HmiBarChart,
    react: React,
    displayName: 'BarChart',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<BarChartPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<BarChartHiddenSeriesChangeDetail>
        >,
    },
});
