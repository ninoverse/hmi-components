import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiToggleGroup,
    type ToggleGroupChangeDetail,
} from './toggle-group.js';

export type {
    ToggleGroupChangeDetail,
    ToggleGroupOrientation,
} from './toggle-group.js';

/**
 * React wrapper for `<hmi-toggle-group>`.
 *
 * `onChange` receives the event: read `event.detail.value`. Set `value` from
 * state to control it, and call `preventDefault()` in the handler to veto a
 * press. The toggles are `Button` children, each with a `value`.
 *
 * @example
 * <ToggleGroup label="Alignment" value={align} onChange={(e) => setAlign(e.detail.value)}>
 *   <Button variant="ghost" asIcon value="left" label="Align left">…</Button>
 * </ToggleGroup>
 */
export const ToggleGroup = createComponent({
    tagName: 'hmi-toggle-group',
    elementClass: HmiToggleGroup,
    react: React,
    displayName: 'ToggleGroup',
    events: {
        onChange: 'hmi-change' as EventName<
            CustomEvent<ToggleGroupChangeDetail>
        >,
    },
});
