// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../button/button.js';
import './toggle-group.js';
import { ToggleGroup } from './toggle-group.react.js';

it('renders declarative shadow DOM with a named group on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-toggle-group label="Alignment" value="left">
                <hmi-button value="left">Left</hmi-button>
                <hmi-button value="right">Right</hmi-button>
            </hmi-toggle-group>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toMatch(/role="group"[^>]*aria-label="Alignment"/);
    expect(out).toContain('Left');
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(
        createElement(ToggleGroup, { label: 'Alignment', value: 'left' }),
    );
    expect(out).toContain('<hmi-toggle-group');
});
