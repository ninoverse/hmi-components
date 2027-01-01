// Lit's hydration support goes first: lit-element installs it as it loads.
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import { hydrate } from '@lit-labs/ssr-client';
import { html, render } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';
import '../index.js';

declare module 'vitest/browser' {
    interface BrowserCommands {
        renderOnServer: (
            strings: string[],
            values: unknown[],
            modules: string[],
        ) => Promise<string>;
    }
}

/* Each element that reads its slots, rendered on the server by @lit-labs/ssr
   in Node with every slot filled, then hydrated by Lit in the page, as
   Next.js, Angular SSR or Dioxus fullstack would. A hydrated root fires no
   slotchange for the slots it already fills, so an element that reads its
   slots only on slotchange never sees what the server sent: it reads them in
   firstUpdated() too, through readSlots() from shared/dom.ts.

   Each row checks that the hydrated element, its light DOM and its shadow
   root match the same template rendered on the client. Two attributes are
   left out of the comparison: `style`, which carries measurements, and
   `value` on an `<input>`, which the server writes as an attribute from a
   property binding while the client sets the property. An element that reads its slots adds
   its row, as each element's review adds its row to axe.test.ts. */

type Case = { name: string; strings: string[]; values: unknown[] };

/* A template's parts, sent to the server as JSON and rebuilt on both sides. */
const row =
    (name: string) =>
    (strings: TemplateStringsArray, ...values: unknown[]): Case => ({
        name,
        strings: [...strings],
        values,
    });

