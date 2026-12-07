// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './radio-group.js';
import { RadioGroup } from './radio-group.react.js';

it('renders declarative shadow DOM with a radio group and its label on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-radio-group
                name="plan"
                label="Plan"
                hint="Pick one"
                value="pro"
                .options=${[
                    { value: 'free', label: 'Free' },
                    { value: 'pro', label: 'Pro' },
                ]}
            ></hmi-radio-group>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="radiogroup"');
    expect(out).toContain('Plan');
    expect(out).toContain('Pick one');
    expect(out).toContain('<hmi-radio');
    // Named and described by id before it hydrates.
    expect(out).toMatch(/role="radiogroup"[^>]*aria-labelledby="label"/);
    expect(out).toMatch(/role="radiogroup"[^>]*aria-describedby="hint"/);
});

it('renders an option hint on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-radio-group
                label="Plan"
                .options=${[{ value: 'pro', label: 'Pro', hint: 'Unlimited projects' }]}
            ></hmi-radio-group>`,
        ),
    );
    expect(out).toContain('Unlimited projects');
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(RadioGroup, {
            name: 'plan',
            label: 'Plan',
            options: [{ value: 'free', label: 'Free' }],
        }),
    );
    expect(out).toContain('<hmi-radio-group');
});

it('checks only the selected radio on the server, so the others draw unchecked before they hydrate', async () => {
    const out = await collectResult(
        render(
            html`<hmi-radio-group
                label="Plan"
                value="pro"
                .options=${[
                    { value: 'free', label: 'Free' },
                    { value: 'pro', label: 'Pro' },
                ]}
            ></hmi-radio-group>`,
        ),
    );
    const inputs = [...out.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).not.toMatch(/\bchecked/);
    expect(inputs[1]).toMatch(/\schecked[\s/>]/);
});
