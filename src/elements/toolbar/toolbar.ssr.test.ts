// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../button/button.js';
import '../toggle-group/toggle-group.js';
import './toolbar.js';
import { Toolbar } from './toolbar.react.js';

it('renders declarative shadow DOM with a named toolbar on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-toolbar label="Formatting" orientation="vertical">
                <hmi-toggle-group label="Style" multiple>
                    <hmi-button value="bold">Bold</hmi-button>
                </hmi-toggle-group>
                <hmi-button>Link</hmi-button>
            </hmi-toolbar>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toMatch(/role="toolbar"[^>]*aria-label="Formatting"/);
    expect(out).toMatch(/role="toolbar"[^>]*aria-orientation="vertical"/);
    expect(out).toContain('Bold');
});

it('renders through the React wrapper on the server', () => {
    const out = renderToString(createElement(Toolbar, { label: 'Formatting' }));
    expect(out).toContain('<hmi-toolbar');
});
