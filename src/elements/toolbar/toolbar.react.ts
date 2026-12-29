import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiToolbar } from './toolbar.js';

export type { ToolbarOrientation } from './toolbar.js';

/**
 * React wrapper for `<hmi-toolbar>`.
 *
 * The tools are its children: `Button`s, `ToggleGroup`s, `Divider`s, and
 * `Tooltip`s or `Popover`s around a button. It fires no events of its own:
 * the tools fire theirs.
 *
 * @example
 * <Toolbar label="Formatting">
 *   <Button variant="ghost" asIcon label="Insert link">…</Button>
 * </Toolbar>
 */
export const Toolbar = createComponent({
    tagName: 'hmi-toolbar',
    elementClass: HmiToolbar,
    react: React,
    displayName: 'Toolbar',
});
