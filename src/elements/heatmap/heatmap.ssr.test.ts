// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './heatmap.js';
import { Heatmap } from './heatmap.react.js';

it('renders declarative shadow DOM with the cells and the key on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-heatmap
                show-values
                label="Weekly activity"
                color="var(--primary)"
                .labels=${['Mon', 'Tue', 'Wed']}
                .series=${[{ label: 'Morning', data: [4, 8, null] }]}
            ></hmi-heatmap>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="figure"');
    expect(out).toContain('aria-label="Weekly activity"');
    expect((out.match(/part="cell"/g) ?? []).length).toBe(2);
    expect((out.match(/part="empty"/g) ?? []).length).toBe(1);
    expect((out.match(/part="value"/g) ?? []).length).toBe(2);
    expect(out).toContain(
        'fill:color-mix(in oklab, var(--primary) 18%, var(--_chart-surface))',
    );
    expect(out).toContain('fill:var(--primary)');
    // Without the page's colours, the text goes by the shade's strength.
    expect(out).toContain('fill:var(--_chart-text)');
    expect(out).toContain('fill:var(--_chart-surface)');
    expect(out).toContain('Mon');
    expect(out).toContain('part="legend"');
    expect(out).toContain('Scale: 4 to 8');
    expect(out).toContain('No data');
});

it('keeps its room without data, named as having none', async () => {
    const out = await collectResult(render(html`<hmi-heatmap></hmi-heatmap>`));
    expect(out).toContain('aria-label="Heatmap, no data"');
    expect(out).not.toContain('part="cell"');
    expect(out).not.toContain('part="legend"');
});

/* @lit/react renders the bare tag on the server: its properties reach the
   element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Heatmap, { label: 'Activity', showValues: true }),
    );
    expect(out).toMatch(/^<hmi-heatmap[^>]*><\/hmi-heatmap>$/);
});
