import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiGauge } from './gauge.js';

/**
 * React wrapper for `<hmi-gauge>`.
 *
 * `aria-label` is now `label`. The `label` prop, the text under the dial, is
 * now a child with `slot="caption"`, written inside the dial. With no caption
 * the gauge shows its value, formatted with `valueFormat`: pass `hideValue`
 * for the bare dial v5 drew without a `label`. `min` and `max` are written
 * under the dial, unless `hideScale`. `low`, `high` and `optimum` colour the
 * arc by the value's quality, as on `Meter`. `size` is gone: without `width`
 * it fills the width of its box, 1.6 times as wide as tall unless `aspect`
 * says otherwise.
 *
 * @example
 * <Gauge value={72} high={85} optimum={0} label="CPU load" />
 */
export const Gauge = createComponent({
    tagName: 'hmi-gauge',
    elementClass: HmiGauge,
    react: React,
    displayName: 'Gauge',
});
