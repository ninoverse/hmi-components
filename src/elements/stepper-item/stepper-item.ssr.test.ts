// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './stepper-item.js';
import { StepperItem } from './stepper-item.react.js';

it('renders declarative shadow DOM with its title and description on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-stepper-item value="pay" href="/pay"
                >Payment<span slot="description">Card</span></hmi-stepper-item
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('part="control"');
    expect(out).toContain('Payment');
    expect(out).toContain('Card');
});

it('renders its React wrapper on the server, its text in the HTML', () => {
    const out = renderToString(
        createElement(StepperItem, { value: 'cart' }, 'Cart'),
    );
    expect(out).toContain('<hmi-stepper-item');
    expect(out).toContain('Cart');
});
