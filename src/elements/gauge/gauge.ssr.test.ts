// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './gauge.js';

it('renders declarative shadow DOM with the dial and the value as the caption on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-gauge
                value="72"
                label="CPU load"
                color="var(--success)"
            ></hmi-gauge>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-label="CPU load"');
    expect(out).toContain('part="track"');
    expect(out).toContain('part="value"');
    expect(out).toContain('--_value:var(--success)');
    // The frame takes its height from its width, as the measured one will.
    expect(out).toMatch(/part="base"[^>]*style="width:100%;height:auto;"/);
    expect(out).toContain('part="scale"');
    expect(out).toMatch(/<slot\s+name="caption"/);
    expect(out).toContain('72');
});

it('renders a meter of the value and the scale, named Gauge by default', async () => {
    const out = await collectResult(
        render(html`<hmi-gauge value="45" min="10" max="80"></hmi-gauge>`),
    );
    expect(out).toContain('aria-label="Gauge"');
    expect(out).toContain('aria-valuenow="45"');
    expect(out).toContain('aria-valuemin="10"');
    expect(out).toContain('aria-valuemax="80"');
    expect(out).toContain('aria-valuetext="45"');
});

it('reads a value that is not a number as no value', async () => {
    const out = await collectResult(
        render(html`<hmi-gauge value="abc"></hmi-gauge>`),
    );
    expect(out).toContain('aria-valuenow="0"');
    expect(out).toContain('aria-valuetext="No value"');
    expect(out).not.toContain('NaN');
});

it('hides the caption with hide-value', async () => {
    const out = await collectResult(
        render(html`<hmi-gauge value="72" hide-value></hmi-gauge>`),
    );
    expect(out).toMatch(/part="caption"[^>]*hidden/);
});
