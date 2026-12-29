// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './checkbox-group.js';
import { CheckboxGroup } from './checkbox-group.react.js';

const OPTIONS = [
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'Text message', hint: 'Standard rates apply' },
    { value: 'push', label: 'Push notification' },
];

it('renders declarative shadow DOM with a group, its label and its boxes on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-checkbox-group
                name="notify"
                label="Notify me by"
                hint="Pick at least one"
                min="1"
                .value=${['email', 'push']}
                .options=${OPTIONS}
            ></hmi-checkbox-group>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('role="group"');
    expect(out).toContain('Notify me by');
    expect(out).toContain('Pick at least one');
    expect(out).toContain('Standard rates apply');
    expect(out).toContain('<hmi-checkbox');
    // Named and described by id before it hydrates.
    expect(out).toMatch(/role="group"[^>]*aria-labelledby="label"/);
    expect(out).toMatch(/role="group"[^>]*aria-describedby="hint"/);
});

it('ticks only the chosen boxes on the server, so the others draw unticked before they hydrate', async () => {
    const out = await collectResult(
        render(
            html`<hmi-checkbox-group
                label="Notify me by"
                .value=${['sms']}
                .options=${OPTIONS}
            ></hmi-checkbox-group>`,
        ),
    );
    const inputs = [...out.matchAll(/<input[^>]*>/g)].map((m) => m[0]);
    expect(inputs).toHaveLength(3);
    expect(inputs[0]).not.toMatch(/\schecked[\s/>]/);
    expect(inputs[1]).toMatch(/\schecked[\s/>]/);
    expect(inputs[2]).not.toMatch(/\schecked[\s/>]/);
});

it('renders the select-all box on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-checkbox-group
                label="Alarm channels"
                select-all="All channels"
                .options=${OPTIONS}
            ></hmi-checkbox-group>`,
        ),
    );
    expect(out).toContain('part="select-all"');
    expect(out).toContain('All channels');
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(CheckboxGroup, {
            name: 'notify',
            label: 'Notify me by',
            options: OPTIONS,
        }),
    );
    expect(out).toContain('<hmi-checkbox-group');
});
