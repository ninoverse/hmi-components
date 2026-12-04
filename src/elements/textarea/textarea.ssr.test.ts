// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './textarea.js';
import { Textarea } from './textarea.react.js';

it('renders declarative shadow DOM with the label, field and hint on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-textarea
                name="bio"
                label="About you"
                hint="240 characters max"
                placeholder="Tell us a bit"
                rows="4"
            ></hmi-textarea>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base control"');
    expect(out).toContain('About you');
    expect(out).toContain('240 characters max');
    expect(out).toContain('placeholder="Tell us a bit"');
    expect(out).toContain('rows="4"');
});

it('renders the error as an alert and marks the field invalid', async () => {
    const out = await collectResult(
        render(html`<hmi-textarea error="Describe the issue"></hmi-textarea>`),
    );
    expect(out).toContain('role="alert"');
    expect(out).toContain('Describe the issue');
    expect(out).toContain('aria-invalid="true"');
});

it('renders the character count and its words on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-textarea counter maxlength="280" value="Ada"></hmi-textarea>`,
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
        createElement(Textarea, { 'aria-label': 'Comments', name: 'c' }),
    );
    expect(out).toMatch(
        /^<hmi-textarea[^>]*aria-label="Comments"[^>]*><\/hmi-textarea>$/,
    );
});
