import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type CheckboxGroupChangeDetail,
    HmiCheckboxGroup,
} from './checkbox-group.js';

export type {
    CheckboxGroupChangeDetail,
    CheckboxOption,
} from './checkbox-group.js';

/**
 * React wrapper for `<hmi-checkbox-group>`.
 *
 * `onChange` receives the event: read `event.detail.value`, the ticked
 * values. Set `value` from state to control it, and set it back in the handler
 * to veto a change. A rich option label is a child with `slot="label-<value>"`.
 *
 * @example
 * <CheckboxGroup name="notify" label="Notify me by" min={1} options={channels} value={picked} onChange={(e) => setPicked(e.detail.value)} />
 */
export const CheckboxGroup = createComponent({
    tagName: 'hmi-checkbox-group',
    elementClass: HmiCheckboxGroup,
    react: React,
    displayName: 'CheckboxGroup',
    events: {
        onChange: 'hmi-change' as EventName<
            CustomEvent<CheckboxGroupChangeDetail>
        >,
    },
});
