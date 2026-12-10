import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiSidebar, type SidebarItemNavDetail } from './sidebar.js';

export type { SidebarItemNavDetail, SidebarVariant } from './sidebar.js';

/**
 * React wrapper for `<hmi-sidebar>`.
 *
 * Its children are `SidebarGroup`s of `SidebarItem`s, or `SidebarItem`s
 * straight in it, or a router's own links, so they are in the server HTML.
 * `current` is the current item's `value`. It is controlled: `onNav` receives
 * an item's `hmi-nav`, whose `detail` is `{ value, href }`; set `current`
 * from it, and call `event.preventDefault()` to handle the navigation
 * yourself with a router. In the Next.js App Router, pass `onNav` from a
 * `'use client'` file.
 *
 * @example
 * <Sidebar current={page} onNav={(e) => setPage(e.detail.value)}>
 *   <SidebarGroup label="Mail">
 *     <SidebarItem value="inbox" href="/inbox">Inbox</SidebarItem>
 *   </SidebarGroup>
 * </Sidebar>
 */
export const Sidebar = createComponent({
    tagName: 'hmi-sidebar',
    elementClass: HmiSidebar,
    react: React,
    displayName: 'Sidebar',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<SidebarItemNavDetail>>,
    },
});
