import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../accordion-item/accordion-item.js';
import type { HmiAccordionItem } from '../accordion-item/accordion-item.js';
import { AccordionItem } from '../accordion-item/accordion-item.react.js';
import './accordion.js';
import type {
    AccordionItemOpenChangeDetail,
    HmiAccordion,
} from './accordion.js';
import { Accordion } from './accordion.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-accordion') as HmiAccordion;
    await el.updateComplete;
    await settle(el);
    return el;
}

const items = (el: HmiAccordion) =>
    Array.from(
        el.querySelectorAll<HmiAccordionItem>(':scope > hmi-accordion-item'),
    );

async function settle(el: HmiAccordion) {
    await Promise.all(items(el).map((i) => i.updateComplete));
    await el.updateComplete;
    await Promise.all(items(el).map((i) => i.updateComplete));
}

const open = (el: HmiAccordion) => items(el).map((i) => i.open);

async function click(el: HmiAccordion, index: number) {
    const item = items(el)[index] as HmiAccordionItem;
    (
        item.shadowRoot?.querySelector('[part~="trigger"]') as HTMLButtonElement
    ).click();
    await settle(el);
}

const three = (multiple = false) =>
    html`<hmi-accordion ?multiple=${multiple}
        ><hmi-accordion-item heading="A">a</hmi-accordion-item
        ><hmi-accordion-item heading="B">b</hmi-accordion-item
        ><hmi-accordion-item heading="C">c</hmi-accordion-item></hmi-accordion
    >`;

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-accordion', () => {
    it('registers', () => {
        expect(customElements.get('hmi-accordion')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(three());
        const box = el.shadowRoot
            ?.querySelector('[part~="base"]')
            ?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('reflects multiple', async () => {
        const el = await fixture(three());
        el.multiple = true;
        await el.updateComplete;
        expect(el.hasAttribute('multiple')).toBe(true);
        el.removeAttribute('multiple');
        await el.updateComplete;
        expect(el.multiple).toBe(false);
    });

    it('projects its items into the default slot', async () => {
        const el = await fixture(three());
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(3);
    });

    it('opens one section at a time, and closing the others fires for each', async () => {
        const el = await fixture(three());
        const seen: string[] = [];
        el.addEventListener('hmi-open-change', (e) => {
            const ev = e as CustomEvent<AccordionItemOpenChangeDetail>;
            seen.push(
                `${(ev.target as HmiAccordionItem).heading}:${ev.detail.open}:${ev.cancelable}`,
            );
        });
        await click(el, 0);
        expect(open(el)).toEqual([true, false, false]);
        await click(el, 1);
        expect(open(el)).toEqual([false, true, false]);
        await click(el, 1);
        expect(open(el)).toEqual([false, false, false]);
        expect(seen).toEqual([
            'A:true:true',
            'B:true:true',
            'A:false:false',
            'B:false:true',
        ]);
    });

    it('keeps the others open when the opening is cancelled', async () => {
        const el = await fixture(three());
        await click(el, 0);
        el.addEventListener('hmi-open-change', (e) => e.preventDefault(), {
            once: true,
        });
        await click(el, 1);
        expect(open(el)).toEqual([true, false, false]);
    });

    it('keeps several open with multiple', async () => {
        const el = await fixture(three(true));
        await click(el, 2);
        await click(el, 0);
        expect(open(el)).toEqual([true, false, true]);
    });

    it('keeps only the first open section without multiple', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        host.innerHTML = `<hmi-accordion>
            <hmi-accordion-item heading="A"></hmi-accordion-item>
            <hmi-accordion-item heading="B" open></hmi-accordion-item>
            <hmi-accordion-item heading="C" open></hmi-accordion-item>
        </hmi-accordion>`;
        const el = host.firstElementChild as HmiAccordion;
        await el.updateComplete;
        await settle(el);
        expect(open(el)).toEqual([false, true, false]);
        el.multiple = true;
        await settle(el);
        (items(el)[2] as HmiAccordionItem).open = true;
        await settle(el);
        expect(open(el)).toEqual([false, true, true]);
        el.multiple = false;
        await settle(el);
        expect(open(el)).toEqual([false, true, false]);
    });

    it('closes the others for a section opened from code, firing nothing', async () => {
        const el = await fixture(three());
        await click(el, 0);
        let fired = 0;
        el.addEventListener('hmi-open-change', () => fired++);
        (items(el)[2] as HmiAccordionItem).open = true;
        await settle(el);
        expect(open(el)).toEqual([false, false, true]);
        expect(fired).toBe(0);
    });

    it('keeps each section its state when a section is inserted before it', async () => {
        const el = await fixture(three());
        await click(el, 2);
        const first = document.createElement('hmi-accordion-item');
        first.heading = 'New';
        el.prepend(first);
        await settle(el);
        expect(items(el).map((i) => `${i.heading}:${i.open}`)).toEqual([
            'New:false',
            'A:false',
            'B:false',
            'C:true',
        ]);
    });

    it('sets the heading level of every item without its own', async () => {
        const el = await fixture(
            html`<hmi-accordion level="2"
                ><hmi-accordion-item heading="A"></hmi-accordion-item
                ><hmi-accordion-item heading="B" level="4"></hmi-accordion-item
            ></hmi-accordion>`,
        );
        const tag = (i: number) =>
            items(el)[i]?.shadowRoot?.querySelector('[part~="heading"]')
                ?.localName;
        expect([tag(0), tag(1)]).toEqual(['h2', 'h4']);
        el.level = 5;
        await settle(el);
        expect([tag(0), tag(1)]).toEqual(['h5', 'h4']);
    });

    it('leaves a nested accordion alone', async () => {
        const el = await fixture(
            html`<hmi-accordion
                ><hmi-accordion-item heading="Outer" open
                    ><hmi-accordion
                        ><hmi-accordion-item heading="Inner A" open></hmi-accordion-item
                        ><hmi-accordion-item heading="Inner B"></hmi-accordion-item></hmi-accordion
                ></hmi-accordion-item
                ><hmi-accordion-item heading="Other"></hmi-accordion-item
            ></hmi-accordion>`,
        );
        const inner = el.querySelector(
            'hmi-accordion hmi-accordion',
        ) as HmiAccordion;
        await settle(inner);
        await click(inner, 1);
        expect(open(inner)).toEqual([false, true]);
        expect(open(el)).toEqual([true, false]);
    });

    it('draws nothing when empty', async () => {
        const el = await fixture(html`<hmi-accordion></hmi-accordion>`);
        expect(el.getBoundingClientRect().height).toBe(0);
    });
});

describe('Accordion (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Accordion,
                    { multiple: true, level: 2 },
                    createElement(AccordionItem, {
                        heading: 'A',
                        onOpenChange: (e) => seen.push(e.detail.open),
                    }),
                    createElement(AccordionItem, { heading: 'B', open: true }),
                ),
            );
        });
        const el = host.querySelector('hmi-accordion') as HmiAccordion;
        await settle(el);
        expect(el.multiple).toBe(true);
        expect(el.level).toBe(2);
        await click(el, 0);
        expect(seen).toEqual([true]);
        expect(open(el)).toEqual([true, true]);
        await act(async () => root.unmount());
    });
});
