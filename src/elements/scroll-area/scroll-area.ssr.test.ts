// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './scroll-area.js';
import { ScrollArea } from './scroll-area.react.js';

/* The overflow selects on the host's orientation, so the server writes it,
   the default included. */
it('renders declarative shadow DOM with the orientation on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-scroll-area style="max-height: 160px"
                ><p>Content</p></hmi-scroll-area
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toMatch(/<hmi-scroll-area[^>]*\sorientation="vertical"/);
    expect(out).toMatch(/<hmi-scroll-area[^>]*style="max-height: 160px"/);
    expect(out).toContain('Content');
});

/* maxHeight is set on the host in the browser, so a server render holds the
   limit only as CSS. */
it('renders without maxHeight on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-scroll-area .maxHeight=${160} .orientation=${'both'}
                ><p>Content</p></hmi-scroll-area
            >`,
        ),
    );
    expect(out).toMatch(/<hmi-scroll-area[^>]*\sorientation="both"/);
    expect(out).toContain('Content');
});

/* @lit/react renders the bare tag on the server, with React's style: the
   properties reach the element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(
            ScrollArea,
            { maxHeight: 120, style: { maxHeight: 80 } },
            'Content',
        ),
    );
    expect(out).toMatch(
        /^<hmi-scroll-area style="max-height:80px">Content<\/hmi-scroll-area>$/,
    );
});
