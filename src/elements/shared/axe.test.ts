import axe from 'axe-core';
import { html, render, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import '../index.js';
import { resetToasts, toast } from './toast.js';

/* axe-core over each element, rendered the way a consumer minimally would,
   into a page landmark. It reaches into shadow roots, so it catches what an
   element's own tests may not: a control left without a name, a role without
   its required parts. Each element's review adds its row, once its findings
   are decided, so a row asserts the state the review agreed. Colour contrast
   depends on the theme, which these tests don't load: themes.test.ts checks
   it in every look. */
/* `off` turns rules off for one row, each with the reason beside it,
   `setup` runs before the row renders, and `act` once it has, to put it in
   the state axe checks. */
const cases: ReadonlyArray<{
    name: string;
    template: TemplateResult;
    off?: readonly string[];
    setup?: () => void;
    act?: (host: HTMLElement) => void;
}> = [
    {
        name: 'hmi-alert',
        template: html`<hmi-alert variant="danger"
            ><span slot="title">Upload failed</span>The file could not be sent.
            <a href="#">Try again</a> later.<button
                slot="action"
            >
                Retry
            </button></hmi-alert
        >`,
    },
    {
        name: 'hmi-aspect-ratio',
        template: html`<hmi-aspect-ratio ratio="16/9"
            ><img
                src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'%3E%3Crect width='160' height='90' fill='%233d7a4f'/%3E%3C/svg%3E"
                alt="A green field"
        /></hmi-aspect-ratio>`,
    },
    {
        name: 'hmi-avatar',
        template: html`<hmi-avatar name="Ada Lovelace" status="away"></hmi-avatar>`,
    },
    {
        name: 'hmi-avatar with an image',
        template: html`<hmi-avatar
            name="Ada Lovelace"
            status="online"
            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"
        ></hmi-avatar>`,
    },
    {
        name: 'hmi-avatar without a name',
        template: html`<hmi-avatar></hmi-avatar>`,
    },
    {
        name: 'hmi-avatar-stack',
        template: html`<hmi-avatar-stack
            .names=${[
                { name: 'Ada Lovelace', status: 'online' },
                'Alan Turing',
                'Grace Hopper',
                'Linus Torvalds',
                'Barbara Liskov',
            ]}
            max="3"
        ></hmi-avatar-stack>`,
    },
    {
        name: 'hmi-banner',
        template: html`<hmi-banner variant="warning" dismissible
            ><span slot="title">Update available</span>A new version is ready.
            <a href="#">Read the notes</a> first.<button
                slot="action"
            >
                Update
            </button></hmi-banner
        >`,
    },
    {
        name: 'hmi-badge',
        template: html`<hmi-badge variant="success" dot>Online</hmi-badge>`,
    },
    {
        name: 'hmi-blockquote',
        template: html`<hmi-blockquote source="https://example.com"
            ><p>That brain of mine is something more than mortal.</p>
            <p>Time will show.</p><span slot="cite">Ada Lovelace</span></hmi-blockquote
        >`,
    },
    {
        name: 'hmi-breadcrumbs with links, a button, an icon, the chevron, and a collapsed trail',
        template: html`<hmi-breadcrumbs separator="chevron"
                ><hmi-breadcrumb-item href="#home"
                    ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"></svg>Home</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Views</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Settings</hmi-breadcrumb-item></hmi-breadcrumbs
            ><hmi-breadcrumbs label="Folder path" max-items="2"
                ><hmi-breadcrumb-item href="#a">Inbox</hmi-breadcrumb-item
                ><hmi-breadcrumb-item href="#b">Line 3</hmi-breadcrumb-item
                ><hmi-breadcrumb-item>Shift notes</hmi-breadcrumb-item></hmi-breadcrumbs
            >`,
        /* The crumbs are list items through their ElementInternals, which
           axe doesn't read: it sees the list's children as their links.
           Chromium's tree has list > listitem > link, which
           breadcrumbs.test.ts checks. */
        off: ['aria-required-children'],
    },
    {
        name: 'hmi-box',
        template: html`<hmi-box
            background="surface-container"
            padding="medium"
            radius="leaf"
            bordered
            role="region"
            aria-label="Summary"
            ><p>Three items need review.</p></hmi-box
        >`,
    },
    {
        name: 'hmi-button, each variant',
        template: html`<hmi-button>Save</hmi-button
            ><hmi-button variant="secondary">Cancel</hmi-button
            ><hmi-button variant="ghost">More</hmi-button
            ><hmi-button variant="soft">Draft</hmi-button
            ><hmi-button variant="danger" type="submit">Delete</hmi-button
            ><hmi-button variant="link">Details</hmi-button
            ><hmi-button disabled>Locked</hmi-button>`,
    },
    {
        name: 'hmi-button icon-only, named by the host aria-label',
        template: html`<hmi-button as-icon variant="ghost" aria-label="Close"
            ><svg slot="left-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" /></svg
        ></hmi-button>`,
    },
    {
        name: 'hmi-button as a toggle and as a menu trigger',
        template: html`<hmi-button aria-pressed="true">Bold</hmi-button
            ><hmi-button
                aria-haspopup="menu"
                aria-expanded="false"
                aria-controls="axe-menu"
                aria-describedby="axe-help"
                >Actions</hmi-button
            ><ul id="axe-menu" hidden>
                <li>Rename</li>
            </ul>
            <p id="axe-help">Acts on the selection.</p>`,
    },
    {
        name: 'hmi-card',
        template: html`<hmi-card active
            ><hmi-heading slot="header" level="2" size="small">Line 3</hmi-heading
            ><hmi-text>Running at 92% of its rated output.</hmi-text
            ><hmi-link slot="footer" href="#line-3">Open the line</hmi-link></hmi-card
        >`,
    },
    {
        name: 'hmi-card, ink',
        template: html`<hmi-card variant="ink"
            ><hmi-heading slot="header" level="2" size="small">Shift notes</hmi-heading
            ><hmi-text>Press 2 is down for maintenance until 14:00.</hmi-text></hmi-card
        >`,
    },
    {
        name: 'hmi-chip',
        template: html`<hmi-chip>Static</hmi-chip
            ><hmi-chip selectable selected closable
                ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="8" cy="8" r="6" /></svg
                >Pinned</hmi-chip
            >`,
    },
    {
        name: 'hmi-code',
        template: html`<p>Run <hmi-code>pnpm add @ninoverse/hmi-components</hmi-code></p
            ><hmi-code block style="width: 160px"
                >const message = 'far longer than the box it sits in';</hmi-code
            >`,
    },
    {
        name: 'hmi-divider',
        template: html`<p>Above</p>
            <hmi-divider></hmi-divider>
            <p>Below</p>`,
    },
    {
        name: 'hmi-divider with a label',
        template: html`<hmi-divider align="start">Recent</hmi-divider>`,
    },
    {
        name: 'hmi-divider, vertical',
        template: html`<span>One</span
            ><hmi-divider orientation="vertical"></hmi-divider
            ><span>Two</span>`,
    },
    {
        name: 'hmi-empty-state',
        template: html`<hmi-empty-state
            ><svg slot="icon" viewBox="0 0 24 24"><title>Empty inbox</title></svg
            ><span slot="title">Inbox zero</span
            ><span slot="description">No new messages.</span
            ><button slot="action">Refresh</button></hmi-empty-state
        >`,
    },
    {
        name: 'hmi-empty-state without a title',
        template: html`<hmi-empty-state
            ><span slot="description">Nothing here yet.</span></hmi-empty-state
        >`,
    },
    {
        name: 'hmi-flex',
        template: html`<hmi-flex align="center" gap="small"
            ><button type="button">Save</button
            ><a href="#cancel">Cancel</a></hmi-flex
        >`,
    },
    {
        name: 'hmi-grid',
        template: html`<hmi-grid columns="2" gap="small"
            ><label>Name <input /></label
            ><button type="button">Save</button></hmi-grid
        >`,
    },
    {
        name: 'hmi-heading',
        template: html`<hmi-heading level="2">Line 3</hmi-heading>`,
    },
    {
        name: 'hmi-heading, primary and truncated',
        template: html`<hmi-heading level="3" tone="primary" truncate
            >Pressure rising on line three</hmi-heading
        >`,
    },
    {
        name: 'hmi-input with a label, a hint, an error, and read-only',
        template: html`<hmi-input
                label="Email"
                type="email"
                hint="Your work address"
                required
            ></hmi-input
            ><hmi-input label="Code" value="12" error="Six digits"></hmi-input
            ><hmi-input label="Plan" value="Team" readonly></hmi-input
            ><hmi-input label="Seat" value="4" disabled></hmi-input>`,
    },
    {
        name: 'hmi-input with a character counter, under and over its limit',
        template: html`<hmi-input
                label="Handle"
                hint="Shown on your posts"
                counter
                maxlength="20"
                value="ada"
            ></hmi-input
            ><hmi-input label="Code" counter maxlength="4" value="123456"></hmi-input>`,
    },
    {
        name: 'hmi-input named by the host ARIA or by a label on the page',
        template: html`<hmi-input aria-label="Search"></hmi-input
            ><span id="axe-country">Country</span
            ><hmi-input aria-labelledby="axe-country"></hmi-input
            ><label for="axe-postcode">Postcode</label
            ><hmi-input id="axe-postcode"></hmi-input
            ><label>City <hmi-input></hmi-input></label>`,
    },
    {
        name: 'hmi-kbd',
        template: html`<p>
            Press
            <kbd><hmi-kbd>Ctrl</hmi-kbd> + <hmi-kbd>K</hmi-kbd></kbd>
        </p>`,
    },
    {
        name: 'hmi-kbd with a label',
        template: html`<p>
            Press <hmi-kbd label="Command">⌘</hmi-kbd>
            <hmi-kbd size="small" label="Escape"></hmi-kbd>
        </p>`,
    },
    {
        name: 'hmi-line-chart filling its width, named by its data and described, beside a donut with fit-height',
        template: html`<div style="display: grid; grid-template-columns: 1fr 1fr">
            <hmi-line-chart
                aspect="2"
                description="Revenue rose from 32 to 38."
                .labels=${['Jan', 'Feb', 'Mar']}
                .series=${[{ label: 'Revenue', data: [32, 40, 38] }]}
            ></hmi-line-chart>
            <hmi-donut-chart
                fit-height
                .items=${[
                    { label: 'Direct', value: 3 },
                    { label: 'Search', value: 2 },
                ]}
                ><b slot="center">5</b></hmi-donut-chart
            >
        </div>`,
    },
    {
        name: 'hmi-donut-chart right to left with patterns, its centre and a legend, past max-items, beside one with every segment hidden',
        template: html`<div dir="rtl" lang="ar">
            <hmi-donut-chart
                legend
                patterns
                width="160"
                max-items="2"
                .items=${[
                    { label: 'Direct', value: 3 },
                    { label: 'Search', value: 2 },
                    { label: 'Social', value: 1 },
                ]}
                ><b slot="center">6</b></hmi-donut-chart
            >
            <hmi-donut-chart
                legend
                .hiddenSeries=${[0]}
                .items=${[{ label: 'Direct', value: 3 }]}
            ></hmi-donut-chart>
        </div>`,
    },
    {
        name: 'hmi-funnel-chart right to left with values, a stage with none and a long name, its table shown, beside one with no data',
        template: html`<div dir="rtl" lang="ar">
            <hmi-funnel-chart
                width="320"
                show-values
                show-table
                .items=${[
                    {
                        label: 'Visited the landing page from a campaign',
                        value: 1200,
                    },
                    { label: 'Missing', value: null },
                    { label: 'Bought', value: 3 },
                ]}
            ></hmi-funnel-chart>
            <hmi-funnel-chart width="320" .items=${[]}></hmi-funnel-chart>
        </div>`,
    },
    {
        name: 'hmi-funnel-chart, horizontal, with values, as bars and right to left as trapezoids',
        template: html`<div>
            <hmi-funnel-chart
                orientation="horizontal"
                width="320"
                show-values
                .items=${[
                    { label: 'Visited the landing page', value: 1200 },
                    { label: 'Missing', value: null },
                    { label: 'Bought', value: 300 },
                ]}
            ></hmi-funnel-chart>
            <div dir="rtl">
                <hmi-funnel-chart
                    orientation="horizontal"
                    shape="trapezoids"
                    width="320"
                    show-table
                    .items=${[
                        { label: 'Visited', value: 1200 },
                        { label: 'Bought', value: 300 },
                    ]}
                ></hmi-funnel-chart>
            </div>
        </div>`,
    },
    {
        name: 'hmi-line-chart right to left, with patterns, a lone value, every series hidden in a second chart, and a legend',
        template: html`<div dir="rtl" lang="ar">
            <hmi-line-chart
                legend
                patterns
                width="400"
                .labels=${['A', 'B', 'C', 'D']}
                .series=${[
                    { label: 'North', data: [5, null, 7, 8] },
                    { label: 'South', data: [4, 6, 5, 7] },
                ]}
            ></hmi-line-chart>
            <hmi-line-chart
                legend
                .hiddenSeries=${[0]}
                .series=${[{ label: 'North', data: [12_000, 48_000] }]}
            ></hmi-line-chart>
        </div>`,
    },
    {
        name: 'hmi-area-chart right to left, with patterns, a lone value and a series hidden in a legend, beside a stacked one',
        template: html`<div dir="rtl" lang="ar">
            <hmi-area-chart
                legend
                patterns
                width="400"
                .hiddenSeries=${[2]}
                .labels=${['A', 'B', 'C', 'D']}
                .series=${[
                    { label: 'North', data: [5, null, 7, 8] },
                    { label: 'South', data: [4, 6, 5, 7] },
                    { label: 'East', data: [2, 3, 2, 4] },
                ]}
            ></hmi-area-chart>
            <hmi-area-chart
                legend
                stack="percent"
                show-table
                .labels=${['Q1', 'Q2']}
                .series=${[
                    { label: 'Web', data: [12_000, 48_000] },
                    { label: 'Apps', data: [8_000, 30_000] },
                ]}
            ></hmi-area-chart>
        </div>`,
    },
    {
        name: 'hmi-line-chart and hmi-donut-chart with legends, a series hidden, and a toggleable hmi-legend',
        template: html`<div>
            <hmi-line-chart
                legend
                .hiddenSeries=${[1]}
                .labels=${['Jan', 'Feb']}
                .series=${[
                    { label: 'Revenue', data: [32, 40] },
                    { label: 'Costs', data: [28, 30] },
                ]}
            ></hmi-line-chart>
            <hmi-donut-chart
                legend
                .items=${[
                    { label: 'Direct', value: 3 },
                    { label: 'Search', value: 2 },
                ]}
            ></hmi-donut-chart>
            <hmi-legend
                toggleable
                .items=${[
                    { label: 'North', color: 'var(--chart-1)' },
                    { label: 'South', color: 'var(--chart-2)', inactive: true },
                ]}
            ></hmi-legend>
        </div>`,
    },
    {
        name: 'hmi-legend without toggleable, with markers and an inactive entry',
        template: html`<hmi-legend
            .items=${[
                { label: 'North', color: 'var(--chart-1)', marker: 'line' },
                { label: 'South', color: 'var(--chart-2)', marker: 'circle' },
                { label: 'West', color: 'var(--chart-3)', inactive: true },
            ]}
        ></hmi-legend>`,
    },
    {
        name: 'hmi-chart-tooltip with a heading, keys of each shape and a long label, and an empty one',
        template: html`<div>
            <hmi-chart-tooltip
                heading="Q3"
                style="max-width: 320px"
                .items=${[
                    {
                        label: 'Revenue from enterprise subscriptions in Europe',
                        value: '$1,248,200',
                        color: 'var(--chart-1)',
                        marker: 'line',
                    },
                    {
                        label: 'Costs',
                        value: '$31.7k',
                        color: 'var(--chart-2)',
                        marker: 'circle',
                    },
                    { label: 'x', value: '12' },
                ]}
            ></hmi-chart-tooltip>
            <hmi-chart-tooltip></hmi-chart-tooltip>
        </div>`,
    },
    {
        name: 'hmi-bar-chart explored by keyboard, its point ringed and in its tooltip',
        template: html`<div>
            <hmi-bar-chart
                .labels=${['Q1', 'Q2']}
                .series=${[{ label: 'North', data: [4, 6] }]}
            ></hmi-bar-chart>
        </div>`,
        act: (host) =>
            host
                .querySelector('hmi-bar-chart')
                ?.shadowRoot?.querySelector<HTMLElement>('.figure')
                ?.focus(),
    },
    {
        name: 'hmi-bar-chart right to left, stacked with textures and a series hidden in a legend, beside a horizontal one explored by keyboard',
        template: html`<div dir="rtl" lang="ar">
            <hmi-bar-chart
                legend
                patterns
                stack="normal"
                .hiddenSeries=${[1]}
                .labels=${['North America', 'South America', 'Western Europe']}
                .series=${[
                    { label: 'Web', data: [4, 6, -2] },
                    { label: 'iOS', data: [3, 5, 1] },
                    { label: 'Android', data: [2, null, 3] },
                ]}
            ></hmi-bar-chart>
            <hmi-bar-chart
                orientation="horizontal"
                label="Regions"
                .labels=${['Middle East and North Africa', 'Asia']}
                .series=${[{ label: 'Units', data: [4, 6] }]}
            ></hmi-bar-chart>
        </div>`,
        act: (host) =>
            host
                .querySelectorAll('hmi-bar-chart')[1]
                ?.shadowRoot?.querySelector<HTMLElement>('.figure')
                ?.focus(),
    },
    {
        name: 'hmi-scatter-plot right to left, with shapes, axis titles, named points and a series hidden in a legend, explored by keyboard',
        template: html`<div dir="rtl" lang="ar">
            <hmi-scatter-plot
                legend
                shapes
                show-table
                x-label="GDP per head"
                y-label="Life expectancy"
                .hiddenSeries=${[1]}
                .series=${[
                    {
                        label: 'Europe',
                        data: [
                            { x: 45000, y: 81.3, label: 'Germany' },
                            { x: 31000, y: 77.4, label: 'Poland' },
                        ],
                    },
                    { label: 'Asia', data: [{ x: 42000, y: 84.5 }] },
                    { label: 'Africa', data: [{ x: 6500, y: 71.4 }] },
                ]}
            ></hmi-scatter-plot>
        </div>`,
        act: (host) =>
            host
                .querySelector('hmi-scatter-plot')
                ?.shadowRoot?.querySelector<HTMLElement>('.figure')
                ?.focus(),
    },
    {
        name: 'hmi-bar-chart and hmi-heatmap with their data tables shown, named by label',
        template: html`<div>
            <hmi-bar-chart
                label="Units"
                show-table
                .labels=${['Q1', 'Q2']}
                .series=${[
                    { label: 'North', data: [4, null] },
                    { label: 'South', data: [3, 5] },
                ]}
            ></hmi-bar-chart>
            <hmi-heatmap
                label="Activity"
                show-table
                .labels=${['Mon', 'Tue']}
                .series=${[{ label: 'Morning', data: [4, 8] }]}
            ></hmi-heatmap>
        </div>`,
    },
    {
        name: 'hmi-heatmap right to left, diverging, with its colour key upright, a missing value and its values shown',
        template: html`<div dir="rtl" lang="ar">
            <hmi-heatmap
                show-values
                pivot="0"
                legend-orientation="vertical"
                .labels=${['الاثنين', 'الثلاثاء']}
                .series=${[
                    { label: 'صباحاً', data: [-4, 8] },
                    { label: 'مساءً', data: [null, 14] },
                ]}
            ></hmi-heatmap>
        </div>`,
        act: (host) =>
            host
                .querySelector('hmi-heatmap')
                ?.shadowRoot?.querySelector<HTMLElement>('.figure')
                ?.focus(),
    },
    {
        name: 'hmi-radar-chart right to left, with a gap, a legend, ring values and its table shown, beside one with no data',
        template: html`<div dir="rtl" lang="ar">
            <hmi-radar-chart
                width="320"
                legend
                patterns
                show-table
                .labels=${['السرعة', 'القوة', 'المدى', 'الدفاع']}
                .series=${[
                    { label: 'ألف', data: [80, null, 70, 55] },
                    { label: 'باء', data: [55, 80, 45, 75] },
                ]}
            ></hmi-radar-chart>
            <hmi-radar-chart width="320" .labels=${['A', 'B', 'C']}></hmi-radar-chart>
        </div>`,
        act: (host) =>
            host
                .querySelector('hmi-radar-chart')
                ?.shadowRoot?.querySelector<HTMLElement>('.figure')
                ?.focus(),
    },
    {
        name: 'hmi-scatter-plot, hmi-radar-chart, hmi-funnel-chart and hmi-sparkline, their tables out of sight',
        template: html`<div>
            <hmi-scatter-plot
                .series=${[{ label: 'A', data: [{ x: 1, y: 2 }] }]}
            ></hmi-scatter-plot>
            <hmi-radar-chart
                .labels=${['Speed', 'Power', 'Range']}
                .series=${[{ label: 'Alpha', data: [80, 65, 70] }]}
            ></hmi-radar-chart>
            <hmi-funnel-chart
                .items=${[
                    { label: 'Visited', value: 1200 },
                    { label: 'Bought', value: 300 },
                ]}
            ></hmi-funnel-chart>
            <p>Sign-ups <hmi-sparkline .data=${[4, 8, 5]}></hmi-sparkline></p>
        </div>`,
    },
    {
        name: 'hmi-sparkline in a table cell, with named values and marks, and right to left with its table shown',
        template: html`<div>
            <table>
                <thead>
                    <tr><th>Region</th><th>Trend</th></tr>
                </thead>
                <tbody>
                    <tr>
                        <td>North</td>
                        <td>
                            <hmi-sparkline
                                label="North, 3 months"
                                marks="high low last"
                                .data=${[
                                    { label: 'Jan', value: 3 },
                                    { label: 'Feb', value: null },
                                    { label: 'Mar', value: 9 },
                                ]}
                            ></hmi-sparkline>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div dir="rtl" lang="ar">
                <hmi-sparkline show-table area .data=${[4, 8, 5]}></hmi-sparkline>
            </div>
        </div>`,
    },
    {
        name: 'hmi-gauge and hmi-bullet-chart as meters, the bullet named by its caption',
        template: html`<div>
            <hmi-gauge value="72" description="Of the CPU's capacity."
                ><span slot="caption">72%</span></hmi-gauge
            >
            <hmi-bullet-chart value="270" target="250" max="300"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >
        </div>`,
    },
    {
        name: 'hmi-bullet-chart with no value, past its scale, named bands and right to left',
        template: html`<div>
            <hmi-bullet-chart value="abc" target="85" max="100"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >
            <hmi-bullet-chart
                value="150"
                target="130"
                max="100"
                ranges="[50, 75]"
                range-labels='["Poor", "Fair", "Good"]'
                label="Cost"
            ></hmi-bullet-chart>
            <div dir="rtl" lang="ar">
                <hmi-bullet-chart value="40" target="85" max="100" ranges="[50, 75]"
                    ><span slot="caption">الإيرادات</span></hmi-bullet-chart
                >
            </div>
        </div>`,
    },
    {
        name: 'hmi-gauge with no value, thresholds and right to left',
        template: html`<div>
            <hmi-gauge value="abc" label="Pressure"></hmi-gauge>
            <hmi-gauge value="90" low="70" high="85" optimum="0" label="Load"
                ><span slot="caption">90%, high</span></hmi-gauge
            >
            <div dir="rtl" lang="ar">
                <hmi-gauge value="30" label="الحمل"></hmi-gauge>
            </div>
        </div>`,
    },
    {
        name: 'hmi-link',
        template: html`<p>
            Read <hmi-link href="#docs">the docs</hmi-link> or
            <hmi-link href="#guide" tone="muted" underline="hover"
                >the guide</hmi-link
            >.
        </p>`,
    },
    {
        name: 'hmi-link, current, icon-only and a placeholder',
        template: html`<nav aria-label="Main">
            <hmi-link href="#home" label="Home" underline="none"
                ><svg width="16" height="16" aria-hidden="true"></svg></hmi-link
            >
            <hmi-link href="#settings" current="page">Settings</hmi-link>
            <hmi-link>Coming soon</hmi-link>
        </nav>`,
    },
    {
        name: 'hmi-menu with a group, a separator and a disabled item',
        template: html`<hmi-menu label="File"
            ><hmi-menu-group label="Workspace"
                ><hmi-menu-item value="new" shortcut="⌘N">New file</hmi-menu-item
                ><hmi-menu-item value="save" disabled>Save</hmi-menu-item></hmi-menu-group
            ><hmi-menu-separator></hmi-menu-separator
            ><hmi-menu-item value="delete" danger>Delete</hmi-menu-item></hmi-menu
        >`,
    },
    {
        name: 'hmi-menu named by the host, with radio items',
        template: html`<hmi-menu aria-label="Sort by"
            ><hmi-menu-item type="radio" checked>Name</hmi-menu-item
            ><hmi-menu-item type="radio">Date</hmi-menu-item></hmi-menu
        >`,
    },
    {
        name: 'hmi-menu-item: a labelled icon row, checkbox items, a link and a disabled link',
        template: html`<hmi-menu label="View"
            ><hmi-menu-item label="Pin tab"
                ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"></svg></hmi-menu-item
            ><hmi-menu-item type="checkbox" checked shortcut="⌘G">Show grid</hmi-menu-item
            ><hmi-menu-item type="checkbox" disabled>Word wrap</hmi-menu-item
            ><hmi-menu-item href="#docs">Documentation</hmi-menu-item
            ><hmi-menu-item href="#help" disabled>Help</hmi-menu-item></hmi-menu
        >`,
    },
    {
        name: 'hmi-menu-group: two radio sets under their headings',
        template: html`<hmi-menu label="View"
            ><hmi-menu-item>Refresh</hmi-menu-item
            ><hmi-menu-group label="Sort by"
                ><hmi-menu-item type="radio" checked>Name</hmi-menu-item
                ><hmi-menu-item type="radio">Date</hmi-menu-item></hmi-menu-group
            ><hmi-menu-group label="Order"
                ><hmi-menu-item type="radio" checked>Ascending</hmi-menu-item
                ><hmi-menu-item type="radio">Descending</hmi-menu-item></hmi-menu-group
            ></hmi-menu
        >`,
    },
    {
        name: 'hmi-meter',
        template: html`<hmi-meter value="0.8" low="0.3" high="0.7" show-value
            ><span slot="label">Disk</span></hmi-meter
        >`,
    },
    {
        name: 'hmi-meter with a label and value text',
        template: html`<hmi-meter value="0.4" label="Memory" value-text="40%"></hmi-meter>`,
    },
    {
        name: 'hmi-meter with a value that is not a number',
        template: html`<hmi-meter value="abc" max="-1" label="Swap"></hmi-meter>`,
    },
    {
        name: 'hmi-navbar with a logo, a brand link, links, a button item, an icon, a badge and actions, in a row and folded',
        template: html`<hmi-navbar brand="Ninoverse" brand-href="#home" current="reports"
                ><svg slot="logo" viewBox="0 0 16 16" aria-hidden="true"></svg
                ><hmi-navbar-item href="#overview" value="overview">Overview</hmi-navbar-item
                ><hmi-navbar-item href="#reports" value="reports"
                    ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"></svg>Reports<span slot="end">12</span></hmi-navbar-item
                ><hmi-navbar-item value="people">People</hmi-navbar-item
                ><button slot="actions">Sign in</button></hmi-navbar
            ><div style="width: 320px"
                ><hmi-navbar brand="Ninoverse" monogram label="Account" current="profile"
                    ><hmi-navbar-item href="#profile" value="profile">Profile</hmi-navbar-item
                    ><a href="#billing">Billing</a></hmi-navbar
                ></div
            >`,
    },
    {
        name: 'hmi-sidebar with groups, a rich heading, icons, a badge, a button item, router links and the current page',
        template: html`<hmi-sidebar label="Mailboxes" current="inbox"
                ><hmi-sidebar-group label="Mail"
                    ><hmi-sidebar-item href="#inbox" value="inbox"
                        ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"></svg>Inbox<span slot="end">12</span></hmi-sidebar-item
                    ><hmi-sidebar-item value="sent">Sent</hmi-sidebar-item
                    ><a href="#drafts">Drafts</a></hmi-sidebar-group
                ><hmi-sidebar-group
                    ><span slot="label">Work<em>space</em></span
                    ><hmi-sidebar-item href="#settings">Settings</hmi-sidebar-item></hmi-sidebar-group
                ><hmi-sidebar-item href="#help">Help</hmi-sidebar-item
                ><a href="#about" aria-current="page">About</a></hmi-sidebar
            >`,
        /* The groups and items are list items through their ElementInternals,
           which axe doesn't read: it sees the lists' children as their
           links. Chromium's tree has list > listitem > link, which
           sidebar.test.ts checks. */
        off: ['aria-required-children'],
    },
    {
        name: 'hmi-pagination with buttons at the first page, and with links at the last',
        template: html`<hmi-pagination
                label="Pages of results, top"
                page="1"
                total="20"
            ></hmi-pagination
            ><hmi-pagination
                label="Pages of results, bottom"
                href="?page={page}"
                page="20"
                total="20"
            ></hmi-pagination>`,
    },
    {
        name: 'hmi-file-upload with a label, a hint, an error, a required field, a prompt and disabled',
        template: html`<hmi-file-upload label="Attachments" hint="PDF only" accept=".pdf" multiple></hmi-file-upload
            ><hmi-file-upload label="Resume" required error="A resume is required."></hmi-file-upload
            ><hmi-file-upload label="Scan" prompt="Drop a scan"></hmi-file-upload
            ><hmi-file-upload label="Off" hint="Not now" disabled></hmi-file-upload>`,
    },
    {
        name: 'hmi-file-upload named by the host ARIA or by a label on the page',
        template: html`<hmi-file-upload aria-label="Attachments"></hmi-file-upload
            ><label for="axe-upload">Photo</label
            ><hmi-file-upload id="axe-upload"></hmi-file-upload
            ><label>Scan <hmi-file-upload hint="PDF only"></hmi-file-upload></label>`,
    },
    {
        name: 'hmi-checkbox checked, mixed, with a hint, an error, required and disabled',
        template: html`<hmi-checkbox label="Accept terms" hint="Read them first" checked></hmi-checkbox
            ><hmi-checkbox label="Select all" indeterminate></hmi-checkbox
            ><hmi-checkbox label="Consent" required error="Consent is required."></hmi-checkbox
            ><hmi-checkbox label="Off" disabled checked></hmi-checkbox>`,
    },
    {
        name: 'hmi-checkbox named by the host ARIA or by a label on the page',
        template: html`<hmi-checkbox aria-label="Select row 1"></hmi-checkbox
            ><span id="axe-row">Row 2</span><hmi-checkbox aria-labelledby="axe-row"></hmi-checkbox
            ><label for="axe-terms">Terms</label
            ><hmi-checkbox id="axe-terms"></hmi-checkbox
            ><label>News <hmi-checkbox></hmi-checkbox></label>`,
    },
    {
        name: 'hmi-checkbox-group ticked, with option hints, a hint, select all, an error, horizontal over its max and disabled',
        template: html`<hmi-checkbox-group name="axe-notify" label="Notify me by" min="1" hint="Pick at least one" select-all="All channels" .value=${['email']} .options=${[{ value: 'email', label: 'Email' }, { value: 'sms', label: 'Text message', hint: 'Standard rates apply' }, { value: 'fax', label: 'Fax', disabled: true }]}></hmi-checkbox-group
            ><hmi-checkbox-group name="axe-alarm" label="Alarm channels" required error="Choose at least one channel." .options=${[{ value: 'siren', label: 'Siren' }, { value: 'beacon', label: 'Beacon' }]}></hmi-checkbox-group
            ><hmi-checkbox-group name="axe-days" label="Days" orientation="horizontal" max="2" .value=${['mon', 'tue', 'wed']} .options=${[{ value: 'mon', label: 'Mon' }, { value: 'tue', label: 'Tue' }, { value: 'wed', label: 'Wed' }]}></hmi-checkbox-group
            ><hmi-checkbox-group name="axe-off" label="Off" disabled select-all .options=${[{ value: 'a', label: 'A' }]}></hmi-checkbox-group>`,
    },
    {
        name: 'hmi-checkbox-group named by the host ARIA or by a label on the page',
        template: html`<hmi-checkbox-group name="axe-cg1" aria-label="Extras" .options=${[{ value: 'a', label: 'Gift wrap' }]}></hmi-checkbox-group
            ><span id="axe-cg">Toppings</span><hmi-checkbox-group name="axe-cg2" aria-labelledby="axe-cg" .options=${[{ value: 'a', label: 'Cheese' }]}></hmi-checkbox-group
            ><label for="axe-cg3">Sizes</label
            ><hmi-checkbox-group id="axe-cg3" name="axe-cg3" .options=${[{ value: 'a', label: 'Small' }]}></hmi-checkbox-group
            ><label>Colours <hmi-checkbox-group name="axe-cg4" .options=${[{ value: 'a', label: 'Red' }]}></hmi-checkbox-group></label>`,
    },
    {
        name: 'hmi-switch on, with a hint, an error, required and disabled',
        template: html`<hmi-switch label="Notifications" hint="On the tablet" checked></hmi-switch
            ><hmi-switch label="Consent" required error="Consent is required."></hmi-switch
            ><hmi-switch label="Off" disabled checked></hmi-switch>`,
    },
    {
        name: 'hmi-switch named by the host ARIA or by a label on the page',
        template: html`<hmi-switch aria-label="Dark mode"></hmi-switch
            ><span id="axe-sw">Night shift</span><hmi-switch aria-labelledby="axe-sw"></hmi-switch
            ><label for="axe-sound">Sound</label
            ><hmi-switch id="axe-sound"></hmi-switch
            ><label>Alerts <hmi-switch></hmi-switch></label>`,
    },
    {
        name: 'hmi-radio in a fieldset group, checked, with a hint, an error, required and disabled',
        template: html`<fieldset><legend>Size</legend
            ><hmi-radio name="axe-size" value="sm" label="Small" hint="The default" checked></hmi-radio
            ><hmi-radio name="axe-size" value="md" label="Medium"></hmi-radio
            ><hmi-radio name="axe-size" value="lg" label="Large" disabled></hmi-radio></fieldset
            ><fieldset><legend>Shift</legend
            ><hmi-radio name="axe-shift" value="early" label="Early" required error="Choose a shift."></hmi-radio
            ><hmi-radio name="axe-shift" value="late" label="Late" required></hmi-radio></fieldset>`,
    },
    {
        name: 'hmi-radio named by the host ARIA or by a label on the page',
        template: html`<hmi-radio name="axe-align" value="a" aria-label="Align start"></hmi-radio
            ><span id="axe-rd">Align centre</span><hmi-radio name="axe-align" value="b" aria-labelledby="axe-rd"></hmi-radio
            ><label for="axe-end">Align end</label
            ><hmi-radio name="axe-align" value="c" id="axe-end"></hmi-radio
            ><label><hmi-radio name="axe-align" value="d"></hmi-radio> Justify</label>`,
    },
    {
        name: 'hmi-radio-group chosen, with option hints, a hint, an error, required, horizontal and disabled',
        template: html`<hmi-radio-group name="axe-plan" label="Plan" value="pro" hint="Change it later" .options=${[{ value: 'free', label: 'Free', hint: 'Up to 3 projects' }, { value: 'pro', label: 'Pro' }, { value: 'team', label: 'Team', disabled: true }]}></hmi-radio-group
            ><hmi-radio-group name="axe-tier" label="Tier" required error="Choose a tier." .options=${[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}></hmi-radio-group
            ><hmi-radio-group name="axe-shift" label="Shift" orientation="horizontal" value="late" .options=${[{ value: 'early', label: 'Early' }, { value: 'late', label: 'Late' }]}></hmi-radio-group
            ><hmi-radio-group name="axe-off" label="Off" disabled .options=${[{ value: 'a', label: 'A' }]}></hmi-radio-group>`,
    },
    {
        name: 'hmi-radio-group named by the host ARIA or by a label on the page',
        template: html`<hmi-radio-group name="axe-g1" aria-label="Billing" .options=${[{ value: 'a', label: 'Monthly' }]}></hmi-radio-group
            ><span id="axe-rg">Region</span><hmi-radio-group name="axe-g2" aria-labelledby="axe-rg" .options=${[{ value: 'a', label: 'North' }]}></hmi-radio-group
            ><label for="axe-g3">Units</label
            ><hmi-radio-group id="axe-g3" name="axe-g3" .options=${[{ value: 'a', label: 'Metric' }]}></hmi-radio-group
            ><label>Theme <hmi-radio-group name="axe-g4" .options=${[{ value: 'a', label: 'Light' }]}></hmi-radio-group></label>`,
    },
    {
        name: 'hmi-segmented-control chosen, with an icon, a hint, an error, required, a disabled segment and disabled',
        template: html`<hmi-segmented-control name="axe-view" label="View" value="board" hint="Saved per project" .options=${[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }, { value: 'map', label: 'Map', disabled: true }]}><svg slot="icon-list" viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="2" /></svg></hmi-segmented-control
            ><hmi-segmented-control name="axe-range" label="Range" required error="Choose a range." .options=${[{ value: 'd', label: 'Day' }, { value: 'w', label: 'Week' }]}></hmi-segmented-control
            ><hmi-segmented-control name="axe-dens" label="Density" size="small" full-width value="cozy" .options=${[{ value: 'compact', label: 'Compact' }, { value: 'cozy', label: 'Cozy' }]}></hmi-segmented-control
            ><hmi-segmented-control name="axe-seg-off" label="Off" disabled value="a" .options=${[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}></hmi-segmented-control>`,
    },
    {
        name: 'hmi-segmented-control named by the host ARIA or by a label on the page',
        template: html`<hmi-segmented-control name="axe-s1" aria-label="Layout" .options=${[{ value: 'a', label: 'Rows' }]}></hmi-segmented-control
            ><span id="axe-sc">Zoom</span><hmi-segmented-control name="axe-s2" aria-labelledby="axe-sc" .options=${[{ value: 'a', label: 'Fit' }]}></hmi-segmented-control
            ><label for="axe-s3">Units</label
            ><hmi-segmented-control id="axe-s3" name="axe-s3" .options=${[{ value: 'a', label: 'Metric' }]}></hmi-segmented-control
            ><label>Theme <hmi-segmented-control name="axe-s4" .options=${[{ value: 'a', label: 'Light' }]}></hmi-segmented-control></label>`,
    },
    {
        name: 'hmi-slider with a hint, the value, marks, an error, a stop dot, snapping and disabled',
        template: html`<hmi-slider name="axe-vol" label="Volume" hint="Keep it down" value="70" show-value format-value="{value}%" .marks=${[{ value: 0, label: 'Empty' }, { value: 30, label: 'Low' }, { value: 70, label: 'High' }, { value: 100, label: 'Full' }]}></hmi-slider
            ><hmi-slider name="axe-gain" label="Gain" error="Too loud." stop-indicator value="20"></hmi-slider
            ><hmi-slider name="axe-fan" label="Fan" snap-to-marks value="60" .marks=${[0, 25, 60, 100]}></hmi-slider
            ><hmi-slider name="axe-sl-off" label="Off" disabled value="40" .marks=${[50]}></hmi-slider>`,
    },
    {
        name: 'hmi-slider named by the host ARIA or by a label on the page',
        template: html`<hmi-slider name="axe-r1" aria-label="Balance"></hmi-slider
            ><span id="axe-sl">Treble</span><hmi-slider name="axe-r2" aria-labelledby="axe-sl"></hmi-slider
            ><label for="axe-r3">Bass</label
            ><hmi-slider id="axe-r3" name="axe-r3"></hmi-slider
            ><label>Brightness <hmi-slider name="axe-r4"></hmi-slider></label>`,
    },
    {
        name: 'hmi-slider range with a hint, both values, marks, an error, snapping, disabled and the host ARIA',
        template: html`<hmi-slider range name="axe-price" label="Price" hint="In euros" value-start="40" value-end="120" max="200" show-value format-value="€{value}" .marks=${[{ value: 0, label: '€0' }, { value: 100, label: '€100' }, { value: 200, label: '€200' }]}></hmi-slider
            ><hmi-slider range name="axe-band" label="Alarm band" label-start="Low alarm" label-end="High alarm" error="Too wide." value-start="10" value-end="30" max="40"></hmi-slider
            ><hmi-slider range name="axe-rfan" label="Fan" snap-to-marks .marks=${[0, 25, 60, 100]}></hmi-slider
            ><hmi-slider range name="axe-roff" label="Off" disabled></hmi-slider
            ><hmi-slider range name="axe-raria" aria-label="Balance"></hmi-slider
            ><span id="axe-rsl">Treble</span><hmi-slider range name="axe-rlb" aria-labelledby="axe-rsl"></hmi-slider
            ><label>Brightness <hmi-slider range name="axe-rlabel"></hmi-slider></label>`,
    },
    {
        name: 'hmi-value-scale-selector rated, half, with a hint, an error, required, readonly, a line icon and disabled',
        template: html`<hmi-value-scale-selector name="axe-rate" label="Rating" value="3" hint="Goes into the report"></hmi-value-scale-selector
            ><hmi-value-scale-selector name="axe-half" label="Half" allow-half value="2.5" size="large"></hmi-value-scale-selector
            ><hmi-value-scale-selector name="axe-req" label="Required" required error="Rate it first."></hmi-value-scale-selector
            ><hmi-value-scale-selector name="axe-avg" label="Average" value="4.3" readonly></hmi-value-scale-selector
            ><hmi-value-scale-selector name="axe-mood" label="Mood" value="2"><svg slot="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9" /></svg></hmi-value-scale-selector
            ><hmi-value-scale-selector name="axe-vs-off" label="Off" disabled value="2" size="small"></hmi-value-scale-selector>`,
    },
    {
        name: 'hmi-value-scale-selector named by the host ARIA or by a label on the page',
        template: html`<hmi-value-scale-selector name="axe-v1" aria-label="Service"></hmi-value-scale-selector
            ><span id="axe-vs">Taste</span><hmi-value-scale-selector name="axe-v2" aria-labelledby="axe-vs"></hmi-value-scale-selector
            ><label for="axe-v3">Speed</label
            ><hmi-value-scale-selector id="axe-v3" name="axe-v3"></hmi-value-scale-selector
            ><label>Comfort <hmi-value-scale-selector name="axe-v4"></hmi-value-scale-selector></label>`,
    },
    {
        name: 'hmi-multi-input with a hint, an error, groups, a mask, read-only and disabled',
        template: html`<hmi-multi-input label="Code" hint="Sent by SMS" autocomplete="one-time-code" value="123"></hmi-multi-input
            ><hmi-multi-input label="Expired" value="123456" error="That code has expired."></hmi-multi-input
            ><hmi-multi-input label="Key" type="text" length="8" group-size="4" value="ABCD12"></hmi-multi-input
            ><hmi-multi-input label="PIN" length="4" mask value="12"></hmi-multi-input
            ><hmi-multi-input label="Readonly" length="4" value="1234" readonly></hmi-multi-input
            ><hmi-multi-input label="Off" length="4" disabled></hmi-multi-input>`,
    },
    {
        name: 'hmi-multi-input named by the host ARIA or by a label on the page',
        template: html`<hmi-multi-input aria-label="Code" length="4"></hmi-multi-input
            ><label for="axe-code">Code</label
            ><hmi-multi-input id="axe-code" length="4"></hmi-multi-input
            ><label>PIN <hmi-multi-input length="4"></hmi-multi-input></label>`,
    },
    {
        name: 'hmi-number-input with a hint, an error, at its bound, read-only, disabled and with chevrons',
        template: html`<hmi-number-input label="Quantity" hint="Between 1 and 99" min="1" max="99" value="99"></hmi-number-input
            ><hmi-number-input label="Seats" value="120" error="Too many."></hmi-number-input
            ><hmi-number-input label="Readonly" value="4" readonly></hmi-number-input
            ><hmi-number-input label="Off" value="3" disabled></hmi-number-input
            ><hmi-number-input label="Price" value="19.99" step="0.01" steppers="chevrons"></hmi-number-input>`,
    },
    {
        name: 'hmi-number-input named by the host ARIA or by a label on the page',
        template: html`<hmi-number-input aria-label="Quantity" value="2"></hmi-number-input
            ><label for="axe-guests">Guests</label
            ><hmi-number-input id="axe-guests"></hmi-number-input
            ><label>Seats <hmi-number-input placeholder="0"></hmi-number-input></label>`,
    },
    {
        name: 'hmi-password-input with a hint, an error, a counter, revealed and disabled',
        template: html`<hmi-password-input
                label="Password"
                hint="12 characters or more"
                required
            ></hmi-password-input
            ><hmi-password-input label="Confirm" value="x" error="Does not match"></hmi-password-input
            ><hmi-password-input
                label="Passphrase"
                counter
                maxlength="64"
                value="correct horse"
                revealed
            ></hmi-password-input
            ><hmi-password-input label="Old" value="secret" disabled></hmi-password-input>`,
    },
    {
        name: 'hmi-password-input named by the host ARIA or by a label on the page',
        template: html`<hmi-password-input aria-label="PIN"></hmi-password-input
            ><label for="axe-passphrase">Passphrase</label
            ><hmi-password-input id="axe-passphrase"></hmi-password-input
            ><label>Secret <hmi-password-input></hmi-password-input></label>`,
    },
    {
        name: 'hmi-progress',
        template: html`<hmi-progress value="3" max="7" show-value value-text="3 of 7 files"
            ><span slot="label">Backup</span></hmi-progress
        >`,
    },
    {
        name: 'hmi-progress named by aria-label, indeterminate',
        template: html`<hmi-progress indeterminate aria-label="Syncing"></hmi-progress>`,
    },
    {
        name: 'hmi-progress with a value that is not a number',
        template: html`<hmi-progress value="abc" max="0" label="Upload"></hmi-progress>`,
    },
    {
        name: 'hmi-scroll-area, a labelled region',
        template: html`<hmi-scroll-area
            max-height="80"
            tabindex="0"
            role="region"
            aria-label="Release notes"
            >${Array.from({ length: 8 }, (_, i) => html`<p>Change ${i + 1}</p>`)}</hmi-scroll-area
        >`,
    },
    {
        name: 'hmi-scroll-area with focusable content',
        template: html`<hmi-scroll-area orientation="horizontal" style="width: 120px"
            ><div style="display: flex; gap: 8px; width: max-content">
                ${Array.from({ length: 6 }, (_, i) => html`<button type="button">Item ${i + 1}</button>`)}
            </div></hmi-scroll-area
        >`,
    },
    {
        name: 'hmi-search-input with a hint, an error, a counter, the clear button and disabled',
        template: html`<hmi-search-input label="Search" hint="Names and tags"></hmi-search-input
            ><hmi-search-input label="Filter" value="zzz" error="No results."></hmi-search-input
            ><hmi-search-input label="Query" counter maxlength="40" value="accordion"></hmi-search-input
            ><hmi-search-input label="Off" value="tabs" disabled></hmi-search-input>`,
    },
    {
        name: 'hmi-search-input named by the host ARIA or by a label on the page, in a search landmark',
        template: html`<search
                ><hmi-search-input aria-label="Search the site" value="tabs"></hmi-search-input
            ></search
            ><label for="axe-find">Find</label
            ><hmi-search-input id="axe-find"></hmi-search-input
            ><label>Look up <hmi-search-input value="tabs"></hmi-search-input></label>`,
    },
    {
        name: 'hmi-skeleton',
        template: html`<hmi-skeleton variant="circle" width="40"></hmi-skeleton>`,
    },
    {
        name: 'hmi-skeleton in a region that is loading',
        template: html`<section aria-busy="true" aria-label="Profile"
            ><hmi-skeleton width="80%"></hmi-skeleton><hmi-skeleton variant="rect" height="24"></hmi-skeleton
        ></section>`,
    },
    {
        name: 'hmi-spacer, between two paragraphs and in a row',
        template: html`<p>Above</p>
            <hmi-spacer size="large"></hmi-spacer>
            <p>Below</p>
            <div style="display: flex"><span>Start</span><hmi-spacer grow></hmi-spacer><span>End</span></div>`,
    },
    {
        name: 'hmi-spinner',
        template: html`<hmi-spinner label="Fetching"></hmi-spinner>`,
    },
    {
        name: 'hmi-spinner decorative, in a button',
        template: html`<hmi-button
            ><hmi-spinner slot="left-icon" size="small" label=""></hmi-spinner>Saving</hmi-button
        >`,
    },
    {
        name: 'hmi-stat',
        template: html`<hmi-stat trend="up"
            ><span slot="label">Revenue</span><span slot="value">$12.4k</span
            ><span slot="delta">8%</span
            ><span slot="help-text">vs last month</span></hmi-stat
        >`,
    },
    {
        name: 'hmi-stat with an image icon and no label',
        template: html`<hmi-stat trend="down" tone="positive"
            ><img slot="icon" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" /><span
                slot="value"
                >12</span
            ></hmi-stat
        >`,
    },
    {
        name: 'hmi-stepper with buttons, a link, a description, a step reached ahead, and a finished stepper',
        template: html`<hmi-stepper label="Checkout" current="cart" reached="pay"
                ><hmi-stepper-item value="cart"
                    >Cart<span slot="description">3 items</span></hmi-stepper-item
                ><hmi-stepper-item value="address" href="#address"
                    >Address</hmi-stepper-item
                ><hmi-stepper-item value="pay">Payment</hmi-stepper-item
                ><hmi-stepper-item value="done">Review</hmi-stepper-item></hmi-stepper
            ><hmi-stepper label="Order" complete orientation="vertical"
                ><hmi-stepper-item>Ordered</hmi-stepper-item
                ><hmi-stepper-item>Shipped</hmi-stepper-item></hmi-stepper
            >`,
        /* The steps are list items through their ElementInternals, which
           axe doesn't read: it sees the list's children as their buttons and
           text. Chromium's tree has list > listitem, which
           stepper-item.test.ts checks through the role. */
        off: ['aria-required-children'],
    },
    {
        name: 'hmi-tabs with panels, badges, an icon and a disabled tab; underline links; and a vertical list',
        template: html`<hmi-tabs label="Folders" value="sent"
                ><hmi-tab value="inbox" badge="12"
                    ><svg slot="icon" viewBox="0 0 1 1" aria-hidden="true"></svg>Inbox</hmi-tab
                ><hmi-tab value="sent">Sent</hmi-tab
                ><hmi-tab value="spam" disabled>Spam</hmi-tab
                ><hmi-tab-panel slot="panel" value="inbox">Twelve unread</hmi-tab-panel
                ><hmi-tab-panel slot="panel" value="sent"
                    ><a href="#sent">Sent this week</a></hmi-tab-panel
                ><hmi-tab-panel slot="panel" value="spam">None</hmi-tab-panel></hmi-tabs
            ><hmi-tabs label="Account" variant="underline" value="team"
                ><hmi-tab value="profile" href="#profile">Profile</hmi-tab
                ><hmi-tab value="team" href="#team">Team</hmi-tab></hmi-tabs
            ><hmi-tabs label="Settings" orientation="vertical" full-width
                ><hmi-tab value="general">General</hmi-tab
                ><hmi-tab value="advanced">Advanced</hmi-tab
                ><hmi-tab-panel slot="panel" value="general">Language</hmi-tab-panel
                ><hmi-tab-panel slot="panel" value="advanced">Logs</hmi-tab-panel></hmi-tabs
            >`,
    },
    {
        name: 'hmi-text, a paragraph with an inline run and a truncated line',
        template: html`<hmi-text role="paragraph"
                >Updated <hmi-text inline tone="muted">2 minutes ago</hmi-text> by
                <a href="#">Ada</a>.</hmi-text
            ><hmi-text truncate size="small" style="width: 120px"
                >A line far too long to fit in its box</hmi-text
            >`,
    },
    {
        name: 'hmi-textarea with a label, a hint, an error, and read-only',
        template: html`<hmi-textarea
                label="About you"
                hint="240 characters at most"
                required
            ></hmi-textarea
            ><hmi-textarea label="Feedback" value="x" error="Describe it"></hmi-textarea
            ><hmi-textarea label="Terms" value="Read only" readonly></hmi-textarea
            ><hmi-textarea label="Notes" value="Off" disabled></hmi-textarea>`,
    },
    {
        name: 'hmi-textarea with a character counter, under and over its limit',
        template: html`<hmi-textarea
                label="Bio"
                hint="Shown on your profile"
                counter
                maxlength="280"
                value="Operator"
            ></hmi-textarea
            ><hmi-textarea
                label="Reply"
                counter
                maxlength="4"
                value="Too long"
                error="Keep it short"
            ></hmi-textarea>`,
    },
    {
        name: 'hmi-textarea named by the host ARIA or by a label on the page',
        template: html`<hmi-textarea aria-label="Comments"></hmi-textarea
            ><span id="axe-summary">Summary</span
            ><hmi-textarea aria-labelledby="axe-summary"></hmi-textarea
            ><label for="axe-directions">Directions</label
            ><hmi-textarea id="axe-directions"></hmi-textarea
            ><label>Address <hmi-textarea></hmi-textarea></label>`,
    },
    {
        name: 'hmi-visually-hidden, naming an icon button and holding a skip link',
        template: html`<hmi-visually-hidden
                ><a href="#main">Skip to content</a></hmi-visually-hidden
            ><button type="button">
                <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                    <circle cx="9" cy="9" r="5" />
                </svg>
                <hmi-visually-hidden>Search</hmi-visually-hidden>
            </button>
            <h2><hmi-visually-hidden>Account settings</hmi-visually-hidden></h2>`,
    },
    {
        name: 'hmi-accordion, two of them with the same headings, one open, a disabled section and a rich heading',
        template: html`<div
            ><hmi-accordion
                ><hmi-accordion-item heading="Shipping" open
                    >Ships in two days. <a href="#returns">Returns</a></hmi-accordion-item
                ><hmi-accordion-item heading="Returns">Free for 30 days.</hmi-accordion-item
                ><hmi-accordion-item heading="Gift wrap" disabled>Not yet.</hmi-accordion-item
                ><hmi-accordion-item
                    ><span slot="heading">Install with <code>pnpm add</code></span>Run it.</hmi-accordion-item
                ></hmi-accordion
            ><hmi-accordion multiple level="2"
                ><hmi-accordion-item heading="Shipping" open>Ships in a week.</hmi-accordion-item
                ><hmi-accordion-item heading="Returns" open>Free for 14 days.</hmi-accordion-item
            ></hmi-accordion
        ></div>`,
    },
    {
        name: 'hmi-carousel, labelled with autoplay and named slides, and one without a label with images',
        /* The scroller stays out of the Tab order, as the WAI-ARIA carousel
           pattern has it: its buttons and dots reach every slide. Without
           them it is a tab stop, which the next row checks. */
        off: ['scrollable-region-focusable'],
        template: html`<div
            ><hmi-carousel label="Highlights" auto-play="5000"
                ><hmi-carousel-item label="Throughput"
                    ><p>Line 2 ran at 96% this week. <a href="#report">Report</a></p></hmi-carousel-item
                ><hmi-carousel-item label="Downtime"><p>Two stops, 14 minutes.</p></hmi-carousel-item
                ><hmi-carousel-item><p>Third</p></hmi-carousel-item></hmi-carousel
            ><hmi-carousel no-loop
                ><hmi-carousel-item><img alt="Line 1 at dawn" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></hmi-carousel-item
                ><hmi-carousel-item><img alt="The control room" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></hmi-carousel-item
            ></hmi-carousel
        ></div>`,
    },
    {
        name: 'hmi-carousel without arrows or a picker: the scroller is a tab stop',
        template: html`<hmi-carousel label="Plant photos" arrows="none" indicator="counter"
            ><hmi-carousel-item><img alt="Line 1 at dawn" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></hmi-carousel-item
            ><hmi-carousel-item><img alt="The control room" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></hmi-carousel-item
        ></hmi-carousel>`,
    },
    {
        name: 'hmi-carousel in each indicator and variant: numbers, segments, labels, a scrubber, inline arrows, a bar, the sides',
        /* As above: the pickers and arrows reach every slide. */
        off: ['scrollable-region-focusable'],
        template: html`<div
            ><hmi-carousel label="Numbers" indicator="numbers" variant="ring"
                ><hmi-carousel-item label="Throughput"><p>96%</p></hmi-carousel-item
                ><hmi-carousel-item><p>Two stops</p></hmi-carousel-item></hmi-carousel
            ><hmi-carousel label="Segments" indicator="segments" variant="split" placement="end"
                ><hmi-carousel-item><p>One</p></hmi-carousel-item
                ><hmi-carousel-item><p>Two</p></hmi-carousel-item></hmi-carousel
            ><hmi-carousel label="Labels" indicator="labels" variant="inline" peek
                ><hmi-carousel-item label="Spring"><p>One</p></hmi-carousel-item
                ><hmi-carousel-item label="Summer"><p>Two</p></hmi-carousel-item></hmi-carousel
            ><hmi-carousel label="Scrubber" indicator="scrubber" variant="inline" surface="bar"
                ><hmi-carousel-item label="Spring"><p>One</p></hmi-carousel-item
                ><hmi-carousel-item label="Summer"><p>Two</p></hmi-carousel-item></hmi-carousel
            ><hmi-carousel label="Sides" variant="tonal" placement="sides" surface="pill" indicator="counter"
                ><hmi-carousel-item><p>One</p></hmi-carousel-item
                ><hmi-carousel-item><p>Two</p></hmi-carousel-item></hmi-carousel
        ></div>`,
    },
    {
        name: 'hmi-list with avatars, a labelled avatar, start and end slots, named by the host',
        template: html`<hmi-list
            aria-label="Team"
            .items=${[
                {
                    id: 1,
                    avatar: 'Ada Lovelace',
                    title: 'Ada Lovelace',
                    subtitle: 'Computing pioneer',
                    end: 'Online',
                },
                {
                    id: 2,
                    avatar: {
                        name: 'Grace Hopper',
                        label: 'Assigned to Grace Hopper',
                    },
                    title: 'Replace the pump seal',
                },
                { id: 3, avatar: 'Alan Turing', title: 'Fire drill' },
            ]}
            ><svg slot="start-3" viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" /></svg
            ><b slot="end-2">Thu</b></hmi-list
        >`,
    },
    {
        name: 'hmi-list reorderable, with a slotted title',
        template: html`<hmi-list
            reorderable
            .items=${[{ id: 'a', title: 'Inbox' }, { id: 'b' }, { id: 'c', subtitle: 'Older' }]}
            ><b slot="title-b">Drafts</b></hmi-list
        >`,
    },
    {
        name: 'hmi-image described, decorative, with sources and slotted',
        template: html`<hmi-image
                ratio="16/9"
                alt="A green field"
                src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'/%3E"
            ></hmi-image
            ><hmi-image
                alt=""
                src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'/%3E"
            ></hmi-image
            ><hmi-image
                alt="A green field"
                src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'/%3E"
                .sources=${[{ srcset: 'data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27/%3E', type: 'image/svg+xml' }]}
            ></hmi-image
            ><hmi-image
                ><img
                    alt="A green field"
                    src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'/%3E" /></hmi-image
        >`,
    },
    {
        name: 'hmi-image with nothing to show, described, decorative and with a slotted fallback',
        template: html`<hmi-image alt="A green field" ratio="2"></hmi-image
            ><hmi-image alt="" ratio="2"></hmi-image
            ><hmi-image alt="A green field" ratio="2"
                ><span slot="fallback">Image unavailable</span></hmi-image
            >`,
    },
    {
        name: 'hmi-timeline with every variant, a divider, a rich heading, a slotted icon and a time',
        template: html`<hmi-timeline divider
            ><hmi-timeline-item heading="Created" variant="primary" time="09:24" datetime="2026-12-09T09:24"
                >Repository scaffolded.</hmi-timeline-item
            ><hmi-timeline-item heading="Review booked" variant="info"></hmi-timeline-item
            ><hmi-timeline-item variant="success"
                ><a slot="heading" href="#ci">CI green</a
                ><svg slot="icon" viewBox="0 0 16 16" aria-hidden="true"></svg>Tests pass.</hmi-timeline-item
            ><hmi-timeline-item heading="Flaky test" variant="warning"></hmi-timeline-item
            ><hmi-timeline-item heading="Rolled back" variant="danger" variant-label="Alarm:"></hmi-timeline-item
            ><hmi-timeline-item heading="Awaiting review"></hmi-timeline-item
        ></hmi-timeline>`,
    },
    {
        name: 'hmi-tree with nested, disabled, loading and badged nodes, an icon and a rich label; a tree of links; and one named by the host',
        template: html`<hmi-tree label="Files" selected="main"
                ><hmi-tree-item value="src" label="src" expanded badge="2"
                    ><svg slot="icon" viewBox="0 0 1 1" aria-hidden="true"></svg
                    ><hmi-tree-item value="main" label="main.ts" badge="M" badge-variant="warning"></hmi-tree-item
                    ><hmi-tree-item value="old" label="old.ts" disabled></hmi-tree-item
                    ><hmi-tree-item value="lib" label="lib"
                        ><hmi-tree-item value="deep" label="deep.ts"></hmi-tree-item></hmi-tree-item
                ></hmi-tree-item
                ><hmi-tree-item value="remote" label="remote" has-children loading></hmi-tree-item
                ><hmi-tree-item value="readme"><b slot="label">README</b></hmi-tree-item></hmi-tree
            ><hmi-tree label="Docs" selected="intro"
                ><hmi-tree-item value="guide" label="Guide" href="#guide" expanded
                    ><hmi-tree-item value="intro" label="Introduction" href="#intro"></hmi-tree-item
                ></hmi-tree-item></hmi-tree
            ><hmi-tree aria-label="Outline"
                ><hmi-tree-item label="One"></hmi-tree-item></hmi-tree
            >`,
    },
    {
        name: 'hmi-table named, sorted, with row headers, cell kinds and actions; one with a caption that scrolls with nothing to focus; one empty',
        template: html`<div style="width: 160px"
            ><hmi-table
                label="People"
                row-key="id"
                sort-key="commits"
                .columns=${[
                    {
                        key: 'name',
                        label: 'Name',
                        kind: 'link',
                        href: '/people/{id}',
                    },
                    { key: 'commits', label: 'Commits', align: 'end' },
                    {
                        key: 'status',
                        label: 'Status',
                        sortable: false,
                        kind: 'badge',
                        badgeVariant: { active: 'success' },
                    },
                    {
                        key: 'id',
                        label: 'Actions',
                        sortable: false,
                        kind: 'actions',
                        actions: [{ label: 'Edit', value: 'edit' }],
                    },
                ]}
                .rows=${[
                    {
                        id: 'ada',
                        name: 'Ada Lovelace',
                        commits: 142,
                        status: 'active',
                    },
                    {
                        id: 'alan',
                        name: 'Alan Turing',
                        commits: 87,
                        status: 'idle',
                    },
                ]}
            ></hmi-table
            ><hmi-table
                no-sort
                .columns=${[
                    { key: 'a', label: 'Station' },
                    { key: 'b', label: 'Message' },
                ]}
                .rows=${[{ a: 'Press', b: 'Hydraulicpressuredropatstationfourlinetwo' }]}
                ><span slot="caption">Alarms</span></hmi-table
            ><hmi-table
                variant="plain"
                aria-label="Nobody"
                .columns=${[{ key: 'name', label: 'Name' }]}
            ></hmi-table
        ></div>`,
    },
    {
        name: 'hmi-table selectable, with some rows selected, its bar and buttons; one plain in a card with every row selected; one empty',
        template: html`<hmi-table
                selectable
                label="Alarms"
                row-key="id"
                .selected=${['p3']}
                .columns=${[
                    { key: 'alarm', label: 'Alarm' },
                    { key: 'area', label: 'Area' },
                ]}
                .rows=${[
                    { id: 'p3', alarm: 'Pump P-3 overheat', area: 'Line 2' },
                    { id: 'd4', alarm: 'Door 4 open', area: 'Bay B' },
                ]}
                ><hmi-button slot="bulk-actions" size="small"
                    >Acknowledge</hmi-button
                ></hmi-table
            ><hmi-card
                ><hmi-table
                    selectable
                    variant="plain"
                    label="Doors"
                    .selected=${['0']}
                    .columns=${[{ key: 'door', label: 'Door' }]}
                    .rows=${[{ door: 'Door 4' }]}
                ></hmi-table></hmi-card
            ><hmi-table
                selectable
                label="Nothing"
                .columns=${[{ key: 'door', label: 'Door' }]}
            ></hmi-table>`,
    },
    {
        name: 'hmi-table editable and selectable, a grid with a link, actions, read-only cells and a value that fails its check',
        template: html`<hmi-table
            editable
            selectable
            label="Recipes"
            row-key="id"
            .columns=${[
                {
                    key: 'recipe',
                    label: 'Recipe',
                    kind: 'link',
                    href: '/r/{id}',
                },
                {
                    key: 'temp',
                    label: 'Temp °C',
                    editable: true,
                    min: 1,
                    align: 'end',
                },
                { key: 'note', label: 'Note', editable: true },
                {
                    key: 'id',
                    label: 'Actions',
                    sortable: false,
                    kind: 'actions',
                    actions: [{ label: 'Open', value: 'open' }],
                },
            ]}
            .rows=${[
                { id: 'a', recipe: 'Base A', temp: 72, note: 'ok' },
                { id: 'f', recipe: 'Filling', temp: -5, note: '' },
            ]}
        ></hmi-table>`,
    },
    {
        name: 'hmi-modal open, with a title, a description, a form, a close button and actions',
        template: html`<hmi-modal
            open
            heading="Edit profile"
            description="Changes apply as soon as you save."
            .actions=${[
                { label: 'Cancel', value: 'cancel' },
                { label: 'Save', value: 'save', variant: 'primary' },
            ]}
            ><form id="profile">
                <hmi-input label="Name" name="name" value="Ada"></hmi-input></form
        ></hmi-modal>`,
    },
    {
        name: 'hmi-modal open, named by the host aria-label, with no title or close button',
        template: html`<hmi-modal open aria-label="Image preview" hide-close
            ><p>A preview.</p></hmi-modal
        >`,
    },
    {
        name: 'hmi-drawer open at the end, with a title, a description, a long body, a close button and actions',
        template: html`<hmi-drawer
            open
            side="end"
            heading="Filters"
            description="They narrow every mailbox until you clear them."
            .actions=${[
                { label: 'Clear', value: 'clear' },
                { label: 'Apply', value: 'apply', variant: 'primary' },
            ]}
            >${Array.from(
                { length: 40 },
                (_, i) => html`<p>Category ${i + 1}</p>`,
            )}</hmi-drawer
        >`,
    },
    {
        name: 'hmi-drawer open at the bottom, named by label, with no title or close button',
        template: html`<hmi-drawer open side="bottom" label="Quick actions" hide-close
            ><hmi-button>Share</hmi-button></hmi-drawer
        >`,
    },
    {
        name: 'hmi-command-palette open, with groups, descriptions, shortcuts, a disabled command and a slotted icon',
        template: html`<hmi-command-palette
            open
            hotkey="mod+k"
            .commands=${[
                {
                    value: 'new',
                    label: 'New document',
                    description: 'Start a blank page',
                    shortcut: '⌘N',
                    group: 'Create',
                },
                { value: 'folder', label: 'New folder', group: 'Create' },
                {
                    value: 'settings',
                    label: 'Go to settings',
                    group: 'Navigation',
                    disabled: true,
                },
                { value: 'help', label: 'Help' },
            ]}
            ><svg slot="icon-new" aria-hidden="true" width="16" height="16"></svg
        ></hmi-command-palette>`,
    },
    {
        name: 'hmi-command-palette open, filtered with marked letters, named by the host aria-label, with no placeholder',
        template: html`<hmi-command-palette
            open
            query="nwdoc"
            placeholder=""
            aria-label="Go anywhere"
            .commands=${[
                { value: 'new', label: 'New document', group: 'Create' },
                { value: 'folder', label: 'New folder', group: 'Create' },
            ]}
        ></hmi-command-palette>`,
    },
    {
        name: 'hmi-command-palette open with no match, and open while loading',
        template: html`<div>
            <hmi-command-palette
                open
                query="zzz"
                .commands=${[{ value: 'new', label: 'New document' }]}
            ></hmi-command-palette
            ><hmi-command-palette open loading filter="none"></hmi-command-palette>
        </div>`,
    },
    {
        name: 'hmi-confirm-dialog open, danger, with a title, a message and a field to type the name in',
        template: html`<hmi-confirm-dialog
            open
            variant="danger"
            heading="Delete the project?"
            description="Type the project's name to confirm."
            confirm-label="Delete project"
            ><hmi-input label="Project name"></hmi-input
        ></hmi-confirm-dialog>`,
    },
    {
        name: 'hmi-confirm-dialog open and loading, named by label, with no title',
        template: html`<hmi-confirm-dialog
            open
            loading
            label="Delete files"
            description="Delete the 3 selected files?"
        ></hmi-confirm-dialog>`,
    },
    {
        name: 'hmi-popover open, with a filter form, its trigger a button',
        template: html`<hmi-popover open
            ><hmi-button slot="trigger">Filters</hmi-button
            ><hmi-input label="Name contains" autofocus></hmi-input
            ><hmi-checkbox>Only active</hmi-checkbox
            ><hmi-button size="small">Apply</hmi-button></hmi-popover
        >`,
    },
    {
        name: 'hmi-popover open, with a menu, its icon trigger saying so',
        template: html`<hmi-popover open
            ><button slot="trigger" aria-label="Actions" aria-haspopup="menu">
                ⋮</button
            ><hmi-menu label="Actions"
                ><hmi-menu-item>Rename</hmi-menu-item
                ><hmi-menu-item danger>Delete</hmi-menu-item></hmi-menu
            ></hmi-popover
        >`,
    },
    {
        name: 'hmi-select with a label, a hint, a value, rich options and a disabled option, open',
        template: html`<hmi-select
            open
            label="Plan"
            hint="You can change it later."
            value="pro"
            .options=${[
                { value: 'free', label: 'Free' },
                { value: 'pro', label: 'Pro' },
                { value: 'team', label: 'Team' },
                { value: 'enterprise', label: 'Enterprise', disabled: true },
            ]}
            ><svg slot="icon-free" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" /></svg
            ><b slot="label-team">Team <small>(5+ seats)</small></b></hmi-select
        >`,
    },
    {
        name: 'hmi-select required with an error, named by the host aria-label, and disabled, closed',
        template: html`<hmi-select
                aria-label="Region"
                required
                error="Choose a region."
                .options=${[{ value: 'eu', label: 'Europe' }]}
            ></hmi-select
            ><hmi-select
                label="Locked"
                disabled
                value="eu"
                .options=${[{ value: 'eu', label: 'Europe' }]}
            ></hmi-select>`,
    },
    {
        name: 'hmi-combobox with a label, a hint, a value, a long list of rich options and a disabled one, open',
        template: html`<hmi-combobox
            open
            label="City"
            hint="Where you live."
            value="c20"
            .options=${[
                ...Array.from({ length: 30 }, (_, i) => ({
                    value: `c${i}`,
                    label: `City ${i + 1}`,
                    description: i % 3 === 0 ? 'A capital' : undefined,
                })),
                { value: 'closed', label: 'Closed city', disabled: true },
            ]}
            ><svg slot="icon-c0" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" /></svg
            ><b slot="label-c1">City 2 <small>(old town)</small></b></hmi-combobox
        >`,
    },
    {
        name: 'hmi-combobox open with no match, and open while loading',
        template: html`<hmi-combobox
                open
                label="Empty"
                filter="none"
                .options=${[]}
            ></hmi-combobox
            ><hmi-combobox
                open
                loading
                aria-label="Server search"
                .options=${[]}
            ></hmi-combobox>`,
    },
    {
        name: 'hmi-combobox required with an error, named by a page label, and disabled, closed',
        template: html`<label for="axe-combobox">Region</label
            ><hmi-combobox
                id="axe-combobox"
                required
                error="Choose a region."
                .options=${[{ value: 'eu', label: 'Europe' }]}
            ></hmi-combobox
            ><hmi-combobox
                label="Locked"
                disabled
                value="eu"
                .options=${[{ value: 'eu', label: 'Europe' }]}
            ></hmi-combobox>`,
    },
    {
        name: 'hmi-combobox multiple and creatable, with chips, a hint and typed text, open',
        template: html`<hmi-combobox
            open
            multiple
            creatable
            label="Recipients"
            hint="Pick people, or type a new name."
            query="mar"
            .value=${['ada', 'grace', 'Hedy Lamarr']}
            .options=${[
                { value: 'ada', label: 'Ada Lovelace' },
                { value: 'grace', label: 'Grace Hopper' },
                { value: 'margaret', label: 'Margaret Hamilton' },
                { value: 'mary', label: 'Mary Somerville', disabled: true },
            ]}
        ></hmi-combobox>`,
    },
    {
        name: 'hmi-combobox multiple, required with an error, and disabled with chips, closed',
        template: html`<hmi-combobox
                multiple
                required
                label="To"
                error="Pick someone."
                .options=${[{ value: 'ada', label: 'Ada Lovelace' }]}
            ></hmi-combobox
            ><hmi-combobox
                multiple
                disabled
                label="Locked"
                .value=${['ada']}
                .options=${[{ value: 'ada', label: 'Ada Lovelace' }]}
            ></hmi-combobox>`,
    },
    {
        name: 'hmi-combobox multiple with its chips outside, past max-chips, and inside, shown all',
        template: html`<hmi-combobox
                multiple
                chip-position="outside"
                max-chips="2"
                label="Recipients"
                hint="Pick people."
                .value=${['ada', 'grace', 'margaret']}
                .options=${[
                    { value: 'ada', label: 'Ada Lovelace' },
                    { value: 'grace', label: 'Grace Hopper' },
                    { value: 'margaret', label: 'Margaret Hamilton' },
                ]}
            ></hmi-combobox
            ><hmi-combobox
                multiple
                max-chips="1"
                label="Reviewers"
                .value=${['ada', 'grace']}
                .options=${[
                    { value: 'ada', label: 'Ada Lovelace' },
                    { value: 'grace', label: 'Grace Hopper' },
                ]}
            ></hmi-combobox>`,
    },
    {
        name: 'hmi-date-picker with a label, a hint and a value, its calendar open',
        template: html`<hmi-date-picker
            open
            label="Start"
            hint="The first day of the trip."
            value="2026-05-15"
            min="2026-05-04"
        ></hmi-date-picker>`,
    },
    {
        name: 'hmi-date-picker range, its calendar open',
        template: html`<hmi-date-picker
            open
            mode="range"
            label="Stay"
            .value=${{ start: '2026-05-12', end: '2026-05-18' }}
        ></hmi-date-picker>`,
    },
    {
        name: 'hmi-date-picker in Arabic, right to left, its calendar open',
        template: html`<hmi-date-picker
            open
            dir="rtl"
            lang="ar-EG"
            label="التاريخ"
            value="2026-05-15"
        ></hmi-date-picker>`,
    },
    {
        name: 'hmi-date-picker required with an error, named by a page label, by aria-label, and disabled, closed',
        template: html`<label for="axe-date">Due</label
            ><hmi-date-picker
                id="axe-date"
                required
                error="Pick a date."
            ></hmi-date-picker
            ><hmi-date-picker aria-label="Due (aria-label)" value="2026-05-15"></hmi-date-picker
            ><hmi-date-picker
                label="Locked"
                disabled
                value="2026-05-15"
            ></hmi-date-picker>`,
    },
    {
        name: 'hmi-color-picker with a label, a hint and a value, its panel open',
        template: html`<hmi-color-picker
            open
            label="Accent"
            hint="Used for links."
            value="#6b86b3"
        ></hmi-color-picker>`,
    },
    {
        name: 'hmi-color-picker with alpha, in right to left, its panel open',
        template: html`<hmi-color-picker
            open
            alpha
            dir="rtl"
            label="اللون"
            value="#c0524c80"
        ></hmi-color-picker>`,
    },
    {
        name: 'hmi-color-picker swatches only, no colour, its panel open',
        template: html`<hmi-color-picker
            open
            swatches-only
            label="Tag"
        ></hmi-color-picker>`,
    },
    {
        name: 'hmi-color-picker required with an error, named by a page label, by aria-label, and disabled, closed',
        template: html`<label for="axe-colour">Brand</label
            ><hmi-color-picker
                id="axe-colour"
                required
                error="Pick a colour."
            ></hmi-color-picker
            ><hmi-color-picker aria-label="Text colour" value="#5c9a6a"></hmi-color-picker
            ><hmi-color-picker
                label="Locked"
                disabled
                value="#5c9a6a"
            ></hmi-color-picker>`,
    },
    {
        name: 'hmi-context-menu open, a focusable row with a menu of a group, a checkbox, a link and a disabled item',
        template: html`<hmi-context-menu open
            ><div slot="trigger" tabindex="0">report-q3.pdf</div
            ><hmi-menu slot="menu" label="File actions"
                ><hmi-menu-group label="Edit"
                    ><hmi-menu-item value="copy" shortcut="⌘C">Copy</hmi-menu-item
                    ><hmi-menu-item value="rename">Rename</hmi-menu-item></hmi-menu-group
                ><hmi-menu-item value="pin" type="checkbox" checked>Pinned</hmi-menu-item
                ><hmi-menu-separator></hmi-menu-separator
                ><hmi-menu-item value="docs" href="#docs">Help</hmi-menu-item
                ><hmi-menu-item value="share" disabled>Share</hmi-menu-item
                ><hmi-menu-item value="delete" danger>Delete</hmi-menu-item></hmi-menu
            ></hmi-context-menu
        >`,
    },
    {
        name: 'hmi-hover-card open, a profile behind a link',
        template: html`<hmi-hover-card open align="start"
            ><hmi-link slot="trigger" href="#ada">@ada</hmi-link
            ><div>
                <hmi-heading level="3" size="small">Ada Lovelace</hmi-heading>
                <hmi-text size="small" tone="muted">Mathematician.</hmi-text>
                <hmi-link href="#ada-profile">Profile</hmi-link>
                <hmi-button size="small">Follow</hmi-button>
            </div></hmi-hover-card
        >`,
    },
    {
        name: 'hmi-hover-card open, its trigger a button',
        template: html`<hmi-hover-card open
            ><hmi-button slot="trigger" variant="secondary">Press 4</hmi-button
            ><p>Running, 412 strokes.</p></hmi-hover-card
        >`,
    },
    {
        name: 'hmi-toast, empty',
        template: html`<hmi-toast></hmi-toast>`,
    },
    {
        name: 'hmi-toast with a toast of each tone, a link and an action',
        template: html`<hmi-toast max="0"></hmi-toast>`,
        setup: () => {
            const link = document.createElement('a');
            link.href = '#undo';
            link.textContent = 'Open the file';
            toast.info('New version', 'Reload to update.', { duration: 0 });
            toast.success('Saved', link, { duration: 0 });
            toast.warning('Low storage', undefined, { duration: 0 });
            toast.danger('Upload failed', 'Could not reach the server.', {
                duration: 0,
                action: { label: 'Retry', onAction: () => undefined },
            });
        },
    },
    {
        name: 'hmi-toast shown inside an open modal',
        template: html`<div>
            <hmi-toast></hmi-toast>
            <hmi-modal open heading="Edit profile"><p>Body</p></hmi-modal>
        </div>`,
        setup: () => {
            toast.info('Saved', 'Changes synced.', { duration: 0 });
        },
    },
    {
        name: 'hmi-toggle-group, one at a time with icon toggles, several at a time, a toggle in a tooltip, and disabled',
        template: html`<hmi-toggle-group label="Alignment" value="left"
                ><hmi-button variant="ghost" as-icon value="left" label="Align left"
                    ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button
                ><hmi-button variant="ghost" as-icon value="right" label="Align right"
                    ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button></hmi-toggle-group
            ><hmi-toggle-group label="Text style" multiple .value=${['bold', 'italic']}
                ><hmi-button value="bold">Bold</hmi-button
                ><hmi-button value="italic">Italic</hmi-button
                ><hmi-tooltip label="Underline"
                    ><hmi-button slot="trigger" as-icon value="underline"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button></hmi-tooltip></hmi-toggle-group
            ><hmi-toggle-group label="Off" disabled value="a"
                ><hmi-button value="a">A</hmi-button
                ><hmi-button value="b">B</hmi-button></hmi-toggle-group
            >`,
    },
    {
        name: 'hmi-toolbar with toggle groups, separators, a tooltip and a menu button; and a vertical one',
        template: html`<hmi-toolbar label="Formatting"
                ><hmi-toggle-group label="Text style" multiple .value=${['bold']}
                    ><hmi-button variant="ghost" as-icon value="bold" label="Bold"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button
                    ><hmi-button variant="ghost" as-icon value="italic" label="Italic"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button></hmi-toggle-group
                ><hmi-divider orientation="vertical"></hmi-divider
                ><hmi-toggle-group label="Alignment" value="left"
                    ><hmi-button variant="ghost" as-icon value="left" label="Align left"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button
                    ><hmi-button variant="ghost" as-icon value="right" label="Align right"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button></hmi-toggle-group
                ><hmi-divider orientation="vertical"></hmi-divider
                ><hmi-tooltip label="Insert link"
                    ><hmi-button slot="trigger" variant="ghost" as-icon
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button></hmi-tooltip
                ><hmi-popover
                    ><hmi-button slot="trigger" variant="ghost" as-icon label="More"
                        ><svg aria-hidden="true" viewBox="0 0 24 24"></svg></hmi-button
                    ><hmi-menu><hmi-menu-item>Clear formatting</hmi-menu-item></hmi-menu></hmi-popover
                ></hmi-toolbar
            ><hmi-toolbar label="Drawing" orientation="vertical"
                ><hmi-button label="Pen">P</hmi-button
                ><hmi-divider></hmi-divider
                ><hmi-button label="Eraser" disabled>E</hmi-button></hmi-toolbar
            >`,
    },
    {
        name: 'hmi-tooltip open, describing a button',
        template: html`<hmi-tooltip open label="Copies the link"
            ><hmi-button slot="trigger" variant="secondary">Copy</hmi-button></hmi-tooltip
        >`,
    },
    {
        name: 'hmi-tooltip open, naming an icon-only button',
        template: html`<hmi-tooltip open label="Settings"
            ><button slot="trigger">
                <svg aria-hidden="true" width="16" height="16"></svg></button
        ></hmi-tooltip>`,
    },
    {
        name: 'hmi-tooltip open, with rich content in its label slot',
        template: html`<hmi-tooltip open
            ><button slot="trigger">Save</button
            ><span slot="label"
                ><hmi-text size="small" tone="muted">Shortcut</hmi-text>
                <hmi-kbd>Ctrl</hmi-kbd> <hmi-kbd>S</hmi-kbd></span
            ></hmi-tooltip
        >`,
    },
];

afterEach(() => {
    document.body.replaceChildren();
    resetToasts();
});

describe('axe finds no violation', () => {
    for (const { name, template, off = [], setup, act } of cases) {
        it(name, async () => {
            setup?.();
            const host = document.createElement('main');
            document.body.append(host);
            render(template, host);
            const el = host.firstElementChild as HTMLElement & {
                updateComplete: Promise<unknown>;
            };
            await el.updateComplete;
            /* An element that reads its slots updates again on slotchange,
               and one that measures, from a ResizeObserver, which runs after
               the frame's callbacks: let it settle, or axe reads the
               attributes as they change. */
            for (let i = 0; i < 2; i++) {
                await new Promise((resolve) => requestAnimationFrame(resolve));
                await el.updateComplete;
            }
            if (act) {
                act(host);
                await el.updateComplete;
                await new Promise((resolve) => requestAnimationFrame(resolve));
            }

            const { violations } = await axe.run(host, {
                rules: Object.fromEntries(
                    ['color-contrast', ...off].map((id) => [
                        id,
                        { enabled: false },
                    ]),
                ),
            });
            expect(
                violations.map(
                    (v) =>
                        `${v.id}: ${v.nodes.map((n) => n.target.join(' > ')).join(', ')}`,
                ),
            ).toEqual([]);
        });
    }
});
