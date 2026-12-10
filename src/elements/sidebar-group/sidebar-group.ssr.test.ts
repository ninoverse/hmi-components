// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './sidebar-group.js';
import { SidebarGroup } from './sidebar-group.react.js';

it('renders declarative shadow DOM with its heading and a named list on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-sidebar-group label="Mail"></hmi-sidebar-group>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="label"');
    expect(out).toContain('Mail');
    expect(out).toContain('role="list"');
    expect(out).toContain('aria-label="Mail"');
});

it('renders its React wrapper on the server', () => {
    const out = renderToString(createElement(SidebarGroup, { label: 'Mail' }));
    expect(out).toContain('<hmi-sidebar-group');
});
