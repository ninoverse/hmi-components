import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './bullet-chart.js';
import type { HmiBulletChart } from './bullet-chart.js';
import { BulletChart } from './bullet-chart.react.js';

async function fixture(
    template: ReturnType<typeof html>,
    { width = '360px', dir }: { width?: string; dir?: string } = {},
) {
    const host = document.createElement('div');
    host.style.width = width;
    if (dir) host.dir = dir;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-bullet-chart') as HmiBulletChart;
    await el.updateComplete;
    // Give the slot's `slotchange` a turn, the re-render it causes, and the
    // resize observer's measure.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await el.updateComplete;
    return el;
}

const all = (el: HmiBulletChart, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<SVGElement | HTMLElement>(
            `[part~="${name}"]`,
        ) ?? [],
    );

const num = (el: Element | undefined, attr: string) =>
    Number(el?.getAttribute(attr));

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

const valueText = (el: Element) => figure(el).getAttribute('aria-valuetext');

const texts = (el: HmiBulletChart, part: string) =>
    all(el, part).map((n) => n.textContent?.trim());

/** A polygon's points, as [x, y] pairs. */
const points = (el: Element | undefined) =>
    (el?.getAttribute('points') ?? '')
        .trim()
        .split(/\s+/)
        .map((p) => p.split(',').map(Number));

/** A band's fill over white, as its grey level: darker is lower. */
function level(band: Element): number {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = getComputedStyle(band).fill;
    g.fillRect(0, 0, 1, 1);
    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
    return ((r ?? 0) + (gr ?? 0) + (b ?? 0)) / 3;
}

afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.style.removeProperty('--hmi-base');
});

