// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './slider.js';
import { Slider } from './slider.react.js';

it('renders declarative shadow DOM with a range input, the fill and the value in the label row on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-slider
                label="Volume"
                hint="Keep it down"
                value="40"
                show-value
                format-value="{value}%"
            ></hmi-slider>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="range"');
    expect(out).toContain('--_p:0.4');
    expect(out).toContain('aria-valuetext="40%"');
    expect(out).toContain('aria-describedby="hint"');
    expect(out).toMatch(
        /class="header"[\s\S]*Volume[\s\S]*part="value"[^>]*>(<!--[^>]*-->)*40%/,
    );
    expect(out).toContain('Keep it down');
});

it('sanitises the value on the server, so the fill is drawn where the thumb lands', async () => {
    const out = await collectResult(
        render(html`<hmi-slider value="47" step="10"></hmi-slider>`),
    );
    expect(out).toContain('--_p:0.5');
});

it('renders the marks, their labels and the stop dot on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-slider
                value="50"
                stop-indicator
                .marks=${[{ value: 25, label: 'Low' }, 75]}
            ></hmi-slider>`,
        ),
    );
    expect(out.match(/part="mark"/g)).toHaveLength(3);
    expect(out).toContain('part="mark-label"');
    expect(out).toContain('Low');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(Slider, { 'aria-label': 'Volume', name: 'volume' }),
    );
    expect(out).toMatch(
        /^<hmi-slider[^>]*aria-label="Volume"[^>]*><\/hmi-slider>$/,
    );
});
