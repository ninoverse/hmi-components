// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './button.js';
import { Button } from './button.react.js';

it('renders declarative shadow DOM on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-button variant="danger" label="Delete"
                >Remove</hmi-button
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('aria-label="Delete"');
    expect(out).toContain('Remove');
});

/* Host ARIA reaches the inner button in the server render too, so the
   button is named and marked before it hydrates. */
it('renders host ARIA on the inner button on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-button as-icon aria-label="Close" aria-pressed="true"
                >x</hmi-button
            >`,
        ),
    );
    expect(out).toMatch(/<button[^>]*aria-label="Close"/);
    expect(out).toMatch(/<button[^>]*aria-pressed="true"/);
    expect(out).not.toMatch(/<button[^>]*aria-expanded/);
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(
            Button,
            { variant: 'danger', 'aria-label': 'Delete' },
            'Remove',
        ),
    );
    expect(out).toMatch(
        /^<hmi-button[^>]*aria-label="Delete"[^>]*>Remove<\/hmi-button>$/,
    );
});
