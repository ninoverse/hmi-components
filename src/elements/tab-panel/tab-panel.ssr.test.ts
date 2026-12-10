// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './tab-panel.js';
import { TabPanel } from './tab-panel.react.js';

it('renders declarative shadow DOM, hidden until found, on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-tab-panel slot="panel" value="inbox"
                >Twelve unread</hmi-tab-panel
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('hidden="until-found"');
    expect(out).toContain('Twelve unread');
});

it('renders its React wrapper on the server, its content in the HTML', () => {
    const out = renderToString(
        createElement(TabPanel, { slot: 'panel', value: 'inbox' }, 'Twelve'),
    );
    expect(out).toContain('<hmi-tab-panel');
    expect(out).toContain('Twelve');
});
