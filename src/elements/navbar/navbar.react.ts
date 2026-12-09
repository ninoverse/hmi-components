import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiNavbar, type NavbarItemNavDetail } from './navbar.js';

export type { NavbarItemNavDetail } from './navbar.js';

/**
 * React wrapper for `<hmi-navbar>`.
 *
 * Its children are `NavbarItem` links, or a router's own `<a>` elements, and
 * `current` is the current item's `value`. It is controlled, as the v5 navbar
 * was: `onNav` receives each item's `hmi-nav`, whose `detail` is
 * `{ value, href }`; set `current` from it, and call `event.preventDefault()` to
 * handle the navigation yourself with a router. `brand` is text, with a child
 * `slot="logo"` before it, `brand-href` a home link, and `monogram` a square
 * with its first character; a child with `slot="brand"` replaces all of it.
 * Children with `slot="actions"` sit after the links. In the Next.js App
 * Router, import it from a `'use client'` file.
 *
 * @example
 * <Navbar brand="Ninoverse" current={tab} onNav={(e) => setTab(e.detail.value)}>
 *   <NavbarItem value="home" href="/">Home</NavbarItem>
 * </Navbar>
 */
export const Navbar = createComponent({
    tagName: 'hmi-navbar',
    elementClass: HmiNavbar,
    react: React,
    displayName: 'Navbar',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<NavbarItemNavDetail>>,
    },
});
