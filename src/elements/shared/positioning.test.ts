import { html, LitElement, render } from 'lit';
import { customElement } from 'lit/decorators.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    type PlacementAlign,
    type PlacementSide,
    PositionController,
    placement,
} from './positioning.js';

const ANCHOR = {
    left: 100,
    top: 200,
    right: 220,
    bottom: 232,
    width: 120,
    height: 32,
};
const PANEL = { width: 200, height: 100 };
const VIEWPORT = { width: 1000, height: 800 };
const box = (left: number, top: number, width = 120, height = 32) => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
});
const at = (
    side: PlacementSide,
    align: PlacementAlign,
    more: Partial<Parameters<typeof placement>[0]> = {},
) =>
    placement({
        anchor: ANCHOR,
        panel: PANEL,
        viewport: VIEWPORT,
        side,
        align,
        offset: 6,
        ...more,
    });

describe('placement', () => {
    it('puts a panel below the anchor, from its start edge, with the gap and the room below', () => {
        expect(at('bottom', 'start')).toEqual({
            top: '238px',
            right: 'auto',
            bottom: 'auto',
            left: '100px',
            side: 'bottom',
            maxHeight: '554px',
            origin: '60px top',
            middle: '60px',
        });
    });

    it('ends a bottom panel at the anchor’s end edge, and centres one on it', () => {
        expect(at('bottom', 'end').left).toBe('20px');
        expect(at('bottom', 'center').left).toBe('60px');
    });

    it('follows the text direction: start is the right edge in right-to-left text', () => {
        expect(at('bottom', 'start', { dir: 'rtl' }).left).toBe('20px');
        expect(at('bottom', 'end', { dir: 'rtl' }).left).toBe('100px');
        expect(at('bottom', 'center', { dir: 'rtl' }).left).toBe('60px');
    });

    it('puts a panel above the anchor by its bottom inset, so it grows upward', () => {
        expect(at('top', 'start')).toMatchObject({
            top: 'auto',
            bottom: '606px',
            left: '100px',
            side: 'top',
            maxHeight: '186px',
            origin: '60px bottom',
        });
    });

    it('puts a panel to the right of the anchor from its top edge, and to the left by its right inset', () => {
        expect(at('right', 'start')).toMatchObject({
            left: '226px',
            right: 'auto',
            top: '200px',
            bottom: 'auto',
            side: 'right',
            maxHeight: '784px',
            origin: 'left 16px',
            middle: '16px',
        });
        expect(at('left', 'start', { anchor: box(500, 200) })).toMatchObject({
            right: '506px',
            left: 'auto',
            top: '200px',
            origin: 'right 16px',
        });
    });

    it('ends and centres a side panel along the anchor’s height', () => {
        expect(at('right', 'end').top).toBe('132px');
        expect(at('left', 'center', { anchor: box(500, 200) }).top).toBe(
            '166px',
        );
    });

    it('flips to the opposite side when it does not fit and that side has more room', () => {
        expect(at('bottom', 'start', { anchor: box(100, 700) })).toMatchObject({
            side: 'top',
            top: 'auto',
            bottom: '106px',
            maxHeight: '686px',
        });
        expect(at('top', 'start', { anchor: box(100, 20) })).toMatchObject({
            side: 'bottom',
            top: '58px',
        });
        expect(at('right', 'start', { anchor: box(880, 200) })).toMatchObject({
            side: 'left',
            right: '126px',
        });
        expect(at('left', 'start', { anchor: box(20, 200) }).side).toBe(
            'right',
        );
    });

    it('goes below, centred, when a side panel fits on neither side, or above when it does not fit below and there is more room', () => {
        const phone = { width: 390, height: 760 };
        const panel = { width: 280, height: 60 };
        expect(
            at('right', 'start', {
                anchor: box(32, 460, 155, 40),
                panel,
                viewport: phone,
            }),
        ).toMatchObject({ side: 'bottom', top: '506px', left: '8px' });
        expect(
            at('left', 'end', {
                anchor: box(200, 600, 155, 40),
                panel: { width: 280, height: 200 },
                viewport: phone,
            }),
        ).toMatchObject({ side: 'top', bottom: '166px', left: '102px' });
    });

    it('stays on its side when the other has less room, and takes the room it has', () => {
        expect(
            at('bottom', 'start', { panel: { width: 200, height: 600 } }),
        ).toMatchObject({ side: 'bottom', maxHeight: '554px' });
    });

    it('slides along its side to stay inside the margins, growing from the anchor', () => {
        expect(
            at('bottom', 'start', { anchor: box(900, 200, 90) }),
        ).toMatchObject({
            left: '792px',
            origin: '153px top',
            middle: '153px',
        });
        expect(at('bottom', 'end', { anchor: box(20, 200, 90) }).left).toBe(
            '8px',
        );
        expect(
            at('bottom', 'start', { panel: { width: 1200, height: 100 } }).left,
        ).toBe('8px');
        expect(at('right', 'end', { anchor: box(100, 20) }).top).toBe('8px');
        expect(
            at('bottom', 'start', { margin: 0, anchor: box(900, 200, 90) })
                .left,
        ).toBe('800px');
    });

    it('takes no gap when the offset is zero', () => {
        expect(at('bottom', 'start', { offset: 0 }).top).toBe('232px');
        expect(at('top', 'start', { offset: 0 }).bottom).toBe('600px');
    });
});

