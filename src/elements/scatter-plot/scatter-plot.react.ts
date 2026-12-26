import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiScatterPlot,
    type ScatterPlotHiddenSeriesChangeDetail,
    type ScatterPlotPointFocusDetail,
} from './scatter-plot.js';

export type {
    ScatterPlotHiddenSeriesChangeDetail,
    ScatterPlotPoint,
    ScatterPlotPointFocusDetail,
    ScatterPlotSeries,
    ScatterPlotShape,
} from './scatter-plot.js';

/**
 * React wrapper for `<hmi-scatter-plot>`.
 *
 * `series` is a property, and a series' `name` is now `label`. `aria-label`
 * is now `label`. Without `width` it
 * fills the width of its box and follows it; the height is `height` in px,
 * `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`. With `legend`, a
 * legend under the chart hides and shows each series: `hiddenSeries` holds the
 * hidden ones, and `onHiddenSeriesChange` receives the cancelable
 * `hmi-hidden-series-change`, its `detail` `{ hiddenSeries }`.
 *
 * @example
 * <ScatterPlot label="Height versus weight" series={[{ label: 'Group A', data: [{ x: 12, y: 22 }] }]} />
 */
export const ScatterPlot = createComponent({
    tagName: 'hmi-scatter-plot',
    elementClass: HmiScatterPlot,
    react: React,
    displayName: 'ScatterPlot',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<ScatterPlotPointFocusDetail>
        >,
        onHiddenSeriesChange: 'hmi-hidden-series-change' as EventName<
            CustomEvent<ScatterPlotHiddenSeriesChangeDetail>
        >,
    },
});
