import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiLineChart } from './line-chart.js';

export type { LineChartSeries, LineChartValue } from './line-chart.js';

/**
 * React wrapper for `<hmi-line-chart>`.
 *
 * `series` and `labels` are properties. A series' `data` is a list of numbers,
 * or of `{ label, value }` that place themselves, and `name` is now `label`.
 * `aria-label` is now `label`, and `showDots` is `show-dots` as an attribute. Without `width` it fills the width
 * of its box and follows it; the height is `height` in px, `width / aspect`
 * with `aspect`, or the height the page gives it with `fitHeight`.
 *
 * @example
 * <LineChart label="Monthly revenue" labels={['Jan', 'Feb']} series={[{ label: 'Revenue', data: [32, 40] }]} showDots />
 */
export const LineChart = createComponent({
    tagName: 'hmi-line-chart',
    elementClass: HmiLineChart,
    react: React,
    displayName: 'LineChart',
});
