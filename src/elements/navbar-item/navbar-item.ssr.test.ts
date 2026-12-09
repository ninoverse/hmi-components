// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './navbar-item.js';
import { NavbarItem } from './navbar-item.react.js';

it('renders declarative shadow DOM with a link on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-navbar-item href="/reports">Reports</hmi-navbar-item>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="link"');
    expect(out).toContain('href="/reports"');
    expect(out).toContain('Reports');
});

it('renders its React wrapper on the server, its text in the HTML', () => {
    const out = renderToString(
        createElement(NavbarItem, { href: '/' }, 'Home'),
    );
    expect(out).toContain('<hmi-navbar-item');
    expect(out).toContain('Home');
});
