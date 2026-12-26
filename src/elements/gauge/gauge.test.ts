import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import './gauge.js';
import type { HmiGauge } from './gauge.js';
import { Gauge } from './gauge.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    // The width it fills: the dial's box at its aspect of 2 is 200 by 100, and
    // the caption's 36 is added under it.
    host.style.width = '200px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-gauge') as HmiGauge;
    await el.updateComplete;
    // Give the slot's `slotchange` a turn, and the re-render it causes.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

const part = (el: HmiGauge, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement | null;

// The numbers of an arc path: M x1,y1 A r,r 0 0 1 x2,y2.
const nums = (el: Element | null) =>
    (el?.getAttribute('d')?.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);

/**
 * The dial in a box of `width` by `height` with `room` for the caption under
 * it: as large as fits, with 4 above it and below its baseline, the arc's ends
 * reaching half a stroke under the baseline, and the whole centred.
 */
const dial = (width = 200, height = 136, room = 36, thickness = 0.22) => {
    const r = Math.min(
        width / 2 - 4,
        (height - 8 - room) / (1 + thickness / 2),
    );
    const stroke = r * thickness;
    const block = r + stroke / 2 + 8 + room;
    return {
        r,
        stroke,
        inner: r - stroke / 2,
        cx: width / 2,
        cy: (height - block) / 2 + 4 + r,
    };
};
// At 200 by 136 with the value as the caption: radius 82.88, baseline at 86.88.
const D = dial();

afterEach(() => {
    document.body.replaceChildren();
});

/** The node assistive technology reads as the chart. */
const figure = (el: Element) =>
    el.shadowRoot?.querySelector('.figure') as HTMLElement;

describe('hmi-gauge', () => {
    it('registers', () => {
        expect(customElements.get('hmi-gauge')).toBeDefined();
    });

    it('draws a meter in the width of its box, the dial twice as wide as tall', async () => {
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
        expect(svg.getAttribute('viewBox')).toBe('0 0 200 136');
        expect(el.getBoundingClientRect().height).toBe(136);
        expect(D.r).toBeCloseTo((100 - 8) / 1.11, 3);
    });

    it('names the image from label', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" label="CPU load"></hmi-gauge>`,
        );
        expect(figure(el).getAttribute('aria-label')).toBe('CPU load');
    });

    it('takes a width, and a height in px, the caption included, without aspect', async () => {
        const el = await fixture(
            html`<hmi-gauge value="50" width="120"></hmi-gauge>`,
        );
        const svg = el.shadowRoot?.querySelector('svg');
        expect(svg?.getAttribute('viewBox')).toBe('0 0 120 96');
        el.aspect = undefined;
        el.height = 150;
        await el.updateComplete;
        expect(svg?.getAttribute('viewBox')).toBe('0 0 120 150');
        // The dial is as wide as the box lets it be, centred in the height.
        const [x1, y1] = nums(part(el, 'track'));
        const tall = dial(120, 150);
        expect(tall.r).toBe(56);
        expect(x1).toBeCloseTo(60 - tall.inner, 3);
        expect(y1).toBeCloseTo(tall.cy, 3);
    });

    it('fits the dial and its caption in its box', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const box = el.getBoundingClientRect();
        const track = (part(el, 'track') as Element).getBoundingClientRect();
        const caption = (
            part(el, 'caption') as Element
        ).getBoundingClientRect();
        expect(track.top).toBeGreaterThanOrEqual(box.top);
        expect(track.left).toBeGreaterThanOrEqual(box.left);
        expect(caption.bottom).toBeLessThanOrEqual(box.bottom + 2);
        expect(caption.top - box.top).toBeCloseTo(D.cy, 1);
    });

    it('draws the track as a half circle from left to right', async () => {
        const el = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        const [x1, y1, rx, , , , , x2, y2] = nums(part(el, 'track'));
        expect(x1).toBeCloseTo(D.cx - D.inner, 3);
        expect(y1).toBeCloseTo(D.cy, 3);
        expect(rx).toBeCloseTo(D.inner, 3);
        expect(x2).toBeCloseTo(D.cx + D.inner, 3);
        expect(y2).toBeCloseTo(D.cy, 3);
        expect(
            Number(part(el, 'track')?.getAttribute('stroke-width')),
        ).toBeCloseTo(D.stroke, 3);
    });

    it('draws the value arc from the left to the value’s angle', async () => {
        const half = await fixture(html`<hmi-gauge value="50"></hmi-gauge>`);
        const [, , , , , , , hx, hy] = nums(part(half, 'value'));
        // 50 of 0..100 is straight up.
        expect(hx).toBeCloseTo(D.cx, 3);
        expect(hy).toBeCloseTo(D.cy - D.inner, 3);
        const full = await fixture(html`<hmi-gauge value="100"></hmi-gauge>`);
        expect(nums(part(full, 'value'))[7]).toBeCloseTo(D.cx + D.inner, 3);
    });

    it('clamps the value to min and max', async () => {
        const over = await fixture(html`<hmi-gauge value="500"></hmi-gauge>`);
        expect(nums(part(over, 'value'))[7]).toBeCloseTo(D.cx + D.inner, 3);
        const under = await fixture(html`<hmi-gauge value="-20"></hmi-gauge>`);
        expect(part(under, 'value')).toBeNull();
        const ranged = await fixture(
            html`<hmi-gauge value="15" min="10" max="20"></hmi-gauge>`,
        );
        expect(nums(part(ranged, 'value'))[8]).toBeCloseTo(D.cy - D.inner, 3);
    });

    it('draws no value arc at the lower end of the scale', async () => {
        const el = await fixture(html`<hmi-gauge value="0"></hmi-gauge>`);
        expect(part(el, 'value')).toBeNull();
        expect(part(el, 'track')).not.toBeNull();
    });

    it('takes the thickness as a fraction of the radius', async () => {
        const el = await fixture(
            html`<hmi-gauge value="50" thickness="0.5"></hmi-gauge>`,
        );
        const thick = dial(200, 136, 36, 0.5);
        expect(
            Number(part(el, 'track')?.getAttribute('stroke-width')),
        ).toBeCloseTo(thick.stroke, 3);
        // The arc runs along the middle of the stroke.
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(
            thick.r - thick.stroke / 2,
            3,
        );
    });

    it('strokes the arcs from color and track-color, with their defaults', async () => {
        const el = await fixture(
            html`<hmi-gauge
                style="--primary: rgb(1, 2, 3); --surface-container-highest: rgb(4, 5, 6)"
                value="50"
            ></hmi-gauge>`,
        );
        expect(getComputedStyle(part(el, 'value') as Element).stroke).toBe(
            'rgb(1, 2, 3)',
        );
        expect(getComputedStyle(part(el, 'track') as Element).stroke).toBe(
            'rgb(4, 5, 6)',
        );
        const custom = await fixture(
            html`<hmi-gauge
                value="50"
                color="rgb(255, 0, 0)"
                track-color="rgb(0, 255, 0)"
            ></hmi-gauge>`,
        );
        expect(getComputedStyle(part(custom, 'value') as Element).stroke).toBe(
            'rgb(255, 0, 0)',
        );
        expect(getComputedStyle(part(custom, 'track') as Element).stroke).toBe(
            'rgb(0, 255, 0)',
        );
        expect(
            getComputedStyle(part(custom, 'track') as Element).strokeLinecap,
        ).toBe('round');
    });

    it('shows the value as the caption when nothing is slotted', async () => {
        const el = await fixture(html`<hmi-gauge value="72"></hmi-gauge>`);
        const caption = part(el, 'caption') as HTMLElement;
        expect(caption.hidden).toBe(false);
        expect(caption.textContent?.trim()).toBe('72');
        // The room for it is left under the dial.
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(D.inner, 3);
    });

    it('shows the slotted caption instead of the value', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72"><span slot="caption">72%</span></hmi-gauge>`,
        );
        const slot = el.shadowRoot?.querySelector(
            'slot[name="caption"]',
        ) as HTMLSlotElement;
        expect(slot.assignedNodes()).toHaveLength(1);
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(false);
    });

    it('draws just the dial with hide-value and no caption', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" hide-value></hmi-gauge>`,
        );
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(true);
        // The dial takes the caption's room.
        expect(
            el.shadowRoot?.querySelector('svg')?.getAttribute('viewBox'),
        ).toBe('0 0 200 100');
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(
            dial(200, 100, 0).inner,
            3,
        );
    });

    it('shows a slotted caption even with hide-value', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" hide-value><span slot="caption">Good</span></hmi-gauge>`,
        );
        expect((part(el, 'caption') as HTMLElement).hidden).toBe(false);
        expect(nums(part(el, 'track'))[2]).toBeCloseTo(D.inner, 3);
    });

    it('sets the caption in the display font under the dial, centred', async () => {
        const el = await fixture(
            html`<hmi-gauge
                style="--on-background: rgb(9, 9, 9)"
                value="72"
            ></hmi-gauge>`,
        );
        const style = getComputedStyle(part(el, 'caption') as Element);
        expect(style.color).toBe('rgb(9, 9, 9)');
        expect(style.fontWeight).toBe('700');
        expect(style.justifyContent).toBe('center');
        // It starts at the dial's baseline, as a share of the height.
        expect(
            Number.parseFloat((part(el, 'caption') as HTMLElement).style.top),
        ).toBeCloseTo((D.cy / 136) * 100, 3);
    });

    it('centres the caption under the dial when it is narrower than its box', async () => {
        const el = await fixture(
            html`<hmi-gauge value="72" width="120"></hmi-gauge>`,
        );
        const svg = part(el, 'base')?.getBoundingClientRect() as DOMRect;
        const caption = part(el, 'caption')?.getBoundingClientRect() as DOMRect;
        expect(el.getBoundingClientRect().width).toBe(200);
        expect(svg.width).toBe(120);
        expect(caption.left).toBeCloseTo(svg.left, 1);
        expect(caption.width).toBeCloseTo(120, 1);
    });

    it('keeps the caption under the dial right to left, where the dial sits at the right of its box', async () => {
        const el = await fixture(
            html`<hmi-gauge dir="rtl" value="72" width="120"></hmi-gauge>`,
        );
        const svg = part(el, 'base')?.getBoundingClientRect() as DOMRect;
        const caption = part(el, 'caption')?.getBoundingClientRect() as DOMRect;
        expect(svg.right).toBeCloseTo(el.getBoundingClientRect().right, 1);
        expect(caption.left).toBeCloseTo(svg.left, 1);
        expect(caption.width).toBeCloseTo(120, 1);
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
                    { value: 72, label: 'CPU load', hideValue: true },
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
