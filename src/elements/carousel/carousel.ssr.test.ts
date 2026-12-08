// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './carousel.js';
import { Carousel } from './carousel.react.js';

it('renders declarative shadow DOM with the carousel region, its scroller and its slides on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-carousel label="Highlights"
                ><hmi-carousel-item>One</hmi-carousel-item
                ><hmi-carousel-item>Two</hmi-carousel-item></hmi-carousel
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('role="region"');
    expect(out).toContain('aria-roledescription="carousel"');
    expect(out).toContain('aria-label="Highlights"');
    expect(out).toContain('part="viewport"');
    expect(out).toContain('<slot');
    expect(out).toContain('One');
});

/* @lit/react renders the bare tag on the server: its properties reach the
   element when it hydrates. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Carousel, { index: 1 }, createElement('p', null, 'One')),
    );
    expect(out).toMatch(/^<hmi-carousel[^>]*><p>One<\/p><\/hmi-carousel>$/);
});
