// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './menu-item.js';
import { MenuItem } from './menu-item.react.js';

it('renders declarative shadow DOM with the button, its slots and the shortcut on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-menu-item danger shortcut="⌫">Delete</hmi-menu-item>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('role="menuitem"');
    expect(out).toMatch(/<slot\s+name="icon"/);
    expect(out).toMatch(/<slot\s+name="shortcut"/);
    expect(out).toContain('⌫');
    expect(out).toContain('Delete');
});

it('renders a disabled item as an aria-disabled button that keeps its focus', async () => {
    const out = await collectResult(
        render(html`<hmi-menu-item disabled>Save</hmi-menu-item>`),
    );
    expect(out).toMatch(/<button[^>]*\saria-disabled="true"/);
    expect(out).not.toMatch(/<button[^>]*\sdisabled/);
});

it('renders a checked checkbox item with its mark, and a link row as an anchor', async () => {
    const out = await collectResult(
        render(
            html`<hmi-menu-item type="checkbox" checked>Grid</hmi-menu-item
                ><hmi-menu-item href="/docs" target="_blank">Docs</hmi-menu-item>`,
        ),
    );
    expect(out).toMatch(/<button[^>]*\srole="menuitemcheckbox"/);
    expect(out).toMatch(/<button[^>]*\saria-checked="true"/);
    expect(out).toMatch(/part="check"[^>]*>(<!--[^>]*-->)*<svg/);
    expect(out).toMatch(/<a[^>]*\srole="menuitem"/);
    expect(out).toMatch(/<a[^>]*\shref="\/docs"/);
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(
            MenuItem,
            { shortcut: '⌘S', type: 'checkbox', checked: true },
            'Save',
        ),
    );
    expect(out).toMatch(/^<hmi-menu-item[^>]*>Save<\/hmi-menu-item>$/);
});
