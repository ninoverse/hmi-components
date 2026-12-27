// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './radar-chart.js';
import { RadarChart } from './radar-chart.react.js';

it('renders declarative shadow DOM with the polygons on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-radar-chart
                label="Skills"
                .labels=${['Speed', 'Power', 'Range']}
                .series=${[
                    {
                        label: 'Alpha',
                        data: [80, 65, 70],
                        color: 'var(--primary)',
                    },
                ]}
            ></hmi-radar-chart>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="figure"');
    expect(out).toContain('aria-label="Skills"');
    expect((out.match(/part="ring"/g) ?? []).length).toBe(4);
    expect((out.match(/part="ring-label"/g) ?? []).length).toBe(4);
    expect((out.match(/part="spoke"/g) ?? []).length).toBe(3);
    expect(out).toContain('part="area"');
    expect(out).toContain('fill:var(--primary)');
    expect(out).toContain('Speed');
});

it('keeps its square without data, with nothing drawn, named as having none', async () => {
    const out = await collectResult(
        render(html`<hmi-radar-chart></hmi-radar-chart>`),
    );
    expect(out).toContain('<svg');
    expect(out).not.toContain('part="ring"');
    expect(out).toContain('aria-label="Radar chart, no data"');
});

it('renders the React wrapper to a string on the server', () => {
    const out = renderToString(
        createElement(RadarChart, {
            label: 'Skills',
            labels: ['Speed', 'Power', 'Range'],
            series: [{ label: 'Alpha', data: [80, 65, 70] }],
        }),
    );
    expect(out).toContain('<hmi-radar-chart');
});
