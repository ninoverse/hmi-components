import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiTreeItem, type TreeNavDetail } from './tree-item.js';

export type { TreeNavDetail } from './tree-item.js';

/**
 * React wrapper for `<hmi-tree-item>`, a node of `Tree`.
 *
 * `label` is its text, and its children are its child nodes, more
 * `TreeItem`s; a child with `slot="icon"` goes before the label, and one with
 * `slot="end"` after it. With `href` the node is a link, and `onNav` receives
 * its `hmi-nav`, `{ value, href }`.
 *
 * @example
 * <TreeItem value="src" label="src" expanded>
 *   <TreeItem value="main" label="main.ts" badge="M" />
 * </TreeItem>
 */
export const TreeItem = createComponent({
    tagName: 'hmi-tree-item',
    elementClass: HmiTreeItem,
    react: React,
    displayName: 'TreeItem',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<TreeNavDetail>>,
    },
});
