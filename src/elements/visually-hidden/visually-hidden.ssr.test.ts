// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './visually-hidden.js';
import { VisuallyHidden } from './visually-hidden.react.js';

it('renders declarative shadow DOM on the server and keeps the text', async () => {
    const out = await collectResult(
        render(html`<hmi-visually-hidden>Search</hmi-visually-hidden>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('<slot>');
    expect(out).toContain('Search');
});

/* @lit/react renders the bare tag on the server: base.css hides it until the
   element is defined. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(createElement(VisuallyHidden, null, 'Search'));
    expect(out).toContain('<hmi-visually-hidden');
    expect(out).toContain('Search');
});
