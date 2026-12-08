// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './value-scale-selector.js';
import { ValueScaleSelector } from './value-scale-selector.react.js';

it('renders declarative shadow DOM with a radio group of icons on the server, the value checked', async () => {
    const out = await collectResult(
        render(
            html`<hmi-value-scale-selector
                label="Rating"
                hint="Rate it"
                value="3"
                max="5"
            ></hmi-value-scale-selector>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="radiogroup"');
    expect(out).toContain('aria-labelledby="label"');
    expect(out).toContain('aria-describedby="hint"');
    expect(out).toContain('Rating');
    expect(out).toContain('Rate it');
    const inputs = [...out.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
    expect(inputs).toHaveLength(5);
    expect(inputs.filter((i) => /\schecked[\s/>]/.test(i))).toEqual([
        expect.stringContaining('value="3"'),
    ]);
    expect(inputs[0]).toContain('aria-label="1 out of 5"');
});

it('renders a readonly selector as an image named by its label and value on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-value-scale-selector
                label="Average"
                value="4.3"
                readonly
            ></hmi-value-scale-selector>`,
        ),
    );
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-labelledby="label value-text"');
    expect(out).toContain('4.3 out of 5');
    expect(out).not.toContain('<input');
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(ValueScaleSelector, {
            name: 'rating',
            label: 'Rating',
            value: 2,
        }),
    );
    expect(out).toContain('<hmi-value-scale-selector');
});
