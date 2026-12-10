import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiStepperItem, type StepperItemNavDetail } from './stepper-item.js';

export type {
    StepperItemNavDetail,
    StepperItemStatus,
} from './stepper-item.js';

/**
 * React wrapper for `<hmi-stepper-item>`, a step of `Stepper`.
 *
 * Its children are the step's title; a child with `slot="description"` is the
 * line under it. `value` is what the stepper's `current` matches. With
 * `href`, a step the user can choose is a link, and `onNav` receives its
 * `hmi-nav`, `{ value, href }`, which `Stepper`'s `onNav` also receives.
 *
 * @example
 * <StepperItem value="address" href="/checkout/address">Address</StepperItem>
 */
export const StepperItem = createComponent({
    tagName: 'hmi-stepper-item',
    elementClass: HmiStepperItem,
    react: React,
    displayName: 'StepperItem',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<StepperItemNavDetail>>,
    },
});
