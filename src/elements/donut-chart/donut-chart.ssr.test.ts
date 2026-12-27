// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './donut-chart.js';
import { DonutChart } from './donut-chart.react.js';

it('renders declarative shadow DOM with the arcs and the centre slot on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-donut-chart
                label="Traffic by source"
                .items=${[
                    { label: 'Direct', value: 45 },
                    { label: 'Search', value: 30, color: 'var(--tertiary)' },
                ]}
            ></hmi-donut-chart>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="figure"');
    expect(out).toContain('aria-label="Traffic by source"');
    expect((out.match(/part="segment"/g) ?? []).length).toBe(2);
    expect(out).toContain(
        'fill:var(--on-panel-chart-1, var(--chart-1, var(--primary)))',
    );
    expect(out).toContain('fill:var(--tertiary)');
    expect(out).toMatch(/<slot\s+name="center"/);
});

it('renders an empty ring without data, and names it so', async () => {
    const out = await collectResult(
        render(html`<hmi-donut-chart></hmi-donut-chart>`),
    );
    expect(out).toContain('part="track"');
    expect(out).not.toContain('part="segment"');
    expect(out).toContain('aria-label="Donut chart, no data"');
});

/* @lit/react renders the bare tag on the server: its properties, `items` and
   `label`, reach the element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(
            DonutChart,
            { label: 'Traffic', items: [{ label: 'A', value: 1 }] },
            createElement('span', { slot: 'center' }, '1'),
        ),
    );
    expect(out).toMatch(
        /^<hmi-donut-chart[^>]*><span slot="center">1<\/span><\/hmi-donut-chart>$/,
    );
});
