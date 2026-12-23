import { html, render } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import '../cartesian-grid/cartesian-grid.js';
import type { HmiCartesianGrid } from '../cartesian-grid/cartesian-grid.js';
import '../line-chart/line-chart.js';
import type { HmiLineChart } from '../line-chart/line-chart.js';

type Sized = HmiLineChart | HmiCartesianGrid;

const SERIES = [{ name: 'A', data: [1, 4, 2, 5] }];

/** Two frames: the `ResizeObserver` reports, then the chart renders. */
const frames = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/** Render `template` in a parent styled `parentStyle`, and wait for the chart to measure. */
async function fixture(
    template: ReturnType<typeof html>,
    parentStyle = 'width: 400px',
) {
    const parent = document.createElement('div');
    parent.style.cssText = parentStyle;
    document.body.append(parent);
    render(template, parent);
    const el = parent.querySelector(
        'hmi-line-chart, hmi-cartesian-grid',
    ) as Sized;
    await el.updateComplete;
    await frames();
    await el.updateComplete;
    return { el, parent };
}

/** The drawn size: the `<svg>`'s width and height attributes. */
const drawn = (el: Sized) => {
    const svg = el.shadowRoot?.querySelector('[part~="base"]') as SVGElement;
    return {
        width: Number(svg.getAttribute('width')),
        height: Number(svg.getAttribute('height')),
    };
};

const settle = async (el: Sized) => {
    await frames();
    await el.updateComplete;
};

afterEach(() => {
    document.body.replaceChildren();
});

describe('a sized chart', () => {
    it('fills the width of its box without width', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 260 });
        expect(el.width).toBeUndefined();
    });

    it('follows its box when it is resized', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        parent.style.width = '250px';
        await settle(el);
        expect(drawn(el).width).toBe(250);
        parent.style.width = '600px';
        await settle(el);
        expect(drawn(el).width).toBe(600);
    });

    it('draws a set width as it is, whatever its box', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart width="300" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 300, height: 260 });
        parent.style.width = '600px';
        await settle(el);
        expect(drawn(el).width).toBe(300);
        el.width = undefined;
        await settle(el);
        expect(drawn(el).width).toBe(600);
    });

    it('derives the height from aspect and the width', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart aspect="2" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
        parent.style.width = '300px';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 300, height: 150 });
    });

    it('takes its height from the page with fit-height', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart fit-height style="flex: 1" .series=${SERIES}></hmi-line-chart>`,
            'width: 400px; height: 500px; display: flex; flex-direction: column',
        );
        expect(el.hasAttribute('fit-height')).toBe(true);
        expect(drawn(el)).toEqual({ width: 400, height: 500 });
        expect(el.getBoundingClientRect().height).toBe(500);
        parent.style.height = '300px';
        await settle(el);
        expect(drawn(el).height).toBe(300);
        expect(el.getBoundingClientRect().height).toBe(300);
    });

    it('takes its height from a grid row with fit-height', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height .series=${SERIES}></hmi-line-chart><div style="height: 320px"></div>`,
            'width: 800px; display: grid; grid-template-columns: 1fr 1fr',
        );
        expect(drawn(el)).toEqual({ width: 400, height: 320 });
    });

    it('keeps its own height with fit-height where the page sets none', async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height height="180" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 180 });
        expect(el.getBoundingClientRect().height).toBe(180);
        el.height = 120;
        await settle(el);
        expect(drawn(el).height).toBe(120);
        expect(el.getBoundingClientRect().height).toBe(120);
    });

    it('treats a width, height or aspect that is not a usable number as unset', async () => {
        for (const [attrs, size] of [
            [{ width: 'abc' }, { width: 400, height: 260 }],
            [{ width: '-10' }, { width: 400, height: 260 }],
            [{ height: 'abc' }, { width: 400, height: 260 }],
            [{ height: '-50' }, { width: 400, height: 260 }],
            [{ aspect: '-2' }, { width: 400, height: 260 }],
            [{ aspect: '0' }, { width: 400, height: 260 }],
            [{ aspect: 'abc' }, { width: 400, height: 260 }],
            [{ aspect: 'Infinity' }, { width: 400, height: 260 }],
        ] as const) {
            const { el } = await fixture(
                html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
            );
            for (const [name, value] of Object.entries(attrs)) {
                el.setAttribute(name, value);
            }
            await settle(el);
            expect(drawn(el), JSON.stringify(attrs)).toEqual(size);
            document.body.replaceChildren();
        }
    });

    it('keeps its last size while hidden', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart aspect="2" .series=${SERIES}></hmi-line-chart>`,
        );
        parent.style.display = 'none';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
        parent.style.display = '';
        await settle(el);
        expect(drawn(el)).toEqual({ width: 400, height: 200 });
    });

    it('lets a flex row shrink past the width it drew', async () => {
        const { el, parent } = await fixture(
            html`<hmi-cartesian-grid height="100" style="flex: 1"></hmi-cartesian-grid
                ><hmi-cartesian-grid height="100" style="flex: 1"></hmi-cartesian-grid>`,
            'width: 800px; display: flex; gap: 0',
        );
        expect(drawn(el).width).toBe(400);
        parent.style.width = '400px';
        await settle(el);
        expect(el.getBoundingClientRect().width).toBe(200);
        expect(drawn(el).width).toBe(200);
    });

    it('fills the width of its box as a cartesian grid', async () => {
        const { el } = await fixture(
            html`<hmi-cartesian-grid aspect="4"></hmi-cartesian-grid>`,
        );
        expect(drawn(el)).toEqual({ width: 400, height: 100 });
    });

    it('stops measuring when it is removed', async () => {
        const { el, parent } = await fixture(
            html`<hmi-line-chart .series=${SERIES}></hmi-line-chart>`,
        );
        el.remove();
        parent.style.width = '123px';
        parent.append(document.createElement('span'));
        await frames();
        await el.updateComplete;
        expect(drawn(el).width).toBe(400);
    });
});

describe('a sized chart with fit-height', () => {
    it("leaves the host's style attribute alone", async () => {
        const { el } = await fixture(
            html`<hmi-line-chart fit-height height="180" .series=${SERIES}></hmi-line-chart>`,
        );
        expect(el.getBoundingClientRect().height).toBe(180);
        expect(el.hasAttribute('style')).toBe(false);
    });
});
