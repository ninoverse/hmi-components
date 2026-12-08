// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './accordion.js';

it('renders declarative shadow DOM with its sections on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-accordion multiple
                ><hmi-accordion-item heading="First" open>First body</hmi-accordion-item
                ><hmi-accordion-item heading="Second">Second body</hmi-accordion-item
            ></hmi-accordion>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('First');
    expect(out).toContain('Second body');
});
