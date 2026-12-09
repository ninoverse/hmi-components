import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiNavbarItem, type NavbarItemNavDetail } from './navbar-item.js';

export type { NavbarItemNavDetail } from './navbar-item.js';

/**
 * React wrapper for `<hmi-navbar-item>`, a link of `Navbar`.
 *
 * Its children are the link's text; a child with `slot="icon"` sits before
 * it, one with `slot="end"`, such as a `Badge`, after it. With `href` it is a
 * link, without one a button. `onNav` receives its `hmi-nav`,
 * `{ value, href }`, which `Navbar`'s `onNav` also receives.
 *
 * @example
 * <NavbarItem value="reports" href="/reports">Reports</NavbarItem>
 */
export const NavbarItem = createComponent({
    tagName: 'hmi-navbar-item',
    elementClass: HmiNavbarItem,
    react: React,
    displayName: 'NavbarItem',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<NavbarItemNavDetail>>,
    },
});
