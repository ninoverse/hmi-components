import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiRadarChart } from './radar-chart.js';

export type { RadarChartSeries, RadarChartValue } from './radar-chart.js';

/**
 * React wrapper for `<hmi-radar-chart>`.
 *
 * `labels`, the axes, and `series` are properties. A series' `data` is a list
 * of numbers, or of `{ label, value }` that place themselves, and `name` is
 * now `label`. `aria-label` is now `label`, and `size` is gone: without
 * `width` it fills the width of its box, square unless `aspect` says
 * otherwise.
 *
 * @example
 * <RadarChart label="Skill assessment" labels={['Speed', 'Power', 'Range']} series={[{ label: 'Alpha', data: [80, 65, 70] }]} />
 */
export const RadarChart = createComponent({
    tagName: 'hmi-radar-chart',
    elementClass: HmiRadarChart,
    react: React,
    displayName: 'RadarChart',
});
