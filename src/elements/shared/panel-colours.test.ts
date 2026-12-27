import { html, render, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import '../index.js';
import { resetToasts, toast } from './toast.js';

/* An element that paints its own surface over an ink or accent card's, a
   floating panel or a box with a background, resets the card's --on-panel*
   colours, so what it holds reads the surface roles, as on the page. Each row
   renders the element with the same readers in it on the page, in an ink card
   and in an accent card, and compares every colour the readers paint, in their
   shadow roots too: inside a card they must match the page's. The roles get
   colours of their own, since the browser tests load no theme. */

const ROLES = [
    '--on-background: rgb(1, 0, 0)',
    '--on-surface: rgb(2, 0, 0)',
    '--on-surface-variant: rgb(3, 0, 0)',
    '--primary: rgb(4, 0, 0)',
    '--on-primary: rgb(5, 0, 0)',
    '--error: rgb(6, 0, 0)',
    '--outline: rgb(7, 0, 0)',
    '--success: rgb(8, 0, 0)',
    '--warning: rgb(9, 0, 0)',
    '--surface-container-highest: rgb(10, 0, 0)',
    '--inverse-surface: rgb(0, 1, 0)',
    '--inverse-on-surface: rgb(0, 2, 0)',
    '--inverse-primary: rgb(0, 3, 0)',
    '--primary-container: rgb(0, 0, 1)',
    '--on-primary-container: rgb(0, 0, 2)',
].join('; ');

/** What reads the --on-panel* tokens: text, a link, a field, a checkbox, a bar and a chart. */
const readers = () => html`<div data-readers>
    <hmi-heading>Press 4</hmi-heading>
    <hmi-text tone="muted">Running since 06:12</hmi-text>
    <hmi-text tone="error">Over temperature</hmi-text>
    <hmi-link href="#log">Open the log</hmi-link>
    <hmi-input label="Note" hint="For the next shift"></hmi-input>
    <hmi-checkbox>Notify me</hmi-checkbox>
    <hmi-progress value="40" label="Load"></hmi-progress>
    <hmi-gauge value="40" label="Pressure"></hmi-gauge>
</div>`;

const cases: ReadonlyArray<{
    name: string;
    template: () => TemplateResult;
    /** Shows what the template can't, before each render. */
    setup?: () => void;
    /** The readers' container, from the host the template is rendered in. */
    readers?: (host: HTMLElement) => Element | null | undefined;
}> = [
    {
        name: 'hmi-popover',
        template: () =>
            html`<hmi-popover><button slot="trigger">Open</button>${readers()}</hmi-popover>`,
    },
    {
        name: 'hmi-hover-card',
        template: () =>
            html`<hmi-hover-card><button slot="trigger">Hover</button>${readers()}</hmi-hover-card>`,
    },
    {
        name: 'hmi-context-menu',
        template: () =>
            html`<hmi-context-menu
                ><div slot="trigger">Area</div
                ><div slot="menu">${readers()}</div></hmi-context-menu
            >`,
    },
    {
        name: 'hmi-combobox',
        template: () =>
            html`<hmi-combobox label="Operator"
                ><div slot="empty">${readers()}</div></hmi-combobox
            >`,
    },
    {
        name: 'hmi-select, through its hmi-popover',
        template: () =>
            html`<hmi-select label="Operator" .options=${[{ value: 'a', label: 'A' }]}
                ><span slot="label-a">${readers()}</span></hmi-select
            >`,
    },
    {
        name: 'hmi-modal',
        template: () =>
            html`<hmi-modal heading="Shift">${readers()}</hmi-modal>`,
    },
    {
        name: 'hmi-drawer',
        template: () =>
            html`<hmi-drawer heading="Shift">${readers()}</hmi-drawer>`,
    },
    {
        name: 'hmi-confirm-dialog',
        template: () =>
            html`<hmi-confirm-dialog heading="Stop the press?"
                >${readers()}</hmi-confirm-dialog
            >`,
    },
    {
        name: 'hmi-command-palette',
        template: () =>
            html`<hmi-command-palette
                ><div slot="empty">${readers()}</div></hmi-command-palette
            >`,
    },
    {
        name: 'hmi-toast',
        template: () => html`<hmi-toast></hmi-toast>`,
        setup: () => {
            const body = document.createElement('div');
            render(readers(), body);
            toast.show({ variant: 'info', title: 'Saved', body, duration: 0 });
        },
        readers: (host) =>
            host
                .querySelector('hmi-toast')
                ?.shadowRoot?.querySelector('[data-readers]'),
    },
    {
        name: 'hmi-box background="surface"',
        template: () =>
            html`<hmi-box background="surface">${readers()}</hmi-box>`,
    },
];

const contexts: ReadonlyArray<
    readonly [string, (inner: TemplateResult) => TemplateResult]
> = [
    [
        'an ink card',
        (inner) => html`<hmi-card variant="ink">${inner}</hmi-card>`,
    ],
    [
        'an accent card',
        (inner) => html`<hmi-card variant="accent">${inner}</hmi-card>`,
    ],
];

/* A colour-mix() computes to oklab(), so each colour is painted on a canvas
   and read back as rgb(). */
const canvas = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true,
}) as CanvasRenderingContext2D;
const rgb = (colour: string) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    return canvas.getImageData(0, 0, 1, 1).data.join(',');
};

