import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiSidebarGroup } from './sidebar-group.js';

/**
 * React wrapper for `<hmi-sidebar-group>`, a titled group of `SidebarItem`s
 * in a `Sidebar`.
 *
 * `label` is its heading; a child with `slot="label"` replaces it with rich
 * content.
 *
 * @example
 * <SidebarGroup label="Mail">
 *   <SidebarItem value="inbox" href="/inbox">Inbox</SidebarItem>
 * </SidebarGroup>
 */
export const SidebarGroup = createComponent({
    tagName: 'hmi-sidebar-group',
    elementClass: HmiSidebarGroup,
    react: React,
    displayName: 'SidebarGroup',
});
