import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiAreaChart } from './area-chart.js';

export type { AreaChartSeries, AreaChartValue } from './area-chart.js';

/**
 * React wrapper for `<hmi-area-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`. Without
 * `width` it fills the width of its box and follows it; the height is `height`
 * in px, `width / aspect` with `aspect`, or the height the page gives it with
 * `fitHeight`.
 *
 * @example
 * <AreaChart label="Monthly active users" labels={['Jan', 'Feb']} series={[{ label: 'Pro', data: [20, 28] }]} />
 */
export const AreaChart = createComponent({
    tagName: 'hmi-area-chart',
    elementClass: HmiAreaChart,
    react: React,
    displayName: 'AreaChart',
});
