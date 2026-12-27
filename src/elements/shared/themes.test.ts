/// <reference types="vite/client" />
// The Playwright provider's types give `cdp()` its `send`.
/// <reference types="@vitest/browser-playwright" />
import { html, nothing, render } from 'lit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import baseCss from '../../../public/css/base.css?inline';
import blackColour from '../../../public/css/themes/color/black.css?inline';
import defaultColour from '../../../public/css/themes/color/default.css?inline';
import forestColour from '../../../public/css/themes/color/forest.css?inline';
import oceanColour from '../../../public/css/themes/color/ocean.css?inline';
import constantsCss from '../../../public/css/themes/constants.css?inline';
import glassCss from '../../../public/css/themes/material/glass.css?inline';
import liquidCss from '../../../public/css/themes/material/liquid.css?inline';
import defaultStructure from '../../../public/css/themes/structure/default.css?inline';
import journalStructure from '../../../public/css/themes/structure/journal.css?inline';
import pixelStructure from '../../../public/css/themes/structure/pixel.css?inline';
import roundedStructure from '../../../public/css/themes/structure/rounded.css?inline';
import sharpStructure from '../../../public/css/themes/structure/sharp.css?inline';
import {
    CHART_CONTRAST,
    CHART_CVD,
    CHART_GATES,
    CHART_NORMAL,
    CHART_VISIONS,
    distance,
} from '../../../scripts/theme-from-seed.ts';
import '../bar-chart/bar-chart.js';
import '../bullet-chart/bullet-chart.js';
import '../button/button.js';
import '../card/card.js';
import '../chart-tooltip/chart-tooltip.js';
import '../checkbox/checkbox.js';
import '../chip/chip.js';
import '../color-picker/color-picker.js';
import '../combobox/combobox.js';
import '../date-picker/date-picker.js';
import '../donut-chart/donut-chart.js';
import '../file-upload/file-upload.js';
import '../funnel-chart/funnel-chart.js';
import '../gauge/gauge.js';
import '../heading/heading.js';
import '../heatmap/heatmap.js';
import '../input/input.js';
import '../line-chart/line-chart.js';
import '../link/link.js';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import '../meter/meter.js';
import '../multi-input/multi-input.js';
import '../number-input/number-input.js';
import '../progress/progress.js';
import '../radar-chart/radar-chart.js';
import '../radio/radio.js';
import '../scatter-plot/scatter-plot.js';
import '../select/select.js';
import '../sidebar/sidebar.js';
import '../stat/stat.js';
import '../switch/switch.js';
import '../tab/tab.js';
import '../tabs/tabs.js';
import '../text/text.js';
import '../textarea/textarea.js';
import { renderLiquidFilter } from './panel.js';

/* Text contrast in every look: 4 colours x 5 structures x 3 materials, light
   and dark. The colours are generated from their seeds, as any theme
   `pnpm generate:theme` writes is, so this holds generated themes to every
   look. contrast.ssr.test.ts reads hex values from the colour files, so it
   sees the text tokens on the surface tokens alone. This loads the real theme
   files, paints each pair, and measures what the page shows: the panels' own
   text roles, the translucent glass and liquid surfaces blended over the page
   (liquid's carries a gradient sheen and a refraction filter), and hmi-text
   in each tone, hmi-heading, hmi-link, hmi-button's ghost and link
   variants and a form element's label, required marker, hint and error
   inside a card, the
   primary tones of hmi-heading and hmi-text and hmi-text's error tone on the
   page, the panels and each card, and hmi-stat's text, its delta in each
   tone.

   For each look it takes one screenshot with the text hidden, then compares
   each text's computed colour with every background pixel under its line
   boxes, and keeps the worst. Text straight on the page may sit anywhere on
   the glass and liquid backdrop, so it is compared with every pixel of the
   viewport, in a second screenshot with the fixture hidden. Large text (24px, or 18.66px at 700) needs 3:1,
   the rest 4.5:1: WCAG AA. */

const colours = ['default', 'ocean', 'forest', 'black'] as const;
const structures = ['default', 'rounded', 'sharp', 'pixel', 'journal'] as const;
const materials = ['solid', 'glass', 'liquid'] as const;
const schemes = ['light', 'dark'] as const;

/* Pairs known to fail, each until the review that fixes it. A pair listed here
   that passes in every look fails the test, so the entry goes with its fix. */
const expected: ReadonlyArray<{
    why: string;
    matches: (f: Failure) => boolean;
}> = [];

type Failure = {
    look: string;
    colour: string;
    material: string;
    scheme: string;
    target: string;
    ratio: number;
    min: number;
};

/* A surface the page paints straight from a token, with the panel filter the
   panel-like elements put behind it. */
const panel = (token: string) => html`
    <div
        class="panel"
        style="background: var(${token}); backdrop-filter: var(--panel-filter)"
    >
        <p data-t="${token} text">Body copy</p>
        <p class="muted" data-t="${token} muted">Muted copy</p>
        <hmi-text data-t="${token} hmi-text">hmi-text copy</hmi-text>
        <hmi-text tone="muted" data-t="${token} hmi-text muted"
            >Muted hmi-text</hmi-text
        >
        <hmi-text tone="primary" data-t="${token} hmi-text primary"
            >Primary hmi-text</hmi-text
        >
        <hmi-text tone="error" data-t="${token} hmi-text error"
            >Error hmi-text</hmi-text
        >
        <hmi-link href="#" data-t="${token} hmi-link">A link</hmi-link>
        <hmi-heading level="3" size="small" tone="primary" data-t="${token} hmi-heading primary"
            >Primary heading</hmi-heading
        >
    </div>
`;

const card = (variant: string) => html`
    <hmi-card variant=${variant === 'active' ? 'default' : variant} ?active=${variant === 'active'}>
        <hmi-heading slot="header" level="3" size="small" data-t="${variant} card hmi-heading"
            >Heading</hmi-heading
        >
        <hmi-heading level="4" size="small" tone="primary" data-t="${variant} card hmi-heading primary"
            >Primary heading</hmi-heading
        >
        <p data-t="${variant} card text">Inherited copy</p>
        <hmi-text data-t="${variant} card hmi-text">hmi-text copy</hmi-text>
        <hmi-text tone="muted" data-t="${variant} card hmi-text muted"
            >Muted hmi-text</hmi-text
        >
        <hmi-text tone="primary" data-t="${variant} card hmi-text primary"
            >Primary hmi-text</hmi-text
        >
        <hmi-text tone="error" data-t="${variant} card hmi-text error"
            >Error hmi-text</hmi-text
        >
        <div slot="footer">
            <hmi-link href="#" data-t="${variant} card hmi-link">A link</hmi-link>
            <hmi-button variant="ghost" size="small" data-t="${variant} card hmi-button ghost"
                >Ghost</hmi-button
            >
            <hmi-button variant="link" size="small" data-t="${variant} card hmi-button link"
                >Link</hmi-button
            >
        </div>
    </hmi-card>
`;

