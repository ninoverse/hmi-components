import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type BreadcrumbItemNavDetail,
    HmiBreadcrumbItem,
} from './breadcrumb-item.js';

export type { BreadcrumbItemNavDetail } from './breadcrumb-item.js';

/**
 * React wrapper for `<hmi-breadcrumb-item>`, a crumb of `Breadcrumbs`.
 *
 * Its children are the crumb's text; a child with `slot="icon"` sits before
 * it. With `href` it is a link, without one a button. `onNav` receives its
 * `hmi-nav`, `{ value, href }`, which `Breadcrumbs`' `onNav` also receives.
 *
 * @example
 * <BreadcrumbItem href="/library">Library</BreadcrumbItem>
 */
export const BreadcrumbItem = createComponent({
    tagName: 'hmi-breadcrumb-item',
    elementClass: HmiBreadcrumbItem,
    react: React,
    displayName: 'BreadcrumbItem',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<BreadcrumbItemNavDetail>>,
    },
});
