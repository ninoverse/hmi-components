// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import '../navbar-item/navbar-item.js';
import { NavbarItem } from '../navbar-item/navbar-item.react.js';
import './navbar.js';
import { Navbar } from './navbar.react.js';

it('renders declarative shadow DOM with the brand and its items on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-navbar brand="Ninoverse" brand-href="/" monogram current="reports"
                ><hmi-navbar-item value="overview" href="/">Overview</hmi-navbar-item
                ><hmi-navbar-item value="reports" href="/reports"
                    >Reports</hmi-navbar-item
                ></hmi-navbar
            >`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('<nav');
    expect(out).toContain('aria-label="Main"');
    expect(out).toContain('Ninoverse');
    expect(out).toContain('part="monogram"');
    expect(out).toContain('href="/reports"');
    // Unmeasured: the container query folds a narrow bar until the script runs.
    expect(out).toContain('data-layout="auto"');
});

it('renders its React wrapper on the server with its items’ links', () => {
    const out = renderToString(
        createElement(
            Navbar,
            { brand: 'Ninoverse' },
            createElement(NavbarItem, { value: 'home', href: '/' }, 'Home'),
            createElement(
                NavbarItem,
                { value: 'reports', href: '/reports' },
                'Reports',
            ),
        ),
    );
    expect(out).toContain('<hmi-navbar');
    expect(out).toContain('<hmi-navbar-item');
    expect(out).toContain('Home');
    expect(out).toContain('Reports');
});
