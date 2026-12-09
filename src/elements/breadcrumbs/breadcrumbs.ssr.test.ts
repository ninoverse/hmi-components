// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BreadcrumbItem } from '../breadcrumb-item/breadcrumb-item.react.js';
import './breadcrumbs.js';
import { Breadcrumbs } from './breadcrumbs.react.js';

it('renders declarative shadow DOM with the trail on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-breadcrumbs separator="chevron"
                ><hmi-breadcrumb-item href="/">Home</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Settings</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('aria-label="Breadcrumb"');
    expect(out).toContain('role="list"');
    expect(out).toContain('href="/"');
    expect(out).toContain('Settings');
});

it('renders its React wrapper on the server with the crumbs’ text', () => {
    const out = renderToString(
        createElement(
            Breadcrumbs,
            null,
            createElement(BreadcrumbItem, { href: '/' }, 'Home'),
            createElement(BreadcrumbItem, null, 'Settings'),
        ),
    );
    expect(out).toContain('<hmi-breadcrumbs');
    expect(out).toContain('Home');
    expect(out).toContain('Settings');
});
