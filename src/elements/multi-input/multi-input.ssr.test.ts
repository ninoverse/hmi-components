// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './multi-input.js';
import { MultiInput } from './multi-input.react.js';

it('renders declarative shadow DOM with the field over its cells on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-multi-input
                label="Code"
                length="4"
                group-size="2"
                hint="Four digits"
                value="12"
            ></hmi-multi-input>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="control"');
    expect(out).toContain('value="12"');
    expect(out.match(/part="cell"/g)).toHaveLength(4);
    expect(out).toContain('part="separator"');
    expect(out).toContain('Code');
    expect(out).toContain('Four digits');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(MultiInput, { 'aria-label': 'Code', name: 'code' }),
    );
    expect(out).toMatch(
        /^<hmi-multi-input[^>]*aria-label="Code"[^>]*><\/hmi-multi-input>$/,
    );
});