const cases: Case[] = [
    row('hmi-breadcrumbs')`<hmi-breadcrumbs max-items="2" separator="chevron"
        ><hmi-breadcrumb-item href="/"><i slot="icon">⌂</i>Home</hmi-breadcrumb-item
        ><hmi-breadcrumb-item>Library</hmi-breadcrumb-item
        ><hmi-breadcrumb-item>Settings</hmi-breadcrumb-item></hmi-breadcrumbs>`,
    row(
        'hmi-bullet-chart',
    )`<hmi-bullet-chart value="78" max="100"><span slot="caption">Revenue</span></hmi-bullet-chart>`,
    row('hmi-carousel')`<hmi-carousel label="Highlights"
        ><hmi-carousel-item>Slide A</hmi-carousel-item
        ><hmi-carousel-item>Slide B</hmi-carousel-item></hmi-carousel>`,
    row('hmi-chart-tooltip')`<hmi-chart-tooltip .items=${[
        { label: 'Revenue', value: '$48k', color: 'red' },
    ]}><b slot="heading">Jan 2026</b><i slot="label-0">Net revenue</i></hmi-chart-tooltip>`,
    row('hmi-checkbox')`<hmi-checkbox>I <b>agree</b></hmi-checkbox>`,
    row(
        'hmi-checkbox-group',
    )`<hmi-checkbox-group label="Notify me by" select-all .value=${[
        'sms',
    ]} .options=${[
        { value: 'email', label: 'Email' },
        { value: 'sms', label: 'Text message', hint: 'Rates apply' },
    ]}><b slot="label-email">Email</b></hmi-checkbox-group>`,
    row('hmi-combobox')`<hmi-combobox label="City" .options=${[
        { value: 'paris', label: 'Paris' },
    ]}><i slot="description-paris">France</i></hmi-combobox>`,
    row('hmi-combobox')`<hmi-combobox multiple label="To" .value=${[
        'ada',
        'grace',
    ]} .options=${[
        { value: 'ada', label: 'Ada Lovelace' },
        { value: 'grace', label: 'Grace Hopper' },
    ]}><i slot="description-ada">Mathematician</i></hmi-combobox>`,
    row('hmi-command-palette')`<hmi-command-palette open .commands=${[
        { value: 'new', label: 'New' },
    ]}><i slot="description-new">A blank page</i><b slot="icon-new">+</b><kbd
        slot="shortcut-new">N</kbd></hmi-command-palette>`,
    row('hmi-confirm-dialog')`<hmi-confirm-dialog open
        ><span slot="title">Delete?</span><span slot="description">It can't be undone.</span
        ><span slot="confirm-label">Delete</span><span slot="cancel-label">Keep</span
    ></hmi-confirm-dialog>`,
    row('hmi-context-menu')`<hmi-context-menu><div slot="trigger">Area</div
        ><hmi-menu slot="menu"><hmi-menu-item>One</hmi-menu-item></hmi-menu></hmi-context-menu>`,
    row('hmi-divider')`<hmi-divider>or</hmi-divider>`,
    row('hmi-donut-chart')`<hmi-donut-chart label="Traffic" .items=${[
        { label: 'Direct', value: 45 },
        { label: 'Search', value: 30 },
    ]}><b slot="center">75</b></hmi-donut-chart>`,
    row('hmi-drawer')`<hmi-drawer open
        ><span slot="title">Filters</span><span slot="description">Narrow the list.</span
        >Body<button slot="actions">Apply</button></hmi-drawer>`,
    row('hmi-empty-state')`<hmi-empty-state
        ><svg slot="icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /></svg
        ><span slot="title">No results</span><span slot="description">Try another word.</span
        ><button slot="action">Clear</button></hmi-empty-state>`,
    row('hmi-form-control')`<hmi-form-control
        ><span slot="label">Name</span><span slot="hint">As on your card</span
        ><span slot="error">Required</span><input aria-label="Name" /></hmi-form-control>`,
    row('hmi-funnel-chart')`<hmi-funnel-chart show-values .items=${[
        { label: 'Visited', value: 1200 },
        { label: 'Bought', value: 300 },
    ]}></hmi-funnel-chart>`,
    row('hmi-funnel-chart')`<div dir="rtl"><hmi-funnel-chart
        width="320" show-values .items=${[
            { label: 'Visited', value: 1200 },
            { label: 'Bought', value: 300 },
        ]}></hmi-funnel-chart></div>`,
    row('hmi-funnel-chart')`<div dir="rtl"><hmi-funnel-chart
        orientation="horizontal" width="320" show-values .items=${[
            { label: 'Visited', value: 1200 },
            { label: 'Bought', value: 300 },
        ]}></hmi-funnel-chart></div>`,
    row(
        'hmi-gauge',
    )`<hmi-gauge value="72" hide-value label="Load"><span slot="caption">72%</span></hmi-gauge>`,
    row(
        'hmi-heatmap',
    )`<hmi-heatmap show-values .labels=${['Mon', 'Tue']} .series=${[
        { label: 'Morning', data: [4, null] },
        { label: 'Evening', data: [14, 18] },
    ]}></hmi-heatmap>`,
    row(
        'hmi-heatmap',
    )`<div dir="rtl"><hmi-heatmap width="320" pivot="0" show-values
        .labels=${['Mon', 'Tue']} .series=${[
            { label: 'Morning', data: [-4, 8] },
        ]}></hmi-heatmap></div>`,
    row(
        'hmi-hover-card',
    )`<hmi-hover-card><button slot="trigger">Ada</button>Card</hmi-hover-card>`,
    row('hmi-image')`<hmi-image alt="Cover" ratio="1.78"
        ><img alt="Own" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10'/%3E"
    /></hmi-image>`,
    row('hmi-kbd')`<hmi-kbd>Ctrl</hmi-kbd>`,
    row('hmi-list')`<hmi-list .items=${[{ id: 1 }, { id: 2, title: 'Two' }]}
        ><b slot="title-1">One</b><i slot="subtitle-1">First</i><u slot="end-1">1</u></hmi-list>`,
    row('hmi-menu')`<hmi-menu label="Edit"
        ><hmi-menu-item disabled>Cut</hmi-menu-item
        ><hmi-menu-item>Copy</hmi-menu-item
        ><hmi-menu-item><span slot="icon">+</span>New</hmi-menu-item
        ><hmi-menu-item type="checkbox" checked shortcut="G">Grid</hmi-menu-item
        ><hmi-menu-group label="Sort by"
            ><hmi-menu-item type="radio" checked>Name</hmi-menu-item
            ><hmi-menu-item type="radio">Date</hmi-menu-item></hmi-menu-group
        ><hmi-menu-item href="#docs" disabled>Docs</hmi-menu-item></hmi-menu>`,
    row('hmi-menu-item')`<hmi-menu-item
        ><span slot="icon">+</span>New<kbd slot="shortcut">N</kbd></hmi-menu-item>`,
    row(
        'hmi-meter',
    )`<hmi-meter value="30"><span slot="label">Disk</span></hmi-meter>`,
    row('hmi-modal')`<hmi-modal open
        ><span slot="title">Rename</span><span slot="description">Pick a new name.</span
        >Body<button slot="actions">Save</button></hmi-modal>`,
    row(
        'hmi-navbar',
    )`<hmi-navbar brand="Ninoverse" brand-href="/" monogram current="home"
        ><svg slot="logo" viewBox="0 0 16 16"></svg
        ><hmi-navbar-item href="/" value="home"><i slot="icon">⌂</i>Home<i slot="end">3</i></hmi-navbar-item
        ><a href="/docs">Docs</a><button slot="actions">Account</button></hmi-navbar>`,
    row(
        'hmi-popover',
    )`<hmi-popover><button slot="trigger">Open</button>Content</hmi-popover>`,
    row(
        'hmi-progress',
    )`<hmi-progress value="30"><span slot="label">Upload</span></hmi-progress>`,
    row('hmi-radar-chart')`<hmi-radar-chart legend .labels=${[
        'Speed',
        'Power',
        'Range',
    ]} .series=${[
        { label: 'Alpha', data: [80, null, 70] },
        { label: 'Beta', data: [55, 80, 45] },
    ]}></hmi-radar-chart>`,
    row(
        'hmi-radar-chart',
    )`<div dir="rtl"><hmi-radar-chart width="300" .labels=${[
        'Speed',
        'Power',
        'Range',
    ]} .series=${[{ label: 'Alpha', data: [80, 65, 70] }]}></hmi-radar-chart></div>`,
    row('hmi-radio')`<hmi-radio value="a">Option <b>A</b></hmi-radio>`,
    row(
        'hmi-segmented-control',
    )`<hmi-segmented-control label="View" value="list" .options=${[
        { value: 'list', label: 'List' },
        { value: 'grid', label: 'Grid' },
    ]}><span slot="icon-list">≡</span></hmi-segmented-control>`,
    row(
        'hmi-select',
    )`<hmi-select label="Plan" .options=${[{ value: 'free', label: 'Free' }]}
        ><span slot="icon-free">★</span><span slot="placeholder">Pick a plan</span></hmi-select>`,
    row('hmi-sidebar')`<hmi-sidebar current="inbox"
        ><hmi-sidebar-group><span slot="label">Mail <i>2</i></span
        ><hmi-sidebar-item href="#" value="inbox"><span slot="icon">✉</span>Inbox<i slot="end">12</i></hmi-sidebar-item
        ></hmi-sidebar-group><a href="/help">Help</a></hmi-sidebar>`,
    row(
        'hmi-slider',
    )`<hmi-slider range label="Price" hint="In euros" value-start="40" value-end="120" max="200" show-value format-value="€{value}" .marks=${[
        { value: 100, label: '€100' },
    ]}></hmi-slider>`,
    row('hmi-stat')`<hmi-stat trend="up"
        ><span slot="label">Revenue</span><span slot="value">$12.4k</span
        ><span slot="delta">8%</span><span slot="help-text">vs last month</span></hmi-stat>`,
    row('hmi-stepper')`<hmi-stepper current="pay" reached="done"
        ><hmi-stepper-item value="cart"
            >Cart<i slot="description">2 items</i></hmi-stepper-item
        ><hmi-stepper-item value="pay" href="/pay">Pay</hmi-stepper-item
        ><hmi-stepper-item value="done">Done</hmi-stepper-item></hmi-stepper>`,
    row('hmi-switch')`<hmi-switch>Wi-<b>Fi</b></hmi-switch>`,
    row('hmi-table')`<hmi-table selectable row-key="id" .selected=${['p3']}
        .columns=${[{ key: 'alarm', label: 'Alarm' }]}
        .rows=${[{ id: 'p3', alarm: 'Pump P-3 overheat' }, { id: 'd4', alarm: 'Door 4 open' }]}
        ><b slot="caption">Alarms</b><button slot="bulk-actions">Acknowledge</button></hmi-table>`,
    row('hmi-tabs')`<hmi-tabs value="all"
        ><hmi-tab value="all"><span slot="icon">◎</span>All<i slot="badge">9</i></hmi-tab
        ><hmi-tab value="mine">Mine</hmi-tab
        ><hmi-tab-panel slot="panel" value="all">Every <b>task</b></hmi-tab-panel></hmi-tabs>`,
    row('hmi-timeline')`<hmi-timeline
        ><hmi-timeline-item heading="Created" variant="success"
            ><span slot="icon">•</span><i slot="time">09:00</i>By Ada</hmi-timeline-item
        ><hmi-timeline-item heading="Empty">  </hmi-timeline-item></hmi-timeline>`,
    row(
        'hmi-tooltip',
    )`<hmi-tooltip><button slot="trigger">Save</button><span slot="label">Saves the file</span></hmi-tooltip>`,
    row('hmi-toggle-group')`<hmi-toggle-group label="Alignment" value="right"
        ><hmi-button value="left">Left</hmi-button
        ><hmi-button value="right">Right</hmi-button></hmi-toggle-group>`,
    row('hmi-toolbar')`<hmi-toolbar label="Formatting"
        ><hmi-toggle-group label="Style" multiple
            ><hmi-button value="bold">Bold</hmi-button
            ><hmi-button value="italic">Italic</hmi-button></hmi-toggle-group
        ><hmi-divider orientation="vertical"></hmi-divider
        ><hmi-button>Link</hmi-button></hmi-toolbar>`,
    row('hmi-tree')`<hmi-tree selected="main"
        ><hmi-tree-item value="src" expanded
            ><span slot="icon">▸</span><b slot="label">src</b><i slot="end">4</i
            ><hmi-tree-item value="main" label="main.ts"></hmi-tree-item
        ></hmi-tree-item></hmi-tree>`,
    row(
        'hmi-value-scale-selector',
    )`<hmi-value-scale-selector label="Rating" max="3"
        ><b slot="icon">♥</b></hmi-value-scale-selector>`,
];

