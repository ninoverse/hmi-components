// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './confirm-dialog.js';

it('renders declarative shadow DOM with an alert dialog and its two buttons on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-confirm-dialog
                open
                heading="Delete the project?"
                description="This can't be undone."
                confirm-label="Delete"
                variant="danger"
            ></hmi-confirm-dialog>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('<dialog');
    expect(out).toContain('role="alertdialog"');
    expect(out).toContain('aria-labelledby="title"');
    expect(out).toContain('aria-describedby="description"');
    expect(out).toContain('part="cancel"');
    expect(out).toContain('part="confirm"');
    expect(out).toContain('variant="danger"');
    expect(out).toContain('Delete the project?');
    expect(out).toContain('Cancel');
});
