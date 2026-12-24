import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiBarChart } from './bar-chart.js';

export type { BarChartSeries, BarChartValue } from './bar-chart.js';

/**
 * React wrapper for `<hmi-bar-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`. Without
 * `width` it fills the width of its box and follows it; the height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`.
 *
 * @example
 * <BarChart label="Quarterly units" labels={['Q1', 'Q2']} series={[{ label: 'Product A', data: [42, 55] }]} />
 */
export const BarChart = createComponent({
    tagName: 'hmi-bar-chart',
    elementClass: HmiBarChart,
    react: React,
    displayName: 'BarChart',
});
