// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import './gauge.js';
import type { HmiGauge } from './gauge.js';
import { Gauge } from './gauge.react.js';

async function fixture(template: ReturnType<typeof html>, width = 200) {
    const host = document.createElement('div');
    // The width it fills: at its aspect of 1.6 the gauge is 200 by 125.
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-gauge') as HmiGauge;
    await el.updateComplete;
    // Give the slot's `slotchange` a turn, and the re-render it causes, and
    // the box its measure.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await el.updateComplete;
    return el;
}

const part = (el: HmiGauge, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement | null;

const parts = (el: HmiGauge, name: string) => [
    ...(el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ??
        []),
];

// The numbers of an arc path: M x1,y1 A r,r 0 0 1 x2,y2.
const nums = (el: Element | null) =>
    (el?.getAttribute('d')?.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);

/**
 * The dial in a box of `width` by `height`: as large as fits, with half a
 * base above it and below the scale's row, which takes 2 base under the
 * baseline, and the whole centred.
 */
const dial = (
    width = 200,
    height = 125,
    { thickness = 0.22, scale = true, base = 8 } = {},
) => {
    const margin = base / 2;
    const room = scale ? base * 2 : 0;
    const r = Math.min(width / 2 - margin, height - 2 * margin - room);
    const stroke = r * thickness;
    const mid = r - stroke / 2;
    const block = 2 * margin + r + room;
    return {
        r,
        stroke,
        mid,
        hollow: r - stroke,
        cx: width / 2,
        cy: (height - block) / 2 + margin + r,
        // How far round a cap reaches, in degrees.
        cap: ((stroke / 2 / mid) * 180) / Math.PI,
    };
};
// At 200 by 125: radius 96, baseline at 102.5.
const D = dial();

/** The angle, in degrees counter-clockwise from +x, of a point on the dial. */
const angle = (x: number, y: number, d = D) =>
    (Math.atan2(d.cy - y, x - d.cx) * 180) / Math.PI;

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

const stroke = (el: Element | null) => getComputedStyle(el as Element).stroke;

describe('hmi-gauge', () => {
    it('registers', () => {
        expect(customElements.get('hmi-gauge')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const box = part(el, 'base')?.getBoundingClientRect();
        expect(box?.width).toBe(200);
        expect(box?.height).toBe(125);
    });

    it('draws a meter in the width of its box, 1.6 times as wide as tall', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const svg = el.shadowRoot?.querySelector('svg') as SVGElement;
        expect(part(el, 'base')).toBe(svg);
        const meter = figure(el);
        expect(meter.getAttribute('role')).toBe('meter');
        expect(meter.getAttribute('aria-label')).toBe('Gauge');
        expect(meter.getAttribute('aria-valuenow')).toBe('72');
        expect(meter.getAttribute('aria-valuemin')).toBe('0');
        expect(meter.getAttribute('aria-valuemax')).toBe('100');
        expect(meter.getAttribute('aria-valuetext')).toBe('72');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('viewBox')).toBe('0 0 200 125');
        expect(el.getBoundingClientRect().height).toBe(125);
        expect(D.r).toBe(96);
    });

    it('takes its height from its width before it measures, so nothing moves when it does', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const svg = part(el, 'base') as HTMLElement;
        // The frame scales with its box, as the server draws it.
        expect(svg.style.height).toBe('auto');
        expect(svg.style.width).toBe('100%');
    });

    it('names the meter from label', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" label="CPU load"></hmi-gauge>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe('CPU load');
    });

    it('takes a width, and a height in px without aspect', async () => {
        const el = await fixture(
            html`<hmi-gauge value="50" width="120"></hmi-gauge>`,
        );
        const svg = el.shadowRoot?.querySelector('svg');
        expect(svg?.getAttribute('viewBox')).toBe('0 0 120 75');
        el.aspect = undefined;
        el.height = 150;
        await el.updateComplete;
        expect(svg?.getAttribute('viewBox')).toBe('0 0 120 150');
        // The dial is as wide as the box lets it be, centred in the height.
        const tall = dial(120, 150);
        expect(tall.r).toBe(56);
        expect(nums(part(el, 'track'))[1]).toBeCloseTo(
            tall.cy - tall.mid * Math.sin((tall.cap * Math.PI) / 180),
            3,
        );
    });

    it('fits the dial and its scale in its box', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const box = el.getBoundingClientRect();
        const track = (part(el, 'track') as Element).getBoundingClientRect();
        expect(track.top).toBeGreaterThanOrEqual(box.top);
        expect(track.left).toBeGreaterThanOrEqual(box.left);
        expect(track.right).toBeLessThanOrEqual(box.right);
        for (const label of parts(el, 'scale-label')) {
            const r = label.getBoundingClientRect();
            expect(r.bottom).toBeLessThanOrEqual(box.bottom + 0.5);
            expect(r.top).toBeGreaterThanOrEqual(box.top + D.cy - 0.5);
        }
    });

    it('ends the track’s rounded caps at the ends of the scale, not past them', async () => {
        const el = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        const [x1, y1, rx, , , , , x2, y2] = nums(part(el, 'track'));
        expect(rx).toBeCloseTo(D.mid, 3);
        // Each end is a cap's reach inside the half circle.
        expect(angle(x1 as number, y1 as number)).toBeCloseTo(180 - D.cap, 2);
        expect(angle(x2 as number, y2 as number)).toBeCloseTo(D.cap, 2);
        expect(
            Number(part(el, 'track')?.getAttribute('stroke-width')),
        ).toBeCloseTo(D.stroke, 3);
    });

    it('ends the value’s rounded cap at the value, so 50 reaches straight up and no further', async () => {
        const half = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        const [sx, sy, , , , , , hx, hy] = nums(part(half, 'value'));
        expect(angle(sx as number, sy as number)).toBeCloseTo(180 - D.cap, 2);
        expect(angle(hx as number, hy as number)).toBeCloseTo(90 + D.cap, 2);
        const full = await fixture(html`<hmi-gauge value="100"></hmi-gauge>`);
        const f = nums(part(full, 'value'));
        expect(angle(f[7] as number, f[8] as number)).toBeCloseTo(D.cap, 2);
        // 99 stops short of the end.
        const near = await fixture(html`<hmi-gauge value="99"></hmi-gauge>`);
        const n = nums(part(near, 'value'));
        expect(angle(n[7] as number, n[8] as number)).toBeCloseTo(
            1.8 + D.cap,
            2,
        );
    });

    it('draws a value too small for its caps as a dot at the start', async () => {
        const el = await fixture(html`<hmi-gauge value="1"></hmi-gauge>`);
        const [x1, y1, x2, y2] = nums(part(el, 'value'));
        expect(x2).toBeCloseTo(x1 as number, 3);
        expect(y2).toBeCloseTo(y1 as number, 3);
        expect(angle(x1 as number, y1 as number)).toBeCloseTo(180 - D.cap, 2);
    });

    it('clamps the value to min and max', async () => {
        const over = await fixture(html`<hmi-gauge value="500"></hmi-gauge>`);
        const o = nums(part(over, 'value'));
        expect(angle(o[7] as number, o[8] as number)).toBeCloseTo(D.cap, 2);
        const under = await fixture(html`<hmi-gauge value="-20"></hmi-gauge>`);
        expect(part(under, 'value')).toBeNull();
        const ranged = await fixture(
            html`<hmi-gauge value="15" min="10" max="20"></hmi-gauge>`,
        );
        const r = nums(part(ranged, 'value'));
        expect(angle(r[7] as number, r[8] as number)).toBeCloseTo(
            90 + D.cap,
            2,
        );
    });

    it('draws no value arc at the lower end of the scale', async () => {
        const el = await fixture(html`<hmi-gauge value="0"></hmi-gauge>`);
        expect(part(el, 'value')).toBeNull();
        expect(part(el, 'track')).not.toBeNull();
    });

    it('reads a value that is not a number as no value', async () => {
        for (const template of [
            html`<hmi-gauge value="abc"></hmi-gauge>`,
            html`<hmi-gauge value=""></hmi-gauge>`,
            html`<hmi-gauge .value=${null}></hmi-gauge>`,
            html`<hmi-gauge .value=${undefined}></hmi-gauge>`,
            html`<hmi-gauge .value=${Number.NaN}></hmi-gauge>`,
        ]) {
            const el = await fixture(template);
            expect(part(el, 'value')).toBeNull();
            expect(part(el, 'track')?.getAttribute('d')).not.toContain('NaN');
            expect(part(el, 'caption')?.textContent?.trim()).toBe('–');
            expect(figure(el).getAttribute('aria-valuenow')).toBe('0');
            expect(figure(el).getAttribute('aria-valuetext')).toBe('No value');
            document.body.replaceChildren();
        }
    });

    it('reads a max at or below min as min, so the dial is empty', async () => {
        const el = await fixture(
            html`<hmi-gauge min="100" max="0" value="30"></hmi-gauge>`,
        );
        expect(part(el, 'value')).toBeNull();
        expect(figure(el).getAttribute('aria-valuemin')).toBe('100');
        expect(figure(el).getAttribute('aria-valuemax')).toBe('100');
        expect(figure(el).getAttribute('aria-valuenow')).toBe('100');
        const flat = await fixture(
            html`<hmi-gauge min="50" max="50" value="50"></hmi-gauge>`,
        );
        expect(part(flat, 'value')).toBeNull();
    });

    it('takes the thickness as a fraction of the radius, from 0.05 to 0.5', async () => {
        const cases: [string, number][] = [
            ['0.5', 0.5],
            ['0.3', 0.3],
            ['1.6', 0.5],
            ['0.01', 0.05],
            ['0', 0.22],
            ['-0.2', 0.22],
            ['abc', 0.22],
        ];
        for (const [attr, thickness] of cases) {
            const el = await fixture(
                html`<hmi-gauge value="50" thickness=${attr}></hmi-gauge>`,
            );
            const d = dial(200, 125, { thickness });
            expect(
                Number(part(el, 'track')?.getAttribute('stroke-width')),
            ).toBeCloseTo(d.stroke, 3);
            // The arc runs along the middle of the stroke.
            expect(nums(part(el, 'track'))[2]).toBeCloseTo(d.mid, 3);
            document.body.replaceChildren();
        }
    });

    it('strokes the arcs from color and track-color, with their defaults', async () => {
        const el = await fixture(
            html`<hmi-gauge
                style="--primary: rgb(1, 2, 3); --surface-container-highest: rgb(4, 5, 6)"
                value="50"
            ></hmi-gauge>`,
        );
        expect(stroke(part(el, 'value'))).toBe('rgb(1, 2, 3)');
        expect(stroke(part(el, 'track'))).toBe('rgb(4, 5, 6)');
        const custom = await fixture(
            html`<hmi-gauge
                value="50"
                color="rgb(255, 0, 0)"
                track-color="rgb(0, 255, 0)"
            ></hmi-gauge>`,
        );
        expect(stroke(part(custom, 'value'))).toBe('rgb(255, 0, 0)');
        expect(stroke(part(custom, 'track'))).toBe('rgb(0, 255, 0)');
        expect(
            getComputedStyle(part(custom, 'track') as Element).strokeLinecap,
        ).toBe('round');
    });

    it('colours the arc by the value’s band once low, high or optimum is set, as hmi-meter does', async () => {
        const style =
            '--success: rgb(0, 128, 0); --warning: rgb(200, 150, 0); --error: rgb(200, 0, 0); --primary: rgb(1, 2, 3)';
        const at = async (attrs: string) => {
            const host = document.createElement('div');
            host.style.width = '200px';
            host.innerHTML = `<hmi-gauge style="${style}" ${attrs}></hmi-gauge>`;
            document.body.append(host);
            const el = host.querySelector('hmi-gauge') as HmiGauge;
            await el.updateComplete;
            return stroke(part(el, 'value'));
        };
        expect(await at('value="50"')).toBe('rgb(1, 2, 3)');
        expect(await at('value="50" low="70" high="85" optimum="0"')).toBe(
            'rgb(0, 128, 0)',
        );
        expect(await at('value="80" low="70" high="85" optimum="0"')).toBe(
            'rgb(200, 150, 0)',
        );
        expect(await at('value="90" low="70" high="85" optimum="0"')).toBe(
            'rgb(200, 0, 0)',
        );
        // Only high: optimal at max, suboptimal below, as the meter has it.
        expect(await at('value="210" max="250" high="200"')).toBe(
            'rgb(0, 128, 0)',
        );
        // A colour of the page's own wins.
        expect(
            await at(
                'value="90" low="70" high="85" optimum="0" color="rgb(9, 9, 9)"',
            ),
        ).toBe('rgb(9, 9, 9)');
    });

    it('outlines the track with --gauge-track-edge, as journal does', async () => {
        const plain = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        expect(stroke(part(plain, 'track-edge'))).toBe('rgba(0, 0, 0, 0)');
        const edged = await fixture(
            html`<hmi-gauge style="--gauge-track-edge: rgb(7, 8, 9)" value="50"></hmi-gauge>`,
        );
        const edge = part(edged, 'track-edge');
        expect(stroke(edge)).toBe('rgb(7, 8, 9)');
        // A quarter base wider than the track, an eighth on each side.
        expect(Number(edge?.getAttribute('stroke-width'))).toBeCloseTo(
            D.stroke + 2,
            3,
        );
    });

    it('draws the track as a GrayText outline in forced colours', async () => {
        const el = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        const probe = document.createElement('span');
        document.body.append(probe);
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            probe.style.color = 'GrayText';
            expect(stroke(part(el, 'track-edge'))).toBe(
                getComputedStyle(probe).color,
            );
            probe.style.color = 'Canvas';
            expect(stroke(part(el, 'track'))).toBe(
                getComputedStyle(probe).color,
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('writes the value inside the dial, on its baseline, sized from the dial', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const caption = part(el, 'caption') as HTMLElement;
        expect(caption.hidden).toBe(false);
        expect(caption.textContent?.trim()).toBe('72');
        const svg = (part(el, 'base') as Element).getBoundingClientRect();
        const box = caption.getBoundingClientRect();
        expect(box.bottom - svg.top).toBeCloseTo(D.cy, 0);
        expect((box.left + box.right) / 2 - svg.left).toBeCloseTo(D.cx, 0);
        // Inside the hollow.
        expect(box.width).toBeLessThanOrEqual(2 * D.hollow);
        expect(box.top - svg.top).toBeGreaterThan(D.cy - D.hollow);
        const size = Number.parseFloat(getComputedStyle(caption).fontSize);
        expect(size).toBeCloseTo(D.hollow * 0.42, 1);
        // It grows with the dial, up to 6 base.
        const big = await fixture(
            html`<hmi-gauge value="72"></hmi-gauge>`,
            480,
        );
        expect(
            Number.parseFloat(
                getComputedStyle(part(big, 'caption') as Element).fontSize,
            ),
        ).toBe(48);
        // And down to 2 base.
        const small = await fixture(
            html`<hmi-gauge value="72"></hmi-gauge>`,
            80,
        );
        expect(
            Number.parseFloat(
                getComputedStyle(part(small, 'caption') as Element).fontSize,
            ),
        ).toBe(16);
    });

    it('keeps a long caption on one line inside the dial, cut with an ellipsis', async () => {
        const el = await fixture(
            html`<hmi-gauge value="60"><span slot="caption">60% of the monthly quota used</span></hmi-gauge>`,
            160,
        );
        const caption = part(el, 'caption') as HTMLElement;
        const style = getComputedStyle(caption);
        expect(style.whiteSpace).toBe('nowrap');
        expect(style.textOverflow).toBe('ellipsis');
        expect(caption.scrollWidth).toBeGreaterThan(caption.clientWidth);
        const host = el.getBoundingClientRect();
        const box = caption.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(host.left);
        expect(box.right).toBeLessThanOrEqual(host.right);
        expect(box.bottom).toBeLessThanOrEqual(host.bottom);
    });

    it('shows the slotted caption instead of the value, and is described by it', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" description="Of the CPU"><span slot="caption">72 °C</span></hmi-gauge>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot[name="caption"]',
        ) as HTMLSlotElement;
        expect(slot.assignedNodes()).toHaveLength(1);
        const caption = part(el, 'caption') as HTMLElement;
        expect(caption.hidden).toBe(false);
        // A meter's content isn't read out: the caption describes it.
        expect(figure(el).getAttribute('aria-describedby')).toBe(
            'description caption',
        );
        expect(caption.id).toBe('caption');
        const plain = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        expect(figure(plain).hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws just the dial and its scale with hide-value and no caption', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" hide-value></hmi-gauge>`,
        );
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(true);
        expect(figure(el).getAttribute('aria-valuetext')).toBe('72');
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(D.mid, 3);
    });

    it('shows a slotted caption even with hide-value', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" hide-value><span slot="caption">Good</span></hmi-gauge>`,
        );
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(false);
        expect(figure(el).getAttribute('aria-describedby')).toBe('caption');
    });

    it('sets the caption in the display font, centred', async () => {
        const el = await fixture(
            html`<hmi-gauge
                style="--on-background: rgb(9, 9, 9)"
                value="72"
            ></hmi-gauge>`,
        );
        const style = getComputedStyle(part(el, 'caption') as Element);
        expect(style.color).toBe('rgb(9, 9, 9)');
        expect(style.fontWeight).toBe('700');
        expect(style.textAlign).toBe('center');
    });

    it('writes the ends of the scale under the ends of the arc, in the value’s format', async () => {
        const el = await fixture(
            html`<hmi-gauge locale="en" value="0.4" max="1" value-format='{"style":"percent"}'></hmi-gauge>`,
        );
        const [lo, hi] = parts(el, 'scale-label');
        expect(lo?.textContent?.trim()).toBe('0%');
        expect(hi?.textContent?.trim()).toBe('100%');
        const svg = (part(el, 'base') as Element).getBoundingClientRect();
        const l = (lo as HTMLElement).getBoundingClientRect();
        const h = (hi as HTMLElement).getBoundingClientRect();
        expect(l.left - svg.left).toBeCloseTo(D.cx - D.r, 0);
        expect(h.right - svg.left).toBeCloseTo(D.cx + D.r, 0);
        expect(l.top - svg.top).toBeGreaterThanOrEqual(D.cy);
        // Hidden from assistive technology, which reads the meter's own.
        expect(part(el, 'scale')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('drops the scale with hide-scale, and gives its room to the dial', async () => {
        const el = await fixture(
            html`<hmi-gauge value="40" hide-scale></hmi-gauge>`,
        );
        expect(part(el, 'scale')).toBeNull();
        const open = dial(200, 125, { scale: false });
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(open.mid, 3);
    });

    it('fills from the right end right to left, with the scale mirrored', async () => {
        const el = await fixture(
            html`<hmi-gauge dir="rtl" value="30" width="120"></hmi-gauge>`,
        );
        const svg = part(el, 'base')?.getBoundingClientRect() as DOMRect;
        expect(svg.right).toBeCloseTo(el.getBoundingClientRect().right, 1);
        const arc = part(el, 'value')?.getBoundingClientRect() as DOMRect;
        // 30% from the right: the arc lies on the right half.
        expect(arc.left).toBeGreaterThan(svg.left + svg.width / 2);
        const [lo, hi] = parts(el, 'scale-label');
        expect((lo as Element).getBoundingClientRect().left).toBeGreaterThan(
            (hi as Element).getBoundingClientRect().left,
        );
        const caption = part(el, 'caption')?.getBoundingClientRect() as DOMRect;
        expect((caption.left + caption.right) / 2).toBeCloseTo(
            svg.left + svg.width / 2,
            0,
        );
    });

    it('updates when the value changes', async () => {
        const el = await fixture(html`<hmi-gauge value="10"></hmi-gauge>`);
        const before = nums(part(el, 'value'))[7] ?? 0;
        el.value = 90;
        await el.updateComplete;
        expect(nums(part(el, 'value'))[7]).toBeGreaterThan(before);
        expect(part(el, 'caption')?.textContent?.trim()).toBe('90');
    });
});

describe('Gauge (React wrapper)', () => {
    it('mounts through the React wrapper, with the caption as a slotted child', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    Gauge,
                    { value: 72, label: 'CPU load', hideValue: true, high: 80 },
                    createElement('span', { slot: 'caption' }, '72%'),
                ),
            );
        });
        const el = host.querySelector('hmi-gauge') as HmiGauge;
        await el.updateComplete;
        await new Promise((resolve) => setTimeout(resolve, 0));
        await el.updateComplete;
        expect(el.value).toBe(72);
        expect(el.hideValue).toBe(true);
        expect(el.high).toBe(80);
        expect(figure(el).getAttribute('aria-label')).toBe('CPU load');
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(false);
        await act(async () => root.unmount());
    });
});

describe('hmi-gauge numbers', () => {
    it('writes the value in locale, with value-format', async () => {
        const el = await fixture(
            html`<hmi-gauge locale="it" value="0.72" max="1" value-format='{"style":"percent"}'></hmi-gauge>`,
        );
        expect(part(el, 'caption')?.textContent?.trim()).toBe('72%');
        expect(figure(el).getAttribute('aria-valuetext')).toBe('72%');
    });

    it('keeps the meter on its scale, reading the value as it is', async () => {
        const el = await fixture(
            html`<hmi-gauge value="130" min="10" max="120"></hmi-gauge>`,
        );
        expect(figure(el).getAttribute('aria-valuenow')).toBe('120');
        expect(figure(el).getAttribute('aria-valuemin')).toBe('10');
        expect(figure(el).getAttribute('aria-valuetext')).toBe('130');
    });
});
