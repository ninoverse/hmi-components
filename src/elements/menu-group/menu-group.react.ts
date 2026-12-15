import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiMenuGroup } from './menu-group.js';

/**
 * React wrapper for `<hmi-menu-group>`. New in the Lit elements: v5's `Menu`
 * had no groups.
 *
 * @example
 * <MenuGroup label="Sort by">
 *   <MenuItem type="radio" checked>Name</MenuItem>
 *   <MenuItem type="radio">Date modified</MenuItem>
 * </MenuGroup>
 */
export const MenuGroup = createComponent({
    tagName: 'hmi-menu-group',
    elementClass: HmiMenuGroup,
    react: React,
    displayName: 'MenuGroup',
});
