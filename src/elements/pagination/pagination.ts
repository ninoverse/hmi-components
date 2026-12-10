import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { applyTemplate } from '../shared/format.js';
import { handleNavClick, type NavDetail } from '../shared/nav.js';
import { styles } from './pagination.styles.js';

/** Detail of `hmi-change`. */
export interface PaginationChangeDetail {
    /** The chosen 1-based page, which `page` already holds. */
    value: number;
}

/** Detail of `hmi-nav`, fired by a link when the pager has an `href`. */
export interface PaginationNavDetail extends NavDetail {
    /** The 1-based page the link goes to. */
    value: number;
    /** The link's URL, from `href` with `{page}` filled in. */
    href: string;
}

type PageEntry = number | 'ellipsis-start' | 'ellipsis-end';

/** A whole number from `value`, at least `min`, or `fallback` when it isn't one. */
const whole = (value: number, min: number, fallback: number) =>
    Number.isFinite(value) ? Math.max(min, Math.trunc(value)) : fallback;

/**
 * The window: every page when they fit in `2 * siblings + 5` slots, else
 * always that many, the first and last pages, the current page with
 * `siblings` on each side, and an ellipsis for each gap. A gap is never one
 * page: the window runs on to the end instead, so its length never changes
 * and the arrows stay where they are.
 */
function buildPages(
    page: number,
    total: number,
    siblings: number,
): PageEntry[] {
    const slots = 2 * siblings + 5;
    const range = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => from + i);
    if (total <= slots) return range(1, total);
    if (page <= siblings + 3)
        return [...range(1, slots - 2), 'ellipsis-end', total];
    if (page >= total - siblings - 2)
        return [1, 'ellipsis-start', ...range(total - slots + 3, total)];
    return [
        1,
        'ellipsis-start',
        ...range(page - siblings, page + siblings),
        'ellipsis-end',
        total,
    ];
}