/* A form element's error, label, required marker and hint, which every form
   element shares, in a card. The error comes first, at the card's top, where
   a material's sheen is brightest. */
const formCard = (variant: string) => html`
    <hmi-card variant=${variant}>
        <hmi-input error="Error" data-t="${variant} card form error" data-part="error"></hmi-input>
        <hmi-input label="Label" data-t="${variant} card form label" data-part="label"></hmi-input>
        <hmi-input label="Label" required data-t="${variant} card form required" data-node=".required"></hmi-input>
        <hmi-input hint="Hint" data-t="${variant} card form hint" data-part="hint"></hmi-input>
    </hmi-card>
`;

const stat = (trend: string, tone?: string, where = '') => {
    const t = `${where}stat ${trend}${tone ? ` ${tone}` : ''}`;
    return html`
        <hmi-stat trend=${trend} tone=${tone ?? nothing}>
            <span slot="label" data-t="${t} label">Revenue</span>
            <span slot="value" data-t="${t} value">$12.4k</span>
            <span slot="delta" data-t="${t} delta">8%</span>
            <span slot="help-text" data-t="${t} help">vs last month</span>
        </hmi-stat>
    `;
};

/* A sidebar in each variant: a group heading, the current link, another, and
   a router's own <a>. The text is a light-DOM span, so hiding it leaves the
   current link's fill in the screenshot. They fill the stats row's second
   line, which keeps the fixture inside the viewport. */
const sidebar = (variant: string) => html`
    <hmi-sidebar variant=${variant} current="a">
        <hmi-sidebar-group
            ><span slot="label" data-t="${variant} sidebar label">Mail</span
            ><hmi-sidebar-item value="a" href="#"
                ><span data-t="${variant} sidebar current">Inbox</span></hmi-sidebar-item
            ><hmi-sidebar-item value="b" href="#"
                ><span data-t="${variant} sidebar link">Sent</span></hmi-sidebar-item
            ></hmi-sidebar-group
        ><a href="#" data-t="${variant} sidebar router link">Help</a>
    </hmi-sidebar>
`;

const fixture = html`
    ${renderLiquidFilter()}
    <div class="page" data-t-scope>
        <p data-t="page text">Body copy</p>
        <p class="muted" data-t="page muted">Muted copy</p>
        <hmi-link href="#" data-t="page hmi-link">A link</hmi-link>
        <hmi-heading level="3" size="small" tone="primary" data-t="page hmi-heading primary"
            >Primary heading</hmi-heading
        >
        <hmi-text tone="primary" data-t="page hmi-text primary">Primary hmi-text</hmi-text>
        <hmi-text tone="error" data-t="page hmi-text error">Error hmi-text</hmi-text>
    </div>
    <div class="row">
        ${['--panel-bg', '--panel-bg-strong', '--drawer-bg', '--palette-bg'].map(panel)}
    </div>
    <div class="row">${['default', 'flat', 'active', 'ink', 'accent'].map(card)}</div>
    <div class="row">${['default', 'flat', 'ink', 'accent'].map(formCard)}</div>
    <div class="row">
        ${stat('up')} ${stat('down')} ${stat('neutral')}
        ${stat('down', 'positive')} ${stat('up', 'negative')}
        <hmi-card variant="ink">${stat('down', undefined, 'ink card ')}</hmi-card>
        ${['default', 'plain', 'ink', 'accent'].map(sidebar)}
    </div>
    <hmi-card variant="ink" class="bars">
        <hmi-meter value="80" low="30" high="70" data-bar="optimal meter"></hmi-meter>
        <hmi-meter value="50" low="30" high="70" data-bar="suboptimal meter"></hmi-meter>
        <hmi-meter value="20" low="30" high="70" data-bar="poor meter"></hmi-meter>
        <hmi-progress value="50" data-bar="progress"></hmi-progress>
    </hmi-card>
`;

/* The controls whose edge tells them apart from what is behind them: the off
   switch's track, the boxes of checkbox and radio, and each field's edge, on
   the page and in the default, ink and accent cards. Apart from the text
   fixture, whose screenshots they would only slow. */
const controls = (where: string) => html`
    <hmi-switch label="Switch" data-edge="${where} hmi-switch" data-edge-part="track"></hmi-switch>
    <hmi-checkbox label="Checkbox" data-edge="${where} hmi-checkbox" data-edge-part="box"></hmi-checkbox>
    <hmi-radio label="Radio" data-edge="${where} hmi-radio" data-edge-part="box"></hmi-radio>
    <hmi-input data-edge="${where} hmi-input" data-edge-part="base"></hmi-input>
    <hmi-textarea data-edge="${where} hmi-textarea" data-edge-part="base"></hmi-textarea>
    <hmi-number-input data-edge="${where} hmi-number-input" data-edge-part="base"></hmi-number-input>
    <hmi-multi-input data-edge="${where} hmi-multi-input" data-edge-part="cell"></hmi-multi-input>
    <hmi-select data-edge="${where} hmi-select" data-edge-part="base"></hmi-select>
    <hmi-combobox data-edge="${where} hmi-combobox" data-edge-part="base"></hmi-combobox>
    <hmi-date-picker data-edge="${where} hmi-date-picker" data-edge-part="base"></hmi-date-picker>
    <hmi-color-picker data-edge="${where} hmi-color-picker" data-edge-part="base"></hmi-color-picker>
    <hmi-file-upload data-edge="${where} hmi-file-upload" data-edge-part="zone"></hmi-file-upload>
`;

const edges = html`
    ${renderLiquidFilter()}
    <div class="controls">${controls('page')}</div>
    ${['default', 'ink', 'accent'].map(
        (variant) => html`
            <hmi-card variant=${variant}>
                <div class="controls">${controls(`${variant} card`)}</div>
            </hmi-card>
        `,
    )}
`;