describe('hmi-bullet-chart', () => {
    it('registers', () => {
        expect(customElements.get('hmi-bullet-chart')).toBeDefined();
    });

    it('draws a meter 6 base tall, and 2 more for its scale', async () => {
        const el = await fixture(
            html`<hmi-bullet-chart value="50" max="100"></hmi-bullet-chart>`,
        );
        const svg = all(el, 'base')[0] as SVGElement;
        const meter = figure(el);
        expect(meter.getAttribute('role')).toBe('meter');
        expect(meter.getAttribute('aria-label')).toBe('Bullet chart');
        expect(meter.getAttribute('aria-valuenow')).toBe('50');
        expect(meter.getAttribute('aria-valuemin')).toBe('0');
        expect(meter.getAttribute('aria-valuemax')).toBe('100');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('viewBox')).toBe('0 0 360 64');
        expect(el.getBoundingClientRect().height).toBe(64);
    });

    it('takes its sizes from the base', async () => {
        document.documentElement.style.setProperty('--hmi-base', '10px');
        const el = await fixture(
            html`<hmi-bullet-chart value="50" max="100"
                ><span slot="caption">Revenue</span></hmi-bullet-chart
            >`,
            { width: '600px' },
        );
        expect(el.getBoundingClientRect().height).toBe(80);
        // The caption column is 12 base, and the track starts half a base past it.
        expect(all(el, 'caption')[0]?.getBoundingClientRect().width).toBe(120);
        expect(num(all(el, 'band')[0], 'x')).toBe(125);
    });

    it('names the meter from label, else from its caption', async () => {
        const named = await fixture(
            html`<hmi-bullet-chart label="Revenue against target"><span slot="caption">Revenue</span></hmi-bullet-chart>`,
        );
        expect(figure(named).getAttribute('aria-label')).toBe(
            'Revenue against target',
        );
        const unnamed = await fixture(
            html`<hmi-bullet-chart value="50"><span slot="caption">Revenue</span></hmi-bullet-chart>`,
        );
        const meter = figure(unnamed);
        expect(meter.hasAttribute('aria-label')).toBe(false);
        expect(
            unnamed.shadowRoot?.getElementById(
                meter.getAttribute('aria-labelledby') ?? '',
            ),
        ).toBe(all(unnamed, 'caption')[0]);
    });

    describe('its readout', () => {
        it('reads the value on its scale, with the target, in the page’s language', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart locale="it" value="1250.5" target="1300" max="2000"></hmi-bullet-chart>`,
            );
            expect(valueText(el)).toBe('1250,5 of 2000, target 1300');
            const from = await fixture(
                html`<hmi-bullet-chart value="70" min="50" max="100"></hmi-bullet-chart>`,
            );
            expect(valueText(from)).toBe('70 on 50 to 100');
        });

        it('says when the value or the target is past the scale', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="150" target="130" max="100"></hmi-bullet-chart>`,
            );
            expect(valueText(el)).toBe(
                '150 of 100, above the scale, target 130, above the scale',
            );
            expect(figure(el).getAttribute('aria-valuenow')).toBe('100');
            const under = await fixture(
                html`<hmi-bullet-chart value="-20" min="0" max="100"></hmi-bullet-chart>`,
            );
            expect(valueText(under)).toBe('-20 of 100, below the scale');
            expect(figure(under).getAttribute('aria-valuenow')).toBe('0');
        });

        it('says the band the value is in, by its name', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="78" target="85" max="100" ranges="[50, 75]"
                    range-labels='["Poor", "Fair", "Good"]'></hmi-bullet-chart>`,
            );
            expect(valueText(el)).toBe('78 of 100, target 85, Good');
            el.value = 50;
            await el.updateComplete;
            expect(valueText(el)).toBe('50 of 100, target 85, Fair');
        });
    });

    describe('its scale', () => {
        it('writes round numbers under the track, and a tick for each', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="78" target="85" .ranges=${[50, 75]}></hmi-bullet-chart>`,
                { width: '600px' },
            );
            // 0 to the target, 85, rounded up to 100.
            expect(texts(el, 'scale-label')).toEqual([
                '0',
                '20',
                '40',
                '60',
                '80',
                '100',
            ]);
            expect(all(el, 'tick')).toHaveLength(6);
            expect(figure(el).getAttribute('aria-valuemax')).toBe('100');
        });

        it('writes them with value-format, keeps as many as fit, each inside the chart', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart
                    lang="de"
                    value="78250"
                    max="100000"
                    value-format='{"style":"currency","currency":"EUR"}'
                ></hmi-bullet-chart>`,
                { width: '200px' },
            );
            const labels = all(el, 'scale-label');
            expect(labels[0]?.textContent?.trim()).toBe('0\u00a0€');
            expect(labels.at(-1)?.textContent?.trim()).toBe('100.000\u00a0€');
            const box = el.getBoundingClientRect();
            const boxes = labels.map((l) => l.getBoundingClientRect());
            for (const b of boxes) {
                expect(b.left).toBeGreaterThanOrEqual(box.left - 0.5);
                expect(b.right).toBeLessThanOrEqual(box.right + 0.5);
            }
            for (let i = 1; i < boxes.length; i++) {
                expect(boxes[i]?.left).toBeGreaterThan(
                    boxes[i - 1]?.right ?? 0,
                );
            }
        });

        it('hide-scale removes it and gives its room to the track', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart hide-scale value="50" max="100"></hmi-bullet-chart>`,
            );
            expect(all(el, 'scale')).toHaveLength(0);
            expect(all(el, 'tick')).toHaveLength(0);
            expect(el.getBoundingClientRect().height).toBe(48);
        });

        it('drops its rows where the height leaves the track less than 3 base', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart height="30" value="50" max="100" .rangeLabels=${['A']}></hmi-bullet-chart>`,
            );
            expect(all(el, 'scale')).toHaveLength(0);
            expect(all(el, 'range-label')).toHaveLength(0);
            expect(num(all(el, 'band')[0], 'height')).toBeCloseTo(30 * 0.64, 3);
        });
    });

    describe('its bands', () => {
        it('draws a band per range, in any order, with a line at each threshold', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart max="100" .ranges=${[75, Number.NaN, 50, 200]}></hmi-bullet-chart>`,
            );
            const bands = all(el, 'band');
            expect(bands).toHaveLength(3);
            const xs = bands.map((b) => num(b, 'x'));
            expect(xs).toEqual([...xs].sort((a, b) => a - b));
            expect(num(bands[1], 'x')).toBeCloseTo(4 + 0.5 * 352, 3);
            expect(all(el, 'threshold').map((t) => num(t, 'x1'))).toEqual([
                num(bands[1], 'x'),
                num(bands[2], 'x'),
            ]);
        });

        it('takes ranges as JSON in the attribute, and ignores one that doesn’t parse', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart max="100" ranges="[50, 75]"></hmi-bullet-chart>`,
            );
            expect(all(el, 'band')).toHaveLength(3);
            const bad = await fixture(
                html`<hmi-bullet-chart max="100" ranges="50, 75"></hmi-bullet-chart>`,
            );
            expect(all(bad, 'band')).toHaveLength(1);
        });

        it('shades them darker toward the end of the scale, however many', async () => {
            for (const ranges of [
                [50, 75],
                [20, 40, 60, 80],
            ]) {
                const el = await fixture(
                    html`<hmi-bullet-chart
                        style="--on-surface: rgb(0, 0, 0)"
                        max="100"
                        .ranges=${ranges}
                    ></hmi-bullet-chart>`,
                );
                const levels = all(el, 'band').map(level);
                expect(levels).toHaveLength(ranges.length + 1);
                for (let i = 1; i < levels.length; i++) {
                    expect(levels[i]).toBeLessThan(levels[i - 1] ?? 0);
                }
            }
        });

        it('writes their names under the scale, where they fit their band', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart max="100" ranges="[50, 90]"
                    range-labels='["Poor", "Fair", "A long name"]'></hmi-bullet-chart>`,
            );
            expect(texts(el, 'range-label')).toEqual(['Poor', 'Fair']);
            const band = all(el, 'band')[0]?.getBoundingClientRect();
            const name = all(el, 'range-label')[0]?.getBoundingClientRect();
            expect((name?.left ?? 0) + (name?.width ?? 0) / 2).toBeCloseTo(
                (band?.left ?? 0) + (band?.width ?? 0) / 2,
                0,
            );
            expect(el.getBoundingClientRect().height).toBe(80);
        });
    });

    describe('its bar', () => {
        it('runs from zero to the value, leftwards for a negative one', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="-20" min="-50" max="50"></hmi-bullet-chart>`,
            );
            const bar = all(el, 'measure')[0];
            // The track is 352 wide from 4: zero is at 180, -20 at 109.6.
            expect(num(bar, 'x')).toBeCloseTo(4 + 0.3 * 352, 3);
            expect(num(bar, 'width')).toBeCloseTo(0.2 * 352, 3);
            const up = await fixture(
                html`<hmi-bullet-chart value="20" min="-50" max="50"></hmi-bullet-chart>`,
            );
            expect(num(all(up, 'measure')[0], 'x')).toBeCloseTo(180, 3);
        });

        it('takes zero into the scale it reckons, and the data’s round ends', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="-40" target="-20" min="-100"></hmi-bullet-chart>`,
            );
            expect(figure(el).getAttribute('aria-valuemax')).toBe('0');
            const auto = await fixture(
                html`<hmi-bullet-chart value="-40" target="-15"></hmi-bullet-chart>`,
            );
            expect(figure(auto).getAttribute('aria-valuemin')).toBe('-40');
            expect(figure(auto).getAttribute('aria-valuemax')).toBe('0');
        });

        it('starts at the end nearest zero where zero is off the scale', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="99.2" min="98" max="100"></hmi-bullet-chart>`,
            );
            const bar = all(el, 'measure')[0];
            expect(num(bar, 'x')).toBe(4);
            expect(num(bar, 'width')).toBeCloseTo(0.6 * 352, 3);
        });

        it('draws a value other than zero at least 1px wide', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="0.3" max="1000"></hmi-bullet-chart>`,
            );
            expect(num(all(el, 'measure')[0], 'width')).toBe(1);
        });

        it('ends in an arrow past an end of the scale', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="150" max="100"></hmi-bullet-chart>`,
            );
            const arrow = all(el, 'measure')[0];
            expect(arrow?.localName).toBe('polygon');
            const xs = points(arrow).map(([x]) => x ?? 0);
            expect(Math.max(...xs)).toBeCloseTo(356, 3);
            const plain = await fixture(
                html`<hmi-bullet-chart value="100" max="100"></hmi-bullet-chart>`,
            );
            expect(all(plain, 'measure')[0]?.localName).toBe('rect');
        });

        it('fills from color, defaulting to the first chart colour, with an edge of the surface', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart
                    style="--chart-1: rgb(1, 2, 3); --surface: rgb(4, 5, 6)"
                    value="10"
                ></hmi-bullet-chart>`,
            );
            const bar = all(el, 'measure')[0] as Element;
            expect(getComputedStyle(bar).fill).toBe('rgb(1, 2, 3)');
            expect(getComputedStyle(bar).stroke).toBe('rgb(4, 5, 6)');
            const red = await fixture(
                html`<hmi-bullet-chart color="rgb(255, 0, 0)" value="10"></hmi-bullet-chart>`,
            );
            expect(
                getComputedStyle(all(red, 'measure')[0] as Element).fill,
            ).toBe('rgb(255, 0, 0)');
        });
    });

    describe('its target', () => {
        it('draws a tick with a gap of the surface round it', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart
                    style="--on-background: rgb(9, 9, 9); --surface: rgb(4, 5, 6)"
                    max="100"
                    target="85"
                ></hmi-bullet-chart>`,
            );
            const tick = all(el, 'target')[0] as Element;
            expect(num(tick, 'x1')).toBeCloseTo(4 + 0.85 * 352, 3);
            expect(getComputedStyle(tick).stroke).toBe('rgb(9, 9, 9)');
            expect(getComputedStyle(tick).strokeWidth).toBe('3px');
            const gap = el.shadowRoot?.querySelector('.knockout') as Element;
            expect(getComputedStyle(gap).stroke).toBe('rgb(4, 5, 6)');
            expect(num(gap, 'x1')).toBe(num(tick, 'x1'));
            expect(num(gap, 'stroke-width')).toBeGreaterThan(3);
        });

        it('is a wedge pointing out past an end of the scale', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="60" target="130" max="100"></hmi-bullet-chart>`,
            );
            const wedge = all(el, 'target')[0];
            expect(wedge?.localName).toBe('polygon');
            const [a, tip, c] = points(wedge);
            expect(tip?.[0]).toBeGreaterThan(a?.[0] ?? 0);
            expect(a?.[0]).toBe(c?.[0]);
        });

        it('draws a target of zero, and none that isn’t a number', async () => {
            const zero = await fixture(
                html`<hmi-bullet-chart max="100" target="0"></hmi-bullet-chart>`,
            );
            expect(all(zero, 'target')).toHaveLength(1);
            const bad = await fixture(
                html`<hmi-bullet-chart value="60" max="100" target="abc"></hmi-bullet-chart>`,
            );
            expect(all(bad, 'target')).toHaveLength(0);
            expect(valueText(bad)).toBe('60 of 100');
        });
    });

    describe('what isn’t a number', () => {
        it('draws no bar for no value, reads “No value”, and writes no NaN', async () => {
            const errors = vi.spyOn(console, 'error');
            for (const value of ['abc', '']) {
                const el = await fixture(
                    html`<hmi-bullet-chart value=${value} target="85"></hmi-bullet-chart>`,
                );
                expect(all(el, 'measure')).toHaveLength(0);
                expect(all(el, 'target')).toHaveLength(1);
                expect(valueText(el)).toBe('No value, target 85');
                expect(el.shadowRoot?.innerHTML).not.toContain('NaN');
            }
            expect(errors).not.toHaveBeenCalled();
            errors.mockRestore();
        });

        it('ignores a min not below max', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="60" min="100" max="0"></hmi-bullet-chart>`,
            );
            const meter = figure(el);
            expect(meter.getAttribute('aria-valuemin')).toBe('0');
            expect(meter.getAttribute('aria-valuemax')).toBe('60');
            expect(num(all(el, 'measure')[0], 'width')).toBeCloseTo(352, 3);
        });
    });

    describe('its caption', () => {
        it('takes a 12 base column at the start, the track after it', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="50" max="100"><span slot="caption">Revenue</span></hmi-bullet-chart>`,
            );
            const caption = all(el, 'caption')[0] as HTMLElement;
            expect(caption.hidden).toBe(false);
            const box = caption.getBoundingClientRect();
            const host = el.getBoundingClientRect();
            expect(box.left - host.left).toBe(0);
            expect(box.width).toBe(96);
            expect(num(all(el, 'measure')[0], 'x')).toBe(100);
            const bare = await fixture(
                html`<hmi-bullet-chart value="50"></hmi-bullet-chart>`,
            );
            expect((all(bare, 'caption')[0] as HTMLElement).hidden).toBe(true);
        });

        it('keeps a long caption to two lines, inside the chart', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="50" max="100"
                    ><span slot="caption">Monthly recurring revenue from every region</span></hmi-bullet-chart
                >`,
            );
            const text = el.shadowRoot
                ?.querySelector('.caption-text')
                ?.getBoundingClientRect();
            const track = all(el, 'band')[0]?.getBoundingClientRect();
            expect(text?.height).toBeLessThanOrEqual(12 * 1.2 * 2 + 0.5);
            expect(text?.top).toBeGreaterThanOrEqual(track?.top ?? 0);
        });

        it('takes caption-width, at most a third of the chart', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart caption-width="60" value="50"><span slot="caption">R</span></hmi-bullet-chart>`,
            );
            expect(all(el, 'caption')[0]?.getBoundingClientRect().width).toBe(
                60,
            );
            const wide = await fixture(
                html`<hmi-bullet-chart caption-width="300" value="50"><span slot="caption">R</span></hmi-bullet-chart>`,
            );
            expect(all(wide, 'caption')[0]?.getBoundingClientRect().width).toBe(
                120,
            );
        });

        it('goes above the track below 40 base wide', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="50" max="100"><span slot="caption">Revenue</span></hmi-bullet-chart>`,
                { width: '300px' },
            );
            const caption = all(el, 'caption')[0]?.getBoundingClientRect();
            const band = all(el, 'band')[0]?.getBoundingClientRect();
            expect(caption?.bottom).toBeLessThanOrEqual((band?.top ?? 0) + 0.5);
            expect(num(all(el, 'band')[0], 'x')).toBe(4);
            // The caption's row, 2.25 base, over the track and the scale.
            expect(el.getBoundingClientRect().height).toBe(82);
        });
    });

    describe('right to left', () => {
        it('mirrors: the caption on the right, the bar growing leftwards, the scale with it', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart value="40" max="100"><span slot="caption">الإيرادات</span></hmi-bullet-chart>`,
                { dir: 'rtl' },
            );
            const host = el.getBoundingClientRect();
            const caption = all(el, 'caption')[0]?.getBoundingClientRect();
            const bar = all(el, 'measure')[0]?.getBoundingClientRect();
            expect(caption?.right).toBeCloseTo(host.right, 0);
            expect(bar?.right).toBeCloseTo(host.right - 100, 0);
            expect(bar?.left).toBeCloseTo(host.right - 100 - 0.4 * 256, 0);
            const labels = all(el, 'scale-label').map(
                (l) => l.getBoundingClientRect().left,
            );
            expect(labels).toEqual([...labels].sort((a, b) => b - a));
        });

        it('keeps the caption beside its track with a width', async () => {
            const el = await fixture(
                html`<hmi-bullet-chart width="320" value="40" max="100"><span slot="caption">الإيرادات</span></hmi-bullet-chart>`,
                { dir: 'rtl', width: '600px' },
            );
            const caption = all(el, 'caption')[0]?.getBoundingClientRect();
            const band = all(el, 'band')[0]?.getBoundingClientRect();
            expect((caption?.left ?? 0) - (band?.right ?? 0)).toBeCloseTo(4, 0);
        });
    });

    it('updates when the value changes', async () => {
        const el = await fixture(
            html`<hmi-bullet-chart value="10" max="100"></hmi-bullet-chart>`,
        );
        const before = num(all(el, 'measure')[0], 'width');
        el.value = 80;
        await el.updateComplete;
        expect(num(all(el, 'measure')[0], 'width')).toBeGreaterThan(before);
    });
});

describe('BulletChart (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        host.style.width = '360px';
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    BulletChart,
                    {
                        label: 'Revenue',
                        value: 78,
                        target: 85,
                        max: 100,
                        ranges: [50, 75],
                        rangeLabels: ['Poor', 'Fair', 'Good'],
                        hideScale: true,
                    },
                    createElement('span', { slot: 'caption' }, 'Revenue'),
                ),
            );
        });
        const el = host.querySelector('hmi-bullet-chart') as HmiBulletChart;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(el.value).toBe(78);
        expect(num(all(el, 'measure')[0], 'x')).toBe(100);
        expect(all(el, 'band')).toHaveLength(3);
        expect(all(el, 'scale')).toHaveLength(0);
        expect(figure(el).getAttribute('aria-label')).toBe('Revenue');
        expect(valueText(el)).toBe('78 of 100, target 85, Good');
        await act(async () => root.unmount());
    });
});