type Updating = Element & { updateComplete?: Promise<unknown> };

/* Waits until every element in `root`, nested ones included, has rendered. */
async function settle(root: Element): Promise<void> {
    for (let i = 0; i < 3; i++) {
        const elements: Updating[] = [];
        const walk = (node: Element | ShadowRoot) => {
            for (const el of node.querySelectorAll('*')) {
                if (el.localName.startsWith('hmi-')) elements.push(el);
                if (el.shadowRoot) walk(el.shadowRoot);
            }
        };
        walk(root);
        await Promise.all(elements.map((el) => el.updateComplete));
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
}

const ignored = (el: Element, name: string) =>
    name === 'style' || (el.localName === 'input' && name === 'value');

/* A root as lines of tags, sorted attributes and text, nested shadow roots
   included, without comments or styles. */
function outline(node: Node, depth = 0): string[] {
    const lines: string[] = [];
    const pad = '  '.repeat(depth);
    for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            const text = child.textContent?.trim();
            if (text) lines.push(`${pad}"${text}"`);
        } else if (child instanceof Element && child.localName !== 'style') {
            const attributes = [...child.attributes]
                .filter((a) => !ignored(child, a.name))
                .map((a) => `${a.name}="${a.value}"`)
                .sort();
            lines.push(`${pad}<${[child.localName, ...attributes].join(' ')}>`);
            lines.push(...outline(child, depth + 1));
            if (child.shadowRoot) {
                lines.push(...outline(child.shadowRoot, depth + 1));
            }
        }
    }
    return lines;
}

