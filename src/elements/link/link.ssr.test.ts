// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './link.js';
import { Link } from './link.react.js';

it('renders declarative shadow DOM with the anchor on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-link href="/docs" target="_blank" current="page"
                >Read the docs</hmi-link
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('href="/docs"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('aria-current="page"');
    expect(out).not.toContain('rel=');
    expect(out).toContain('Read the docs');
});

/* The underline and the tone select on the host's attributes, so the server
   writes them for properties too. */
it('reflects the properties it is styled by on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-link .href=${'/docs'} .underline=${'none'} .tone=${'muted'}
                >Docs</hmi-link
            >`,
        ),
    );
    expect(out).toMatch(/<hmi-link[^>]*\sunderline="none"/);
    expect(out).toMatch(/<hmi-link[^>]*\stone="muted"/);
    expect(out).toContain('href="/docs"');
});

/* @lit/react renders the bare tag on the server: its properties, href
   included, reach the element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(createElement(Link, { href: '/docs' }, 'Docs'));
    expect(out).toMatch(/^<hmi-link[^>]*>Docs<\/hmi-link>$/);
});