/** Every node under `root`, through the shadow roots. */
function walk(root: Element | ShadowRoot, out: Element[] = []): Element[] {
    for (const node of root.querySelectorAll('*')) {
        out.push(node);
        if (node.shadowRoot) walk(node.shadowRoot, out);
    }
    return out;
}

/** Each reader's text, edge and fill colours, through its shadow root. */
function colours(container: Element): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const reader of container.children) {
        out[
            `${reader.localName}${reader.getAttribute('tone') ? `.${reader.getAttribute('tone')}` : ''}`
        ] = [reader, ...walk(reader.shadowRoot ?? reader)].map((node) => {
            const style = getComputedStyle(node);
            return [style.color, style.borderTopColor, style.backgroundColor]
                .map(rgb)
                .join(' ');
        });
    }
    return out;
}

/** Waits for every element under `root`, through the shadow roots, to render. */
async function settle(root: Element): Promise<void> {
    for (let pass = 0; pass < 3; pass++) {
        await Promise.all(
            walk(root).map(
                (node) =>
                    (node as Element & { updateComplete?: Promise<unknown> })
                        .updateComplete,
            ),
        );
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }
}

async function paint(
    template: TemplateResult,
    setup: (() => void) | undefined,
    find: (host: HTMLElement) => Element | null | undefined,
): Promise<Record<string, string[]>> {
    document.body.replaceChildren();
    resetToasts();
    const host = document.createElement('div');
    host.setAttribute('style', ROLES);
    document.body.append(host);
    render(template, host);
    setup?.();
    await settle(host);
    const container = find(host);
    expect(container, 'no readers found').toBeTruthy();
    return colours(container as Element);
}

afterEach(() => {
    document.body.replaceChildren();
    resetToasts();
});

describe('a panel paints its own colours inside an ink or accent card', () => {
    for (const { name, template, setup, readers: find } of cases) {
        it(name, async () => {
            const locate =
                find ??
                ((host: HTMLElement) => host.querySelector('[data-readers]'));
            const page = await paint(template(), setup, locate);
            for (const [where, wrap] of contexts) {
                expect(
                    await paint(wrap(template()), setup, locate),
                    `in ${where}`,
                ).toEqual(page);
            }
        });
    }

    /* The other side: a card still gives what sits on it its colours, so the
       check above can fail. */
    it('an ink card still colours what sits on it', async () => {
        const locate = (host: HTMLElement) =>
            host.querySelector('[data-readers]');
        const page = await paint(readers(), undefined, locate);
        const ink = await paint(
            html`<hmi-card variant="ink">${readers()}</hmi-card>`,
            undefined,
            locate,
        );
        expect(ink['hmi-text.muted']).not.toEqual(page['hmi-text.muted']);
        expect(ink['hmi-checkbox']).not.toEqual(page['hmi-checkbox']);
    });
});
