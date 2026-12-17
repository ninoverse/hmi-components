// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './date-picker.js';

// The segments' text, without the markup between them.
const shown = (out: string) =>
    [...out.matchAll(/part="segment"[^>]*>(?:<!--[^>]*-->)*([^<]*)/g)]
        .map((m) => m[1])
        .join(' ');

it('renders declarative shadow DOM with the field and the chosen day on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-date-picker
                label="Start"
                hint="When it begins"
                locale="en-GB"
                value="2026-05-15"
            ></hmi-date-picker>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('part="trigger"');
    expect(out).toContain('popover="manual"');
    expect(out).toContain('Start');
    expect(out).toContain('When it begins');
    expect(out).toContain('aria-labelledby="label"');
    expect(shown(out)).toBe('15 05 2026');
});

it('renders empty segments on the server while nothing is chosen', async () => {
    const out = await collectResult(
        render(html`<hmi-date-picker locale="en-GB"></hmi-date-picker>`),
    );
    expect(shown(out)).toBe('–– –– ––––');
});

it('renders a range as its two ends, in the locale order', async () => {
    const out = await collectResult(
        render(
            html`<hmi-date-picker
                mode="range"
                locale="en-US"
                .value=${{ start: '2026-05-15', end: '2026-05-20' }}
            ></hmi-date-picker>`,
        ),
    );
    expect(shown(out)).toBe('05 15 2026 05 20 2026');
});

it('does not build the calendar on the server, even for an open picker: it needs today', async () => {
    const out = await collectResult(
        render(
            html`<hmi-date-picker open value="2026-05-15"></hmi-date-picker>`,
        ),
    );
    expect(out).not.toContain('role="grid"');
    expect(out).not.toContain('role="dialog"');
});
