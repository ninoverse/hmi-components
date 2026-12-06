// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './number-input.js';
import { NumberInput } from './number-input.react.js';

it('renders declarative shadow DOM with the label, field and steppers on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-number-input
                name="qty"
                label="Quantity"
                hint="Between 1 and 99"
                min="1"
                max="99"
                value="3"
            ></hmi-number-input>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="control"');
    expect(out).toContain('role="spinbutton"');
    expect(out).toContain('value="3"');
    expect(out).toContain('part="increase"');
    expect(out).toContain('part="decrease"');
    expect(out).toContain('Quantity');
    expect(out).toContain('Between 1 and 99');
    expect(out).toContain('min="1"');
    expect(out).toContain('max="99"');
});

it('renders the error as an alert and marks the field invalid', async () => {
    const out = await collectResult(
        render(html`<hmi-number-input error="Too many"></hmi-number-input>`),
    );
    expect(out).toContain('role="alert"');
    expect(out).toContain('Too many');
    expect(out).toContain('aria-invalid="true"');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(NumberInput, { 'aria-label': 'Quantity', name: 'qty' }),
    );
    expect(out).toMatch(
        /^<hmi-number-input[^>]*aria-label="Quantity"[^>]*><\/hmi-number-input>$/,
    );
});

it('renders the chevron steppers on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-number-input steppers="chevrons" value="3"></hmi-number-input>`,
        ),
    );
    expect(out).toContain('class="steppers"');
    expect(out).toContain('part="increase"');
});
