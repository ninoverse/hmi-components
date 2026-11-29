import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import './spacer.js';
import type { HmiSpacer } from './spacer.js';
import { Spacer } from './spacer.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiSpacer> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-spacer') as HmiSpacer;
    await el.updateComplete;
    return el;
}

const box = (el: Element) => el.getBoundingClientRect();

/** The two spans either side of a spacer. */
const neighbours = (el: Element) =>
    [...(el.parentElement as HTMLElement).querySelectorAll('span')] as [
        HTMLSpanElement,
        HTMLSpanElement,
    ];

/* The structure's spacing steps, which the tests don't load from a theme.
   10, 20 and 30px, so no step equals a multiple of the 8px base. */
beforeEach(() => {
    const root = document.documentElement.style;
    root.setProperty('--space-4', '10px');
    root.setProperty('--space-8', '20px');
    root.setProperty('--space-11', '30px');
});

afterEach(() => {
    document.body.replaceChildren();
    const root = document.documentElement.style;
    for (const step of ['--space-4', '--space-8', '--space-11']) {
        root.removeProperty(step);
    }
});

describe('hmi-spacer', () => {
    it('registers', () => {
        expect(customElements.get('hmi-spacer')).toBeDefined();
    });

    it('renders a medium vertical gap by default', async () => {
        const el = await fixture(html`<hmi-spacer></hmi-spacer>`);
        expect(el.size).toBe('medium');
        expect(el.axis).toBe('vertical');
        expect(el.grow).toBe(false);
        expect(getComputedStyle(el).display).toBe('block');
        expect(box(el).height).toBe(20);
    });

    it('reflects size', async () => {
        const el = await fixture(html`<hmi-spacer></hmi-spacer>`);
        el.size = 'large';
        await el.updateComplete;
        expect(el.getAttribute('size')).toBe('large');
        el.setAttribute('size', 'small');
        await el.updateComplete;
        expect(el.size).toBe('small');
    });

    it('reflects axis', async () => {
        const el = await fixture(html`<hmi-spacer></hmi-spacer>`);
        el.axis = 'horizontal';
        await el.updateComplete;
        expect(el.getAttribute('axis')).toBe('horizontal');
        el.setAttribute('axis', 'vertical');
        await el.updateComplete;
        expect(el.axis).toBe('vertical');
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(html`<hmi-spacer></hmi-spacer>`);
        el.grow = true;
        await el.updateComplete;
        expect(el.hasAttribute('grow')).toBe(true);
        el.removeAttribute('grow');
        await el.updateComplete;
        expect(el.grow).toBe(false);
        el.setAttribute('grow', '');
        await el.updateComplete;
        expect(el.grow).toBe(true);
    });

    it("sizes the vertical axis from the structure's spacing steps", async () => {
        const el = await fixture(html`<hmi-spacer size="small"></hmi-spacer>`);
        expect(box(el).height).toBe(10);
        el.size = 'medium';
        await el.updateComplete;
        expect(box(el).height).toBe(20);
        el.size = 'large';
        await el.updateComplete;
        expect(box(el).height).toBe(30);
    });

    it("sizes the horizontal axis from the structure's spacing steps", async () => {
        const el = await fixture(
            html`<hmi-spacer axis="horizontal" size="small"></hmi-spacer>`,
        );
        expect(box(el).width).toBe(10);
        el.size = 'medium';
        await el.updateComplete;
        expect(box(el).width).toBe(20);
        el.size = 'large';
        await el.updateComplete;
        expect(box(el).width).toBe(30);
    });

    it('keeps the medium vertical gap for an unknown or removed size or axis', async () => {
        const unknownSize = await fixture(
            html`<hmi-spacer size="huge"></hmi-spacer>`,
        );
        expect(box(unknownSize).height).toBe(20);
        const unknownAxis = await fixture(
            html`<hmi-spacer axis="diagonal" size="large"></hmi-spacer>`,
        );
        expect(box(unknownAxis).height).toBe(30);
        const noSize = await fixture(
            html`<hmi-spacer size="large"></hmi-spacer>`,
        );
        noSize.removeAttribute('size');
        await noSize.updateComplete;
        expect(box(noSize).height).toBe(20);
        const noAxis = await fixture(
            html`<hmi-spacer axis="horizontal" size="small"></hmi-spacer>`,
        );
        noAxis.removeAttribute('axis');
        await noAxis.updateComplete;
        expect(box(noAxis).height).toBe(10);
    });

    it("spaces along a flex container's direction whatever its axis", async () => {
        const inRow = await fixture(
            html`<div style="display: flex; align-items: center">
                <span style="width: 40px; height: 40px"></span
                ><hmi-spacer size="large"></hmi-spacer
                ><span style="width: 40px; height: 40px"></span>
            </div>`,
        );
        expect(box(inRow).width).toBe(30);
        const [left, right] = neighbours(inRow);
        expect(box(right).left - box(left).right).toBe(30);

        const inColumn = await fixture(
            html`<div style="display: flex; flex-direction: column">
                <span style="height: 40px"></span
                ><hmi-spacer axis="horizontal" size="small"></hmi-spacer
                ><span style="height: 40px"></span>
            </div>`,
        );
        expect(box(inColumn).height).toBe(10);
    });

    it('spaces inline content on its line when horizontal', async () => {
        const el = await fixture(
            html`<p style="width: 400px">
                <span>One</span><hmi-spacer axis="horizontal"></hmi-spacer
                ><span>Two</span>
            </p>`,
        );
        const [one, two] = neighbours(el);
        expect(getComputedStyle(el).display).toBe('inline-block');
        expect(box(two).top).toBe(box(one).top);
        expect(box(two).left - box(one).right).toBe(20);
    });

    it('grows to fill a flex container and ignores its size', async () => {
        const el = await fixture(
            html`<div style="display: flex; width: 300px">
                <span style="width: 50px">a</span
                ><hmi-spacer grow size="large"></hmi-spacer
                ><span style="width: 50px">b</span>
            </div>`,
        );
        const container = el.parentElement as HTMLElement;
        expect(getComputedStyle(el).flexGrow).toBe('1');
        expect(box(el).width).toBe(200);
        expect(box(el).height).toBe(box(container).height);
    });

    it("takes a consumer's own size in block flow", async () => {
        const el = await fixture(
            html`<hmi-spacer style="height: 40px"></hmi-spacer>`,
        );
        expect(box(el).height).toBe(40);
    });

    it('hides itself from assistive technology unless told otherwise', async () => {
        const el = await fixture(html`<hmi-spacer></hmi-spacer>`);
        expect(el.getAttribute('aria-hidden')).toBe('true');
        const own = await fixture(
            html`<hmi-spacer aria-hidden="false"></hmi-spacer>`,
        );
        expect(own.getAttribute('aria-hidden')).toBe('false');
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(Spacer, {
                    size: 'large',
                    axis: 'horizontal',
                    grow: false,
                }),
            );
        });
        const el = mount.querySelector('hmi-spacer') as HmiSpacer;
        await el.updateComplete;
        expect(el.size).toBe('large');
        expect(el.axis).toBe('horizontal');
        expect(box(el).width).toBe(30);
    });
});
