import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiBulletChart } from './bullet-chart.js';

/**
 * React wrapper for `<hmi-bullet-chart>`.
 *
 * `ranges` is a property. The v5 `label`, the visible text left of the track,
 * is now a child with `slot="caption"`; `aria-label` is now `label`, the
 * accessible name.
 *
 * @example
 * <BulletChart label="Revenue" value={78} target={85} max={100} ranges={[50, 75]}>
 *   <span slot="caption">Revenue</span>
 * </BulletChart>
 */
export const BulletChart = createComponent({
    tagName: 'hmi-bullet-chart',
    elementClass: HmiBulletChart,
    react: React,
    displayName: 'BulletChart',
});
