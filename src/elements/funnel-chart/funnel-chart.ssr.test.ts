// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './funnel-chart.js';
import { FunnelChart } from './funnel-chart.react.js';

it('renders declarative shadow DOM with the bands and labels on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-funnel-chart
                show-values
                label="Signup funnel"
                .items=${[
                    { label: 'Visited', value: 1200, color: 'var(--primary)' },
                    { label: 'Signed up', value: 600 },
                ]}
            ></hmi-funnel-chart>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="figure"');
    expect(out).toContain('aria-label="Signup funnel"');
    expect((out.match(/part="band"/g) ?? []).length).toBe(2);
    expect(out).toContain('fill:var(--primary)');
    expect(out).toContain('Visited · 1,200');
    expect(out).toContain('Signed up · 600 (50%)');
});

it('renders a horizontal one on the server, its labels under the columns', async () => {
    const out = await collectResult(
        render(
            html`<hmi-funnel-chart
                orientation="horizontal"
                show-values
                .items=${[
                    { label: 'Visited', value: 1200 },
                    { label: 'Signed up', value: 600 },
                ]}
            ></hmi-funnel-chart>`,
        ),
    );
    expect(out).toContain('height:200px');
    expect((out.match(/part="band"/g) ?? []).length).toBe(2);
    expect((out.match(/<tspan/g) ?? []).length).toBe(4);
    expect(out).toContain('600 (50%)');
});

it('keeps its height without data, with no bar, named as having no data', async () => {
    const out = await collectResult(
        render(html`<hmi-funnel-chart></hmi-funnel-chart>`),
    );
    expect(out).toContain('height:280px');
    expect(out).not.toContain('part="band"');
    expect(out).toContain('aria-label="Funnel chart, no data"');
});

/* @lit/react renders the bare tag on the server: its properties reach the
   element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(FunnelChart, {
            label: 'Signup funnel',
            showValues: true,
            items: [{ label: 'Visited', value: 1200 }],
        }),
    );
    expect(out).toMatch(/^<hmi-funnel-chart[^>]*><\/hmi-funnel-chart>$/);
});
