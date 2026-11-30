// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './text.js';
import { Text } from './text.react.js';

it('renders declarative shadow DOM on the server and keeps the text', async () => {
    const out = await collectResult(
        render(html`<hmi-text size="small" tone="muted">Copy</hmi-text>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('<slot>');
    expect(out).toContain('size="small"');
    expect(out).toContain('tone="muted"');
    expect(out).toContain('Copy');
});

/* Size, weight and tone are unset by default, so the server writes none of
   them on a plain text. */
it('writes no size, weight or tone for a plain text', async () => {
    const out = await collectResult(render(html`<hmi-text>Copy</hmi-text>`));
    expect(out).not.toMatch(/<hmi-text[^>]*\s(size|weight|tone)=/);
});

/* @lit/react renders the bare tag on the server: its properties reach the
   element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Text, { size: 'small', tone: 'muted' }, 'Copy'),
    );
    expect(out).toContain('<hmi-text');
    expect(out).toContain('Copy');
});
