import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiBulletChart } from './bullet-chart.js';

/**
 * React wrapper for `<hmi-bullet-chart>`.
 *
 * `ranges` and `rangeLabels` are arrays. The v5 `label`, the visible text
 * at the start of the track, is now a child with `slot="caption"`;
 * `aria-label` is now `label`, the accessible name. The bar runs from zero,
 * the default colour is `var(--chart-1)`, and the scale under the track takes
 * round numbers from the data unless `min` and `max` are set; `hideScale`
 * drops it.
 *
 * @example
 * <BulletChart value={78} target={85} max={100} ranges={[50, 75]} rangeLabels={['Poor', 'Fair', 'Good']}>
 *   <span slot="caption">Revenue</span>
 * </BulletChart>
 */
export const BulletChart = createComponent({
    tagName: 'hmi-bullet-chart',
    elementClass: HmiBulletChart,
    react: React,
    displayName: 'BulletChart',
});
