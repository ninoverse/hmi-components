import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { type HeatmapPointFocusDetail, HmiHeatmap } from './heatmap.js';

export type {
    HeatmapPointFocusDetail,
    HeatmapSeries,
    HeatmapValue,
} from './heatmap.js';

/**
 * React wrapper for `<hmi-heatmap>`.
 *
 * `series`, the rows, and `labels`, the columns, are properties: v5's `data`
 * rows are now series, `{ label, data }`, with `yLabels` as their labels and
 * `xLabels` as `labels`. `aria-label` is now `label`. Without `width` it fills
 * the width of its box, the cells shrinking to fit, up to `cellSize`. Each cell
is a solid shade of `color` mixed into the surface, and a colour key under
the grid numbers the scale, upright beside it with
`legendOrientation="vertical"`, which `noLegend` hides; `pivot` makes it diverge,
with `colorBelow` under the pivot.
 *
 * `onPointFocus` receives `hmi-point-focus` when the reader moves to a point, by
 * keyboard or pointer, its `detail` `{ series, index, value }`.
 *
 * @example
 * <Heatmap label="Weekly activity" showValues labels={['Mon', 'Tue']} series={[{ label: 'Morning', data: [4, 8] }, { label: 'Evening', data: [14, 18] }]} />
 */
export const Heatmap = createComponent({
    tagName: 'hmi-heatmap',
    elementClass: HmiHeatmap,
    react: React,
    displayName: 'Heatmap',
    events: {
        onPointFocus: 'hmi-point-focus' as EventName<
            CustomEvent<HeatmapPointFocusDetail>
        >,
    },
});
