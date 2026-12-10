import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiStepper,
    type StepperChangeDetail,
    type StepperItemNavDetail,
} from './stepper.js';

export type {
    StepperChangeDetail,
    StepperItemNavDetail,
    StepperItemStatus,
    StepperOrientation,
    StepperVariant,
} from './stepper.js';

/**
 * React wrapper for `<hmi-stepper>`.
 *
 * The steps are `StepperItem` children, and `current` is the active step's
 * `value`. The element owns `current`: choosing a step sets it, then
 * `onChange` receives the event, whose `detail` is `{ value }`. Keep your state
 * in step from it, or set `current` once for the initial step, as v5's
 * `defaultCurrent` did. To refuse a step, call `event.preventDefault()`:
 * setting the prop back changes nothing when your state did not change.
 * `onNav` receives the `hmi-nav` of a step with `href`, `{ value, href }`:
 * cancel it to route yourself, and set `current` from the route. `reached` is
 * the furthest step reached, `complete` marks every step done, `readonly`
 * stops any step from being chosen, `variant` sets how the indicators mark
 * the steps, `spacing` is a CSS length string, and `label` replaces
 * `aria-label`.
 *
 * @example
 * <Stepper current={step} onChange={(e) => setStep(e.detail.value)}>
 *   <StepperItem value="cart">Cart</StepperItem>
 *   <StepperItem value="pay">Payment</StepperItem>
 * </Stepper>
 */
export const Stepper = createComponent({
    tagName: 'hmi-stepper',
    elementClass: HmiStepper,
    react: React,
    displayName: 'Stepper',
    events: {
        onChange: 'hmi-change' as EventName<CustomEvent<StepperChangeDetail>>,
        onNav: 'hmi-nav' as EventName<CustomEvent<StepperItemNavDetail>>,
    },
});
