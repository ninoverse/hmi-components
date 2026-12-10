import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import type { TabNavDetail } from '../tab/tab.js';
import { HmiTabs, type TabsChangeDetail } from './tabs.js';

export type {
    TabNavDetail,
    TabsChangeDetail,
    TabsOrientation,
    TabsVariant,
} from './tabs.js';

/**
 * React wrapper for `<hmi-tabs>`.
 *
 * Its children are `Tab` tabs and, with `slot="panel"`, a `TabPanel` for each,
 * matched by `value`: the tabs show the chosen tab's panel. `value` is the
 * chosen tab's `value`. The element owns it: a click sets it, then `onChange`
 * receives the event, whose `detail` is `{ value }`. Keep your state in step
 * from it, or set `value` once for the first tab and let the element keep it,
 * as v5's `defaultValue` did. To refuse a tab, call `event.preventDefault()`:
 * setting the prop back changes nothing when your state did not change. Tabs
 * with `href` are links: `onNav` receives their `hmi-nav`, and you set `value`
 * from the route.
 *
 * @example
 * <Tabs label="Folders" value={tab} onChange={(e) => setTab(e.detail.value)}>
 *   <Tab value="inbox" badge="12">Inbox</Tab>
 *   <Tab value="sent">Sent</Tab>
 *   <TabPanel slot="panel" value="inbox">…</TabPanel>
 *   <TabPanel slot="panel" value="sent">…</TabPanel>
 * </Tabs>
 */
export const Tabs = createComponent({
    tagName: 'hmi-tabs',
    elementClass: HmiTabs,
    react: React,
    displayName: 'Tabs',
    events: {
        onChange: 'hmi-change' as EventName<CustomEvent<TabsChangeDetail>>,
        onNav: 'hmi-nav' as EventName<CustomEvent<TabNavDetail>>,
    },
});
