import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiTab, type TabNavDetail } from './tab.js';

export type { TabNavDetail, TabsVariant } from './tab.js';

/**
 * React wrapper for `<hmi-tab>`, a tab of `Tabs`.
 *
 * Its children are the tab's label; a child with `slot="icon"` goes before
 * it, and `badge` is the text of a trailing badge. `value` is what the tabs'
 * `value` matches, and the `value` of the `TabPanel` it controls. With `href`
 * the tab is a link, and `onNav` receives its `hmi-nav`, `{ value, href }`.
 *
 * @example
 * <Tab value="inbox" badge="12">Inbox</Tab>
 */
export const Tab = createComponent({
    tagName: 'hmi-tab',
    elementClass: HmiTab,
    react: React,
    displayName: 'Tab',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<TabNavDetail>>,
    },
});
