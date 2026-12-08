import {
    html,
    isServer,
    LitElement,
    nothing,
    type PropertyValues,
    svg,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../carousel-item/carousel-item.js';
import type { HmiCarouselItem } from '../carousel-item/carousel-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { readSlots } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import { applyTemplate } from '../shared/format.js';
import { styles } from './carousel.styles.js';

/** Detail of `hmi-index-change`: the index of the slide now shown. */
export interface CarouselIndexChangeDetail {
    index: number;
}

/* An empty or non-numeric attribute is unset, not 0 as Lit's own Number
   converter would make it. */
const optionalNumber = {
    fromAttribute: (raw: string | null) => {
        if (raw === null || raw.trim() === '') return undefined;
        const n = Number(raw);
        return Number.isNaN(n) ? undefined : n;
    },
};

const isEditable = (target: EventTarget | undefined): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

const hasScrollEnd = (): boolean => 'onscrollend' in window;

const reducedMotion = (): boolean =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A row of slides shown one at a time: a group of `hmi-carousel-item`
 * children. The slides sit in a native scroller that snaps to each, so touch
 * swipes, a trackpad and right-to-left text work as the browser has them.
 *
 * Under the slides, one row of controls: the previous and next buttons, a dot
 * per slide, and, with `auto-play`, a button that stops and starts rotation.
 * The row comes first in the Tab order, before the slides, as the WAI-ARIA
 * carousel pattern asks. The left and right arrow keys move between slides
 * while focus is inside the carousel, and not in a field; in right-to-left
 * text, left is next.
 *
 * With `auto-play`, the slides advance every so many milliseconds. Rotation
 * pauses while the mouse is over the carousel, and stops when focus enters
 * it, or when the user presses the stop button: then only the start button
 * starts it again. Under `prefers-reduced-motion: reduce` it starts stopped.
 * While it rotates, the slides aren't announced; once it stops, a slide the
 * user brings in is read.
 *
 * `hmi-index-change` fires with `{ index }` whenever the user changes the
 * shown slide, by a button, a dot, a key, a swipe or rotation, and `index`
 * already holds it: cancel it, or set `index` back from the listener, to veto
 * the change, and a swipe scrolls back. Setting `index` from code fires
 * nothing.
 *
 * The scroller stays out of the Tab order while the buttons or the dots are
 * drawn. With `hide-arrows` and `hide-dots` it is a tab stop, so the arrow
 * keys still reach every slide.
 *
 * Label the carousel with `label`: it is then a region landmark, and without
 * a label a group. Only `hmi-carousel-item` children are slides; any other
 * child is not drawn.
 *
 * @tag hmi-carousel
 * @slot - The slides: `hmi-carousel-item` elements.
 * @fires {CustomEvent<CarouselIndexChangeDetail>} hmi-index-change - The user changed the shown slide, and `index` already holds it. Cancelable: `preventDefault()` puts the old slide back.
 * @csspart base - The carousel: its controls and its slides.
 * @csspart controls - The row of controls under the slides.
 * @csspart viewport - The scroller that holds the slides.
 * @csspart rotation - The button that stops and starts rotation.
 * @csspart arrow - A previous or next button.
 * @csspart prev - The previous button.
 * @csspart next - The next button.
 * @csspart dots - The group of dots.
 * @csspart dot - One dot: a button showing its slide.
 *
 * @example
 * <hmi-carousel label="Highlights" auto-play="5000">
 *   <hmi-carousel-item><img src="a.jpg" alt="Line 1 at dawn"></hmi-carousel-item>
 *   <hmi-carousel-item><img src="b.jpg" alt="The control room"></hmi-carousel-item>
 * </hmi-carousel>
 */
@customElement('hmi-carousel')
export class HmiCarousel extends LitElement {
    static override styles = [baseStyles, styles];

    /** Index of the shown slide, from 0; kept within the slides. @default 0 */
    @property({ type: Number }) accessor index = 0;

    /** Stop at the first and last slide instead of wrapping around. @default false */
    @property({ type: Boolean, attribute: 'no-loop' }) accessor noLoop = false;

    /** Rotation interval in milliseconds; no rotation when unset. @default undefined */
    @property({ attribute: 'auto-play', converter: optionalNumber })
    accessor autoPlay: number | undefined;

    /** Hide the previous and next buttons. @default false */
    @property({ type: Boolean, attribute: 'hide-arrows' }) accessor hideArrows =
        false;

    /** Hide the dots. @default false */
    @property({ type: Boolean, attribute: 'hide-dots' }) accessor hideDots =
        false;

    /** Accessible name of the carousel, which makes it a region landmark; it shouldn't say "carousel". @default undefined */
    @property() accessor label: string | undefined;

    /** Accessible name of the previous button. @default 'Previous slide' */
    @property({ attribute: 'prev-label' }) accessor prevLabel =
        'Previous slide';

    /** Accessible name of the next button. @default 'Next slide' */
    @property({ attribute: 'next-label' }) accessor nextLabel = 'Next slide';

    /** Accessible name of the group of dots. @default 'Choose a slide' */
    @property({ attribute: 'picker-label' }) accessor pickerLabel =
        'Choose a slide';

    /** Name of a dot whose slide has no `label`; `{n}` is the slide's number. @default 'Slide {n}' */
    @property({ attribute: 'dot-label' }) accessor dotLabel = 'Slide {n}';

    /** Name of a slide without a `label`; `{n}` is its number and `{count}` how many there are. @default '{n} of {count}' */
    @property({ attribute: 'slide-label' }) accessor slideLabel =
        '{n} of {count}';

    /** Accessible name of the rotation button while the slides rotate. @default 'Stop slide rotation' */
    @property({ attribute: 'stop-label' }) accessor stopLabel =
        'Stop slide rotation';

    /** Accessible name of the rotation button once rotation is stopped. @default 'Start slide rotation' */
    @property({ attribute: 'start-label' }) accessor startLabel =
        'Start slide rotation';

    @state() private accessor slides: HmiCarouselItem[] = [];

    /* Rotation was stopped: by the user, by focus entering, or by reduced
       motion. Only the start button undoes it. */
    @state() private accessor stopped = false;

    @query('.viewport') private accessor viewport!: HTMLElement | null;

    #hovered = false;
    #timer: number | undefined;
    #timerKey = '';
    #pressingRotation = false;
    #jumpNext = true;
    #scrollIdle: number | undefined;
    /* The user has touched, pressed or wheeled the scroller since the
       carousel last scrolled it: only a scroll of theirs changes the slide.
       Any other, such as the carousel's own or the browser's after a resize,
       is put back on the slide at index, and fires nothing. */
    #byUser = false;

    get #count(): number {
        return this.slides.length;
    }

    get #current(): number {
        return Math.max(0, Math.min(this.index, this.#count - 1));
    }

    get #rotating(): boolean {
        return !!this.autoPlay && this.#count > 1 && !this.stopped;
    }

    /* A scroller that loses its width, as in a closed panel or a hidden tab,
       forgets its place: once it has a width again, it goes back to the
       slide at index. */
    #resize: ResizeObserver | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        if (reducedMotion()) this.stopped = true;
        this.#resize = new ResizeObserver(() => this.#scrollToCurrent(true));
        this.#resize.observe(this);
        this.#syncTimer();
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#resize?.disconnect();
        this.#resize = undefined;
        this.#syncTimer();
    }

    /* The slide the page or the user asked for. `index` is that, clamped to
       the slides there are, so slides that arrive one at a time, as the
       parser adds them, don't lose it. */
    #wanted = 0;

    protected override willUpdate(changed: PropertyValues<this>): void {
        const changes = changed as PropertyValues;
        if (changes.has('index')) {
            this.#wanted = Number.isFinite(this.index)
                ? Math.trunc(this.index)
                : 0;
        }
        const count = this.#count;
        if (count > 0 && (changes.has('index') || changes.has('slides'))) {
            this.index = Math.max(0, Math.min(this.#wanted, count - 1));
        }
    }

    #goTo(next: number): void {
        const count = this.#count;
        if (count === 0) return;
        const target = this.noLoop
            ? Math.max(0, Math.min(next, count - 1))
            : (next + count) % count;
        const previous = this.#current;
        if (target === previous) return;
        this.index = target;
        const proceed = emit<CarouselIndexChangeDetail>(
            this,
            'hmi-index-change',
            { index: target },
            { cancelable: true },
        );
        // A listener that cancels puts the old slide back, unless it has set
        // `index` itself.
        if (!proceed && this.index === target) this.index = previous;
    }

    /* The interval restarts only when what it depends on changes, so a page
       that updates the carousel often doesn't hold rotation back. */
    #syncTimer(): void {
        const run =
            !isServer && this.isConnected && this.#rotating && !this.#hovered;
        const key = run ? String(this.autoPlay) : '';
        if (key === this.#timerKey) return;
        this.#timerKey = key;
        window.clearInterval(this.#timer);
        this.#timer = undefined;
        if (!run) return;
        this.#timer = window.setInterval(
            () => this.#goTo(this.#current + 1),
            this.autoPlay,
        );
    }

    #hover(hovered: boolean, event: PointerEvent): void {
        if (event.pointerType !== 'mouse') return;
        this.#hovered = hovered;
        this.#syncTimer();
    }

    /* Focus entering stops rotation for good, except where a pointer presses
       the rotation button, whose click decides. */
    #onFocusIn(event: FocusEvent): void {
        const target = event.composedPath()[0] as Element | undefined;
        const onRotation = target?.getAttribute?.('part') === 'rotation';
        if (onRotation && this.#pressingRotation) return;
        if (this.#rotating) this.stopped = true;
    }

    #toggleRotation(): void {
        this.#pressingRotation = false;
        this.stopped = !this.stopped;
    }

    #onSlot(event: Event): void {
        const slot = event.target as HTMLSlotElement;
        this.slides = slot
            .assignedElements({ flatten: true })
            .filter(
                (el): el is HmiCarouselItem =>
                    el.localName === 'hmi-carousel-item',
            );
        this.#jumpNext = true;
    }

    #onKeydown(event: KeyboardEvent): void {
        if (isEditable(event.composedPath()[0])) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const forward =
            (event.key === 'ArrowRight') !==
            (getComputedStyle(this).direction === 'rtl');
        this.#goTo(this.#current + (forward ? 1 : -1));
    }

    /* The slide whose middle is nearest the scroller's: where a swipe, a
       trackpad or the scroller's own keys came to rest. */
    #nearest(): number {
        const viewport = this.viewport;
        if (!viewport) return -1;
        const box = viewport.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        let best = -1;
        let distance = Number.POSITIVE_INFINITY;
        this.slides.forEach((slide, i) => {
            const r = slide.getBoundingClientRect();
            const d = Math.abs(r.left + r.width / 2 - middle);
            if (d < distance) {
                distance = d;
                best = i;
            }
        });
        return best;
    }

    #onScrollEnd = (): void => {
        window.clearTimeout(this.#scrollIdle);
        const nearest = this.#nearest();
        if (nearest === -1) return;
        const byUser = this.#byUser;
        this.#byUser = false;
        if (byUser && nearest !== this.#current) this.#goTo(nearest);
        // A listener vetoed the swipe, a scroll stopped between slides, or
        // the scroll wasn't the user's.
        if (this.#nearest() !== this.#current) this.#scrollToCurrent(!byUser);
    };

    /* The user takes over the scroller. Passive, so a swipe never waits on it. */
    #onUserScroll = {
        handleEvent: (): void => {
            this.#byUser = true;
        },
        passive: true,
    };

    /* Without scrollend, the scroll counts as ended once it has been still
       for a moment. */
    #onScroll = (): void => {
        if (hasScrollEnd()) return;
        window.clearTimeout(this.#scrollIdle);
        this.#scrollIdle = window.setTimeout(this.#onScrollEnd, 150);
    };

    #scrollToCurrent(jump: boolean): void {
        const viewport = this.viewport;
        const slide = this.slides[this.#current];
        if (!viewport || !slide) return;
        const left =
            viewport.scrollLeft +
            slide.getBoundingClientRect().left -
            viewport.getBoundingClientRect().left;
        if (Math.abs(left - viewport.scrollLeft) < 1) return;
        const instant = jump || reducedMotion();
        this.#byUser = false;
        viewport.scrollTo({ left, behavior: instant ? 'instant' : 'smooth' });
    }

    /* A hydrated root fires no slotchange for the slots the server filled. */
    protected override firstUpdated(): void {
        readSlots(this.renderRoot);
    }

    protected override updated(changed: PropertyValues<this>): void {
        const changes = changed as PropertyValues;
        if (
            changes.has('slides') ||
            changes.has('index') ||
            changes.has('slideLabel')
        ) {
            const count = this.#count;
            const current = this.#current;
            this.slides.forEach((slide, i) => {
                slide.current = i === current;
                slide.place = { n: i + 1, count, template: this.slideLabel };
            });
            const jump = this.#jumpNext;
            this.#jumpNext = false;
            this.#scrollToCurrent(jump);
        }
        this.#syncTimer();
    }

    #arrow(direction: 'prev' | 'next') {
        const prev = direction === 'prev';
        const atEnd =
            this.noLoop && this.#current === (prev ? 0 : this.#count - 1);
        return html`<button
            part=${`arrow ${direction}`}
            class=${`arrow ${direction}`}
            type="button"
            ?disabled=${atEnd}
            aria-label=${prev ? this.prevLabel : this.nextLabel}
            @click=${() => this.#goTo(this.#current + (prev ? -1 : 1))}
        >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d=${prev ? 'M10 4l-4 4 4 4' : 'M6 4l4 4-4 4'} />
            </svg>
        </button>`;
    }

    #rotation() {
        const rotating = this.#rotating;
        return html`<button
            part="rotation"
            class="rotation"
            type="button"
            aria-label=${rotating ? this.stopLabel : this.startLabel}
            @pointerdown=${() => {
                this.#pressingRotation = true;
            }}
            @click=${this.#toggleRotation}
        >
            <svg viewBox="0 0 16 16" aria-hidden="true">
                ${
                    rotating
                        ? svg`<path fill="currentColor" d="M4 3h3v10H4zM9 3h3v10H9z" />`
                        : svg`<path fill="currentColor" d="M5 3l8 5-8 5z" />`
                }
            </svg>
        </button>`;
    }

    #dots() {
        const current = this.#current;
        return html`<div
            part="dots"
            class="dots"
            role="group"
            aria-label=${this.pickerLabel}
        >
            ${this.slides.map(
                (slide, i) => html`<button
                    part="dot"
                    class="dot"
                    type="button"
                    aria-current=${i === current ? 'true' : 'false'}
                    aria-label=${slide.label || applyTemplate(this.dotLabel, { n: i + 1 })}
                    @click=${() => this.#goTo(i)}
                ></button>`,
            )}
        </div>`;
    }

    override render() {
        const many = this.#count > 1;
        const autoplay = many && !!this.autoPlay;
        const arrows = many && !this.hideArrows;
        const dots = many && !this.hideDots;
        return html`<div
            part="base"
            class="base"
            role=${this.label ? 'region' : 'group'}
            aria-roledescription="carousel"
            aria-label=${this.label || nothing}
            @keydown=${this.#onKeydown}
            @focusin=${this.#onFocusIn}
            @pointerenter=${(e: PointerEvent) => this.#hover(true, e)}
            @pointerleave=${(e: PointerEvent) => this.#hover(false, e)}
        >
            ${
                autoplay || arrows || dots
                    ? html`<div part="controls" class="controls">
                          ${autoplay ? this.#rotation() : nothing}
                          ${arrows ? this.#arrow('prev') : nothing}
                          ${dots ? this.#dots() : nothing}
                          ${arrows ? this.#arrow('next') : nothing}
                      </div>`
                    : nothing
            }
            <div
                part="viewport"
                class="viewport"
                tabindex=${many && !arrows && !dots ? '0' : '-1'}
                aria-live=${this.#rotating ? 'off' : 'polite'}
                aria-atomic="false"
                @scroll=${this.#onScroll}
                @scrollend=${this.#onScrollEnd}
                @pointerdown=${this.#onUserScroll}
                @touchstart=${this.#onUserScroll}
                @wheel=${this.#onUserScroll}
                @keydown=${this.#onUserScroll}
            >
                <slot @slotchange=${this.#onSlot}></slot>
            </div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-carousel': HmiCarousel;
    }
}
