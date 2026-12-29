import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiSlider,
    type SliderChangeDetail,
    type SliderInputDetail,
    type SliderRangeDetail,
} from './slider.js';

export type {
    SliderChangeDetail,
    SliderInputDetail,
    SliderMark,
    SliderRangeDetail,
} from './slider.js';

/**
 * React wrapper for `<hmi-slider>`.
 *
 * `onInput` is the callback while the thumb moves (v5's `onChange`) and
 * receives the event: read `event.detail.value`. `onChange` fires when the
 * thumb is released. `formatValue` is a `{value}` template string or a
 * function. `marks` takes numbers or `{ value, label }`. For two thumbs, use
 * `RangeSlider`.
 *
 * @example
 * <Slider label="Volume" value={vol} onInput={(e) => setVol(e.detail.value)} showValue formatValue={(v) => `${v}%`} />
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

const Range = createComponent({
    tagName: 'hmi-slider',
    elementClass: HmiSlider,
    react: React,
    displayName: 'RangeSlider',
    events: {
        onInput: 'hmi-input' as EventName<CustomEvent<SliderRangeDetail>>,
        onChange: 'hmi-change' as EventName<CustomEvent<SliderRangeDetail>>,
    },
});

/** Props of `RangeSlider`: those of `<hmi-slider>`, which it renders with `range` set. */
export type RangeSliderProps = Omit<
    React.ComponentProps<typeof Range>,
    'range'
>;

/**
 * React wrapper for `<hmi-slider range>`, the slider with two thumbs.
 *
 * `onInput` and `onChange` receive the event with both values: read
 * `event.detail.start` and `event.detail.end`. `valueStart` and `valueEnd`
 * hold the span; the form gets `<name>-start` and `<name>-end`.
 *
 * @example
 * <RangeSlider label="Price" max={200} valueStart={lo} valueEnd={hi} onInput={(e) => { setLo(e.detail.start); setHi(e.detail.end); }} />
 */
export function RangeSlider(props: RangeSliderProps) {
    return React.createElement(Range, { ...props, range: true });
}
