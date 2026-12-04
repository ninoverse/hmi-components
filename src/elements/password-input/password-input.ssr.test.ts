// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './password-input.js';
import { PasswordInput } from './password-input.react.js';

it('renders declarative shadow DOM with a password field and the toggle on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-password-input
                name="password"
                label="Password"
                hint="Click the eye to reveal"
            ></hmi-password-input>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="password"');
    expect(out).toContain('spellcheck="false"');
    expect(out).toContain('part="toggle"');
    expect(out).toContain('aria-labelledby="toggle-label"');
    expect(out).toMatch(
        /id="toggle-label" hidden>(<!--[^>]*-->)?Show password/,
    );
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain('Password');
    expect(out).toContain('Click the eye to reveal');
});

it('renders a revealed field as text on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-password-input revealed></hmi-password-input>`),
    );
    expect(out).toContain('type="text"');
    expect(out).toContain('aria-pressed="true"');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(PasswordInput, { 'aria-label': 'PIN', name: 'pin' }),
    );
    expect(out).toMatch(
        /^<hmi-password-input[^>]*aria-label="PIN"[^>]*><\/hmi-password-input>$/,
    );
});
