// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './segmented-control.js';
import { SegmentedControl } from './segmented-control.react.js';

it('renders declarative shadow DOM with a radio group of segments on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-segmented-control
                label="View"
                hint="Pick one"
                value="grid"
                .options=${[
                    { value: 'list', label: 'List' },
                    { value: 'grid', label: 'Grid' },
                ]}
            ></hmi-segmented-control>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="radiogroup"');
    expect(out).toContain('View');
    expect(out).toContain('Pick one');
    // Named and described by id before it hydrates.
    expect(out).toMatch(/role="radiogroup"[^>]*aria-labelledby="label"/);
    expect(out).toMatch(/role="radiogroup"[^>]*aria-describedby="hint"/);
});

it('checks only the chosen radio on the server, so the segments draw before they hydrate', async () => {
    const out = await collectResult(
        render(
            html`<hmi-segmented-control
                value="grid"
                .options=${[
                    { value: 'list', label: 'List' },
                    { value: 'grid', label: 'Grid' },
                ]}
            ></hmi-segmented-control>`,
        ),
    );
    const inputs = [...out.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
    expect(inputs).toHaveLength(2);
    expect(inputs.every((i) => /type="radio"/.test(i))).toBe(true);
    expect(inputs[0]).not.toMatch(/\bchecked/);
    expect(inputs[1]).toMatch(/\schecked[\s/>]/);
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(SegmentedControl, {
            name: 'view',
            label: 'View',
            options: [{ value: 'list', label: 'List' }],
        }),
    );
    expect(out).toContain('<hmi-segmented-control');
});