const fixtureCss = `
    #themes { display: grid; gap: 16px; padding: 16px; width: 1200px; }
    /* A colour that transitions, such as a button's, would be read halfway
       from the last look's. */
    #themes { --duration-short-1: 0s; --duration-short-3: 0s; }
    #themes .row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; }
    #themes .panel { padding: 16px; color: var(--on-surface); }
    #themes p { margin: 0 0 8px; }
    #themes .muted { color: var(--on-surface-variant); }
    #themes.hide-text [data-t] { visibility: hidden; }
    #themes.hide-all { visibility: hidden; }
    #backdrop { position: fixed; inset: 0; pointer-events: none; }
    #edges { display: grid; gap: 16px; padding: 16px; width: 1200px; }
    #edges { --duration-short-3: 0s; }
    #edges .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; }
    #edges.hide-edges [data-edge] { visibility: hidden; }
    #edges.hide-all { visibility: hidden; }
    #charts { display: grid; gap: 16px; padding: 16px; width: 560px; }
    #charts.hide-bars hmi-bar-chart,
    #charts.hide-bars hmi-chart-tooltip::part(swatch) { visibility: hidden; }
    #charts.hide-all { visibility: hidden; }
    #chart-text { display: grid; grid-template-columns: repeat(4, 290px); align-items: start; gap: 16px; padding: 16px; }
`;

/* An sRGB colour as the page paints it, read back through a canvas, which
   parses every CSS colour syntax, color-mix() and oklab() included. */
const probe = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true,
}) as CanvasRenderingContext2D;
function rgba(colour: string): [number, number, number, number] {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = colour;
    probe.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
}

