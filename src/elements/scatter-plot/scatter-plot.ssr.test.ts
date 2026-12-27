// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './scatter-plot.js';

it('renders declarative shadow DOM with the markers on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-scatter-plot
                label="Height versus weight"
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 1, y: 2 },
                            { x: 3, y: 4 },
                        ],
                    },
                ]}
            ></hmi-scatter-plot>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="figure"');
    expect(out).toContain('aria-label="Height versus weight"');
    expect((out.match(/part="point"/g) ?? []).length).toBe(2);
    expect(out).toContain(
        'fill:var(--on-panel-chart-1, var(--chart-1, var(--primary)))',
    );
});

it('renders the axis titles, the point names and the shapes on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-scatter-plot
                x-label="Height"
                y-label="Weight"
                shapes
                show-table
                .series=${[
                    { label: 'A', data: [{ x: 1, y: 2, label: 'Ann' }] },
                    { label: 'B', data: [{ x: 3, y: 4 }] },
                ]}
            ></hmi-scatter-plot>`,
        ),
    );
    expect((out.match(/part="axis-title"/g) ?? []).length).toBe(2);
    expect(out).toContain('data-shape="square"');
    expect(out).toContain('A, Ann');
    // The radius is half the server's 8px base.
    expect(out).toContain('r="4"');
});

it('renders no svg without data', async () => {
    const out = await collectResult(
        render(html`<hmi-scatter-plot></hmi-scatter-plot>`),
    );
    expect(out).not.toContain('<svg');
});
