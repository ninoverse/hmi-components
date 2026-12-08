import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../card/card.js';
import './accordion-item.js';
import type {
    AccordionItemOpenChangeDetail,
    HmiAccordionItem,
} from './accordion-item.js';
import { AccordionItem } from './accordion-item.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-accordion-item') as HmiAccordionItem;
    await el.updateComplete;
    return el;
}

const part = (el: HmiAccordionItem, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;
const trigger = (el: HmiAccordionItem) =>
    part(el, 'trigger') as HTMLButtonElement;
const inner = (el: HmiAccordionItem) =>
    el.shadowRoot?.querySelector('.panel-inner') as HTMLElement;

async function click(el: HmiAccordionItem) {
    trigger(el).click();
    await el.updateComplete;
}

const frame = () => new Promise((r) => requestAnimationFrame(r));

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-accordion-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-accordion-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="Shipping">Two days.</hmi-accordion-item>`,
        );
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('reflects open and disabled', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A"></hmi-accordion-item>`,
        );
        el.open = true;
        el.disabled = true;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(true);
        expect(el.hasAttribute('disabled')).toBe(true);
        el.removeAttribute('open');
        await el.updateComplete;
        expect(el.open).toBe(false);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A" open disabled></hmi-accordion-item>`,
        );
        expect(el.open).toBe(true);
        expect(el.disabled).toBe(true);
        expect(trigger(el).getAttribute('aria-expanded')).toBe('true');
        expect(trigger(el).disabled).toBe(true);
    });

    it('dispatches hmi-open-change with detail, after open changed', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A">a</hmi-accordion-item>`,
        );
        let event: CustomEvent<AccordionItemOpenChangeDetail> | undefined;
        let during: boolean | undefined;
        document.addEventListener(
            'hmi-open-change',
            (e) => {
                event = e as CustomEvent<AccordionItemOpenChangeDetail>;
                during = el.open;
            },
            { once: true },
        );
        await click(el);
        expect(event?.detail).toEqual({ open: true });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(during).toBe(true);
    });

    it('lets a listener veto a toggle by cancelling it or setting open back', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A">a</hmi-accordion-item>`,
        );
        const cancel = (e: Event) => e.preventDefault();
        el.addEventListener('hmi-open-change', cancel);
        await click(el);
        expect(el.open).toBe(false);
        el.removeEventListener('hmi-open-change', cancel);
        el.addEventListener('hmi-open-change', () => {
            el.open = false;
        });
        await click(el);
        expect(el.open).toBe(false);
        expect(trigger(el).getAttribute('aria-expanded')).toBe('false');
    });

    it('fires nothing for open set from code, or for a disabled trigger', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A" disabled>a</hmi-accordion-item>`,
        );
        let fired = 0;
        el.addEventListener('hmi-open-change', () => fired++);
        await click(el);
        expect(el.open).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(fired).toBe(0);
    });

    it('projects the default and heading slots', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="Fallback"
                ><span slot="heading">Install with <code>pnpm</code></span
                ><p>Body</p></hmi-accordion-item
            >`,
        );
        const slot = (sel: string) =>
            el.shadowRoot?.querySelector(sel) as HTMLSlotElement;
        expect(slot('slot[name="heading"]').assignedElements()).toHaveLength(1);
        expect(slot('slot:not([name])').assignedElements()).toHaveLength(1);
    });

    it('exposes roles: the trigger in a heading, the panel no landmark', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="Shipping" open>a</hmi-accordion-item>`,
        );
        const heading = part(el, 'heading');
        expect(heading.localName).toBe('h3');
        expect(heading.children).toHaveLength(1);
        expect(heading.firstElementChild).toBe(trigger(el));
        expect(trigger(el).getAttribute('aria-controls')).toBe('panel');
        const panel = part(el, 'panel');
        expect(panel.id).toBe('panel');
        expect(panel.getAttribute('role')).toBeNull();
        expect(panel.localName).not.toBe('section');
        el.level = 2;
        await el.updateComplete;
        expect(part(el, 'heading').localName).toBe('h2');
        el.level = 9 as never;
        await el.updateComplete;
        expect(part(el, 'heading').localName).toBe('h3');
    });

    it('hides a closed panel until found, and opens it when find in page matches', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A">zebracorn</hmi-accordion-item>`,
        );
        expect(inner(el).getAttribute('hidden')).toBe('until-found');
        // `inert` would keep find in page out too: hidden="until-found"
        // alone keeps the content out of focus and the accessibility tree.
        expect(part(el, 'panel').inert).toBe(false);
        const seen: boolean[] = [];
        el.addEventListener('hmi-open-change', (e) =>
            seen.push(
                (e as CustomEvent<AccordionItemOpenChangeDetail>).detail.open,
            ),
        );
        // The browser takes `hidden` away, then fires beforematch.
        inner(el).removeAttribute('hidden');
        inner(el).dispatchEvent(new Event('beforematch', { bubbles: true }));
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(seen).toEqual([true]);
        expect(inner(el).hasAttribute('hidden')).toBe(false);
    });

    it('hides the panel again when a listener cancels the reveal', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A">a</hmi-accordion-item>`,
        );
        el.addEventListener('hmi-open-change', (e) => e.preventDefault());
        inner(el).removeAttribute('hidden');
        inner(el).dispatchEvent(new Event('beforematch', { bubbles: true }));
        await el.updateComplete;
        expect(el.open).toBe(false);
        expect(inner(el).getAttribute('hidden')).toBe('until-found');
    });

    it('hides the panel once it has finished closing, and at once without motion', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A" open>a</hmi-accordion-item>`,
        );
        el.style.setProperty('--easing-standard', 'linear');
        el.style.setProperty('--duration-medium-1', '0ms');
        await frame();
        await click(el);
        expect(inner(el).getAttribute('hidden')).toBe('until-found');
        expect(part(el, 'panel').getBoundingClientRect().height).toBe(0);
        el.style.setProperty('--duration-medium-1', '60ms');
        el.open = true;
        await el.updateComplete;
        await frame();
        el.open = false;
        await el.updateComplete;
        expect(inner(el).hasAttribute('hidden')).toBe(false);
        expect(part(el, 'panel').inert).toBe(true);
        await new Promise((r) => setTimeout(r, 250));
        await el.updateComplete;
        expect(inner(el).getAttribute('hidden')).toBe('until-found');
    });

    it('wraps a long word in the heading and a URL in the body', async () => {
        const el = await fixture(
            html`<div style="width: 220px"
                ><hmi-accordion-item heading="Supercalifragilisticexpialidociouslylong" open
                    >https://example.com/a/very/long/path/without/any/spaces/at/all</hmi-accordion-item
                ></div
            >`,
        );
        const title = part(el, 'title');
        const body = part(el, 'body');
        expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth + 1);
        expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);
        expect(
            part(el, 'chevron').getBoundingClientRect().left,
        ).toBeGreaterThanOrEqual(title.getBoundingClientRect().right - 1);
    });

    it('starts the heading at the inline start in right-to-left text', async () => {
        const el = await fixture(
            html`<div dir="rtl" style="width: 300px"
                ><hmi-accordion-item heading="كيف أثبّت المكتبة؟ وكيف أبدأ العمل بها اليوم"
                ></hmi-accordion-item
            ></div>`,
        );
        expect(getComputedStyle(trigger(el)).textAlign).toBe('start');
    });

    it('draws the focus ring as an outline, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-accordion-item heading="A"></hmi-accordion-item>`,
        );
        const style = getComputedStyle(trigger(el));
        // The shared ring is the base styles' outline on :focus-visible: the
        // element no longer swaps it for a box-shadow, which forced colours drop.
        const rules = Array.from(
            (el.shadowRoot as ShadowRoot).adoptedStyleSheets,
        ).flatMap((sheet) => Array.from(sheet.cssRules).map((r) => r.cssText));
        const ring = rules.filter((r) => r.includes('.trigger:focus-visible'));
        expect(ring.join()).not.toContain('box-shadow');
        expect(style.boxShadow).toBe('none');
    });

    /* An ink card sets --on-panel and --on-panel-variant for its own
       surface; the item painted --on-background and --on-surface-variant,
       dark text on the dark card. */
    it('reads the panel text tokens in an ink card', async () => {
        const root = document.documentElement.style;
        root.setProperty('--on-surface', 'rgb(20, 20, 20)');
        root.setProperty('--on-surface-variant', 'rgb(80, 80, 80)');
        root.setProperty('--inverse-surface', 'rgb(30, 30, 30)');
        root.setProperty('--inverse-on-surface', 'rgb(250, 250, 250)');
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-card variant="ink"
                ><hmi-accordion-item heading="Title" open>Body</hmi-accordion-item
                ><span class="p1" style="color: var(--on-panel)"></span
                ><span class="p2" style="color: var(--on-panel-variant)"></span
            ></hmi-card>`,
            host,
        );
        const card = host.querySelector('hmi-card') as HTMLElement & {
            updateComplete: Promise<unknown>;
        };
        const el = host.querySelector('hmi-accordion-item') as HmiAccordionItem;
        await card.updateComplete;
        await el.updateComplete;
        const color = (sel: string) =>
            getComputedStyle(host.querySelector(sel) as HTMLElement).color;
        try {
            expect(getComputedStyle(trigger(el)).color).toBe(color('.p1'));
            expect(getComputedStyle(part(el, 'body')).color).toBe(color('.p2'));
            expect(color('.p1')).not.toBe('rgb(20, 20, 20)');
            expect(color('.p2')).not.toBe('rgb(80, 80, 80)');
        } finally {
            for (const name of [
                '--on-surface',
                '--on-surface-variant',
                '--inverse-surface',
                '--inverse-on-surface',
            ]) {
                root.removeProperty(name);
            }
        }
    });
});

describe('AccordionItem (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: boolean[] = [];
        await act(async () => {
            root.render(
                createElement(
                    AccordionItem,
                    {
                        heading: 'Shipping',
                        level: 2,
                        onOpenChange: (e) => seen.push(e.detail.open),
                    },
                    'Two days.',
                ),
            );
        });
        const el = host.querySelector('hmi-accordion-item') as HmiAccordionItem;
        await el.updateComplete;
        expect(el.heading).toBe('Shipping');
        expect(part(el, 'heading').localName).toBe('h2');
        await click(el);
        expect(seen).toEqual([true]);
        await act(async () => root.unmount());
    });
});
