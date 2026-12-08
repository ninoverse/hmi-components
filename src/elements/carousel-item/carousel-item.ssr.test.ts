// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './carousel-item.js';
import { CarouselItem } from './carousel-item.react.js';

it('renders declarative shadow DOM with the slide and its content on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-carousel-item label="Dawn">Line 2 at dawn</hmi-carousel-item>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('<slot');
    expect(out).toContain('Line 2 at dawn');
});

it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(CarouselItem, { label: 'Dawn' }, 'Slide'),
    );
    expect(out).toMatch(/^<hmi-carousel-item[^>]*>Slide<\/hmi-carousel-item>$/);
});
