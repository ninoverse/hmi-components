// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './accordion-item.js';

it('renders declarative shadow DOM with the heading, open and closed', async () => {
    const out = await collectResult(
        render(
            html`<hmi-accordion-item heading="First" open>First body</hmi-accordion-item
                ><hmi-accordion-item heading="Second" level="2">Second body</hmi-accordion-item>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('<h3');
    expect(out).toContain('<h2');
    expect(out).toContain('hidden="until-found"');
    expect(out).toContain('First');
    expect(out).toContain('Second body');
});
