// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './tree-item.js';
import { TreeItem } from './tree-item.react.js';

it('renders declarative shadow DOM with its row, label and badge on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-tree-item value="main" label="main.ts" badge="M"></hmi-tree-item>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="treeitem"');
    expect(out).toContain('main.ts');
    expect(out).toContain('<hmi-badge');
    expect(out).toContain('role="group"');
});

it('renders a link on the server when it has an href', async () => {
    const out = await collectResult(
        render(
            html`<hmi-tree-item label="Guide" href="/guide"></hmi-tree-item>`,
        ),
    );
    expect(out).toContain('href="/guide"');
    expect(out).toContain('role="treeitem"');
});

it('renders its React wrapper on the server', () => {
    const out = renderToString(
        createElement(TreeItem, { value: 'src', label: 'src' }),
    );
    expect(out).toContain('<hmi-tree-item');
});
