import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../carousel/carousel.js';
import './carousel-item.js';
import type { HmiCarouselItem } from './carousel-item.js';
import { CarouselItem } from './carousel-item.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiCarouselItem> {
    const host = document.createElement('div');
    host.style.width = '300px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-carousel-item') as HmiCarouselItem;
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 30));
    return el;
}

type AxNode = {
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    properties?: { name: string; value: { value: unknown } }[];
};

/** The groups Chromium's accessibility tree exposes, with their description. */
async function axGroups(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes
        .filter((n) => !n.ignored && n.role?.value === 'group')
        .map(
            (n) =>
                `${n.properties?.find((p) => p.name === 'roledescription')?.value.value ?? ''}:${n.name?.value ?? ''}`,
        );
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-carousel-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-carousel-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-carousel-item><p style="margin: 0; height: 40px">One</p></hmi-carousel-item>`,
        );
        const base = el.shadowRoot?.querySelector(
            '[part~="base"]',
        ) as HTMLElement;
        const box = base.getBoundingClientRect();
        expect(box.width).toBe(300);
        expect(box.height).toBe(40);
    });

    it('projects default slot', async () => {
        const el = await fixture(
            html`<hmi-carousel-item><img id="pic" alt="" /></hmi-carousel-item>`,
        );
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements().map((n) => n.id)).toEqual(['pic']);
    });

    it('exposes roles: a group described as a slide, named by label', async () => {
        await fixture(
            html`<hmi-carousel-item label="Line 2 at dawn">One</hmi-carousel-item>`,
        );
        expect(await axGroups()).toContain('slide:Line 2 at dawn');
    });

    it('is named by its place in a carousel, and inert while another is shown', async () => {
        const host = document.createElement('div');
        host.style.width = '300px';
        document.body.append(host);
        render(
            html`<hmi-carousel
                ><hmi-carousel-item>One</hmi-carousel-item
                ><hmi-carousel-item label="Dawn">Two</hmi-carousel-item></hmi-carousel
            >`,
            host,
        );
        await new Promise((r) => setTimeout(r, 50));
        const [first, second] = Array.from(
            host.querySelectorAll('hmi-carousel-item'),
        ) as HmiCarouselItem[];
        expect(first?.inert).toBe(false);
        expect(second?.inert).toBe(true);
        expect(await axGroups()).toContain('slide:1 of 2');
        expect(await axGroups()).not.toContain('slide:Dawn');
    });
});

describe('CarouselItem (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(createElement(CarouselItem, { label: 'Dawn' }, 'One'));
        });
        const el = host.querySelector('hmi-carousel-item') as HmiCarouselItem;
        await el.updateComplete;
        expect(el.label).toBe('Dawn');
        expect(el.textContent).toBe('One');
        await act(async () => root.unmount());
    });
});
