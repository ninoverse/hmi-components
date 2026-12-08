// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import '../card/card.js';
import './image.js';
import type { HmiImage, ImageLoadDetail } from './image.js';
import { Image } from './image.react.js';

const GOOD =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='30'%3E%3Crect width='40' height='30' fill='%23e87a5d'/%3E%3C/svg%3E";
const GOOD2 =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='30'%3E%3Crect width='40' height='30' fill='%231f5b58'/%3E%3C/svg%3E";
const BAD = '/this-image-does-not-exist.png';
/* GOOD with its spaces escaped, as a `srcset` candidate needs. */
const SPACELESS = GOOD.replaceAll(' ', '%20');

async function fixture(template: ReturnType<typeof html>): Promise<HmiImage> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-image') as HmiImage;
    await el.updateComplete;
    return el;
}

const part = (el: HmiImage, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const status = (el: HmiImage) => part(el, 'base').getAttribute('data-status');
const img = (el: HmiImage) =>
    el.shadowRoot?.querySelector('img') as HTMLImageElement;

async function until(el: HmiImage, wanted: string) {
    await el.updateComplete;
    for (let i = 0; i < 100 && status(el) !== wanted; i++) {
        await new Promise((r) => setTimeout(r, 20));
        await el.updateComplete;
    }
    expect(status(el)).toBe(wanted);
}

/* Runs `check` with media features emulated, then clears them. */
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

/* A lazy image far below the fold, never fetched, so it stays loading. */
let held = 0;
const HELD = () => `/held-by-lazy-loading.png?${++held}`;
async function loadingFixture(
    template: ReturnType<typeof html>,
): Promise<HmiImage> {
    const host = document.createElement('div');
    host.style.marginTop = '30000px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-image') as HmiImage;
    await el.updateComplete;
    return el;
}

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe('hmi-image', () => {
    it('registers', () => {
        expect(customElements.get('hmi-image')).toBeDefined();
    });

    it('renders the built-in image with the alt text and lazy loading, and clears the shimmer on load', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt="A cover"></hmi-image>`,
        );
        expect(img(el).getAttribute('alt')).toBe('A cover');
        expect(img(el).loading).toBe('lazy');
        expect(img(el).decoding).toBe('async');
        await until(el, 'loaded');
        expect(part(el, 'loader')).toBeNull();
    });

    it('fires hmi-load with the source', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const seen: string[] = [];
        render(
            html`<hmi-image src=${GOOD} alt="" @hmi-load=${(e: CustomEvent<ImageLoadDetail>) => seen.push(e.detail.src)}></hmi-image>`,
            host,
        );
        const el = host.querySelector('hmi-image') as HmiImage;
        await until(el, 'loaded');
        expect(seen).toHaveLength(1);
        expect(seen[0]).toBe(GOOD);
    });

    it('shows the fallback and fires hmi-error when the source fails', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const seen: string[] = [];
        render(
            html`<hmi-image src=${BAD} alt="" @hmi-error=${(e: CustomEvent<ImageLoadDetail>) => seen.push(e.detail.src)}></hmi-image>`,
            host,
        );
        const el = host.querySelector('hmi-image') as HmiImage;
        await until(el, 'error');
        expect(seen).toHaveLength(1);
        expect(part(el, 'fallback').querySelector('svg')).not.toBeNull();
        expect(part(el, 'media').hidden).toBe(true);
    });

    it('shows a slotted fallback on error, centered and not stretched like a slotted image', async () => {
        const el = await fixture(
            html`<hmi-image src=${BAD} alt="" ratio="2" width="200"><span slot="fallback" id="gone">Gone</span></hmi-image>`,
        );
        await until(el, 'error');
        const slot = el.shadowRoot?.querySelector(
            'slot[name="fallback"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toHaveLength(1);
        const gone = el.querySelector('#gone') as HTMLElement;
        const shell = part(el, 'base').getBoundingClientRect();
        const box = gone.getBoundingClientRect();
        expect(box.width).toBeLessThan(shell.width);
        expect(box.top + box.height / 2).toBeCloseTo(
            shell.top + shell.height / 2,
            0,
        );
    });

    it('starts loading again when src changes, after a failure too', async () => {
        const el = await fixture(
            html`<hmi-image src=${BAD} alt=""></hmi-image>`,
        );
        await until(el, 'error');
        el.src = GOOD;
        await el.updateComplete;
        await until(el, 'loaded');
        expect(part(el, 'media').hidden).toBe(false);
        el.src = GOOD2;
        await el.updateComplete;
        await until(el, 'loaded');
    });

    it('resolves an image that is already complete before the element is ready', async () => {
        const first = await fixture(
            html`<hmi-image src=${GOOD} alt=""></hmi-image>`,
        );
        await until(first, 'loaded');
        const second = await fixture(
            html`<hmi-image src=${GOOD} alt=""></hmi-image>`,
        );
        await until(second, 'loaded');
    });

    it('reserves space with ratio, width and height, as pixels for numbers and numeric strings', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt="" ratio="2" width="280"></hmi-image>`,
        );
        const box = part(el, 'base').getBoundingClientRect();
        expect([box.width, box.height]).toEqual([280, 140]);
        el.height = 100;
        el.ratio = undefined;
        await el.updateComplete;
        expect(part(el, 'base').getBoundingClientRect().height).toBe(100);
        el.width = '50%';
        await el.updateComplete;
        expect(part(el, 'base').style.width).toBe('50%');
    });

    it('applies fit and position to the built-in image', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt="" fit="contain" position="top"></hmi-image>`,
        );
        const style = getComputedStyle(img(el));
        expect(style.objectFit).toBe('contain');
        expect(style.objectPosition).toBe('50% 0%');
    });

    it('uses the radius preset', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt="" radius="none"></hmi-image>`,
        );
        expect(el.radius).toBe('none');
        expect(el.getAttribute('radius')).toBe('none');
        expect(part(el, 'base').classList.contains('radius-none')).toBe(true);
    });

    it('takes the shimmer, none, or a custom background as the placeholder', async () => {
        const none = await fixture(
            html`<hmi-image src=${BAD} alt="" placeholder="none"></hmi-image>`,
        );
        expect(part(none, 'loader')).toBeNull();
        const custom = await fixture(
            html`<hmi-image src=${BAD} alt="" placeholder="#1f5b58"></hmi-image>`,
        );
        expect(part(custom, 'loader')).toBeNull();
        expect(part(custom, 'base').style.background).toContain(
            'rgb(31, 91, 88)',
        );
    });

    it('forwards loading, srcset, sizes, crossorigin and referrerpolicy to the built-in image', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt="" loading="eager" srcset="a.png 1x, b.png 2x" sizes="100vw" crossorigin="anonymous" referrerpolicy="no-referrer"></hmi-image>`,
        );
        const i = img(el);
        expect(i.loading).toBe('eager');
        expect(i.getAttribute('srcset')).toBe('a.png 1x, b.png 2x');
        expect(i.getAttribute('sizes')).toBe('100vw');
        expect(i.crossOrigin).toBe('anonymous');
        expect(i.referrerPolicy).toBe('no-referrer');
    });

    describe('a failed image keeps its alt', () => {
        it('draws the alt under the icon and is read as an image named by it', async () => {
            const el = await fixture(
                html`<hmi-image src=${BAD} alt="Q3 sales by region" ratio="4/3" width="240"></hmi-image>`,
            );
            await until(el, 'error');
            const fallback = part(el, 'fallback');
            expect(fallback.getAttribute('role')).toBe('img');
            expect(fallback.getAttribute('aria-label')).toBe(
                'Q3 sales by region',
            );
            const caption = part(el, 'caption');
            expect(caption.textContent).toBe('Q3 sales by region');
            expect(caption.getBoundingClientRect().height).toBeGreaterThan(0);
        });

        it('keeps the icon alone in a box too narrow for words', async () => {
            const el = await fixture(
                html`<hmi-image src=${BAD} alt="Q3 sales by region" ratio="1" width="90"></hmi-image>`,
            );
            await until(el, 'error');
            expect(getComputedStyle(part(el, 'caption')).display).toBe('none');
            expect(part(el, 'fallback').getAttribute('aria-label')).toBe(
                'Q3 sales by region',
            );
        });

        it('reads a slotted fallback after the alt', async () => {
            const el = await fixture(
                html`<hmi-image src=${BAD} alt="Q3 sales by region" ratio="2" width="200"><span slot="fallback">Image unavailable</span></hmi-image>`,
            );
            await until(el, 'error');
            const fallback = part(el, 'fallback');
            expect(fallback.hasAttribute('role')).toBe(false);
            expect(
                fallback.querySelector('.visually-hidden')?.textContent,
            ).toBe('Q3 sales by region');
        });

        it('keeps the alt of a slotted image that fails', async () => {
            const el = await fixture(
                html`<hmi-image ratio="2" width="200"><img src=${BAD} alt="Broken chart" /></hmi-image>`,
            );
            await until(el, 'error');
            expect(part(el, 'fallback').getAttribute('aria-label')).toBe(
                'Broken chart',
            );
        });

        it('stays decorative with alt=""', async () => {
            const el = await fixture(
                html`<hmi-image src=${BAD} alt="" ratio="2" width="200"></hmi-image>`,
            );
            await until(el, 'error');
            expect(part(el, 'fallback').hasAttribute('role')).toBe(false);
            expect(part(el, 'caption')).toBeNull();
        });
    });

    it('gives the image no alt when none is set, and warns once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const el = await fixture(html`<hmi-image src=${GOOD}></hmi-image>`);
        expect(img(el).hasAttribute('alt')).toBe(false);
        el.radius = 'large';
        await el.updateComplete;
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain('has no alt');
        await fixture(html`<hmi-image src=${GOOD} alt=""></hmi-image>`);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('shows the fallback, without hmi-error, when there is nothing to load', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        let errors = 0;
        render(
            html`<hmi-image alt="Cover" width="200" @hmi-error=${() => errors++}></hmi-image>`,
            host,
        );
        const el = host.querySelector('hmi-image') as HmiImage;
        await until(el, 'empty');
        expect(el.shadowRoot?.querySelector('img')).toBeNull();
        expect(part(el, 'loader')).toBeNull();
        expect(part(el, 'fallback').getAttribute('aria-label')).toBe('Cover');
        expect(errors).toBe(0);
        el.src = GOOD;
        await until(el, 'loaded');
    });

    it('reserves a 16:9 box until an unsized image loads, then takes its shape', async () => {
        const el = await fixture(
            html`<hmi-image src=${BAD} alt="" width="320"></hmi-image>`,
        );
        await until(el, 'error');
        expect(part(el, 'base').getBoundingClientRect().height).toBe(180);
        el.src = GOOD;
        await until(el, 'loaded');
        // GOOD is 40 by 30.
        expect(part(el, 'base').getBoundingClientRect().height).toBe(240);
    });

    it('reads a ratio written as a number, 16/9, 16 / 9 or 16:9', async () => {
        for (const ratio of ['2', '16/9', '16 / 9', '16:9']) {
            const el = await fixture(
                html`<hmi-image src=${GOOD} alt="" width="320" ratio=${ratio}></hmi-image>`,
            );
            expect(part(el, 'base').getBoundingClientRect().height).toBe(
                ratio === '2' ? 160 : 180,
            );
        }
    });

    it('paints the surface and the placeholder only until the image loads', async () => {
        const plain = await fixture(
            html`<hmi-image src=${GOOD} alt="" width="200"></hmi-image>`,
        );
        await until(plain, 'loaded');
        expect(getComputedStyle(part(plain, 'base')).backgroundColor).toBe(
            'rgba(0, 0, 0, 0)',
        );
        const custom = await fixture(
            html`<hmi-image src=${GOOD} alt="" width="200" placeholder="#1f5b58"></hmi-image>`,
        );
        await until(custom, 'loaded');
        expect(part(custom, 'base').style.background).toBe('');
    });

    it('covers the box with a url() placeholder', async () => {
        const el = await loadingFixture(
            html`<hmi-image src=${HELD()} alt="" ratio="2" width="200" placeholder=${`url("${GOOD}")`}></hmi-image>`,
        );
        const style = getComputedStyle(part(el, 'base'));
        expect(style.backgroundSize).toBe('cover');
        expect(style.backgroundRepeat).toBe('no-repeat');
    });

    describe('the shimmer', () => {
        const sweep = (el: HmiImage) =>
            getComputedStyle(part(el, 'loader'), '::after');

        it('moves a highlight by transform from the inline start', async () => {
            const el = await loadingFixture(
                html`<hmi-image src=${HELD()} alt="" ratio="2" width="200"></hmi-image>`,
            );
            expect(getComputedStyle(part(el, 'loader')).animationName).toBe(
                'none',
            );
            expect(sweep(el).animationName).toBe('shimmer');
            const rtl = await loadingFixture(
                html`<div dir="rtl"><hmi-image src=${HELD()} alt="" ratio="2" width="200"></hmi-image></div>`,
            );
            expect(status(rtl)).toBe('loading');
            expect(sweep(rtl).animationName).toBe('shimmer-rtl');
        });

        it('stops under reduced motion', async () => {
            const el = await loadingFixture(
                html`<hmi-image src=${HELD()} alt="" ratio="2" width="200"></hmi-image>`,
            );
            await withMedia(
                [{ name: 'prefers-reduced-motion', value: 'reduce' }],
                () => {
                    expect(sweep(el).display).toBe('none');
                },
            );
        });

        it("takes an ink card's track colour, as the failed box does", async () => {
            const card = (src: string) => html`<hmi-card
                variant="ink"
                style="--inverse-surface: rgb(0, 0, 0); --inverse-on-surface: rgb(255, 255, 255); --surface-container-high: rgb(250, 250, 250); --surface-container-highest: rgb(250, 250, 250)"
                ><hmi-image src=${src} alt="" ratio="2" width="200" loading=${src === BAD ? 'eager' : 'lazy'}></hmi-image
            ></hmi-card>`;
            const loading = await loadingFixture(card(HELD()));
            /* The card's text, white, at 20% over its black surface. */
            expect(
                getComputedStyle(part(loading, 'loader')).backgroundColor,
            ).toBe('color(srgb 0.2 0.2 0.2)');
            const failed = await fixture(card(BAD));
            await until(failed, 'error');
            expect(getComputedStyle(part(failed, 'base')).backgroundColor).toBe(
                'color(srgb 0.2 0.2 0.2)',
            );
        });
    });

    it("draws the empty box's edge in forced colours", async () => {
        const el = await fixture(
            html`<hmi-image src=${BAD} alt="" ratio="2" width="200"></hmi-image>`,
        );
        await until(el, 'error');
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            expect(getComputedStyle(part(el, 'base')).outlineStyle).toBe(
                'solid',
            );
        });
    });

    it('renders sources as a picture around the built-in image', async () => {
        const el = await fixture(
            html`<hmi-image src=${BAD} alt="Cover" ratio="2" width="200" fit="contain" .sources=${[{ srcset: SPACELESS, type: 'image/svg+xml' }, { srcset: GOOD2, media: '(min-width: 1px)', sizes: '100vw' }]}></hmi-image>`,
        );
        const picture = el.shadowRoot?.querySelector('picture');
        const sources = [...(picture?.querySelectorAll('source') ?? [])];
        expect(sources.map((s) => s.getAttribute('type'))).toEqual([
            'image/svg+xml',
            null,
        ]);
        expect(sources[1]?.getAttribute('media')).toBe('(min-width: 1px)');
        await until(el, 'loaded');
        const i = img(el);
        expect(i.currentSrc).toBe(SPACELESS);
        expect(getComputedStyle(i).objectFit).toBe('contain');
        expect(i.getBoundingClientRect().width).toBe(200);
        el.sources = [];
        await until(el, 'error');
    });

    it('takes crossOrigin, referrerPolicy and fetchPriority as properties', async () => {
        const el = await fixture(
            html`<hmi-image src=${GOOD} alt=""></hmi-image>`,
        );
        el.crossOrigin = 'anonymous';
        el.referrerPolicy = 'no-referrer';
        el.fetchPriority = 'high';
        await el.updateComplete;
        expect(img(el).crossOrigin).toBe('anonymous');
        expect(img(el).referrerPolicy).toBe('no-referrer');
        expect(img(el).fetchPriority).toBe('high');
        const attrs = await fixture(
            html`<hmi-image src=${GOOD} alt="" fetchpriority="low"></hmi-image>`,
        );
        expect(attrs.fetchPriority).toBe('low');
    });

    describe('slotted image', () => {
        it('replaces the built-in image, and its load clears the shimmer', async () => {
            const el = await fixture(
                html`<hmi-image ratio="1.5" width="200"><img src=${GOOD} alt="Mine" /></hmi-image>`,
            );
            const slot = el.shadowRoot?.querySelector(
                'slot:not([name])',
            ) as HTMLSlotElement;
            expect(slot.assignedElements()).toHaveLength(1);
            await until(el, 'loaded');
            const slotted = el.querySelector('img') as HTMLImageElement;
            expect(getComputedStyle(slotted).position).toBe('relative');
        });

        it('shows the fallback when the slotted image fails', async () => {
            const el = await fixture(
                html`<hmi-image><img src=${BAD} alt="" /></hmi-image>`,
            );
            await until(el, 'error');
            expect(part(el, 'media').hidden).toBe(true);
        });

        it('hears an image inside a slotted wrapper, such as a picture', async () => {
            const el = await fixture(
                html`<hmi-image><picture><img src=${GOOD} alt="" /></picture></hmi-image>`,
            );
            await until(el, 'loaded');
        });

        it('lets an absolutely positioned slotted image fill the shell', async () => {
            const el = await fixture(
                html`<hmi-image ratio="2" width="200"><img src=${GOOD} alt="" style="position: absolute; inset: 0" /></hmi-image>`,
            );
            await until(el, 'loaded');
            const slotted = el.querySelector('img') as HTMLImageElement;
            const shell = part(el, 'base').getBoundingClientRect();
            const box = slotted.getBoundingClientRect();
            expect([box.width, box.height]).toEqual([
                shell.width,
                shell.height,
            ]);
        });
    });
});

describe('Image (React wrapper)', () => {
    it('maps onLoad and onError to the events, and takes children as the slotted image', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Image,
                    {
                        alt: 'x',
                        fetchPriority: 'high',
                        onLoad: () => seen.push('load'),
                        onError: () => seen.push('error'),
                    },
                    createElement('img', { src: GOOD, alt: 'x' }),
                ),
            );
        });
        const el = host.querySelector('hmi-image') as HmiImage;
        await until(el, 'loaded');
        expect(seen).toEqual(['load']);
        expect(el.fetchPriority).toBe('high');
        await act(async () => root.unmount());
    });
});
