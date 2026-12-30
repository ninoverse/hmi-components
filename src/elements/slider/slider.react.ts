import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiSlider,
    type SliderChangeDetail,
    type SliderInputDetail,
} from './slider.js';

export type {
    SliderChangeDetail,
    SliderInputDetail,
    SliderMark,
    SliderRange,
} from './slider.js';

/**
 * React wrapper for `<hmi-slider>`.
 *
 * `onInput` is the callback while the thumb moves (v5's `onChange`) and
 * receives the event: read `event.detail.value`, a number, or with `range`
 * a `{ start, end }` object. `onChange` fires when the thumb is released.
 * `formatValue` is a `{value}` template string or a function. `marks` takes
 * numbers or `{ value, label }`.
 *
 * @example
 * <Slider label="Volume" value={vol} onInput={(e) => setVol(e.detail.value as number)} showValue formatValue={(v) => `${v}%`} />
 * <Slider range label="Price" max={200} valueStart={lo} valueEnd={hi} onInput={(e) => { const { start, end } = e.detail.value as SliderRange; setLo(start); setHi(end); }} />
 */
export const Slider = createComponent({
    tagName: 'hmi-slider',
    elementClass: HmiSlider,
    react: React,
    displayName: 'Slider',
    events: {
        onInput: 'hmi-input' as EventName<CustomEvent<SliderInputDetail>>,
        onChange: 'hmi-change' as EventName<CustomEvent<SliderChangeDetail>>,
    },
});
