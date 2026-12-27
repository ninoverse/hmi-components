// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './bullet-chart.js';

it('renders declarative shadow DOM with the bands, bar and target on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-bullet-chart
                label="Revenue"
                value="78"
                target="85"
                max="100"
                .ranges=${[50, 75]}
            ><span slot="caption">Revenue</span></hmi-bullet-chart>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-label="Revenue"');
    expect((out.match(/part="band"/g) ?? []).length).toBe(3);
    expect(out).toContain('part="measure"');
    expect(out).toContain('part="target"');
    expect(out).toContain(
        'fill:var(--on-panel-chart-1, var(--chart-1, var(--primary)))',
    );
    expect(out).toContain('aria-valuetext="78 of 100, target 85"');
    // the scale, with round numbers, at the default size
    expect((out.match(/part="scale-label"/g) ?? []).length).toBe(6);
    expect(out).toContain('viewBox="0 0 360 64"');
    expect(out).toMatch(/<slot\s+name="caption"/);
});

it('reads ranges and range-labels from their attributes, and draws no NaN for no value', async () => {
    const out = await collectResult(
        render(
            html`<hmi-bullet-chart
                value=""
                target="85"
                ranges="[75, 50]"
                range-labels='["Poor", "Fair", "Good"]'
            ></hmi-bullet-chart>`,
        ),
    );
    expect((out.match(/part="band"/g) ?? []).length).toBe(3);
    expect((out.match(/part="range-label"/g) ?? []).length).toBe(3);
    expect(out).not.toContain('part="measure"');
    expect(out).toContain('aria-valuetext="No value, target 85"');
    expect(out).not.toContain('NaN');
});