const linear = Array.from({ length: 256 }, (_, v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function luminance(r: number, g: number, b: number): number {
    const channel = (v: number) => linear[Math.round(v)] ?? 0;
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(a: number, b: number): number {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/* The node that holds the text: in the element's shadow root, the node
   `data-node` selects, such as a form element's required marker, or the part
   `data-part` names, such as its label; or else the element itself. */
function textNode(el: HTMLElement): Element {
    const { node, part } = el.dataset;
    const selector = node ?? (part && `[part~="${part}"]`);
    return (selector && el.shadowRoot?.querySelector(selector)) || el;
}

/* The node whose style the text takes: a slotted text inherits from its slot. */
function textStyle(el: Element): CSSStyleDeclaration {
    const slot = el.shadowRoot?.querySelector('slot:not([name])');
    return getComputedStyle(slot ?? el);
}

async function pixels(el: HTMLElement): Promise<ImageData> {
    const shot = await page.screenshot({
        element: el,
        save: false,
        base64: true,
    });
    const image = new Image();
    image.src = `data:image/png;base64,${shot}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', {
        willReadFrequently: true,
    }) as CanvasRenderingContext2D;
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, image.width, image.height);
}

const frame = () =>
    new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );

async function measure(
    root: HTMLElement,
): Promise<Pick<Failure, 'target' | 'ratio' | 'min'>[]> {
    const targets = [...root.querySelectorAll<HTMLElement>('[data-t]')];
    const origin = root.getBoundingClientRect();
    const measured = targets.map((el) => {
        const node = textNode(el);
        const style = textStyle(node);
        const size = Number.parseFloat(style.fontSize);
        const large =
            size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        const range = document.createRange();
        range.selectNodeContents(node);
        return {
            target: el.dataset.t as string,
            colour: rgba(style.color),
            min: large ? 3 : 4.5,
            rects: [...range.getClientRects()].filter(
                (r) => r.width && r.height,
            ),
        };
    });
    root.classList.add('hide-text');
    await frame();
    const bg = await pixels(root);
    root.classList.replace('hide-text', 'hide-all');
    await frame();
    const view = await pixels(backdrop);
    root.classList.remove('hide-all');
    const scale = bg.width / origin.width;
    const whole = [{ x0: 0, y0: 0, x1: view.width, y1: view.height }];

    return measured.map(({ target, colour, min, rects }) => {
        const boxes = target.startsWith('page ')
            ? whole
            : rects.map((rect) => ({
                  x0: Math.max(
                      0,
                      Math.floor((rect.left - origin.left) * scale),
                  ),
                  y0: Math.max(0, Math.floor((rect.top - origin.top) * scale)),
                  x1: Math.min(
                      bg.width,
                      Math.ceil((rect.right - origin.left) * scale),
                  ),
                  y1: Math.min(
                      bg.height,
                      Math.ceil((rect.bottom - origin.top) * scale),
                  ),
              }));
        /* The backdrop's gradients are smooth: every second pixel of the
           viewport finds their extremes, in a quarter of the time. */
        const [image, step] = target.startsWith('page ') ? [view, 2] : [bg, 1];
        return { target, ratio: worst(image, colour, boxes, step), min };
    });
}

/* The lowest contrast of a text colour over the pixels in the boxes. */
function worst(
    image: ImageData,
    [r, g, b, a]: readonly number[],
    boxes: ReadonlyArray<{ x0: number; y0: number; x1: number; y1: number }>,
    step: number,
): number {
    const alpha = a ?? 1;
    let low = Number.POSITIVE_INFINITY;
    for (const { x0, y0, x1, y1 } of boxes) {
        for (let y = y0; y < y1; y += step) {
            for (let x = x0; x < x1; x += step) {
                const i = (y * image.width + x) * 4;
                const br = image.data[i] ?? 0;
                const bgr = image.data[i + 1] ?? 0;
                const bb = image.data[i + 2] ?? 0;
                // A translucent text colour blends over what is under it.
                const fore = luminance(
                    (r ?? 0) * alpha + br * (1 - alpha),
                    (g ?? 0) * alpha + bgr * (1 - alpha),
                    (b ?? 0) * alpha + bb * (1 - alpha),
                );
                low = Math.min(low, ratio(fore, luminance(br, bgr, bb)));
            }
        }
    }
    return low;
}

const style = document.createElement('style');
const root = document.createElement('div');
root.id = 'themes';
const backdrop = document.createElement('div');
backdrop.id = 'backdrop';

beforeAll(async () => {
    await page.viewport(1240, 1400);
    style.textContent = [
        constantsCss,
        defaultColour,
        oceanColour,
        forestColour,
        blackColour,
        defaultStructure,
        roundedStructure,
        sharpStructure,
        pixelStructure,
        journalStructure,
        glassCss,
        liquidCss,
        baseCss,
        fixtureCss,
    ].join('\n');
    document.head.append(style);
    document.body.append(root, backdrop);
    render(fixture, root);
    await Promise.all(
        [
            ...root.querySelectorAll(
                'hmi-card, hmi-text, hmi-heading, hmi-link, hmi-button, hmi-input, hmi-stat, hmi-meter, hmi-progress',
            ),
        ].map(
            (el) =>
                (el as HTMLElement & { updateComplete: Promise<unknown> })
                    .updateComplete,
        ),
    );
});

afterAll(async () => {
    root.remove();
    backdrop.remove();
    style.remove();
    for (const name of ['data-theme', 'data-structure', 'data-material']) {
        document.documentElement.removeAttribute(name);
    }
    await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

const failures: Failure[] = [];

describe('text meets AA in every look', () => {
    /* One test per look, each with its own time: a look takes two shots, and
       fifteen of them in one test ran past its budget on a loaded CI runner. */
    for (const scheme of schemes) {
        for (const colour of colours) {
            for (const structure of structures) {
                for (const material of materials) {
                    const look = `${colour} ${structure} ${material} ${scheme}`;
                    it(look, async () => {
                        await cdp().send('Emulation.setEmulatedMedia', {
                            features: [
                                { name: 'prefers-color-scheme', value: scheme },
                            ],
                        });
                        const html = document.documentElement;
                        html.setAttribute('data-theme', colour);
                        html.setAttribute('data-structure', structure);
                        html.setAttribute('data-material', material);
                        await frame();
                        const found: Failure[] = [];
                        for (const m of await measure(root)) {
                            if (m.ratio < m.min) {
                                found.push({
                                    ...m,
                                    look,
                                    colour,
                                    material,
                                    scheme,
                                });
                            }
                        }
                        failures.push(...found);
                        const unexpected = found
                            .filter((f) => !expected.some((e) => e.matches(f)))
                            .map(
                                (f) =>
                                    `${f.target} in ${f.look}: ${f.ratio.toFixed(2)}:1, under ${f.min}:1`,
                            );
                        expect(unexpected).toEqual([]);
                    });
                }
            }
        }
    }

    it('still fails each expected pair', () => {
        const fixed = expected
            .filter((e) => !failures.some((f) => e.matches(f)))
            .map((e) => e.why);
        expect(fixed).toEqual([]);
    });
});

/* The bars in an ink card take the card's colours, --on-panel-track and the
   fills the card mixes. The track is opaque, so a fill against it is the
   same in every material: 3:1, WCAG 1.4.11, in each colour and scheme. */
describe('bars in an ink card reach 3:1 against their track', () => {
    for (const scheme of schemes) {
        it(scheme, async () => {
            await cdp().send('Emulation.setEmulatedMedia', {
                features: [{ name: 'prefers-color-scheme', value: scheme }],
            });
            const html = document.documentElement;
            html.setAttribute('data-structure', 'default');
            html.setAttribute('data-material', 'solid');
            const low: string[] = [];
            for (const colour of colours) {
                html.setAttribute('data-theme', colour);
                await frame();
                for (const bar of root.querySelectorAll<HTMLElement>(
                    '[data-bar]',
                )) {
                    const part = (name: string) =>
                        getComputedStyle(
                            bar.shadowRoot?.querySelector(
                                `[part~="${name}"]`,
                            ) as Element,
                        ).backgroundColor;
                    const [fr, fg, fb] = rgba(part('indicator'));
                    const [tr, tg, tb] = rgba(part('base'));
                    const r = ratio(
                        luminance(fr, fg, fb),
                        luminance(tr, tg, tb),
                    );
                    if (r < 3) {
                        low.push(
                            `${bar.dataset.bar} in ${colour} ${scheme}: ${r.toFixed(2)}:1`,
                        );
                    }
                }
            }
            expect(low).toEqual([]);
        });
    }
});

/* A control's edge is what tells it apart from what is behind it: 3:1,
   WCAG 1.4.11, in every look. The edge is the off switch's track, or the
   border of a box or field. For each look it takes a screenshot with the
   controls hidden and compares each edge's computed colour with every pixel
   under its box; one on the page may sit anywhere on the glass and liquid
   backdrop, so it is compared with every pixel of the viewport, as the page's
   text is. */
describe('control edges reach 3:1 in every look', () => {
    const host = document.createElement('div');
    host.id = 'edges';

    beforeAll(async () => {
        // Taller than the text check's, to hold every control: a liquid panel
        // past the viewport's edge shoots torn.
        await page.viewport(1240, 1600);
        root.style.display = 'none';
        document.body.append(host);
        render(edges, host);
        await Promise.all(
            [...host.querySelectorAll('hmi-card, [data-edge]')].map(
                (el) =>
                    (el as HTMLElement & { updateComplete: Promise<unknown> })
                        .updateComplete,
            ),
        );
        // A field under the pointer, left there by an earlier test file,
        // draws its hover edge: the pointer rests in the host's padding.
        await cdp().send('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: 0,
            y: 0,
        });
    });

    afterAll(async () => {
        host.remove();
        root.style.display = '';
        await page.viewport(1240, 1400);
    });

    async function measureEdges(): Promise<
        { target: string; ratio: number }[]
    > {
        const origin = host.getBoundingClientRect();
        const measured = [
            ...host.querySelectorAll<HTMLElement>('[data-edge]'),
        ].map((control) => {
            const box = control.shadowRoot?.querySelector(
                `[part~="${control.dataset.edgePart}"]`,
            ) as Element;
            const style = getComputedStyle(box);
            return {
                target: control.dataset.edge as string,
                colour: rgba(
                    control.dataset.edgePart === 'track'
                        ? style.backgroundColor
                        : style.borderTopColor,
                ),
                rect: box.getBoundingClientRect(),
            };
        });
        host.classList.add('hide-edges');
        await frame();
        const bg = await pixels(host);
        host.classList.replace('hide-edges', 'hide-all');
        await frame();
        const view = await pixels(backdrop);
        host.classList.remove('hide-all');
        const scale = bg.width / origin.width;
        const whole = [{ x0: 0, y0: 0, x1: view.width, y1: view.height }];
        return measured.map(({ target, colour, rect }) => {
            if (target.startsWith('page ')) {
                return { target, ratio: worst(view, colour, whole, 2) };
            }
            const under = {
                x0: Math.max(0, Math.floor((rect.left - origin.left) * scale)),
                y0: Math.max(0, Math.floor((rect.top - origin.top) * scale)),
                x1: Math.min(
                    bg.width,
                    Math.ceil((rect.right - origin.left) * scale),
                ),
                y1: Math.min(
                    bg.height,
                    Math.ceil((rect.bottom - origin.top) * scale),
                ),
            };
            return { target, ratio: worst(bg, colour, [under], 1) };
        });
    }

    /* One test per colour, material and scheme, so each stays well inside the
       time a test may take. */
    for (const scheme of schemes) {
        for (const colour of colours) {
            for (const material of materials) {
                it(`${colour} ${material}, ${scheme}`, async () => {
                    await cdp().send('Emulation.setEmulatedMedia', {
                        features: [
                            { name: 'prefers-color-scheme', value: scheme },
                        ],
                    });
                    const html = document.documentElement;
                    const low: string[] = [];
                    for (const structure of structures) {
                        html.setAttribute('data-theme', colour);
                        html.setAttribute('data-structure', structure);
                        html.setAttribute('data-material', material);
                        await frame();
                        for (const m of await measureEdges()) {
                            if (m.ratio < 3) {
                                low.push(
                                    `${m.target} in ${colour} ${structure} ${material} ${scheme}: ${m.ratio.toFixed(2)}:1`,
                                );
                            }
                        }
                    }
                    expect(low).toEqual([]);
                });
            }
        }
    }
});

/* A chart's colours are its series' marks: 3:1, WCAG 1.4.11, against what
   is behind them in every look, on the page, in a card, in an ink card, which
   gives its charts the theme's inverse chart colours, and as the keys of a
   chart's tooltip, on its card; and the pairs the
   generator checks stay apart as the page computes them, in the default
   palette and under each data-vision: the default's neighbours and first
   three for full colour vision, every pair for the reader of a deficiency's
   palette, and the colour-blind palette's neighbours and first three in
   every vision. The structures change no colours, so the default one. */
describe('chart colours reach 3:1 and stay apart in every look and vision', () => {
    const host = document.createElement('div');
    host.id = 'charts';
    const series = Array.from({ length: 8 }, (_, i) => ({
        label: `Series ${i + 1}`,
        data: [10],
    }));
    const chart = (where: string) =>
        html`<hmi-bar-chart data-chart=${where} width="480" height="120" .series=${series}></hmi-bar-chart>`;
    const keys = series.map((s, i) => ({
        label: s.label,
        value: '10',
        color: `var(--chart-${i + 1})`,
    }));

    beforeAll(async () => {
        root.style.display = 'none';
        document.body.append(host);
        render(
            html`${renderLiquidFilter()}${chart('page')}<hmi-card>${chart('card')}</hmi-card><hmi-card variant="ink">${chart('ink card')}</hmi-card><hmi-chart-tooltip data-chart="tooltip" data-part="swatch" .items=${keys}></hmi-chart-tooltip>`,
            host,
        );
        await Promise.all(
            [
                ...host.querySelectorAll(
                    'hmi-card, hmi-bar-chart, hmi-chart-tooltip',
                ),
            ].map(
                (el) =>
                    (el as HTMLElement & { updateComplete: Promise<unknown> })
                        .updateComplete,
            ),
        );
    });

    afterAll(() => {
        host.remove();
        root.style.display = '';
    });

    const hex = (colour: string) =>
        `#${rgba(colour)
            .slice(0, 3)
            .map((c) => c.toString(16).padStart(2, '0'))
            .join('')}`;

    for (const scheme of schemes) {
        for (const colour of colours) {
            for (const material of materials) {
                it(`${colour} ${material}, ${scheme}`, async () => {
                    await cdp().send('Emulation.setEmulatedMedia', {
                        features: [
                            { name: 'prefers-color-scheme', value: scheme },
                        ],
                    });
                    const doc = document.documentElement;
                    doc.setAttribute('data-theme', colour);
                    doc.setAttribute('data-structure', 'default');
                    doc.setAttribute('data-material', material);
                    await frame();
                    const origin = host.getBoundingClientRect();
                    const bars = [
                        ...host.querySelectorAll<HTMLElement>('[data-chart]'),
                    ].flatMap((el) =>
                        [
                            ...(el.shadowRoot?.querySelectorAll<SVGElement>(
                                `[part~="${el.dataset.part ?? 'bar'}"]`,
                            ) ?? []),
                        ].map((bar, i) => ({
                            target: `${el.dataset.chart} --chart-${i + 1}`,
                            bar,
                            rect: bar.getBoundingClientRect(),
                        })),
                    );
                    expect(bars).toHaveLength(32);
                    host.classList.add('hide-bars');
                    await frame();
                    const bg = await pixels(host);
                    host.classList.replace('hide-bars', 'hide-all');
                    await frame();
                    const view = await pixels(backdrop);
                    host.classList.remove('hide-all');
                    const scale = bg.width / origin.width;
                    const whole = [
                        { x0: 0, y0: 0, x1: view.width, y1: view.height },
                    ];
                    const failures: string[] = [];
                    for (const vision of [
                        'default',
                        ...CHART_VISIONS,
                    ] as const) {
                        doc.setAttribute('data-vision', vision);
                        await frame();
                        // A bar's colour is its fill, a key's its background.
                        const fills = bars.map(({ bar }) => ({
                            fill:
                                bar.localName === 'rect'
                                    ? getComputedStyle(bar).fill
                                    : getComputedStyle(bar).backgroundColor,
                        }));
                        fills.forEach(({ fill }, i) => {
                            const { target, rect } = bars[
                                i
                            ] as (typeof bars)[number];
                            const ratio = target.startsWith('page ')
                                ? worst(view, rgba(fill), whole, 2)
                                : worst(
                                      bg,
                                      rgba(fill),
                                      [
                                          {
                                              x0: Math.floor(
                                                  (rect.left - origin.left) *
                                                      scale,
                                              ),
                                              y0: Math.floor(
                                                  (rect.top - origin.top) *
                                                      scale,
                                              ),
                                              x1: Math.ceil(
                                                  (rect.right - origin.left) *
                                                      scale,
                                              ),
                                              y1: Math.ceil(
                                                  (rect.bottom - origin.top) *
                                                      scale,
                                              ),
                                          },
                                      ],
                                      1,
                                  );
                            if (ratio < CHART_CONTRAST) {
                                failures.push(
                                    `${vision} ${target}: ${ratio.toFixed(2)}:1`,
                                );
                            }
                        });
                        const page = fills
                            .filter((_, i) =>
                                bars[i]?.target.startsWith('page '),
                            )
                            .map(({ fill }) => hex(fill));
                        const { pairs, visions } = CHART_GATES[vision];
                        for (const [i, j] of pairs) {
                            for (const seenBy of visions) {
                                const d = distance(
                                    page[i] as string,
                                    page[j] as string,
                                    seenBy,
                                );
                                const gate =
                                    seenBy === 'normal'
                                        ? CHART_NORMAL
                                        : CHART_CVD;
                                if (d < gate) {
                                    failures.push(
                                        `${vision} --chart-${i + 1} and --chart-${j + 1} under ${seenBy}: ${d.toFixed(1)}`,
                                    );
                                }
                            }
                        }
                    }
                    doc.removeAttribute('data-vision');
                    expect(failures).toEqual([]);
                });
            }
        }
    }
});

/* The focus ring is what shows where the keyboard is: 3:1, WCAG 1.4.11, in
   every look, against the colours beside it. Each element is focused from
   the keyboard and shot once; the ring's computed colour is compared with the
   pixels just outside it, the surface around the element, and just inside
   it: the gap before the element, or, for a ring drawn inside the element,
   the element's own fill, which is what a ring inside a chip or a tab has to
   stand out from. The ring passes on the side where it contrasts most. On the
   page, in the ink and accent cards and on a listbox panel; the default card
   paints the page's colours, and the structures change no colours, so the
   default one. */
describe('focus rings reach 3:1 in every look', () => {
    const host = document.createElement('div');
    host.id = 'rings';

    const targets = (where: string) => html`
        <span class="ring" data-ring="${where} hmi-button"><hmi-button>Button</hmi-button></span>
        <span class="ring" data-ring="${where} hmi-input"><hmi-input label="Name" value="Ada"></hmi-input></span>
        <span class="ring" data-ring="${where} hmi-input invalid"
            ><hmi-input label="Email" value="x" error="Enter an email."></hmi-input
        ></span>
        <span class="ring" data-ring="${where} hmi-chip"><hmi-chip selectable selected>Chip</hmi-chip></span>
        <span class="ring" data-ring="${where} hmi-select"><hmi-select label="Framework"></hmi-select></span>
        <span class="ring" data-ring="${where} hmi-tab"
            ><hmi-tabs label="Folders" value="a"
                ><hmi-tab value="a">Inbox</hmi-tab><hmi-tab value="b">Sent</hmi-tab></hmi-tabs
            ></span
        >
        <span class="ring" data-ring="${where} hmi-menu-item"
            ><hmi-menu label="Actions" style="width: 160px"
                ><hmi-menu-item value="a">Open</hmi-menu-item></hmi-menu
            ></span
        >
    `;

    const rings = html`
        ${renderLiquidFilter()}
        <div class="where" data-where="page">${targets('page')}</div>
        ${['ink', 'accent'].map(
            (variant) => html`
                <hmi-card variant=${variant} data-where="${variant} card">
                    <div class="where">${targets(`${variant} card`)}</div>
                </hmi-card>
            `,
        )}
        <div
            class="where listbox"
            data-where="listbox panel"
            style="background: var(--panel-bg); backdrop-filter: var(--panel-filter)"
        >
            ${targets('listbox panel')}
        </div>
    `;

    const ringCss = `
        #rings { display: grid; gap: 16px; padding: 16px; width: 1200px; }
        /* A ring that transitions in would be read halfway. */
        #rings {
            --duration-short-1: 0s; --duration-short-2: 0s; --duration-short-3: 0s; --duration-short-4: 0s;
            --duration-medium-1: 0s; --duration-medium-2: 0s; --duration-medium-3: 0s; --duration-medium-4: 0s;
        }
        #rings .where { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
        #rings .listbox { padding: 16px; }
        #rings .ring { display: inline-block; padding: 8px; }
    `;
    const ringStyle = document.createElement('style');
    ringStyle.textContent = ringCss;

    beforeAll(async () => {
        await page.viewport(1240, 1600);
        root.style.display = 'none';
        document.head.append(ringStyle);
        document.body.append(host);
        render(rings, host);
        await Promise.all(
            [...host.querySelectorAll('*')]
                .filter((el) => el.localName.startsWith('hmi-'))
                .map(
                    (el) =>
                        (
                            el as HTMLElement & {
                                updateComplete: Promise<unknown>;
                            }
                        ).updateComplete,
                ),
        );
        // The pointer rests where no control draws a hover state.
        await cdp().send('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: 0,
            y: 0,
        });
    });

    afterAll(async () => {
        host.remove();
        ringStyle.remove();
        root.style.display = '';
        await page.viewport(1240, 1400);
    });

    /* The first node in a tree, shadow roots included, that the keyboard
       reaches: the element's own tab stop. */
    function tabStop(node: ParentNode): HTMLElement | null {
        for (const el of node.querySelectorAll<HTMLElement>('*')) {
            if (
                el.tabIndex >= 0 &&
                !el.matches(':disabled') &&
                el.getClientRects().length
            ) {
                if (
                    !el.shadowRoot ||
                    el.matches('a, button, input, [tabindex]')
                )
                    return el;
            }
            if (el.shadowRoot) {
                const inner = tabStop(el.shadowRoot);
                if (inner) return inner;
            }
        }
        return null;
    }

    function deepActive(): Element | null {
        let el = document.activeElement;
        while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
        return el;
    }

    /* The node that draws the ring: in the shadow root that holds focus, the
       one with an outline. */
    function ringNode(focused: Element): HTMLElement | undefined {
        const tree = focused.getRootNode() as ShadowRoot;
        return [...tree.querySelectorAll<HTMLElement>('*')].find((el) => {
            const style = getComputedStyle(el);
            return (
                style.outlineStyle !== 'none' &&
                Number.parseFloat(style.outlineWidth) > 0
            );
        });
    }

    async function measureRing(wrapper: HTMLElement): Promise<number | string> {
        const stop = tabStop(wrapper);
        if (!stop) return 'nothing to focus';
        // No pointer has moved over the page, so a focus from script shows
        // :focus-visible, as one from the keyboard does.
        stop.focus();
        await frame();
        const focused = deepActive();
        if (!focused?.matches(':focus-visible')) return 'no :focus-visible';
        const node = ringNode(focused);
        if (!node) return 'no ring';
        const style = getComputedStyle(node);
        const [r = 0, g = 0, b = 0, alpha = 1] = rgba(style.outlineColor);
        const offset = Number.parseFloat(style.outlineOffset);
        const thick = Number.parseFloat(style.outlineWidth);
        const radius = Math.max(
            ...[
                'border-top-left-radius',
                'border-top-right-radius',
                'border-bottom-right-radius',
                'border-bottom-left-radius',
            ].map(
                (name) => Number.parseFloat(style.getPropertyValue(name)) || 0,
            ),
        );
        const box = node.getBoundingClientRect();
        const origin = wrapper.getBoundingClientRect();
        const shot = await pixels(wrapper);
        stop.blur();
        const scale = shot.width / origin.width;

        /* The pixels on a line round the box, `by` CSS pixels out from its
           edge (in, where negative), along the straight sides: a round
           corner bends the ring away from the box's corner. */
        const line = (by: number): number[] => {
            const x0 = box.left - by - origin.left;
            const y0 = box.top - by - origin.top;
            const x1 = box.right + by - origin.left;
            const y1 = box.bottom + by - origin.top;
            const skip = radius + thick + 1;
            const found: number[] = [];
            const add = (x: number, y: number) => {
                const px = Math.floor(x * scale);
                const py = Math.floor(y * scale);
                if (px >= 0 && py >= 0 && px < shot.width && py < shot.height) {
                    found.push(py * shot.width + px);
                }
            };
            for (let x = x0 + skip; x <= x1 - skip; x += 1 / scale) {
                add(x, y0);
                add(x, y1);
            }
            for (let y = y0 + skip; y <= y1 - skip; y += 1 / scale) {
                add(x0, y);
                add(x1, y);
            }
            return found;
        };
        /* The colours beside the ring: 1.5px past its outer edge, and
           inside its inner edge, in the middle of the gap a ring drawn
           outside the element leaves, or 1.5px into the element for one
           drawn inside it. */
        const outer = line(offset + thick + 1.5);
        const inner = line(offset > 0 ? offset / 2 : offset - 1.5);
        const side = (pixelsBeside: number[]) => {
            let low = Number.POSITIVE_INFINITY;
            for (const i of pixelsBeside) {
                const br = shot.data[i * 4] ?? 0;
                const bg = shot.data[i * 4 + 1] ?? 0;
                const bb = shot.data[i * 4 + 2] ?? 0;
                // A see-through ring blends over what is beside it.
                const drawn = luminance(
                    r * alpha + br * (1 - alpha),
                    g * alpha + bg * (1 - alpha),
                    b * alpha + bb * (1 - alpha),
                );
                low = Math.min(low, ratio(drawn, luminance(br, bg, bb)));
            }
            return low;
        };
        // The ring passes on the side where it contrasts most: a ring drawn
        // inside a chip or a tab is held to the fill it is drawn on.
        return Math.max(side(outer), side(inner));
    }

    for (const scheme of schemes) {
        for (const colour of colours) {
            for (const material of materials) {
                it(`${colour} ${material}, ${scheme}`, async () => {
                    await cdp().send('Emulation.setEmulatedMedia', {
                        features: [
                            { name: 'prefers-color-scheme', value: scheme },
                        ],
                    });
                    const html = document.documentElement;
                    html.setAttribute('data-theme', colour);
                    html.setAttribute('data-structure', 'default');
                    html.setAttribute('data-material', material);
                    await frame();
                    const low: string[] = [];
                    for (const wrapper of host.querySelectorAll<HTMLElement>(
                        '[data-ring]',
                    )) {
                        const m = await measureRing(wrapper);
                        if (typeof m === 'string' || m < 3) {
                            low.push(
                                `${wrapper.dataset.ring} in ${colour} ${material} ${scheme}: ${typeof m === 'string' ? m : `${m.toFixed(2)}:1`}`,
                            );
                        }
                    }
                    expect(low).toEqual([]);
                }, 60_000);
            }
        }
    }
});

/* A chart's text in an ink or accent card: the axis and tick labels, the
   legend's names, a funnel's stage labels, a gauge's value and scale, a
   donut's centre, a heatmap's names and key, a radar's names and ring values,
   and a bullet's caption and scale, AA against what is behind each, in every
   colour and material, light and dark; and a gauge's value arc 3:1 against
   its track and the card. The structures change no colours, so the default
   one. The heatmap's numbers sit on their own cells, which the heatmap's
   tests hold to AA. */
describe('chart text meets AA in an ink or accent card in every look', () => {
    const host = document.createElement('div');
    host.id = 'chart-text';
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const series = [
        { label: 'North', data: [4, 8, 6, 12, 9] },
        { label: 'South', data: [7, 5, 9, 6, 11] },
    ];
    /* Two cards of each variant side by side, so all of them fit the
       viewport the screenshot is taken in. */
    const charts = (variant: string) => html`
        <hmi-card variant=${variant} data-card=${variant}>
            <hmi-line-chart legend height="160" label="Line" .series=${series} .labels=${labels}></hmi-line-chart>
            <hmi-scatter-plot height="160" x-label="Spend" y-label="Return" label="Scatter"
                .series=${[
                    {
                        label: 'A',
                        data: [
                            { x: 12, y: 22 },
                            { x: 35, y: 44 },
                        ],
                    },
                ]}></hmi-scatter-plot>
            <hmi-funnel-chart show-values label="Funnel"
                .items=${[{ label: 'Visited', value: 1200 }, { label: 'Signed up', value: 820 }]}></hmi-funnel-chart>
            <hmi-bullet-chart value="72" target="85" label="Bullet" .ranges=${[50, 75, 100]}
                ><span slot="caption" data-chart-text="bullet caption">Revenue</span></hmi-bullet-chart>
        </hmi-card>
        <hmi-card variant=${variant} data-card=${variant}>
            <hmi-gauge value="62" label="Gauge"></hmi-gauge>
            <hmi-donut-chart label="Donut" width="160" .items=${[{ label: 'Rent', value: 40 }, { label: 'Food', value: 25 }]}
                ><span slot="center" data-chart-text="donut centre">42</span></hmi-donut-chart>
            <hmi-heatmap label="Heat" .series=${series} .labels=${labels}></hmi-heatmap>
            <hmi-radar-chart label="Radar" .labels=${['Speed', 'Power', 'Range', 'Control']}
                .series=${[{ label: 'Alpha', data: [80, 65, 70, 55] }]}></hmi-radar-chart>
        </hmi-card>
    `;
    /* The text of a chart, in its shadow root and its legend's. */
    const TEXT = [
        '[part~="axis-label"]',
        '[part~="axis-title"]',
        '[part~="stage-label"]',
        '[part~="scale-label"]',
        '[part~="caption"]',
        '.ends > span',
    ].join(', ');

    beforeAll(async () => {
        await page.viewport(1240, 1600);
        root.style.display = 'none';
        document.body.append(host);
        render(
            html`${renderLiquidFilter()}${['ink', 'accent'].map(charts)}`,
            host,
        );
        await Promise.all(
            [...host.querySelectorAll('*')]
                .filter((el) => el.localName.startsWith('hmi-'))
                .map(
                    (el) =>
                        (
                            el as HTMLElement & {
                                updateComplete: Promise<unknown>;
                            }
                        ).updateComplete,
                ),
        );
    });

    afterAll(async () => {
        host.remove();
        root.style.display = '';
        await page.viewport(1240, 1400);
    });

    function texts(): { target: string; node: Element }[] {
        const found: { target: string; node: Element }[] = [];
        for (const card of host.querySelectorAll<HTMLElement>('[data-card]')) {
            for (const chart of card.children) {
                const roots = [
                    chart.shadowRoot,
                    chart.shadowRoot?.querySelector('hmi-legend')?.shadowRoot,
                ];
                for (const node of roots.flatMap((r) => [
                    ...(r?.querySelectorAll(`${TEXT}, [part~="label"]`) ?? []),
                ])) {
                    if (node.textContent?.trim() && !node.closest('[hidden]')) {
                        found.push({
                            target: `${card.dataset.card} card ${chart.localName} ${node.getAttribute('part') ?? node.className}`,
                            node,
                        });
                    }
                }
                for (const node of chart.querySelectorAll<HTMLElement>(
                    '[data-chart-text]',
                )) {
                    found.push({
                        target: `${card.dataset.card} card ${node.dataset.chartText}`,
                        node,
                    });
                }
            }
        }
        return found;
    }

    async function measureCharts(): Promise<
        { target: string; ratio: number; min: number }[]
    > {
        const origin = host.getBoundingClientRect();
        const measured = texts().map(({ target, node }) => {
            const style = getComputedStyle(node);
            const svgText = node instanceof SVGElement;
            const [r, g, b, a] = rgba(svgText ? style.fill : style.color);
            const size = Number.parseFloat(style.fontSize);
            const large =
                size >= 24 ||
                (size >= 18.66 && Number(style.fontWeight) >= 700);
            const range = document.createRange();
            range.selectNodeContents(node);
            const rects = svgText
                ? [node.getBoundingClientRect()]
                : [...range.getClientRects()].filter(
                      (rect) => rect.width && rect.height,
                  );
            return {
                target,
                node: node as HTMLElement | SVGElement,
                colour: [r, g, b, a * Number(style.opacity)],
                min: large ? 3 : 4.5,
                rects,
            };
        });
        for (const { node } of measured) node.style.visibility = 'hidden';
        await frame();
        const bg = await pixels(host);
        for (const { node } of measured) node.style.visibility = '';
        const scale = bg.width / origin.width;
        return measured.map(({ target, colour, min, rects }) => ({
            target,
            min,
            ratio: worst(
                bg,
                colour,
                rects.map((rect) => ({
                    x0: Math.max(
                        0,
                        Math.floor((rect.left - origin.left) * scale),
                    ),
                    y0: Math.max(
                        0,
                        Math.floor((rect.top - origin.top) * scale),
                    ),
                    x1: Math.min(
                        bg.width,
                        Math.ceil((rect.right - origin.left) * scale),
                    ),
                    y1: Math.min(
                        bg.height,
                        Math.ceil((rect.bottom - origin.top) * scale),
                    ),
                })),
                1,
            ),
        }));
    }

    /* The gauge's value arc against its track and the card, from their
       computed colours: the track is opaque, and the ink card's surface is
       --on-panel-surface. */
    function gaugeArcs(): string[] {
        const low: string[] = [];
        for (const gauge of host.querySelectorAll<HTMLElement>(
            '[data-card="ink"] hmi-gauge',
        )) {
            const stroke = (part: string) =>
                rgba(
                    getComputedStyle(
                        gauge.shadowRoot?.querySelector(
                            `[part~="${part}"]`,
                        ) as Element,
                    ).stroke,
                );
            const surface = rgba(
                getComputedStyle(gauge).getPropertyValue('--_chart-surface'),
            );
            const lum = ([r, g, b]: readonly number[]) =>
                luminance(r ?? 0, g ?? 0, b ?? 0);
            const arc = lum(stroke('value'));
            for (const [what, against] of [
                ['track', lum(stroke('track'))],
                ['card', lum(surface)],
            ] as const) {
                const r = ratio(arc, against);
                if (r < 3)
                    low.push(
                        `ink card gauge arc on its ${what}: ${r.toFixed(2)}:1`,
                    );
            }
        }
        return low;
    }

    for (const scheme of schemes) {
        for (const colour of colours) {
            for (const material of materials) {
                it(`${colour} ${material}, ${scheme}`, async () => {
                    await cdp().send('Emulation.setEmulatedMedia', {
                        features: [
                            { name: 'prefers-color-scheme', value: scheme },
                        ],
                    });
                    const doc = document.documentElement;
                    doc.setAttribute('data-theme', colour);
                    doc.setAttribute('data-structure', 'default');
                    doc.setAttribute('data-material', material);
                    await frame();
                    const low = (await measureCharts())
                        .filter((m) => m.ratio < m.min)
                        .map(
                            (m) =>
                                `${m.target}: ${m.ratio.toFixed(2)}:1, under ${m.min}:1`,
                        );
                    if (material === 'solid') low.push(...gaugeArcs());
                    expect(low).toEqual([]);
                }, 60_000);
            }
        }
    }
});
