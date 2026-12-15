// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './menu-group.js';
import { MenuGroup } from './menu-group.react.js';

it('renders declarative shadow DOM with the group, its heading and its slot on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-menu-group label="Sort by"><hmi-menu-item>Name</hmi-menu-item></hmi-menu-group>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Sort by"');
    expect(out).toContain('part="label"');
    expect(out).toContain('<slot');
});

it('renders through the React wrapper on the server', () => {
    expect(() =>
        renderToString(createElement(MenuGroup, { label: 'Sort by' })),
    ).not.toThrow();
});
