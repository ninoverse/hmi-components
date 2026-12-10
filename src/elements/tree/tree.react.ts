import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    HmiTree,
    type TreeExpandedChangeDetail,
    type TreeSelectDetail,
} from './tree.js';

export type {
    TreeExpandedChangeDetail,
    TreeNavDetail,
    TreeSelectDetail,
} from './tree.js';

/**
 * React wrapper for `<hmi-tree>`.
 *
 * Its children are `TreeItem` nodes, nested to any depth, and `selected` is
 * the selected node's `value`. The element owns the selection and each node's
 * `expanded`: `onSelect` and `onExpandedChange` receive the event, whose
 * `detail` is `{ value }` or `{ value, expanded }`, after the element has
 * updated them. To veto a change, call `event.preventDefault()`: setting the
 * prop back changes nothing when your state did not change.
 *
 * @example
 * <Tree label="Files" selected={selected} onSelect={(e) => setSelected(e.detail.value)}>
 *   <TreeItem value="src" label="src" expanded>
 *     <TreeItem value="main" label="main.ts" />
 *   </TreeItem>
 * </Tree>
 */
export const Tree = createComponent({
    tagName: 'hmi-tree',
    elementClass: HmiTree,
    react: React,
    displayName: 'Tree',
    events: {
        onSelect: 'hmi-select' as EventName<CustomEvent<TreeSelectDetail>>,
        onExpandedChange: 'hmi-expanded-change' as EventName<
            CustomEvent<TreeExpandedChangeDetail>
        >,
    },
});
