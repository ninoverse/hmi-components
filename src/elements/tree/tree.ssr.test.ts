// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../tree-item/tree-item.js';
import { TreeItem } from '../tree-item/tree-item.react.js';
import './tree.js';
import { Tree } from './tree.react.js';

it('renders declarative shadow DOM for the tree and its nodes on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-tree label="Files" selected="main"
                ><hmi-tree-item value="src" label="src" expanded
                    ><hmi-tree-item value="main" label="main.ts" badge="M"></hmi-tree-item
                ></hmi-tree-item
                ><hmi-tree-item value="docs" label="docs"
                    ><hmi-tree-item value="a" label="a.md"></hmi-tree-item
                ></hmi-tree-item
            ></hmi-tree>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="tree"');
    expect(out).toContain('aria-label="Files"');
    expect(out).toContain('role="treeitem"');
    expect(out).toContain('main.ts');
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain('<hmi-badge');
});

it('gives the tree no name of its own on the server', async () => {
    const out = await collectResult(render(html`<hmi-tree></hmi-tree>`));
    expect(out).toContain('role="tree"');
    expect(out).not.toContain('aria-label=');
});

it('renders its React wrapper on the server, its nodes in the HTML', () => {
    const out = renderToString(
        createElement(
            Tree,
            { label: 'Files' },
            createElement(TreeItem, { value: 'src', label: 'src' }),
        ),
    );
    expect(out).toContain('<hmi-tree');
    expect(out).toContain('<hmi-tree-item');
});
