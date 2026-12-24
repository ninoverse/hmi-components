import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiHeatmap } from './heatmap.js';

export type { HeatmapSeries, HeatmapValue } from './heatmap.js';

/**
 * React wrapper for `<hmi-heatmap>`.
 *
 * `series`, the rows, and `labels`, the columns, are properties: v5's `data`
 * rows are now series, `{ label, data }`, with `yLabels` as their labels and
 * `xLabels` as `labels`. `aria-label` is now `label`. Without `width` it fills
 * the width of its box, the cells shrinking to fit, up to `cellSize`.
 *
 * @example
 * <Heatmap label="Weekly activity" showValues labels={['Mon', 'Tue']} series={[{ label: 'Morning', data: [4, 8] }, { label: 'Evening', data: [14, 18] }]} />
 */
export const Heatmap = createComponent({
    tagName: 'hmi-heatmap',
    elementClass: HmiHeatmap,
    react: React,
    displayName: 'Heatmap',
});
