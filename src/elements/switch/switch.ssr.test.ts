// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './switch.js';
import { Switch } from './switch.react.js';

it('renders declarative shadow DOM with the input and label on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-switch
                label="Accept terms"
                hint="Read them first"
                checked
            ></hmi-switch>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="checkbox"');
    expect(out).toContain('role="switch"');
    expect(out).toContain('part="track"');
    expect(out).toContain('Accept terms');
    expect(out).toContain('Read them first');
});

it('writes the checked attribute only while checked, so an unchecked switch draws unchecked before it hydrates', async () => {
    const off = await collectResult(render(html`<hmi-switch></hmi-switch>`));
    const on = await collectResult(
        render(html`<hmi-switch checked></hmi-switch>`),
    );
    expect(off).toMatch(/<input(?![^>]*\bchecked)[^>]*>/);
    expect(on).toMatch(/<input[^>]*\schecked[\s/>]/);
    expect(`${off}${on}`).not.toContain('checked="');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Switch, { 'aria-label': 'Wi-Fi', name: 'wifi' }),
    );
    expect(out).toMatch(
        /^<hmi-switch[^>]*aria-label="Wi-Fi"[^>]*><\/hmi-switch>$/,
    );
});