/* Out of the pointer's way, so a hover doesn't open a tooltip in one copy. */
const stage = document.createElement('div');
stage.style.cssText = 'position: absolute; top: 2000px; left: 2000px';

afterEach(() => {
    stage.replaceChildren();
    stage.remove();
});

describe('a hydrated element matches its client render', () => {
    for (const { name, strings, values } of cases) {
        it(name, async () => {
            document.body.append(stage);
            const template = html(
                Object.assign([...strings], { raw: [...strings] }),
                ...values,
            );
            const sent = await commands.renderOnServer(strings, values, [
                'src/elements/index.ts',
            ]);

            /* As a framework hydrates a page: the element waits while the
               page's template sets its properties, then hydrates. */
            const server = document.createElement('div');
            server.setHTMLUnsafe(
                sent.replace(`<${name}`, `<${name} defer-hydration`),
            );
            stage.append(server);
            const hydrated = server.querySelector(name) as Updating;
            const root = hydrated.shadowRoot;
            hydrate(template, server);
            hydrated.removeAttribute('defer-hydration');

            const client = document.createElement('div');
            stage.append(client);
            render(template, client);

            await settle(server);
            await settle(client);
            /* the server's root, kept rather than rendered again */
            expect(hydrated.shadowRoot).toBe(root);
            /* the element, its light DOM, which it may give attributes such
               as aria-expanded, and its shadow root */
            expect(outline(server)).toEqual(outline(client));
        });
    }
});

