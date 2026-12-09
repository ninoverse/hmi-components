import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { type BreadcrumbItemNavDetail, HmiBreadcrumbs } from './breadcrumbs.js';

export type { BreadcrumbItemNavDetail } from './breadcrumbs.js';

/**
 * React wrapper for `<hmi-breadcrumbs>`.
 *
 * The crumbs are `BreadcrumbItem` children. `onNav` receives the `hmi-nav` of
 * any crumb, whose `detail` is `{ value, href }`: call `event.preventDefault()`
 * to keep the browser from following `href`. `separator` is text or
 * `'chevron'`, `maxItems` collapses a long trail, and `label` is the landmark's
 * name.
 *
 * @example
 * <Breadcrumbs onNav={(e) => { e.preventDefault(); router.push(e.detail.href); }}>
 *   <BreadcrumbItem href="/">Home</BreadcrumbItem>
 *   <BreadcrumbItem>Settings</BreadcrumbItem>
 * </Breadcrumbs>
 */
export const Breadcrumbs = createComponent({
    tagName: 'hmi-breadcrumbs',
    elementClass: HmiBreadcrumbs,
    react: React,
    displayName: 'Breadcrumbs',
    events: {
        onNav: 'hmi-nav' as EventName<CustomEvent<BreadcrumbItemNavDetail>>,
    },
});
