import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiSparkline } from './sparkline.js';

/**
 * React wrapper for `<hmi-sparkline>`.
 *
 * `data` is a property: numbers, or `{ label, value }` pairs that name them.
 * `strokeWidth` is the same prop, `showDot` is `marks="last"`, and
 * `aria-label` is now `label`. With no `data`, nothing is drawn. Without
 * `width` it is as wide as the page makes it, 15 base where the page doesn't.
 *
 * @example
 * <Sparkline data={[4, 8, 5, 10, 7, 12, 9, 14]} label="Upward trend" area marks="last" />
 */
export const Sparkline = createComponent({
    tagName: 'hmi-sparkline',
    elementClass: HmiSparkline,
    react: React,
    displayName: 'Sparkline',
});
