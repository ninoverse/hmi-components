import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiScatterPlot } from './scatter-plot.js';

export type { ScatterPlotPoint, ScatterPlotSeries } from './scatter-plot.js';

/**
 * React wrapper for `<hmi-scatter-plot>`.
 *
 * `series` is a property, and a series' `name` is now `label`. `aria-label`
 * is now `label`. Without `width` it
 * fills the width of its box and follows it; the height is `height` in px,
 * `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`.
 *
 * @example
 * <ScatterPlot label="Height versus weight" series={[{ label: 'Group A', data: [{ x: 12, y: 22 }] }]} />
 */
export const ScatterPlot = createComponent({
    tagName: 'hmi-scatter-plot',
    elementClass: HmiScatterPlot,
    react: React,
    displayName: 'ScatterPlot',
});
