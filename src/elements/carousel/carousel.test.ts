import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../card/card.js';
import { CarouselItem } from '../carousel-item/carousel-item.react.js';
import './carousel.js';
import type { CarouselIndexChangeDetail, HmiCarousel } from './carousel.js';
import { Carousel } from './carousel.react.js';

const slides = html`<hmi-carousel-item id="a">One</hmi-carousel-item
    ><hmi-carousel-item id="b">Two</hmi-carousel-item
    ><hmi-carousel-item id="c">Three</hmi-carousel-item>`;

const settle = () => new Promise((r) => setTimeout(r, 30));

async function fixture(
    template: ReturnType<typeof html>,
    width = 400,
): Promise<HmiCarousel> {
    const host = document.createElement('div');
    host.style.width = `${width}px`;
    // Away from the test pointer's resting place.
    host.style.marginLeft = '1000px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-carousel') as HmiCarousel;
    await el.updateComplete;
    await settle();
    await el.updateComplete;
    return el;
}

const part = (el: HmiCarousel, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const dots = (el: HmiCarousel) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLButtonElement>('[part~="dot"]') ??
            [],
    );
const items = (el: HmiCarousel) =>
    Array.from(el.querySelectorAll('hmi-carousel-item')) as HTMLElement[];
/** Each slide's start against the scroller's, in pixels: 0 is shown. */
const offsets = (el: HmiCarousel) => {
    const box = part(el, 'viewport').getBoundingClientRect();
    return items(el).map((s) =>
        Math.round(s.getBoundingClientRect().left - box.left),
    );
};
const seenBy = (el: HmiCarousel) => {
    const seen: number[] = [];
    el.addEventListener('hmi-index-change', (e) =>
        seen.push((e as CustomEvent<CarouselIndexChangeDetail>).detail.index),
    );
    return seen;
};

async function click(el: HmiCarousel, target: HTMLElement) {
    target.click();
    await el.updateComplete;
}

const key = async (el: HmiCarousel, k: string, target?: Element) => {
    target ??= part(el, 'next');
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: k,
            bubbles: true,
            composed: true,
            cancelable: true,
        }),
    );
    await el.updateComplete;
};

/** Scrolls the scroller to a slide at once: as a swipe that came to rest,
    or, `byUser` false, as a scroll the user didn't make. */
async function scrollTo(el: HmiCarousel, index: number, byUser = true) {
    const viewport = part(el, 'viewport');
    if (byUser) viewport.dispatchEvent(new PointerEvent('pointerdown'));
    const slide = items(el)[index] as HTMLElement;
    viewport.scrollTo({
        left:
            viewport.scrollLeft +
            slide.getBoundingClientRect().left -
            viewport.getBoundingClientRect().left,
        behavior: 'instant',
    });
    viewport.dispatchEvent(new Event('scrollend'));
    await el.updateComplete;
    await settle();
}

type AxNode = {
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    properties?: { name: string; value: { value: unknown } }[];
};

/** The slides Chromium's accessibility tree exposes, by name. */
async function axSlides(): Promise<string[]> {
    /* The tests run in a frame of the runner's page. */
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes
        .filter(
            (n) =>
                !n.ignored &&
                n.role?.value === 'group' &&
                n.properties?.some(
                    (p) =>
                        p.name === 'roledescription' &&
                        p.value.value === 'slide',
                ),
        )
        .map((n) => n.name?.value ?? '');
}

async function withMedia(
    features: { name: string; value: string }[],
    check: () => void | Promise<void>,
) {
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', { features });
    try {
        await check();
    } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
}

