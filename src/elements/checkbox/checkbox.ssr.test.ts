// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './checkbox.js';
import { Checkbox } from './checkbox.react.js';

it('renders declarative shadow DOM with the input and label on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-checkbox
                label="Accept terms"
                hint="Read them first"
                checked
            ></hmi-checkbox>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="checkbox"');
    expect(out).toContain('part="box"');
    expect(out).toContain('Accept terms');
    expect(out).toContain('Read them first');
});

it('writes the checked attribute only while checked, so an unchecked checkbox draws unchecked before it hydrates', async () => {
    const off = await collectResult(
        render(html`<hmi-checkbox></hmi-checkbox>`),
    );
    const on = await collectResult(
        render(html`<hmi-checkbox checked></hmi-checkbox>`),
    );
    expect(off).toMatch(/<input(?![^>]*\bchecked)[^>]*>/);
    expect(on).toMatch(/<input[^>]*\schecked[\s/>]/);
    expect(`${off}${on}`).not.toContain('checked="');
});

it('draws a mixed box from the host attribute on the server, and marks a required label', async () => {
    const out = await collectResult(
        render(
            html`<hmi-checkbox label="Select all" indeterminate required></hmi-checkbox>`,
        ),
    );
    expect(out).toMatch(/<hmi-checkbox[^>]*\sindeterminate[\s>]/);
    expect(out).toContain('class="dash"');
    expect(out).toContain('<span class="required" aria-hidden="true">*</span>');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Checkbox, { 'aria-label': 'Select row', name: 'rows' }),
    );
    expect(out).toMatch(
        /^<hmi-checkbox[^>]*aria-label="Select row"[^>]*><\/hmi-checkbox>$/,
    );
});
