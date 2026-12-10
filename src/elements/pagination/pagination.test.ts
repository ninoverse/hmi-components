import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../card/card.js';
import './pagination.js';
import type {
    HmiPagination,
    PaginationChangeDetail,
    PaginationNavDetail,
} from './pagination.js';
import { Pagination } from './pagination.react.js';

async function fixture(template: ReturnType<typeof html>, width?: number) {
    const host = document.createElement('div');
    if (width) host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-pagination') as HmiPagination;
    await el.updateComplete;
    return el;
}

const all = (el: HmiPagination, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );

const one = (el: HmiPagination, name: string) =>
    all(el, name)[0] as HTMLElement;

/** The page with the number `n`. */
const pageOf = (el: HmiPagination, n: number) =>
    all(el, 'page').find((p) => p.textContent?.trim() === String(n)) as
        | HTMLElement
        | undefined;

/** The window as text: page numbers, with … for a gap. */
const window_ = (el: HmiPagination) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(
            '[part~="page"], [part~="ellipsis"]',
        ) ?? [],
    ).map((n) => n.textContent?.trim());

/** The element with focus, inside shadow roots. */
function focused() {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
}

function onChange(el: HmiPagination) {
    const seen: number[] = [];
    el.addEventListener('hmi-change', (e) =>
        seen.push((e as CustomEvent<PaginationChangeDetail>).detail.value),
    );
    return seen;
}

/** Click and report whether the browser would have followed the link. */
function click(node: HTMLElement, init: MouseEventInit = {}) {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
    });
    node.dispatchEvent(event);
    return !event.defaultPrevented;
}

/* The theme's tokens: without them the pages have no size or colours. */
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