function colour(value: string): string {
    const probe = document.createElement('div');
    probe.style.color = value;
    document.body.append(probe);
    const out = getComputedStyle(probe).color;
    probe.remove();
    return out;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-carousel', () => {
    it('registers', () => {
        expect(customElements.get('hmi-carousel')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBe(400);
        expect(box.height).toBeGreaterThan(0);
        expect(offsets(el)).toEqual([0, 400, 800]);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-carousel no-loop hide-arrows hide-dots>${slides}</hmi-carousel>`,
        );
        expect(el.noLoop && el.hideArrows && el.hideDots).toBe(true);
        expect(part(el, 'prev')).toBeNull();
        expect(part(el, 'dots')).toBeNull();
        el.removeAttribute('no-loop');
        el.removeAttribute('hide-dots');
        await el.updateComplete;
        expect(el.noLoop).toBe(false);
        expect(part(el, 'dots')).not.toBeNull();
    });

    it('dispatches hmi-index-change with detail, after index holds it, and lets a listener cancel it', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        let event: CustomEvent<CarouselIndexChangeDetail> | undefined;
        let indexDuring: number | undefined;
        document.addEventListener(
            'hmi-index-change',
            (e) => {
                event = e as CustomEvent<CarouselIndexChangeDetail>;
                indexDuring = el.index;
            },
            { once: true },
        );
        await click(el, part(el, 'next'));
        expect(event?.detail).toEqual({ index: 1 });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(indexDuring).toBe(1);
        el.addEventListener('hmi-index-change', (e) => e.preventDefault(), {
            once: true,
        });
        await click(el, part(el, 'next'));
        expect(el.index).toBe(1);
    });

    it('projects its hmi-carousel-item children as slides, and draws no other child', async () => {
        const el = await fixture(
            html`<hmi-carousel>${slides}<div id="stray">Stray</div><template></template></hmi-carousel>`,
        );
        const slot = el.shadowRoot?.querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements().map((s) => s.id)).toContain('a');
        expect(dots(el)).toHaveLength(3);
        expect(
            getComputedStyle(el.querySelector('#stray') as HTMLElement).display,
        ).toBe('none');
    });

    it('exposes roles: a region when labelled, a group when not, and the dots as a named group', async () => {
        const named = await fixture(
            html`<hmi-carousel label="Highlights">${slides}</hmi-carousel>`,
        );
        const base = part(named, 'base');
        expect(base.getAttribute('role')).toBe('region');
        expect(base.getAttribute('aria-roledescription')).toBe('carousel');
        expect(base.getAttribute('aria-label')).toBe('Highlights');
        const unnamed = await fixture(
            html`<hmi-carousel>${slides}</hmi-carousel>`,
        );
        expect(part(unnamed, 'base').getAttribute('role')).toBe('group');
        expect(part(unnamed, 'base').hasAttribute('aria-label')).toBe(false);
        const picker = part(named, 'dots');
        expect(picker.getAttribute('role')).toBe('group');
        expect(picker.getAttribute('aria-label')).toBe('Choose a slide');
        expect(dots(named).map((d) => d.getAttribute('role'))).toEqual([
            null,
            null,
            null,
        ]);
        expect(dots(named).map((d) => d.getAttribute('aria-current'))).toEqual([
            'true',
            'false',
            'false',
        ]);
    });

    it('names each dot after its slide, or by its number', async () => {
        const el = await fixture(
            html`<hmi-carousel dot-label="Diapositiva {n}"
                ><hmi-carousel-item label="Dawn">One</hmi-carousel-item
                ><hmi-carousel-item>Two</hmi-carousel-item></hmi-carousel
            >`,
        );
        expect(dots(el).map((d) => d.getAttribute('aria-label'))).toEqual([
            'Dawn',
            'Diapositiva 2',
        ]);
    });

    it('exposes the shown slide alone, named by its place, and keeps focus out of the others', async () => {
        const el = await fixture(
            html`<hmi-carousel slide-label="{n} de {count}"
                ><hmi-carousel-item><button id="one">One</button></hmi-carousel-item
                ><hmi-carousel-item><button id="two">Two</button></hmi-carousel-item
                ><hmi-carousel-item label="Third">Three</hmi-carousel-item></hmi-carousel
            >`,
        );
        expect(items(el).map((s) => s.inert)).toEqual([false, true, true]);
        expect(await axSlides()).toEqual(['1 de 3']);
        const two = el.querySelector('#two') as HTMLButtonElement;
        two.focus();
        expect(document.activeElement).not.toBe(two);
        await click(el, part(el, 'next'));
        two.focus();
        expect(document.activeElement).toBe(two);
        expect(await axSlides()).toEqual(['2 de 3']);
        el.index = 2;
        await el.updateComplete;
        expect(await axSlides()).toEqual(['Third']);
    });

    it('moves with the arrows, wrapping by default, and scrolls the slide into view', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const seen = seenBy(el);
        await click(el, part(el, 'next'));
        await click(el, part(el, 'next'));
        await click(el, part(el, 'next'));
        await click(el, part(el, 'prev'));
        expect(seen).toEqual([1, 2, 0, 2]);
        await wait(700);
        expect(offsets(el)).toEqual([-800, -400, 0]);
    });

    it('stops at the ends with no-loop, and disables the arrow there', async () => {
        const el = await fixture(
            html`<hmi-carousel no-loop>${slides}</hmi-carousel>`,
        );
        expect((part(el, 'prev') as HTMLButtonElement).disabled).toBe(true);
        const seen = seenBy(el);
        await key(el, 'ArrowLeft');
        await click(el, part(el, 'next'));
        await click(el, part(el, 'next'));
        await click(el, part(el, 'next'));
        expect(seen).toEqual([1, 2]);
        expect((part(el, 'next') as HTMLButtonElement).disabled).toBe(true);
    });

    it('moves with the left and right arrow keys, but not while typing in a field', async () => {
        const el = await fixture(
            html`<hmi-carousel>${slides}<hmi-carousel-item><input id="field" /></hmi-carousel-item></hmi-carousel>`,
        );
        await key(el, 'ArrowRight');
        expect(el.index).toBe(1);
        await key(el, 'ArrowLeft');
        expect(el.index).toBe(0);
        el.index = 3;
        await el.updateComplete;
        const field = el.querySelector('#field') as HTMLInputElement;
        await key(el, 'ArrowRight', field);
        expect(el.index).toBe(3);
    });

    it('shows the slide at index in right-to-left text, where left is next and the arrows mirror', async () => {
        const el = await fixture(
            html`<div dir="rtl"><hmi-carousel index="1">${slides}</hmi-carousel></div>`,
        );
        expect(offsets(el)).toEqual([400, 0, -400]);
        await key(el, 'ArrowLeft');
        expect(el.index).toBe(2);
        const prev = part(el, 'prev').getBoundingClientRect();
        const next = part(el, 'next').getBoundingClientRect();
        expect(prev.left).toBeGreaterThan(next.left);
        expect(
            getComputedStyle(part(el, 'prev').querySelector('svg') as Element)
                .transform,
        ).toBe('matrix(-1, 0, 0, 1, 0, 0)');
    });

    it('follows a swipe: the slide it rests on becomes index, and a veto scrolls back', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const seen = seenBy(el);
        await scrollTo(el, 2);
        expect(el.index).toBe(2);
        expect(seen).toEqual([2]);
        el.addEventListener('hmi-index-change', (e) => e.preventDefault(), {
            once: true,
        });
        await scrollTo(el, 1);
        expect(el.index).toBe(2);
        await wait(700);
        expect(offsets(el)[2]).toBe(0);
    });

    it('puts back a scroll the user did not make, such as after a resize, and fires nothing', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const seen = seenBy(el);
        await scrollTo(el, 2, false);
        expect(el.index).toBe(0);
        expect(offsets(el)[0]).toBe(0);
        expect(seen).toEqual([]);
    });

    it('goes back to the slide at index once it has a width again', async () => {
        const el = await fixture(
            html`<hmi-carousel index="2">${slides}</hmi-carousel>`,
        );
        const host = el.parentElement as HTMLElement;
        host.style.display = 'none';
        await wait(50);
        host.style.display = '';
        await wait(50);
        expect(offsets(el)).toEqual([-800, -400, 0]);
        expect(el.index).toBe(2);
    });

    it('draws the controls in one row under the slides, first in the Tab order', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const controls = part(el, 'controls');
        const viewport = part(el, 'viewport');
        expect(
            controls.compareDocumentPosition(viewport) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(controls.getBoundingClientRect().top).toBeGreaterThanOrEqual(
            viewport.getBoundingClientRect().bottom,
        );
        const order = Array.from(controls.querySelectorAll('button')).map((b) =>
            b.getAttribute('part'),
        );
        expect(order).toEqual([
            'arrow prev',
            'dot',
            'dot',
            'dot',
            'arrow next',
        ]);
        expect(viewport.tabIndex).toBe(-1);
    });

    it('makes the scroller a tab stop when neither arrows nor dots are drawn', async () => {
        const el = await fixture(
            html`<hmi-carousel hide-arrows hide-dots>${slides}</hmi-carousel>`,
        );
        const viewport = part(el, 'viewport');
        expect(viewport.tabIndex).toBe(0);
        viewport.focus();
        await key(el, 'ArrowRight', viewport);
        expect(el.index).toBe(1);
    });

    it('draws dots as 24px targets, inactive in --outline', async () => {
        const el = await fixture(
            html`<hmi-carousel
                style="--outline: rgb(1, 2, 3); --outline-variant: rgb(9, 9, 9); --primary: rgb(4, 5, 6)"
                >${slides}</hmi-carousel
            >`,
        );
        const [current, other] = dots(el) as unknown as [
            HTMLElement,
            HTMLElement,
        ];
        expect(other.getBoundingClientRect().height).toBe(24);
        expect(getComputedStyle(other, '::before').backgroundColor).toBe(
            'rgb(1, 2, 3)',
        );
        expect(getComputedStyle(current, '::before').backgroundColor).toBe(
            'rgb(4, 5, 6)',
        );
    });

    it('paints no surface behind the slides, so an ink card keeps its text colour', async () => {
        const el = await fixture(
            html`<hmi-card
                variant="ink"
                style="--inverse-on-surface: rgb(250, 240, 230); --surface-container-highest: rgb(235, 225, 220)"
                ><hmi-carousel>${slides}</hmi-carousel></hmi-card
            >`,
        );
        expect(getComputedStyle(part(el, 'viewport')).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
        expect(getComputedStyle(items(el)[0] as HTMLElement).color).toBe(
            'rgb(250, 240, 230)',
        );
    });

    it('keeps the dots and the focus ring in forced colours', async () => {
        const el = await fixture(
            html`<button id="before">Before</button
                ><hmi-carousel style="--ring: rgb(1, 2, 3)">${slides}</hmi-carousel>`,
        );
        await withMedia(
            [{ name: 'forced-colors', value: 'active' }],
            async () => {
                const [current, other] = dots(el) as unknown as [
                    HTMLElement,
                    HTMLElement,
                ];
                expect(
                    getComputedStyle(other, '::before').backgroundColor,
                ).toBe(colour('ButtonText'));
                expect(
                    getComputedStyle(current, '::before').backgroundColor,
                ).toBe(colour('Highlight'));
                (document.querySelector('#before') as HTMLElement).focus();
                await userEvent.tab();
                const prev = part(el, 'prev');
                expect(el.shadowRoot?.activeElement).toBe(prev);
                expect(getComputedStyle(prev).outlineStyle).toBe('solid');
                expect(getComputedStyle(prev).boxShadow).toBe('none');
            },
        );
    });

    it('keeps index within the slides, and has no default-index', async () => {
        const el = await fixture(
            html`<hmi-carousel index="9">${slides}</hmi-carousel>`,
        );
        expect(el.index).toBe(2);
        el.index = -3;
        await el.updateComplete;
        expect(el.index).toBe(0);
        expect('defaultIndex' in el).toBe(false);
    });

    it('keeps the slide index asks for while the slides arrive one at a time', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'width: 400px; margin-left: 1000px';
        document.body.append(host);
        const el = document.createElement('hmi-carousel') as HmiCarousel;
        el.setAttribute('index', '2');
        host.append(el);
        for (const id of ['a', 'b', 'c', 'd']) {
            const item = document.createElement('hmi-carousel-item');
            item.id = id;
            item.textContent = id;
            el.append(item);
            await settle();
            await el.updateComplete;
        }
        expect(el.index).toBe(2);
        expect(dots(el)[2]?.getAttribute('aria-current')).toBe('true');
        expect(offsets(el)[2]).toBe(0);
        el.lastElementChild?.remove();
        el.lastElementChild?.remove();
        await settle();
        await el.updateComplete;
        expect(el.index).toBe(1);
    });

    it('fires nothing as it first scrolls to the slide at index', async () => {
        const fired: number[] = [];
        const listen = (e: Event) =>
            fired.push(
                (e as CustomEvent<CarouselIndexChangeDetail>).detail.index,
            );
        document.addEventListener('hmi-index-change', listen);
        try {
            const el = await fixture(
                html`<hmi-carousel index="2">${slides}</hmi-carousel>`,
            );
            await wait(300);
            expect(el.index).toBe(2);
            expect(offsets(el)[2]).toBe(0);
            expect(fired).toEqual([]);
        } finally {
            document.removeEventListener('hmi-index-change', listen);
        }
    });

    it('follows index set from code without firing, and slides added later', async () => {
        const el = await fixture(html`<hmi-carousel>${slides}</hmi-carousel>`);
        const seen = seenBy(el);
        el.index = 2;
        await el.updateComplete;
        expect(dots(el)[2]?.getAttribute('aria-current')).toBe('true');
        const extra = document.createElement('hmi-carousel-item');
        el.append(extra);
        await settle();
        await el.updateComplete;
        expect(dots(el)).toHaveLength(4);
        expect(extra.inert).toBe(true);
        expect(seen).toEqual([]);
    });

    describe('autoplay', () => {
        const rotation = (el: HmiCarousel) => part(el, 'rotation');

        it('advances on the interval, with a stop button first and the slides not announced', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
            );
            const seen = seenBy(el);
            await expect.poll(() => seen.length).toBeGreaterThan(0);
            const first = part(el, 'controls').querySelector('button');
            expect(first).toBe(rotation(el));
            expect(rotation(el).getAttribute('aria-label')).toBe(
                'Stop slide rotation',
            );
            expect(part(el, 'viewport').getAttribute('aria-live')).toBe('off');
        });

        it('stops for good when focus enters, until the start button', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
            );
            const seen = seenBy(el);
            // Scrolling the frame to the button would move the carousel under
            // the test pointer, whose hover pauses rotation.
            part(el, 'next').focus({ preventScroll: true });
            await el.updateComplete;
            const at = seen.length;
            expect(rotation(el).getAttribute('aria-label')).toBe(
                'Start slide rotation',
            );
            expect(part(el, 'viewport').getAttribute('aria-live')).toBe(
                'polite',
            );
            part(el, 'next').blur();
            await wait(150);
            expect(seen.length).toBe(at);
            await click(el, rotation(el));
            await expect.poll(() => seen.length).toBeGreaterThan(at);
            await click(el, rotation(el));
            const stoppedAt = seen.length;
            await wait(130);
            expect(seen.length).toBe(stoppedAt);
        });

        it('pauses while a mouse is over it', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
            );
            const seen = seenBy(el);
            const pointer = (type: string, pointerType: string) =>
                part(el, 'base').dispatchEvent(
                    new PointerEvent(type, { pointerType }),
                );
            pointer('pointerenter', 'touch');
            await expect.poll(() => seen.length).toBeGreaterThan(0);
            pointer('pointerenter', 'mouse');
            const at = seen.length;
            await wait(150);
            expect(seen.length).toBe(at);
            pointer('pointerleave', 'mouse');
            await expect.poll(() => seen.length).toBeGreaterThan(at);
        });

        it('starts stopped under reduced motion', async () => {
            await withMedia(
                [{ name: 'prefers-reduced-motion', value: 'reduce' }],
                async () => {
                    const el = await fixture(
                        html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
                    );
                    const seen = seenBy(el);
                    await wait(130);
                    expect(seen).toEqual([]);
                    expect(rotation(el).getAttribute('aria-label')).toBe(
                        'Start slide rotation',
                    );
                },
            );
        });

        it('keeps its interval while the page updates the carousel', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="100">${slides}</hmi-carousel>`,
            );
            const seen = seenBy(el);
            for (let i = 0; i < 8; i++) {
                await wait(40);
                el.label = `Label ${i}`;
            }
            expect(seen.length).toBeGreaterThan(1);
        });

        it('keeps the slide when a listener cancels an autoplay step, and tries again', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
            );
            el.addEventListener('hmi-index-change', (e) => e.preventDefault());
            const seen = seenBy(el);
            await expect.poll(() => seen.length).toBeGreaterThan(1);
            expect(new Set(seen)).toEqual(new Set([1]));
            expect(el.index).toBe(0);
        });

        it('stops when disconnected, and does nothing without auto-play', async () => {
            const el = await fixture(
                html`<hmi-carousel auto-play="40">${slides}</hmi-carousel>`,
            );
            const seen = seenBy(el);
            el.remove();
            await wait(130);
            expect(seen).toEqual([]);
            const still = await fixture(
                html`<hmi-carousel>${slides}</hmi-carousel>`,
            );
            const none = seenBy(still);
            await wait(120);
            expect(none).toEqual([]);
            expect(part(still, 'rotation')).toBeNull();
        });
    });

    it('has no controls for a single slide', async () => {
        const el = await fixture(
            html`<hmi-carousel auto-play="40"><hmi-carousel-item>Only</hmi-carousel-item></hmi-carousel>`,
        );
        expect(part(el, 'controls')).toBeNull();
    });
});

describe('Carousel (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        host.style.width = '400px';
        document.body.append(host);
        const root = createRoot(host);
        const seen: number[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Carousel,
                    {
                        onIndexChange: (e) => seen.push(e.detail.index),
                        noLoop: true,
                        label: 'Highlights',
                    },
                    createElement(
                        CarouselItem,
                        { key: 'a', label: 'A' },
                        'One',
                    ),
                    createElement(CarouselItem, { key: 'b' }, 'Two'),
                ),
            );
        });
        const el = host.querySelector('hmi-carousel') as HmiCarousel;
        await el.updateComplete;
        await settle();
        await el.updateComplete;
        await click(el, part(el, 'next'));
        expect(seen).toEqual([1]);
        expect(el.noLoop).toBe(true);
        expect(dots(el)[0]?.getAttribute('aria-label')).toBe('A');
        await act(async () => root.unmount());
    });
});
