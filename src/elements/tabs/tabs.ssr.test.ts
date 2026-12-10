// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../tab/tab.js';
import '../tab-panel/tab-panel.js';
import { Tab } from '../tab/tab.react.js';
import './tabs.js';
import { Tabs } from './tabs.react.js';

it('renders declarative shadow DOM with its tabs and panels on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-tabs value="mine" label="Tasks">
                <hmi-tab value="all">All</hmi-tab>
                <hmi-tab value="mine" badge="3">Mine</hmi-tab>
                <hmi-tab-panel slot="panel" value="all">Every task</hmi-tab-panel>
                <hmi-tab-panel slot="panel" value="mine">My tasks</hmi-tab-panel>
            </hmi-tabs>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="tablist"');
    expect(out).toContain('aria-label="Tasks"');
    expect(out).toContain('part="indicator"');
    expect(out).toContain('name="panel"');
    expect(out).toContain('role="tab"');
    expect(out).toContain('<hmi-badge');
    expect(out).toContain('Mine');
    expect(out).toContain('My tasks');
});

it('renders its React wrapper on the server, its tabs in the HTML', () => {
    const out = renderToString(
        createElement(
            Tabs,
            { value: 'mine' },
            createElement(Tab, { value: 'all' }, 'All'),
            createElement(Tab, { value: 'mine' }, 'Mine'),
        ),
    );
    expect(out).toContain('<hmi-tabs');
    expect(out).toContain('<hmi-tab');
    expect(out).toContain('Mine');
});
