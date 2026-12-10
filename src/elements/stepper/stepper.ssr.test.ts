// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../stepper-item/stepper-item.js';
import { StepperItem } from '../stepper-item/stepper-item.react.js';
import './stepper.js';
import { Stepper } from './stepper.react.js';

it('renders declarative shadow DOM with its steps on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-stepper current="pay" spacing="3rem" orientation="vertical"
                ><hmi-stepper-item value="cart">Cart</hmi-stepper-item
                ><hmi-stepper-item value="pay"
                    >Payment<span slot="description">Card or invoice</span></hmi-stepper-item
                ></hmi-stepper
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('role="list"');
    expect(out).toContain('aria-label="Progress steps"');
    expect(out).toContain('data-layout="vertical"');
    expect(out).toContain('--stepper-item-gap');
    expect(out).toContain('Card or invoice');
    expect(out.match(/part="control"/g)).toHaveLength(2);
});

it('renders its React wrapper on the server, the steps in the HTML', () => {
    const out = renderToString(
        createElement(
            Stepper,
            { current: 'cart' },
            createElement(StepperItem, { value: 'cart' }, 'Cart'),
            createElement(StepperItem, { value: 'pay' }, 'Payment'),
        ),
    );
    expect(out).toContain('<hmi-stepper');
    expect(out).toContain('<hmi-stepper-item');
    expect(out).toContain('Payment');
});
