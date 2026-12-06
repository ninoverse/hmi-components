// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './file-upload.js';
import { FileUpload } from './file-upload.react.js';

it('renders declarative shadow DOM with the label, the zone and the hint on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-file-upload
                label="Attachments"
                hint="PDF only"
                accept=".pdf"
                multiple
            ></hmi-file-upload>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="file"');
    expect(out).toContain('part="zone"');
    expect(out).toContain('Attachments');
    expect(out).toContain('Choose files or drop them here');
    expect(out).toContain('PDF only');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(FileUpload, {
            'aria-label': 'Attachments',
            name: 'docs',
        }),
    );
    expect(out).toMatch(
        /^<hmi-file-upload[^>]*aria-label="Attachments"[^>]*><\/hmi-file-upload>$/,
    );
});
