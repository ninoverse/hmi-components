import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './funnel-chart.js';
import type { FunnelChartItem, HmiFunnelChart } from './funnel-chart.js';
import { FunnelChart } from './funnel-chart.react.js';

const ITEMS: FunnelChartItem[] = [
    { label: 'Visited', value: 1200, color: 'rgb(255, 0, 0)' },
    { label: 'Signed up', value: 600 },
    { label: 'Activated', value: 300 },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-funnel-chart') as HmiFunnelChart;
    await el.updateComplete;
    return el;
}

const all = (el: HmiFunnelChart, name: string) =>
    Array.from(el.shadowRoot?.querySelectorAll(`[part~="${name}"]`) ?? []);

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

const pairs = (el: Element | undefined) =>
    (el?.getAttribute('points') ?? '')
        .split(' ')
        .map((p) => p.split(',').map(Number) as [number, number]);

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-funnel-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-funnel-chart')).toBeDefined();
    });

    it('draws no bar without items', async () => {
        const el = await fixture(html`<hmi-funnel-chart></hmi-funnel-chart>`);
        expect(all(el, 'band')).toHaveLength(0);
    });

    it('takes items as a property only: the attribute is ignored', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart items='[{"label":"A","value":1}]'></hmi-funnel-chart>`,
        );
        expect(all(el, 'band')).toHaveLength(0);
    });

    it('draws a named image of the default size', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart .items=${ITEMS}></hmi-funnel-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('role')).toBe('figure');
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Funnel chart, 3 stages, Visited to Activated',
        );
        expect(svg.getAttribute('height')).toBe('280');
    });

    it('names the image from label and takes a size', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                label="Signup funnel"
                width="400"
                height="200"
                .items=${ITEMS}
            ></hmi-funnel-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        expect(figure(el).getAttribute('aria-label')).toBe('Signup funnel');
        expect(svg.getAttribute('viewBox')).toBe('0 0 400 200');
    });

    it('draws a centred bar per stage at its own width, with a connector between neighbours', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="500"
                height="280"
                gap="10"
                label-width="100"
                .items=${ITEMS}
            ></hmi-funnel-chart>`,
        );
        const bars = all(el, 'band');
        expect(bars).toHaveLength(3);
        // The funnel is 400 wide, centred at 200; bars are 260 / 3 high, 10 apart.
        const h = (280 - 20) / 3;
        expect(bars.map((b) => num(b, 'width'))).toEqual([400, 200, 100]);
        expect(bars.map((b) => num(b, 'x'))).toEqual([0, 100, 150]);
        expect(num(bars[1], 'y')).toBeCloseTo(h + 10, 3);
        expect(num(bars[0], 'height')).toBeCloseTo(h, 3);
        const connectors = all(el, 'connector');
        expect(connectors).toHaveLength(2);
        const [tl, tr, br, bl] = pairs(connectors[0]) as [number, number][];
        expect([tl?.[0], tr?.[0], br?.[0], bl?.[0]]).toEqual([
            0, 400, 300, 100,
        ]);
        expect(tl?.[1]).toBeCloseTo(h, 3);
        expect(bl?.[1]).toBeCloseTo(h + 10, 3);
        expect(num(all(el, 'stage-label')[0], 'x')).toBe(412);
    });

    it('with shape="trapezoids", draws each stage from its own width to the next one’s, with no connectors', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                shape="trapezoids"
                width="500"
                height="280"
                gap="10"
                label-width="100"
                .items=${ITEMS}
            ></hmi-funnel-chart>`,
        );
        const bands = all(el, 'band');
        expect(bands.map((b) => b.localName)).toEqual([
            'polygon',
            'polygon',
            'polygon',
        ]);
        expect(all(el, 'connector')).toHaveLength(0);
        const h = (280 - 20) / 3;
        const xs = (b: Element | undefined) => pairs(b).map(([x]) => x);
        expect(xs(bands[0])).toEqual([0, 400, 300, 100]);
        expect(xs(bands[1])).toEqual([100, 300, 250, 150]);
        // The last stage is a rectangle.
        expect(xs(bands[2])).toEqual([150, 250, 250, 150]);
        const ys = pairs(bands[1]).map(([, y]) => y);
        expect(ys[0]).toBeCloseTo(h + 10, 3);
        expect(ys[2]).toBeCloseTo(2 * h + 10, 3);
        expect(el.shadowRoot?.querySelector('rect.band')).toBeNull();
    });

    it('with shape="trapezoids", keeps a stage before one with no bar a rectangle, and the gap half a base by default', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                shape="trapezoids"
                width="500"
                height="200"
                label-width="100"
                .items=${[
                    { label: 'A', value: 100 },
                    { label: 'Zero', value: 0 },
                    { label: 'C', value: 50 },
                ]}
            ></hmi-funnel-chart>`,
        );
        const bands = all(el, 'band');
        expect(bands).toHaveLength(2);
        expect(pairs(bands[0]).map(([x]) => x)).toEqual([0, 400, 400, 0]);
        // Bands are (200 − 2 × 4) / 3 high, 4px apart.
        const h = (200 - 8) / 3;
        expect(pairs(bands[1])[0]?.[1]).toBeCloseTo(2 * (h + 4), 3);
    });

    it('draws bars for a shape it does not know', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart shape="cone" width="500" .items=${ITEMS}></hmi-funnel-chart>`,
        );
        expect(all(el, 'band').map((b) => b.localName)).toEqual([
            'rect',
            'rect',
            'rect',
        ]);
        expect(all(el, 'connector')).toHaveLength(2);
    });

    it('fits the label column to the longest label, up to a third of the width', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart width="600" .items=${ITEMS}></hmi-funnel-chart>`,
        );
        // “Signed up” is 9 characters of 7.44px, and 12px to the funnel.
        const x = num(all(el, 'stage-label')[0], 'x');
        expect(x).toBeCloseTo(600 - 9 * 7.44, 1);
        el.items = [
            { label: 'Visited the landing page from a campaign', value: 10 },
            { label: 'Paid', value: 2 },
        ];
        await el.updateComplete;
        expect(num(all(el, 'stage-label')[0], 'x')).toBeCloseTo(412, 3);
    });

    it('cuts a long label with an ellipsis, keeping it and its values inside the drawing', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="320"
                show-values
                .items=${[
                    {
                        label: 'Visited the landing page from a campaign',
                        value: 1200,
                    },
                    { label: 'Paid', value: 210 },
                ]}
            ></hmi-funnel-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        const right = svg.getBoundingClientRect().right;
        const labels = all(el, 'stage-label');
        expect(labels[0]?.textContent?.trim()).toMatch(
            /^Visited th.*… · 1,200$/,
        );
        expect(labels[1]?.textContent?.trim()).toMatch(
            /· 210 \(17.5%\)$|· 210 \(18%\)$/,
        );
        for (const label of labels)
            expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
                right + 0.5,
            );
    });

    it('keeps at least half the width for the funnel, so a narrow chart still draws', async () => {
        for (const attrs of [
            { width: 160, lw: undefined },
            { width: 320, lw: 400 },
        ]) {
            const el = await fixture(
                html`<hmi-funnel-chart
                    width=${attrs.width}
                    label-width=${attrs.lw ?? ''}
                    .items=${ITEMS}
                ></hmi-funnel-chart>`,
            );
            expect(num(all(el, 'band')[0], 'width')).toBeGreaterThanOrEqual(
                attrs.width / 2,
            );
            document.body.replaceChildren();
        }
    });

    it('shows no labels with a label column narrower than a character, rather than past the drawing', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart width="320" label-width="0" .items=${ITEMS}></hmi-funnel-chart>`,
        );
        expect(all(el, 'stage-label')).toHaveLength(0);
        expect(num(all(el, 'band')[0], 'width')).toBe(320);
    });

    it('draws no bar for a stage with no value, zero or a negative one, and leaves its neighbours their own width', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="500"
                label-width="200"
                show-values
                .items=${[
                    { label: 'A', value: 100 },
                    { label: 'Zero', value: 0 },
                    { label: 'Null', value: null },
                    { label: 'NaN', value: Number.NaN },
                    { label: 'Neg', value: -20 },
                    { label: 'F', value: 40 },
                ]}
            ></hmi-funnel-chart>`,
        );
        const bars = all(el, 'band');
        expect(bars.map((b) => num(b, 'width'))).toEqual([300, 120]);
        expect(all(el, 'connector')).toHaveLength(0);
        expect(
            all(el, 'stage-label').map((l) => l.textContent?.trim()),
        ).toEqual([
            'A · 100',
            'Zero · 0 (0%)',
            'Null',
            'NaN',
            'Neg · -20',
            'F · 40 (40%)',
        ]);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Funnel chart, 4 stages, A to F',
        );
    });

    it('draws nothing past the funnel when every value is negative, and says it has no data', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="320"
                .items=${[
                    { label: 'A', value: -10 },
                    { label: 'B', value: -40 },
                ]}
            ></hmi-funnel-chart>`,
        );
        expect(all(el, 'band')).toHaveLength(0);
        expect(figure(el).getAttribute('aria-label')).toBe(
            'Funnel chart, no data',
        );
    });

    it('keeps its height with nothing to draw, named as having no data and out of the tab order', async () => {
        for (const items of [[], [{ label: 'A', value: 0 }]]) {
            const el = await fixture(
                html`<hmi-funnel-chart width="320" .items=${items}></hmi-funnel-chart>`,
            );
            expect(el.getBoundingClientRect().height).toBe(280);
            expect(figure(el).getAttribute('aria-label')).toBe(
                'Funnel chart, no data',
            );
            expect(figure(el).hasAttribute('tabindex')).toBe(false);
            expect(el.shadowRoot?.querySelector('table')).toBeNull();
            document.body.replaceChildren();
        }
    });

    it('draws a stage above zero at least 1px wide, and writes a tiny share as “<0.1%”', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="320"
                show-values
                .items=${[
                    { label: 'Visited', value: 100_000 },
                    { label: 'Bought', value: 3 },
                ]}
            ></hmi-funnel-chart>`,
        );
        expect(num(all(el, 'band')[1], 'width')).toBe(1);
        expect(all(el, 'stage-label')[1]?.textContent?.trim()).toBe(
            'Bought · 3 (<0.1%)',
        );
    });

    it('grows with its stages where the page sets no height, so labels never overlap', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="300"
                show-values
                .items=${Array.from({ length: 30 }, (_, i) => ({
                    label: `Step ${i + 1}`,
                    value: 1000 - i * 30,
                }))}
            ></hmi-funnel-chart>`,
        );
        // 30 bars of 3 base and 29 gaps of 1.5 base.
        expect(el.getBoundingClientRect().height).toBe(30 * 24 + 29 * 12);
        const boxes = all(el, 'stage-label').map((l) =>
            l.getBoundingClientRect(),
        );
        expect(boxes).toHaveLength(30);
        for (let i = 1; i < boxes.length; i++)
            expect(boxes[i]?.top).toBeGreaterThanOrEqual(
                (boxes[i - 1]?.bottom ?? 0) - 0.5,
            );
    });

    it('thins the labels where the page sets a height too small for them all', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="500"
                height="120"
                .items=${Array.from({ length: 20 }, (_, i) => ({
                    label: `Step ${i + 1}`,
                    value: 1000 - i * 30,
                }))}
            ></hmi-funnel-chart>`,
        );
        const boxes = all(el, 'stage-label').map((l) =>
            l.getBoundingClientRect(),
        );
        expect(boxes.length).toBeLessThan(20);
        expect(boxes.length).toBeGreaterThan(1);
        for (let i = 1; i < boxes.length; i++)
            expect(boxes[i]?.top).toBeGreaterThanOrEqual(
                (boxes[i - 1]?.bottom ?? 0) - 0.5,
            );
    });

    it('takes the default for a gap or label width that is not a number, or negative, and keeps the gap under half a bar', async () => {
        const errors: unknown[] = [];
        const onError = (e: ErrorEvent) => errors.push(e.message);
        window.addEventListener('error', onError);
        const spy = console.error;
        console.error = (...args: unknown[]) => errors.push(args);
        try {
            for (const [gap, lw] of [
                ['abc', 'abc'],
                ['-10', '-5'],
            ]) {
                const el = await fixture(
                    html`<hmi-funnel-chart width="500" height="280" gap=${gap} label-width=${lw} .items=${ITEMS}></hmi-funnel-chart>`,
                );
                const bars = all(el, 'band');
                expect(bars).toHaveLength(3);
                // The default gap, 1.5 base, between the bars.
                expect(num(bars[1], 'y') - num(bars[0], 'height')).toBeCloseTo(
                    12,
                    3,
                );
                for (const b of bars)
                    expect(Number.isFinite(num(b, 'x'))).toBe(true);
                document.body.replaceChildren();
            }
            const el = await fixture(
                html`<hmi-funnel-chart width="500" height="140" gap="40" .items=${ITEMS}></hmi-funnel-chart>`,
            );
            const h = num(all(el, 'band')[0], 'height');
            const gapDrawn = num(all(el, 'band')[1], 'y') - h;
            expect(gapDrawn).toBeLessThanOrEqual(h / 2 + 0.001);
        } finally {
            window.removeEventListener('error', onError);
            console.error = spy;
        }
        expect(errors).toEqual([]);
    });

    it('right to left, puts the labels on the left, clear of the bars', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        render(
            html`<hmi-funnel-chart width="420" show-values .items=${ITEMS}></hmi-funnel-chart>`,
            host,
        );
        const el = host.querySelector('hmi-funnel-chart') as HmiFunnelChart;
        await el.updateComplete;
        const bars = all(el, 'band').map((b) => b.getBoundingClientRect());
        const left = Math.min(...bars.map((b) => b.left));
        for (const label of all(el, 'stage-label')) {
            const box = label.getBoundingClientRect();
            expect(box.right).toBeLessThanOrEqual(left);
            expect(box.left).toBeGreaterThanOrEqual(
                el.getBoundingClientRect().left - 0.5,
            );
        }
    });

    it('gives each stage its share of the first and of the stage before, in the tooltip, the readout and the table', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                width="500"
                show-values
                .items=${[
                    { label: 'Visited', value: 500 },
                    { label: 'Viewed', value: 900 },
                    { label: 'Bought', value: 120 },
                ]}
            ></hmi-funnel-chart>`,
        );
        expect(
            all(el, 'stage-label').map((l) => l.textContent?.trim()),
        ).toEqual([
            'Visited · 500',
            'Viewed · 900 (180%)',
            'Bought · 120 (24%)',
        ]);
        // The widest bar is the largest stage, so nothing runs past the funnel.
        expect(num(all(el, 'band')[1], 'width')).toBeGreaterThan(
            num(all(el, 'band')[0], 'width'),
        );
        const rows = Array.from(
            el.shadowRoot?.querySelectorAll('tbody tr') ?? [],
        ).map((r) => Array.from(r.children).map((c) => c.textContent?.trim()));
        expect(rows).toEqual([
            ['Visited', '500', '', ''],
            ['Viewed', '900', '180%', '180%'],
            ['Bought', '120', '24%', '13%'],
        ]);
        expect(
            Array.from(el.shadowRoot?.querySelectorAll('thead th') ?? []).map(
                (c) => c.textContent?.trim(),
            ),
        ).toEqual(['Value', 'Share of Visited', 'Share of the stage before']);
        figure(el).focus();
        await el.updateComplete;
        for (const key of ['ArrowDown', 'ArrowDown']) {
            figure(el).dispatchEvent(
                new KeyboardEvent('keydown', {
                    key,
                    bubbles: true,
                    composed: true,
                }),
            );
            await el.updateComplete;
        }
        const said = el.shadowRoot?.querySelector('[aria-live]')?.textContent;
        expect(said).toBe('Bought: 120 (24% of Visited, 13% of Viewed)');
    });

    it('puts the tooltip beside the bar, clear of the stage above', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart width="500" .items=${ITEMS}></hmi-funnel-chart>`,
        );
        figure(el).focus();
        await el.updateComplete;
        figure(el).dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                composed: true,
            }),
        );
        await el.updateComplete;
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        const tip = el.shadowRoot?.querySelector('.tooltip') as HTMLElement;
        const above = all(el, 'band')[0]?.getBoundingClientRect() as DOMRect;
        const box = tip.getBoundingClientRect();
        const overlaps =
            box.left < above.right &&
            box.right > above.left &&
            box.top < above.bottom &&
            box.bottom > above.top;
        expect(overlaps).toBe(false);
    });

    it('fills every bar with the first chart colour, or the stage’s own', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                style="--chart-1: rgb(4, 5, 6); --chart-2: rgb(7, 8, 9)"
                .items=${ITEMS}
            ></hmi-funnel-chart>`,
        );
        expect(all(el, 'band').map((b) => getComputedStyle(b).fill)).toEqual([
            'rgb(255, 0, 0)',
            'rgb(4, 5, 6)',
            'rgb(4, 5, 6)',
        ]);
    });

    it('sets the labels in the on-surface token and the body font', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart
                style="--on-surface: rgb(9, 9, 9)"
                .items=${ITEMS}
            ></hmi-funnel-chart>`,
        );
        const style = getComputedStyle(all(el, 'stage-label')[0] as Element);
        expect(style.fill).toBe('rgb(9, 9, 9)');
        expect(style.fontVariantNumeric).toBe('tabular-nums');
    });

    it('updates when the items change', async () => {
        const el = await fixture(
            html`<hmi-funnel-chart .items=${ITEMS}></hmi-funnel-chart>`,
        );
        el.items = [{ label: 'A', value: 1 }];
        await el.updateComplete;
        expect(all(el, 'band')).toHaveLength(1);
    });
});

describe('FunnelChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(FunnelChart, {
                    items: ITEMS,
                    label: 'Signup funnel',
                    showValues: true,
                }),
            );
        });
        const el = host.querySelector('hmi-funnel-chart') as HmiFunnelChart;
        await el.updateComplete;
        expect(el.showValues).toBe(true);
        expect(figure(el).getAttribute('aria-label')).toBe('Signup funnel');
        expect(all(el, 'band')).toHaveLength(3);
        await act(async () => root.unmount());
    });
});

describe('hmi-funnel-chart numbers', () => {
    it('writes the values and shares in the page language', async () => {
        const el = await fixture(
            html`<div lang="fr"><hmi-funnel-chart show-values .items=${[{ label: 'Visited', value: 12_000 }, { label: 'Paid', value: 3000 }]}></hmi-funnel-chart></div>`,
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(
            all(el, 'stage-label').map((l) => l.textContent?.trim()),
        ).toEqual(['Visited · 12\u202f000', 'Paid · 3\u202f000 (25\u00a0%)']);
    });
});
