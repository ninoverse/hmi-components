import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiMenu, type MenuActionDetail } from './menu.js';

export type { MenuActionDetail, MenuFocusTarget } from './menu.js';

/**
 * React wrapper for `<hmi-menu>`.
 *
 * Its children are `MenuItem`, `MenuGroup` and `MenuSeparator`, from their own
 * `react/menu-item`, `react/menu-group` and `react/menu-separator` subpaths. The
 * menu paints no surface: put it in a `Popover` or a `ContextMenu`, which close
 * when an item is chosen. `label` names the menu; it is one Tab stop, and the
 * arrow keys and typed letters move between its items. `onAction` receives the
 * chosen item's `value`.
 *
 * @example
 * <Menu label="Actions" onAction={(e) => run(e.detail.value)}><MenuItem value="edit">Edit</MenuItem><MenuSeparator /><MenuItem value="delete" danger>Delete</MenuItem></Menu>
 */
export const Menu = createComponent({
    tagName: 'hmi-menu',
    elementClass: HmiMenu,
    react: React,
    displayName: 'Menu',
    events: {
        onAction: 'hmi-action' as EventName<CustomEvent<MenuActionDetail>>,
    },
});