describe('hmi-pagination', () => {
    it('registers', () => {
        expect(customElements.get('hmi-pagination')).toBeDefined();
    });

    it('renders a named nav', async () => {
        const el = await fixture(
            html`<hmi-pagination total="5"></hmi-pagination>`,
        );
        expect(
            el.shadowRoot?.querySelector('nav')?.getAttribute('aria-label'),
        ).toBe('Pagination');
    });

    it('shows every page up to seven', async () => {
        const el = await fixture(
            html`<hmi-pagination page="3" total="7"></hmi-pagination>`,
        );
        expect(window_(el)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    });

    it('keeps seven slots, and never an ellipsis for one page', async () => {
        const at = async (page: number) =>
            window_(
                await fixture(
                    html`<hmi-pagination .page=${page} total="20"></hmi-pagination>`,
                ),
            );
        expect(await at(1)).toEqual(['1', '2', '3', '4', '5', '…', '20']);
        expect(await at(4)).toEqual(['1', '2', '3', '4', '5', '…', '20']);
        expect(await at(5)).toEqual(['1', '…', '4', '5', '6', '…', '20']);
        expect(await at(8)).toEqual(['1', '…', '7', '8', '9', '…', '20']);
        expect(await at(16)).toEqual(['1', '…', '15', '16', '17', '…', '20']);
        expect(await at(17)).toEqual(['1', '…', '16', '17', '18', '19', '20']);
        expect(await at(20)).toEqual(['1', '…', '16', '17', '18', '19', '20']);
    });

    it('shows siblings pages on each side of the current one', async () => {
        const at = async (siblings: number, page: number) =>
            window_(
                await fixture(
                    html`<hmi-pagination
                        .siblings=${siblings}
                        .page=${page}
                        total="20"
                    ></hmi-pagination>`,
                ),
            );
        expect(await at(0, 8)).toEqual(['1', '…', '8', '…', '20']);
        expect(await at(0, 2)).toEqual(['1', '2', '3', '…', '20']);
        expect(await at(2, 10)).toEqual([
            '1',
            '…',
            '8',
            '9',
            '10',
            '11',
            '12',
            '…',
            '20',
        ]);
        // A value that isn't a whole number of 0 or more reads as the nearest.
        expect(await at(-3, 8)).toEqual(['1', '…', '8', '…', '20']);
    });

    it('keeps the arrows where they are as the page moves', async () => {
        const el = await fixture(
            html`<hmi-pagination page="1" total="20"></hmi-pagination>`,
        );
        const x = () => one(el, 'next').getBoundingClientRect().x;
        const start = x();
        for (let i = 0; i < 6; i++) {
            one(el, 'next').click();
            await el.updateComplete;
            expect(x()).toBe(start);
        }
    });

    it('renders nothing below two pages', async () => {
        for (const total of [0, 1]) {
            const el = await fixture(
                html`<hmi-pagination .total=${total}></hmi-pagination>`,
            );
            expect(el.shadowRoot?.querySelector('nav')).toBeNull();
            expect(getComputedStyle(el).display).toBe('none');
            el.total = 2;
            await el.updateComplete;
            expect(window_(el)).toEqual(['1', '2']);
            expect(getComputedStyle(el).display).not.toBe('none');
        }
    });

    it('marks the current page', async () => {
        const el = await fixture(
            html`<hmi-pagination page="2" total="5"></hmi-pagination>`,
        );
        const pages = all(el, 'page');
        expect(pages[1]?.getAttribute('aria-current')).toBe('page');
        expect(all(el, 'current')).toEqual([pages[1]]);
        expect(pages[0]?.hasAttribute('aria-current')).toBe(false);
    });

    it('names the pages and the arrows', async () => {
        const el = await fixture(
            html`<hmi-pagination total="3"></hmi-pagination>`,
        );
        expect(
            all(el, 'page').map((b) => b.getAttribute('aria-label')),
        ).toEqual(['Page 1', 'Page 2', 'Page 3']);
        expect(one(el, 'prev').getAttribute('aria-label')).toBe(
            'Previous page',
        );
        expect(one(el, 'next').getAttribute('aria-label')).toBe('Next page');
    });

    it('takes its names from the label properties', async () => {
        const el = await fixture(
            html`<hmi-pagination
                total="2"
                label="Pages"
                prev-label="Précédent"
                next-label="Suivant"
                page-label="Page n° {page}"
            ></hmi-pagination>`,
        );
        expect(
            el.shadowRoot?.querySelector('nav')?.getAttribute('aria-label'),
        ).toBe('Pages');
        expect(one(el, 'prev').getAttribute('aria-label')).toBe('Précédent');
        expect(one(el, 'next').getAttribute('aria-label')).toBe('Suivant');
        expect(all(el, 'page')[1]?.getAttribute('aria-label')).toBe(
            'Page n° 2',
        );
    });

    it('marks previous disabled on the first page and next on the last, and keeps them focusable', async () => {
        const first = await fixture(
            html`<hmi-pagination page="1" total="5"></hmi-pagination>`,
        );
        expect(one(first, 'prev').getAttribute('aria-disabled')).toBe('true');
        expect(one(first, 'next').hasAttribute('aria-disabled')).toBe(false);
        expect((one(first, 'prev') as HTMLButtonElement).disabled).toBe(false);
        const last = await fixture(
            html`<hmi-pagination page="5" total="5"></hmi-pagination>`,
        );
        expect(one(last, 'prev').hasAttribute('aria-disabled')).toBe(false);
        expect(one(last, 'next').getAttribute('aria-disabled')).toBe('true');
    });

    it('reads page and total as whole numbers, the page between 1 and total', async () => {
        const el = await fixture(
            html`<hmi-pagination page="30" total="20"></hmi-pagination>`,
        );
        expect(all(el, 'current')[0]?.textContent?.trim()).toBe('20');
        expect(one(el, 'next').getAttribute('aria-disabled')).toBe('true');
        const seen = onChange(el);
        one(el, 'prev').click();
        await el.updateComplete;
        expect(seen).toEqual([19]);
        expect(el.page).toBe(19);

        el.page = 0;
        await el.updateComplete;
        expect(all(el, 'current')[0]?.textContent?.trim()).toBe('1');
        el.setAttribute('page', 'abc');
        el.setAttribute('total', '7.5');
        await el.updateComplete;
        expect(window_(el)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
        expect(all(el, 'current')[0]?.textContent?.trim()).toBe('1');
        el.page = 2.5;
        await el.updateComplete;
        expect(all(el, 'current')[0]?.textContent?.trim()).toBe('2');
    });
});

describe('hmi-pagination focus', () => {
    it('keeps the focus on the arrow at the last page', async () => {
        const el = await fixture(
            html`<hmi-pagination page="18" total="20"></hmi-pagination>`,
        );
        one(el, 'next').focus();
        for (let i = 0; i < 3; i++) {
            one(el, 'next').click();
            await el.updateComplete;
        }
        expect(el.page).toBe(20);
        expect(focused()).toBe(one(el, 'next'));
    });

    it('keeps the focus on the page chosen as the window moves', async () => {
        const el = await fixture(
            html`<hmi-pagination page="8" total="20"></hmi-pagination>`,
        );
        for (const [from, to] of [
            [8, 9],
            [3, 4],
            [5, 4],
        ] as const) {
            el.page = from;
            await el.updateComplete;
            const chosen = pageOf(el, to) as HTMLElement;
            chosen.focus();
            chosen.click();
            await el.updateComplete;
            expect(focused()?.getAttribute('aria-label')).toBe(`Page ${to}`);
            expect(focused()?.getAttribute('aria-current')).toBe('page');
        }
    });
});

describe('hmi-pagination changes', () => {
    it('fires hmi-change for a page, previous and next', async () => {
        const el = await fixture(
            html`<hmi-pagination page="3" total="5"></hmi-pagination>`,
        );
        const seen = onChange(el);
        (pageOf(el, 5) as HTMLElement).click();
        await el.updateComplete;
        one(el, 'prev').click();
        await el.updateComplete;
        one(el, 'next').click();
        expect(seen).toEqual([5, 4, 5]);
    });

    it('owns page: a choice sets it, then fires a cancelable hmi-change that leaves the shadow root', async () => {
        const el = await fixture(
            html`<hmi-pagination page="1" total="5"></hmi-pagination>`,
        );
        let event: CustomEvent<PaginationChangeDetail> | undefined;
        let pageDuring: number | undefined;
        document.addEventListener(
            'hmi-change',
            (e) => {
                event = e as CustomEvent<PaginationChangeDetail>;
                pageDuring = el.page;
            },
            { once: true },
        );
        (pageOf(el, 3) as HTMLElement).click();
        expect(event?.detail).toEqual({ value: 3 });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(pageDuring).toBe(3);
        await el.updateComplete;
        expect(pageOf(el, 3)?.getAttribute('aria-current')).toBe('page');
    });

    it('keeps the old page when a listener cancels, or the one a listener sets', async () => {
        const el = await fixture(
            html`<hmi-pagination page="1" total="5"></hmi-pagination>`,
        );
        const cancel = (e: Event) => e.preventDefault();
        el.addEventListener('hmi-change', cancel);
        (pageOf(el, 3) as HTMLElement).click();
        await el.updateComplete;
        expect(el.page).toBe(1);
        expect(pageOf(el, 1)?.getAttribute('aria-current')).toBe('page');
        el.removeEventListener('hmi-change', cancel);
        el.addEventListener('hmi-change', () => {
            el.page = 1;
        });
        (pageOf(el, 4) as HTMLElement).click();
        await el.updateComplete;
        expect(el.page).toBe(1);
    });

    it('does not fire for the current page', async () => {
        const el = await fixture(
            html`<hmi-pagination page="2" total="5"></hmi-pagination>`,
        );
        const seen = onChange(el);
        (pageOf(el, 2) as HTMLElement).click();
        expect(seen).toEqual([]);
    });

    it('does not fire from an arrow at its end', async () => {
        const el = await fixture(
            html`<hmi-pagination page="1" total="5"></hmi-pagination>`,
        );
        const seen = onChange(el);
        one(el, 'prev').click();
        expect(seen).toEqual([]);
        expect(el.page).toBe(1);
    });
});

describe('hmi-pagination links', () => {
    it('renders links from href, with rel on the arrows', async () => {
        const el = await fixture(
            html`<hmi-pagination
                href="/posts?page={page}"
                page="8"
                total="20"
            ></hmi-pagination>`,
        );
        const pages = all(el, 'page');
        expect(pages.every((p) => p.localName === 'a')).toBe(true);
        expect(pageOf(el, 9)?.getAttribute('href')).toBe('/posts?page=9');
        expect(pageOf(el, 8)?.getAttribute('aria-current')).toBe('page');
        expect(one(el, 'prev').getAttribute('href')).toBe('/posts?page=7');
        expect(one(el, 'prev').getAttribute('rel')).toBe('prev');
        expect(one(el, 'next').getAttribute('href')).toBe('/posts?page=9');
        expect(one(el, 'next').getAttribute('rel')).toBe('next');
    });

    it('gives an arrow at its end no URL, and keeps it focusable', async () => {
        const el = await fixture(
            html`<hmi-pagination
                href="?page={page}"
                page="20"
                total="20"
            ></hmi-pagination>`,
        );
        const next = one(el, 'next');
        expect(next.hasAttribute('href')).toBe(false);
        expect(next.getAttribute('aria-disabled')).toBe('true');
        expect(next.getAttribute('role')).toBe('link');
        next.focus();
        expect(focused()).toBe(next);
    });

    it('fires a cancelable hmi-nav for a plain click and leaves page to the page', async () => {
        const el = await fixture(
            html`<hmi-pagination
                href="?page={page}"
                page="8"
                total="20"
            ></hmi-pagination>`,
        );
        const seen: PaginationNavDetail[] = [];
        const changes = onChange(el);
        el.addEventListener('hmi-nav', (e) => {
            const event = e as CustomEvent<PaginationNavDetail>;
            seen.push(event.detail);
            expect(event.cancelable).toBe(true);
            expect(event.composed).toBe(true);
            event.preventDefault();
        });
        expect(click(pageOf(el, 9) as HTMLElement)).toBe(false);
        expect(click(one(el, 'next'))).toBe(false);
        expect(seen).toEqual([
            { value: 9, href: '?page=9' },
            { value: 9, href: '?page=9' },
        ]);
        expect(changes).toEqual([]);
        expect(el.page).toBe(8);
    });

    it('lets the browser follow a link no listener cancels, and a modified click', async () => {
        const el = await fixture(
            html`<hmi-pagination
                href="#p{page}"
                page="8"
                total="20"
            ></hmi-pagination>`,
        );
        const seen: PaginationNavDetail[] = [];
        el.addEventListener('hmi-nav', (e) =>
            seen.push((e as CustomEvent<PaginationNavDetail>).detail),
        );
        expect(click(pageOf(el, 9) as HTMLElement, { ctrlKey: true })).toBe(
            true,
        );
        expect(seen).toEqual([]);
        const follow = (e: Event) => e.preventDefault();
        pageOf(el, 7)?.addEventListener('click', follow, { once: true });
        click(pageOf(el, 7) as HTMLElement);
        expect(seen).toEqual([{ value: 7, href: '#p7' }]);
    });

    it('goes nowhere from the current page on a plain click', async () => {
        const el = await fixture(
            html`<hmi-pagination
                href="#p{page}"
                page="8"
                total="20"
            ></hmi-pagination>`,
        );
        const seen: unknown[] = [];
        el.addEventListener('hmi-nav', (e) => seen.push(e));
        expect(click(pageOf(el, 8) as HTMLElement)).toBe(false);
        expect(click(pageOf(el, 8) as HTMLElement, { metaKey: true })).toBe(
            true,
        );
        expect(seen).toEqual([]);
    });
});

describe('hmi-pagination styles', () => {
    it('reads in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-pagination page="2" total="5"></hmi-pagination
            ></hmi-card>`,
        );
        const card = el.closest('hmi-card') as HTMLElement;
        const surface = card.shadowRoot?.querySelector(
            '[part~="panel"]',
        ) as HTMLElement;
        const probe = document.createElement('span');
        card.append(probe);
        const resolve = (token: string) => {
            probe.style.color = getComputedStyle(surface)
                .getPropertyValue(token)
                .trim();
            return getComputedStyle(probe).color;
        };
        expect(getComputedStyle(pageOf(el, 1) as HTMLElement).color).toBe(
            resolve('--on-panel-variant'),
        );
        expect(
            getComputedStyle(one(el, 'ellipsis') ?? one(el, 'prev')).color,
        ).toBe(resolve('--on-panel-variant'));
        const current = one(el, 'current');
        expect(getComputedStyle(current).backgroundColor).toBe(
            resolve('--on-panel-fill'),
        );
        expect(getComputedStyle(current).color).toBe(
            resolve('--on-panel-on-fill'),
        );
    });

    it('focuses with the shared outline ring, which forced colours keep', async () => {
        const el = await fixture(
            html`<hmi-pagination page="2" total="5"></hmi-pagination>`,
        );
        const rules = (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
            Array.from(s.cssRules),
        );
        expect(
            rules.some(
                (r) =>
                    r instanceof CSSStyleRule &&
                    r.selectorText.includes('focus') &&
                    r.style.outlineStyle === 'none' &&
                    r.selectorText !== ':focus',
            ),
        ).toBe(false);
        const page = pageOf(el, 3) as HTMLElement;
        page.focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(page).outlineStyle).toBe('solid');
    });

    it('marks the current page in system colours under forced colours', async () => {
        const el = await fixture(
            html`<hmi-pagination page="2" total="5"></hmi-pagination>`,
        );
        const forced = (el.shadowRoot?.adoptedStyleSheets ?? [])
            .flatMap((s) => Array.from(s.cssRules))
            .filter(
                (r): r is CSSMediaRule =>
                    r instanceof CSSMediaRule &&
                    r.conditionText.includes('forced-colors'),
            )
            .flatMap((r) => Array.from(r.cssRules) as CSSStyleRule[]);
        const current = forced.find((r) =>
            r.selectorText.includes('aria-current'),
        );
        expect(current?.style.backgroundColor).toBe('highlight');
        expect(current?.style.color).toBe('highlighttext');
    });

    it('mirrors the arrows in right to left', async () => {
        const el = await fixture(
            html`<div dir="rtl">
                <hmi-pagination page="2" total="5"></hmi-pagination>
            </div>`,
        );
        const svg = one(el, 'prev').querySelector('svg') as SVGElement;
        expect(getComputedStyle(svg).transform).toBe(
            'matrix(-1, 0, 0, 1, 0, 0)',
        );
        const ltr = await fixture(
            html`<hmi-pagination page="2" total="5"></hmi-pagination>`,
        );
        expect(
            getComputedStyle(
                one(ltr, 'prev').querySelector('svg') as SVGElement,
            ).transform,
        ).toBe('none');
    });

    it('draws the ellipsis in the pages’ font and colour', async () => {
        const el = await fixture(
            html`<div style="font: 30px serif">
                <hmi-pagination page="8" total="20"></hmi-pagination>
            </div>`,
        );
        const ellipsis = getComputedStyle(one(el, 'ellipsis'));
        const page = getComputedStyle(pageOf(el, 7) as HTMLElement);
        expect(ellipsis.fontSize).toBe(page.fontSize);
        expect(ellipsis.fontFamily).toBe(page.fontFamily);
        expect(ellipsis.color).toBe(page.color);
    });
});

describe('Pagination (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: number[] = [];
        const navs: PaginationNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(Pagination, {
                    page: 2,
                    total: 5,
                    onChange: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector('hmi-pagination') as HmiPagination;
        await el.updateComplete;
        expect(el.page).toBe(2);
        expect(el.total).toBe(5);
        one(el, 'next').click();
        expect(seen).toEqual([3]);
        await act(async () => {
            root.render(
                createElement(Pagination, {
                    page: 2,
                    total: 5,
                    href: '?p={page}',
                    onNav: (e) => {
                        e.preventDefault();
                        navs.push(e.detail);
                    },
                }),
            );
        });
        await el.updateComplete;
        const next = el.page + 1;
        click(one(el, 'next'));
        expect(navs).toEqual([{ value: next, href: `?p=${next}` }]);
        await act(async () => root.unmount());
    });
});
