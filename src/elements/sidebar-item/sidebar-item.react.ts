import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiSidebarItem, type SidebarItemNavDetail } from './sidebar-item.js';

export type { SidebarItemNavDetail } from './sidebar-item.js';

/**
 * React wrapper for `<hmi-sidebar-item>`, a link of `Sidebar`.
 *
 * Its children are the link's text; a child with `slot="icon"` sits before
 * it, one with `slot="end"`, such as a `Badge`, at the end of the row. With
 * `href` it is a link, without one a button. `onNav` receives its `hmi-nav`,
 * `{ value, href }`, which `Sidebar`'s `onNav` also receives.
 *
 * @example
 * <SidebarItem value="inbox" href="/inbox">Inbox</SidebarItem>
 */
export const SidebarItem = createComponent({
    tagName: 'hmi-sidebar-item',
    elementClass: HmiSidebarItem,
    react: React,
    displayName: 'SidebarItem',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<SidebarItemNavDetail>>,
    },
});
