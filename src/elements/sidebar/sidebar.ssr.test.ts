// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SidebarGroup } from '../sidebar-group/sidebar-group.react.js';
import { SidebarItem } from '../sidebar-item/sidebar-item.react.js';
import './sidebar.js';
import { Sidebar } from './sidebar.react.js';

it('renders declarative shadow DOM with its groups and links on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-sidebar current="inbox"
                ><hmi-sidebar-group label="Mail"
                    ><hmi-sidebar-item href="/inbox" value="inbox">Inbox</hmi-sidebar-item
                    ><hmi-sidebar-item href="/sent" value="sent">Sent</hmi-sidebar-item></hmi-sidebar-group
                ></hmi-sidebar
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('<nav');
    expect(out).toContain('aria-label="Sidebar"');
    expect(out).toContain('role="list"');
    expect(out).toContain('aria-label="Mail"');
    expect(out).toContain('href="/inbox"');
    expect(out).toContain('Sent');
});

it('renders its React wrappers on the server, the link text in the HTML', () => {
    const out = renderToString(
        createElement(
            Sidebar,
            { current: 'inbox' },
            createElement(
                SidebarGroup,
                { label: 'Mail' },
                createElement(
                    SidebarItem,
                    { value: 'inbox', href: '/inbox' },
                    'Inbox',
                ),
            ),
        ),
    );
    expect(out).toContain('<hmi-sidebar');
    expect(out).toContain('<hmi-sidebar-group');
    expect(out).toContain('<hmi-sidebar-item');
    expect(out).toContain('Inbox');
});
