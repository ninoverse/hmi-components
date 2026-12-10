import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiTabPanel } from './tab-panel.js';

/**
 * React wrapper for `<hmi-tab-panel>`, a panel of `Tabs`.
 *
 * Give it `slot="panel"` and the `value` of its `Tab`: `Tabs` shows it while
 * that tab is chosen.
 *
 * @example
 * <TabPanel slot="panel" value="inbox">…</TabPanel>
 */
export const TabPanel = createComponent({
    tagName: 'hmi-tab-panel',
    elementClass: HmiTabPanel,
    react: React,
    displayName: 'TabPanel',
});
