// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import './search-input.js';
import { SearchInput } from './search-input.react.js';

it('renders declarative shadow DOM with a search field, the icon and the default placeholder on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-search-input name="q" label="Search"></hmi-search-input>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('type="search"');
    expect(out).toContain('enterkeyhint="search"');
    expect(out).toContain('placeholder="Search…"');
    expect(out).toContain('class="search-icon"');
    expect(out).toContain('name="left-icon"');
    expect(out).toContain('name="right-icon"');
    expect(out).toContain('Search');
});

it('renders the clear button on the server for a field with text, named by clear-label', async () => {
    const out = await collectResult(
        render(
            html`<hmi-search-input value="tabs" clear-label="Effacer"></hmi-search-input>`,
        ),
    );
    expect(out).toContain('part="clear"');
    expect(out).toContain('tabindex="-1"');
    expect(out).toMatch(/id="clear-label" hidden>(<!--[^>]*-->)?Effacer/);
    const empty = await collectResult(
        render(html`<hmi-search-input></hmi-search-input>`),
    );
    expect(empty).not.toContain('part="clear"');
});

/* @lit/react renders the bare tag on the server, with the attributes React
   passes through, such as `aria-label`. */
it('renders the React wrapper on the server', () => {
    const out = renderToString(
        createElement(SearchInput, {
            'aria-label': 'Search the site',
            name: 'q',
        }),
    );
    expect(out).toMatch(
        /^<hmi-search-input[^>]*aria-label="Search the site"[^>]*><\/hmi-search-input>$/,
    );
});
