import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiLegend, type LegendChangeDetail } from './legend.js';

export type {
    LegendAlign,
    LegendChangeDetail,
    LegendItem,
    LegendMarker,
} from './legend.js';

/**
 * React wrapper for `<hmi-legend>`.
 *
 * `items` is a property, and each `label` is a string. For richer content,
 * pass a child with `slot="label-<index>"`. With `toggleable`, each entry
 * is a toggle button, and the legend one Tab stop moved along by the arrow
 * keys: a press flips its `inactive`, and `onChange` receives
 * the event, whose `detail` is `{ index, inactive }`; `event.preventDefault()`
 * puts it back.
 *
 * @example
 * <Legend align="start" items={[{ label: 'Revenue', color: 'var(--chart-1)', marker: 'line' }]} />
 */
export const Legend = createComponent({
    tagName: 'hmi-legend',
    elementClass: HmiLegend,
    react: React,
    displayName: 'Legend',
    events: {
        onChange: 'hmi-change' as EventName<CustomEvent<LegendChangeDetail>>,
    },
});
