// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './sidebar-item.js';
import { SidebarItem } from './sidebar-item.react.js';

it('renders declarative shadow DOM with a link on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-sidebar-item href="/inbox">Inbox</hmi-sidebar-item>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="link"');
    expect(out).toContain('href="/inbox"');
    expect(out).toContain('Inbox');
});

it('renders its React wrapper on the server, its text in the HTML', () => {
    const out = renderToString(
        createElement(SidebarItem, { href: '/' }, 'Home'),
    );
    expect(out).toContain('<hmi-sidebar-item');
    expect(out).toContain('Home');
});
