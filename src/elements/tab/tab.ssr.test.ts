// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './tab.js';
import { Tab } from './tab.react.js';

it('renders declarative shadow DOM with its label and badge on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-tab value="inbox" badge="12">Inbox</hmi-tab>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="control"');
    expect(out).toContain('role="tab"');
    expect(out).toContain('<hmi-badge');
    expect(out).toContain('12');
    expect(out).toContain('Inbox');
});

it('renders a link on the server when it has an href', async () => {
    const out = await collectResult(
        render(html`<hmi-tab href="/inbox">Inbox</hmi-tab>`),
    );
    expect(out).toContain('href="/inbox"');
    expect(out).not.toContain('role="tab"');
});

it('renders its React wrapper on the server, its text in the HTML', () => {
    const out = renderToString(createElement(Tab, { value: 'inbox' }, 'Inbox'));
    expect(out).toContain('<hmi-tab');
    expect(out).toContain('Inbox');
});
