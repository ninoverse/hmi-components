import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import './timeline.js';
import type { HmiTimelineItem } from '../timeline-item/timeline-item.js';
import { TimelineItem } from '../timeline-item/timeline-item.react.js';
import type { HmiTimeline } from './timeline.js';
import { Timeline } from './timeline.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    host.style.width = '320px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-timeline') as HmiTimeline;
    await el.updateComplete;
    for (const item of el.querySelectorAll('hmi-timeline-item'))
        await item.updateComplete;
    return el;
}

const items = (el: HmiTimeline) =>
    Array.from(
        el.querySelectorAll<HmiTimelineItem>(':scope > hmi-timeline-item'),
    );

const hairline = (item: HmiTimelineItem) =>
    parseFloat(
        getComputedStyle(
            item.shadowRoot?.querySelector('[part~="base"]') as Element,
            '::after',
        ).borderTopWidth,
    ) || 0;

type AxNode = { ignored?: boolean; role?: { value: string } };

/** The list roles Chromium's accessibility tree exposes, in order. */
async function axRoles(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes
        .filter((n) => !n.ignored)
        .map((n) => n.role?.value ?? '')
        .filter((r) => r === 'list' || r === 'listitem');
}

/* The theme's tokens: without them the rail's colours and spacing are
   undefined, and so are the borders that draw them. */
const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;
beforeAll(() => {
    document.head.append(theme);
});
afterAll(() => {
    theme.remove();
});

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-timeline', () => {
    it('registers', () => {
        expect(customElements.get('hmi-timeline')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-timeline
                ><hmi-timeline-item heading="Created"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        const box = el.shadowRoot
            ?.querySelector('[part~="base"]')
            ?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('reflects divider', async () => {
        const el = await fixture(html`<hmi-timeline></hmi-timeline>`);
        el.divider = true;
        await el.updateComplete;
        expect(el.hasAttribute('divider')).toBe(true);
        el.removeAttribute('divider');
        await el.updateComplete;
        expect(el.divider).toBe(false);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(html`<hmi-timeline divider></hmi-timeline>`);
        expect(el.divider).toBe(true);
    });

    it('projects the default slot', async () => {
        const el = await fixture(
            html`<hmi-timeline
                ><hmi-timeline-item heading="A"></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(2);
    });

    it('exposes roles: a list of list items', async () => {
        await fixture(
            html`<hmi-timeline
                ><hmi-timeline-item heading="A"></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        await new Promise((r) => setTimeout(r, 30));
        expect(await axRoles()).toEqual(['list', 'listitem', 'listitem']);
    });

    it('keeps each event’s own content when one is added at the top', async () => {
        const el = await fixture(
            html`<hmi-timeline
                ><hmi-timeline-item variant="success"
                    ><b slot="heading">Rich first</b
                    ><svg slot="icon" viewBox="0 0 16 16"></svg></hmi-timeline-item
                ><hmi-timeline-item heading="Second"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        const added = document.createElement('hmi-timeline-item');
        added.heading = 'Prepended';
        el.prepend(added);
        await added.updateComplete;
        const [first, second] = items(el);
        expect(first?.heading).toBe('Prepended');
        expect(first?.querySelector('[slot]')).toBeNull();
        expect(second?.querySelector('[slot="heading"]')?.textContent).toBe(
            'Rich first',
        );
    });

    it('draws a hairline between events with divider, not after the last, and not in a nested timeline', async () => {
        const plain = await fixture(
            html`<hmi-timeline
                ><hmi-timeline-item heading="A"></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        expect(hairline(items(plain)[0] as HmiTimelineItem)).toBe(0);
        const divided = await fixture(
            html`<hmi-timeline divider
                ><hmi-timeline-item heading="A"
                    ><hmi-timeline
                        ><hmi-timeline-item heading="A1"></hmi-timeline-item
                        ><hmi-timeline-item heading="A2"></hmi-timeline-item></hmi-timeline></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        const [a, b] = items(divided);
        expect(hairline(a as HmiTimelineItem)).toBeGreaterThan(0);
        expect(
            getComputedStyle(
                b?.shadowRoot?.querySelector('[part~="base"]') as Element,
                '::after',
            ).content,
        ).toBe('none');
        const inner = divided.querySelector(
            'hmi-timeline hmi-timeline hmi-timeline-item',
        ) as HmiTimelineItem;
        await inner.updateComplete;
        expect(hairline(inner)).toBe(0);
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const events = [
            { id: 'a', heading: 'Created', variant: 'primary' as const },
            { id: 'b', heading: 'Deployed', variant: 'success' as const },
        ];
        const view = (list: typeof events) =>
            createElement(
                Timeline,
                { divider: true },
                list.map((e) =>
                    createElement(TimelineItem, {
                        key: e.id,
                        heading: e.heading,
                        variant: e.variant,
                    }),
                ),
            );
        await act(async () => root.render(view(events)));
        const el = host.querySelector('hmi-timeline') as HmiTimeline;
        await el.updateComplete;
        expect(el.hasAttribute('divider')).toBe(true);
        expect(items(el).map((i) => i.heading)).toEqual([
            'Created',
            'Deployed',
        ]);
        await act(async () =>
            root.render(
                view([
                    { id: 'c', heading: 'Stopped', variant: 'primary' },
                    ...events,
                ]),
            ),
        );
        expect(items(el).map((i) => i.heading)).toEqual([
            'Stopped',
            'Created',
            'Deployed',
        ]);
        await act(async () => root.unmount());
    });
});