/* A sized chart is drawn on the server at its default size, since the server
   can't measure the page. It takes the room it will have from the start, and
   draws at its measured size once hydrated, whether it measures before
   hydration takes over, as with `defer-hydration`, or after. */
describe('a sized chart rendered on the server', () => {
    const labels = ['Jan', 'Feb', 'Mar'];
    const series = [{ label: 'A', data: [32, 40, 38] }];
    const frames = () =>
        new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
        );
    const charts = [
        {
            name: 'height',
            strings: [
                '<hmi-line-chart .labels=',
                ' .series=',
                '></hmi-line-chart>',
            ],
        },
        {
            name: 'aspect',
            strings: [
                '<hmi-bar-chart aspect="4" .labels=',
                ' .series=',
                '></hmi-bar-chart>',
            ],
        },
        {
            name: 'its own aspect, a gauge',
            strings: ['<hmi-gauge value="72"></hmi-gauge>'],
            values: [],
        },
        {
            name: 'its own rows, a bullet chart with a scale and band names',
            strings: [
                '<hmi-bullet-chart value="78" target="85" ranges="[50, 75]" range-labels=\'["Poor", "Fair", "Good"]\'><span slot="caption">Revenue</span></hmi-bullet-chart>',
            ],
            values: [],
        },
    ];
    for (const { name, strings, values = [labels, series] } of charts) {
        for (const deferred of [true, false]) {
            it(`keeps its box and draws at its measured size, with ${name}${deferred ? ', hydration deferred' : ''}`, async () => {
                document.body.append(stage);
                const tag = strings[0]?.slice(1).split(' ')[0] as string;
                const template = html(
                    Object.assign([...strings], { raw: [...strings] }),
                    ...values,
                );
                const sent = await commands.renderOnServer(strings, values, [
                    'src/elements/index.ts',
                ]);
                const server = document.createElement('div');
                server.style.width = '360px';
                server.setHTMLUnsafe(
                    deferred
                        ? sent.replace(`<${tag}`, `<${tag} defer-hydration`)
                        : sent,
                );
                stage.append(server);
                const chart = server.querySelector(tag) as HTMLElement;
                if (deferred) await frames();
                const before = chart.getBoundingClientRect().height;
                hydrate(template, server);
                chart.removeAttribute('defer-hydration');

                const client = document.createElement('div');
                client.style.width = '360px';
                stage.append(client);
                render(template, client);

                await settle(server);
                await settle(client);
                await frames();
                await settle(server);
                await settle(client);
                const viewBox = (root: Element) =>
                    root
                        .querySelector(tag)
                        ?.shadowRoot?.querySelector('svg')
                        ?.getAttribute('viewBox');
                expect(viewBox(server)).toBe(viewBox(client));
                expect(viewBox(server)).toMatch(/^0 0 360 /);
                expect(chart.getBoundingClientRect().height).toBe(before);
            });
        }
    }
});

describe('a chart rendered on the server, in a page in another language', () => {
    it('writes its numbers in English on the server, then in the page language', async () => {
        document.body.append(stage);
        const strings = [
            '<hmi-line-chart width="360" .series=',
            '></hmi-line-chart>',
        ];
        const series = [{ name: 'A', data: [0, 1500, 3000] }];
        const sent = await commands.renderOnServer(
            strings,
            [series],
            ['src/elements/index.ts'],
        );
        const server = document.createElement('div');
        server.lang = 'de';
        server.setHTMLUnsafe(sent);
        stage.append(server);
        const labels = () =>
            Array.from(
                server
                    .querySelector('hmi-line-chart')
                    ?.shadowRoot?.querySelectorAll('[part~="axis-label"]') ??
                    [],
                (l) => l.textContent?.trim(),
            );
        expect(labels()).toEqual(['0', '1,000', '2,000', '3,000']);
        hydrate(
            html(Object.assign([...strings], { raw: [...strings] }), series),
            server,
        );
        await settle(server);
        await new Promise((resolve) => setTimeout(resolve, 0));
        await settle(server);
        expect(labels()).toEqual(['0', '1.000', '2.000', '3.000']);
    });
});
