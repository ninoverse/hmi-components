// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './breadcrumb-item.js';
import { BreadcrumbItem } from './breadcrumb-item.react.js';

it('renders declarative shadow DOM with a link on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-breadcrumb-item href="/library">Library</hmi-breadcrumb-item>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('href="/library"');
    expect(out).toContain('Library');
});

it('renders its React wrapper on the server, its text in the HTML', () => {
    const out = renderToString(
        createElement(BreadcrumbItem, { href: '/' }, 'Home'),
    );
    expect(out).toContain('<hmi-breadcrumb-item');
    expect(out).toContain('Home');
});
