// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './input.js';
import { Input } from './input.react.js';

it('renders declarative shadow DOM with the label, field and hint on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-input
                name="email"
                label="Email"
                hint="We never share it"
                placeholder="you@studio.co"
                required
            ></hmi-input>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('part="control"');
    expect(out).toContain('Email');
    expect(out).toContain('We never share it');
    expect(out).toContain('placeholder="you@studio.co"');
});

it('renders the error as an alert and marks the field invalid', async () => {
    const out = await collectResult(
        render(html`<hmi-input error="Not an email"></hmi-input>`),
    );
    expect(out).toContain('role="alert"');
    expect(out).toContain('Not an email');
    expect(out).toContain('aria-invalid="true"');
});

it('renders the character count and its words on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-input counter maxlength="280" value="Ada"></hmi-input>`,
        ),
    );
    expect(out).toContain('part="counter"');
    expect(out).toMatch(/3<!--[^>]*--> \/ <!--[^>]*-->280/);
    expect(out).toContain('277 of 280 characters left');
    expect(out).toContain('role="status"');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Input, { 'aria-label': 'Search', name: 'q' }),
    );
    expect(out).toMatch(
        /^<hmi-input[^>]*aria-label="Search"[^>]*><\/hmi-input>$/,
    );
});
