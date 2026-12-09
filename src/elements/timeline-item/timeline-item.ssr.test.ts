// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './timeline-item.js';

it('renders declarative shadow DOM with the heading, the time, the tone and the glyph', async () => {
    const out = await collectResult(
        render(
            html`<hmi-timeline-item
                heading="Deploy rolled back"
                time="12:15"
                datetime="2026-12-09T12:15"
                variant="danger"
                >Reverted after an error spike.</hmi-timeline-item
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('Deploy rolled back');
    expect(out).toContain('<time datetime="2026-12-09T12:15"');
    expect(out).toContain('Error:');
    expect(out).toContain('<svg');
    expect(out).toContain('Reverted after an error spike.');
    // The description shows until the browser reads the slot.
    expect(out).not.toMatch(/part="description"[^>]*hidden/);
});