const chevron = (path: string) => html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d=${path} />
</svg>`;

/**
 * Page navigation: previous and next arrows round a window of page numbers,
 * with an ellipsis for each run of pages left out. The window keeps one
 * length as the page moves, so the arrows stay under the pointer. Nothing
 * renders below two pages.
 *
 * Without `href`, the pages are buttons and the element owns `page`: choosing
 * one sets it and fires the cancelable `hmi-change`. Cancel the event, or set
 * `page` back from the listener, to keep the page that was shown. Choosing the
 * current page fires nothing.
 *
 * With `href`, a URL template such as `?page={page}`, the pages and arrows are
 * links, Previous and Next with `rel="prev"` and `rel="next"`, and the page
 * sets `page`, as for any route. A plain click fires the cancelable `hmi-nav`;
 * cancel it to keep the browser from following the link, as a router does. A
 * modified click (ctrl, cmd, shift, alt or a middle click) fires nothing and
 * is the browser's, so "open in a new tab" works.
 *
 * `page` and `total` are read as whole numbers, the page kept between 1 and
 * `total`. At either end the arrow stays focusable, marked `aria-disabled`, so
 * the focus isn't lost when the last page is reached.
 *
 * Give each pager on a page its own `label`, such as "Pages of results, top",
 * so the landmarks can be told apart.
 *
 * @tag hmi-pagination
 * @csspart base - The `<nav>`.
 * @csspart page - A page, a button or a link. The current one is also `current`.
 * @csspart current - The current page.
 * @csspart prev - The previous-page arrow.
 * @csspart next - The next-page arrow.
 * @csspart ellipsis - A gap in the window.
 * @fires {CustomEvent<PaginationChangeDetail>} hmi-change - A page button was chosen, and `page` already holds it. Cancelable: `preventDefault()` puts the old page back. `detail` is `{ value }`, the 1-based page.
 * @fires {CustomEvent<PaginationNavDetail>} hmi-nav - With `href`, a link was clicked. Cancelable: `preventDefault()` keeps the browser from following it. `detail` is `{ value, href }`.
 *
 * @example
 * <hmi-pagination page="3" total="20" href="?page={page}"></hmi-pagination>
 *
 * const pager = document.querySelector('hmi-pagination');
 * pager.total = 20;
 * pager.addEventListener('hmi-change', (e) => loadPage(e.detail.value));
 */
@customElement('hmi-pagination')
export class HmiPagination extends LitElement {
    static override styles = [baseStyles, styles];

    /** The current page, from 1. @default 1 */
    @property({ type: Number }) accessor page = 1;

    /** The number of pages. Below 2, nothing renders. @default 0 */
    @property({ type: Number }) accessor total = 0;

    /** The pages shown on each side of the current one, when not every page fits. @default 1 */
    @property({ type: Number }) accessor siblings = 1;

    /** A URL template with `{page}`, such as `?page={page}`: with it the pages are links. @default undefined */
    @property() accessor href: string | undefined;

    /** The name of the navigation landmark. @default 'Pagination' */
    @property() accessor label = 'Pagination';

    /** The name of the previous-page arrow. @default 'Previous page' */
    @property({ attribute: 'prev-label' }) accessor prevLabel = 'Previous page';

    /** The name of the next-page arrow. @default 'Next page' */
    @property({ attribute: 'next-label' }) accessor nextLabel = 'Next page';

    /** The name of a page, with `{page}` for its number. @default 'Page {page}' */
    @property({ attribute: 'page-label' }) accessor pageLabel = 'Page {page}';

    readonly #internals = isServer ? undefined : this.attachInternals();

    get #total() {
        return whole(this.total, 0, 0);
    }

    get #page() {
        return Math.min(whole(this.page, 1, 1), Math.max(this.#total, 1));
    }

    override updated() {
        /* A browser without custom states keeps the empty host's box. */
        const states = this.#internals?.states as CustomStateSet | undefined;
        if (this.#total < 2) states?.add('empty');
        else states?.delete('empty');
    }

    // The page changes first, so a listener reads the new one; a listener that
    // cancels puts the old one back, unless it has set `page` itself.
    #go(value: number) {
        const current = this.#page;
        if (value < 1 || value > this.#total || value === current) return;
        const previous = this.page;
        this.page = value;
        const proceed = emit<PaginationChangeDetail>(
            this,
            'hmi-change',
            { value },
            { cancelable: true },
        );
        if (!proceed && this.page === value) this.page = previous;
    }

    #url(value: number) {
        return applyTemplate(this.href ?? '', { page: value });
    }

    #onLink(event: MouseEvent, value: number) {
        // An arrow at its end has no URL, so a click on it does nothing.
        if (value < 1 || value > this.#total) return;
        if (value === this.#page) {
            // The current page goes nowhere, unless the browser opens it in
            // a new tab or window.
            const modified =
                event.button !== 0 ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.altKey;
            if (!modified) event.preventDefault();
            return;
        }
        handleNavClick<PaginationNavDetail>(this, event, {
            value,
            href: this.#url(value),
        });
    }

    #arrow(kind: 'prev' | 'next', value: number, name: string, path: string) {
        const off = value < 1 || value > this.#total;
        if (this.href) {
            return html`<a
                part=${kind}
                class="item arrow"
                href=${off ? nothing : this.#url(value)}
                rel=${kind}
                role=${off ? 'link' : nothing}
                tabindex=${off ? '0' : nothing}
                aria-disabled=${off ? 'true' : nothing}
                aria-label=${name}
                @click=${(e: MouseEvent) => this.#onLink(e, value)}
                >${chevron(path)}</a
            >`;
        }
        return html`<button
            type="button"
            part=${kind}
            class="item arrow"
            aria-disabled=${off ? 'true' : nothing}
            aria-label=${name}
            @click=${() => this.#go(value)}
        >
            ${chevron(path)}
        </button>`;
    }

    #entry(entry: PageEntry, current: number) {
        if (typeof entry === 'string') {
            return html`<span part="ellipsis" class="ellipsis" aria-hidden="true"
                >…</span
            >`;
        }
        const on = entry === current;
        const name = applyTemplate(this.pageLabel, { page: entry });
        const part = on ? 'page current' : 'page';
        if (this.href) {
            return html`<a
                part=${part}
                class="item"
                href=${this.#url(entry)}
                aria-label=${name}
                aria-current=${on ? 'page' : nothing}
                @click=${(e: MouseEvent) => this.#onLink(e, entry)}
                >${entry}</a
            >`;
        }
        return html`<button
            type="button"
            part=${part}
            class="item"
            aria-label=${name}
            aria-current=${on ? 'page' : nothing}
            @click=${() => this.#go(entry)}
        >
            ${entry}
        </button>`;
    }

    override render() {
        const total = this.#total;
        if (total < 2) return nothing;
        const current = this.#page;
        const entries = buildPages(current, total, whole(this.siblings, 0, 1));
        // Keyed by page, so the focus stays on the page chosen as the window moves.
        return html`<nav part="base" class="base" aria-label=${this.label}>
            ${this.#arrow('prev', current - 1, this.prevLabel, 'M10 4l-4 4 4 4')}
            ${repeat(
                entries,
                (entry) => entry,
                (entry) => this.#entry(entry, current),
            )}
            ${this.#arrow('next', current + 1, this.nextLabel, 'M6 4l4 4-4 4')}
        </nav>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-pagination': HmiPagination;
    }
}
