// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './color-picker.js';

it('renders declarative shadow DOM with the field and an empty panel on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-color-picker
                label="Brand"
                hint="Used for links"
                value="#5C9A6A"
            ></hmi-color-picker>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('Brand');
    expect(out).toContain('Used for links');
    // The colour is #rrggbb in the field's text, and the swatch button's colour.
    expect(out).toContain('part="control"');
    expect(out).toContain('value="#5c9a6a"');
    expect(out).toContain('--_color:#5c9a6a');
    expect(out).toContain('part="trigger"');
    expect(out).toContain('popover="manual"');
    // The panel is built only while it is open, in the browser.
    expect(out).not.toContain('role="dialog"');
});

it('renders no colour by default, and keeps a colour the server can’t read', async () => {
    const empty = await collectResult(
        render(html`<hmi-color-picker></hmi-color-picker>`),
    );
    expect(empty).toContain('class="preview none"');
    const named = await collectResult(
        render(html`<hmi-color-picker value="teal"></hmi-color-picker>`),
    );
    expect(named).toContain('value="teal"');
});