@customElement('x-position-host')
class PositionHost extends LitElement {
    align: PlacementAlign = 'start';
    gap = 4;
    // What onAnchorHidden reported, in order.
    readonly reports: boolean[] = [];
    readonly position = new PositionController(this, {
        anchor: () => this.renderRoot.querySelector('.anchor'),
        panel: () => this.renderRoot.querySelector<HTMLElement>('.panel'),
        align: () => this.align,
        offset: () => this.gap,
        matchWidth: true,
        onAnchorHidden: (hidden) => this.reports.push(hidden),
    });

    override render() {
        return html`<button class="anchor" style="display: block; width: 90px; height: 30px; margin: 50px 0 0 70px">anchor</button>
            <div class="panel" style="position: fixed; margin: 0">panel</div>`;
    }
}

async function fixture(inBox = false) {
    const host = document.createElement('div');
    document.body.append(host);
    render(
        inBox
            ? html`<div class="box" style="height: 100px; overflow: auto"><x-position-host></x-position-host><div style="height: 1000px"></div></div>
                  <div style="height: 3000px"></div>`
            : html`<x-position-host></x-position-host>`,
        host,
    );
    const el = host.querySelector('x-position-host') as PositionHost;
    await el.updateComplete;
    return el;
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const panel = (el: PositionHost) =>
    el.renderRoot.querySelector('.panel') as HTMLElement;
const anchor = (el: PositionHost) =>
    el.renderRoot.querySelector('.anchor') as HTMLElement;

afterEach(() => {
    document.body.replaceChildren();
    window.scrollTo(0, 0);
});

// Time for an IntersectionObserver report that should not come.
const settle = async () => {
    await frame();
    await frame();
    await frame();
};

describe('PositionController', () => {
    it('places the panel against the anchor on start, and writes the anchor’s width and middle', async () => {
        const el = await fixture();
        el.position.start();
        const a = anchor(el).getBoundingClientRect();
        const p = panel(el).getBoundingClientRect();
        expect(p.top).toBeCloseTo(a.bottom + 4, 1);
        expect(p.left).toBeCloseTo(a.left, 1);
        expect(panel(el).style.getPropertyValue('--_anchor-width')).toBe(
            '90px',
        );
        expect(
            Number.parseFloat(
                panel(el).style.getPropertyValue('--_anchor-middle'),
            ),
        ).toBeCloseTo(Math.min((a.left + a.right) / 2 - p.left, p.width), 1);
        el.position.stop();
    });

    it('follows the anchor when the window resizes', async () => {
        const el = await fixture();
        el.position.start();
        const before = panel(el).getBoundingClientRect().left;
        anchor(el).style.marginLeft = '170px';
        window.dispatchEvent(new Event('resize'));
        await frame();
        await frame();
        expect(panel(el).getBoundingClientRect().left).toBeCloseTo(
            before + 100,
            1,
        );
        el.position.stop();
    });

    it('follows the anchor when the anchor changes size', async () => {
        const el = await fixture();
        el.position.start();
        anchor(el).style.height = '60px';
        await frame();
        await frame();
        const a = anchor(el).getBoundingClientRect();
        expect(panel(el).getBoundingClientRect().top).toBeCloseTo(
            a.bottom + 4,
            1,
        );
        el.position.stop();
    });

    it('reads align again on every update', async () => {
        const el = await fixture();
        el.position.start();
        el.align = 'end';
        el.position.update();
        const a = anchor(el).getBoundingClientRect();
        expect(panel(el).getBoundingClientRect().right).toBeCloseTo(a.right, 1);
        el.position.stop();
    });

    it('reads the offset again on every update when it is a function', async () => {
        const el = await fixture();
        el.position.start();
        el.gap = 10;
        el.position.update();
        const a = anchor(el).getBoundingClientRect();
        expect(panel(el).getBoundingClientRect().top).toBeCloseTo(
            a.bottom + 10,
            1,
        );
        el.position.stop();
    });

    it('keeps the scroll position of a panel that scrolls inside', async () => {
        const el = await fixture();
        const list = panel(el);
        list.style.overflow = 'auto';
        list.style.maxHeight = 'var(--_max-height)';
        list.innerHTML = '<div style="height: 4000px">tall</div>';
        el.position.start();
        list.scrollTop = 300;
        el.position.update();
        expect(list.scrollTop).toBe(300);
        // The first resize observation, which arrives just after start.
        await frame();
        await frame();
        expect(list.scrollTop).toBe(300);
        el.position.stop();
    });

    it('stops following on stop, and on disconnect', async () => {
        const el = await fixture();
        el.position.start();
        el.position.stop();
        const before = panel(el).style.left;
        anchor(el).style.marginLeft = '300px';
        window.dispatchEvent(new Event('resize'));
        await frame();
        await frame();
        expect(panel(el).style.left).toBe(before);
        el.position.start();
        el.remove();
        // Disconnected: the controller let go of the window.
        window.dispatchEvent(new Event('resize'));
        await frame();
    });

    it('tells the host when a scroller hides the anchor entirely, and when it is back', async () => {
        const el = await fixture(true);
        const box = document.querySelector('.box') as HTMLElement;
        el.position.start();
        await settle();
        expect(el.reports).toEqual([]);
        // The anchor is 50 to 80px down the box: at 60px a part still shows.
        box.scrollTop = 60;
        await settle();
        expect(el.reports).toEqual([]);
        box.scrollTop = 100;
        await vi.waitFor(() => expect(el.reports).toEqual([true]));
        box.scrollTop = 0;
        await vi.waitFor(() => expect(el.reports).toEqual([true, false]));
        el.position.stop();
    });

    it('tells the host when the anchor is scrolled off the screen', async () => {
        const el = await fixture(true);
        el.position.start();
        window.scrollTo(0, 2000);
        await vi.waitFor(() => expect(el.reports).toEqual([true]));
        el.position.stop();
    });

    it('tells the host on start when the anchor is already hidden, and nothing after stop', async () => {
        const el = await fixture(true);
        const box = document.querySelector('.box') as HTMLElement;
        box.scrollTop = 200;
        el.position.start();
        await vi.waitFor(() => expect(el.reports).toEqual([true]));
        el.position.stop();
        box.scrollTop = 0;
        await settle();
        expect(el.reports).toEqual([true]);
    });

    it('does nothing without an anchor or a panel', async () => {
        const el = await fixture();
        panel(el).remove();
        expect(() => el.position.update()).not.toThrow();
    });
});
