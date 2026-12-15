import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiMenuItem, type MenuItemChangeDetail } from './menu-item.js';

export type { MenuItemChangeDetail, MenuItemType } from './menu-item.js';

/* Click is a native, composed event: `onClick` needs no entry. */

/**
 * React wrapper for `<hmi-menu-item>`.
 *
 * `icon` is now a child with `slot="icon"`, and `shortcut` is a string (or a
 * child with `slot="shortcut"`). New: `value`, which the menu's `onAction`
 * carries; `type="checkbox"` or `"radio"` with `checked`, which paint a check
 * mark or a dot, and `onChange` when the user checks or unchecks one; `label`, the
 * row's name when its content isn't one; and `href` with `target`, which make
 * the row a link. `onClick` and `disabled` work as on a button, and
 * `aria-label` and the other `aria-*` props reach the row; `type="submit"`,
 * `name` and `form` don't exist.
 *
 * @example
 * <MenuItem value="save" shortcut="⌘S">Save</MenuItem>
 * <MenuItem type="checkbox" checked={grid} onChange={(e) => setGrid(e.detail.checked)}>Show grid</MenuItem>
 */
export const MenuItem = createComponent({
    tagName: 'hmi-menu-item',
    elementClass: HmiMenuItem,
    react: React,
    displayName: 'MenuItem',
    events: {
        onChange: 'hmi-change' as EventName<CustomEvent<MenuItemChangeDetail>>,
    },
});
