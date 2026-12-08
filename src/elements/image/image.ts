import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { shimmerStyles } from '../shared/shimmer.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './image.styles.js';

export type ImageFit = 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
export type ImageRadius = 'none' | 'small' | 'medium' | 'large' | 'full';
export type ImageFetchPriority = 'high' | 'low' | 'auto';

/** One `<source>` of the built-in `<picture>`: a format or an art-directed crop. */
export interface ImageSource {
    /** The candidates, as `srcset` writes them. */
    srcset: string;
    /** A MIME type, such as `image/avif`, that a browser without it skips. */
    type?: string;
    /** A media query, such as `(max-width: 600px)`, for art direction. */
    media?: string;
    /** `sizes` for this source's candidates. */
    sizes?: string;
}

/** Detail of `hmi-load`: the source of the image that loaded. */
export interface ImageLoadDetail {
    src: string;
}

/** Detail of `hmi-error`: the source of the image that failed. */
export interface ImageErrorDetail {
    src: string;
}

type Status = 'loading' | 'loaded' | 'error' | 'empty';

/** A length: a number, or a bare numeric string, is pixels; anything else is a CSS length. */
const toLength = (value: number | string | undefined): string | undefined => {
    if (value === undefined || value === '') return undefined;
    return typeof value === 'number' || /^\d+(\.\d+)?$/.test(value)
        ? `${value}px`
        : value;
};

const POSITIVE = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*$/;
const FRACTION = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*[/:]\s*(\d+(?:\.\d+)?|\.\d+)\s*$/;

/** A ratio as CSS `aspect-ratio` writes it: `1.5`, `16/9`, `16 / 9` or `16:9`;
    anything else, or a zero side, is none. */
const toRatio = (value: number | string | undefined): string | undefined => {
    if (typeof value === 'number') {
        return Number.isFinite(value) && value > 0 ? String(value) : undefined;
    }
    if (!value) return undefined;
    const single = POSITIVE.exec(value);
    if (single) return Number(single[1]) > 0 ? single[1] : undefined;
    const pair = FRACTION.exec(value);
    if (!pair || Number(pair[1]) <= 0 || Number(pair[2]) <= 0) return undefined;
    return `${pair[1]} / ${pair[2]}`;
};

/**
 * Image with loading and error states, aspect-ratio reservation, `object-fit`
 * and `object-position`, radius presets, a placeholder while it loads, and a
 * fallback when the source fails. It lazy-loads by default.
 *
 * **Alternative text.** Give every image that means something an `alt`. Set
 * `alt=""` for an image that only decorates. Left out, the built-in `<img>`
 * has no `alt`, as a native one would, so checkers flag it and screen readers
 * fall back to the file name, and the console warns once.
 *
 * **A failed image keeps its alt.** The default fallback draws a broken-image
 * icon with the alt text under it, when the box is at least 120px wide, and is
 * read as an image named by the alt. A slotted fallback is read as written,
 * after the alt as text only screen readers read. With no `src`, `srcset` or
 * `sources` and nothing slotted, the fallback shows, without `hmi-error`.
 *
 * **The box.** `ratio` (a number, or `16/9`, `16 / 9`, `16:9`), `width` and
 * `height` size the shell. Until the image loads, a shell with neither `ratio`
 * nor `height` reserves a 16:9 box at its width, so the placeholder and the
 * fallback show; once it loads, the image's own shape takes over. Give a
 * `ratio` to keep the page from moving when the image arrives. The surface and
 * the placeholder paint only until the image loads, so a transparent image
 * shows what is behind it. A `url(...)` placeholder, such as a small blurred
 * preview, covers the box.
 *
 * **Formats and art direction.** `sources` renders the built-in image inside a
 * `<picture>`, one `<source>` per entry, so a browser takes the first format
 * or media query it supports and falls back to `src`. `fit`, `position`, the
 * placeholder and the fallback apply as to a plain image.
 *
 * `hmi-load` and `hmi-error` fire with `{ src }` when the image loads or fails.
 * A new `src`, `srcset` or `sources` starts loading again.
 *
 * To render the image yourself, for example with an image-optimization library,
 * put your own `<img>`, `<picture>` or similar in the default slot. The shell
 * still reserves the space, rounds the corners and shows the placeholder, and it
 * hears the image's `load` and `error` events to clear the placeholder or show
 * the fallback. `fit` and `position` reach a slotted `<img>` as defaults: its own
 * inline styles win. An image inside a slotted wrapper is yours to size:
 * `hmi-image picture img { display: block; width: 100%; height: 100%;
 * object-fit: cover; }`. With Next.js, slot `<NextImage fill … />`, or pass the
 * props of `getImageProps()` (`src`, `srcset`, `sizes`) to this element.
 *
 * The shimmer is the skeleton's: it sweeps from the inline start, stops under
 * `prefers-reduced-motion: reduce`, and takes the track colour in an ink card.
 * `position` takes CSS `object-position`, whose keywords are physical: `left`
 * stays left in right-to-left text.
 *
 * @tag hmi-image
 * @slot - Your own image element, instead of the built-in `<img>`.
 * @slot fallback - Content shown if the image fails to load; a broken-image icon and the alt text by default.
 * @fires {CustomEvent<ImageLoadDetail>} hmi-load - The image loaded.
 * @fires {CustomEvent<ImageErrorDetail>} hmi-error - The image failed to load.
 * @csspart base - The shell: the sized, rounded box.
 * @csspart media - The image area.
 * @csspart loader - The shimmer shown while loading.
 * @csspart fallback - The fallback shown on error.
 * @csspart caption - The alt text under the default fallback's icon.
 * @cssprop --skeleton-bg - The shimmer's surface, as `hmi-skeleton` reads it.
 * @cssprop --skeleton-highlight - The shimmer's sweeping highlight, as `hmi-skeleton` reads it.
 *
 * @example
 * <hmi-image src="/cover.jpg" alt="Cover" ratio="16/9" radius="large"></hmi-image>
 */
@customElement('hmi-image')
export class HmiImage extends LitElement {
    static override styles = [
        baseStyles,
        shimmerStyles,
        visuallyHiddenStyles,
        styles,
    ];

    /** Image source URL. @default '' */
    @property() accessor src = '';

    /**
     * Alternative text. `''` marks the image decorative; left out, the image
     * has none, and the console warns. @default undefined
     */
    @property() accessor alt: string | undefined;

    /**
     * Aspect ratio of the box: a number, such as `1.5`, or `16/9`, `16 / 9` or
     * `16:9`. @default undefined
     */
    @property() accessor ratio: number | string | undefined;

    /** How the image fills its box: the `object-fit` of the built-in `<img>`. @default 'cover' */
    @property() accessor fit: ImageFit = 'cover';

    /** The `object-position` of the image, such as `top`. @default undefined */
    @property() accessor position: string | undefined;

    /** Corner radius preset. @default 'medium' */
    @property({ reflect: true }) accessor radius: ImageRadius = 'medium';

    /**
     * What shows behind the image while it loads: `'shimmer'` animates, `'none'`
     * shows nothing, and any other value is the shell's CSS `background`, such
     * as a colour or a `url(...)`, which covers the box. @default 'shimmer'
     */
    @property() accessor placeholder = 'shimmer';

    /** Width: a number or numeric string is pixels; any CSS length is accepted. @default undefined */
    @property() accessor width: number | string | undefined;

    /** Height: a number or numeric string is pixels; any CSS length is accepted. @default undefined */
    @property() accessor height: number | string | undefined;

    /** Native loading hint of the built-in `<img>`. @default 'lazy' */
    @property() accessor loading: 'lazy' | 'eager' = 'lazy';

    /** `srcset` of the built-in `<img>`. @default undefined */
    @property() accessor srcset: string | undefined;

    /** `sizes` of the built-in `<img>`. @default undefined */
    @property() accessor sizes: string | undefined;

    /**
     * Sources of a `<picture>` around the built-in image, in order: the
     * browser takes the first whose `type` and `media` it supports, and `src`
     * otherwise. @default []
     */
    @property({ attribute: false }) accessor sources: readonly ImageSource[] =
        [];

    /** `crossorigin` of the built-in `<img>`. @default undefined */
    @property({ attribute: 'crossorigin' }) accessor crossOrigin:
        | 'anonymous'
        | 'use-credentials'
        | undefined;

    /** `referrerpolicy` of the built-in `<img>`. @default undefined */
    @property({ attribute: 'referrerpolicy' }) accessor referrerPolicy:
        | string
        | undefined;

    /**
     * `fetchpriority` of the built-in `<img>`: `high` for the page's main
     * image, with `loading="eager"`. @default undefined
     */
    @property({ attribute: 'fetchpriority' }) accessor fetchPriority:
        | ImageFetchPriority
        | undefined;

    @state() private accessor status: Status = 'loading';

    /** The alt of a slotted image that failed, which the fallback keeps. */
    @state() private accessor slottedAlt = '';

    @query('.media') private accessor media!: HTMLElement | null;

    #warned = false;

    /** Whether the page slotted its own fallback, read before each render. */
    #customFallback = false;

    override willUpdate(changed: PropertyValues<this>): void {
        this.#customFallback =
            !isServer &&
            this.querySelector(':scope > [slot="fallback"]') !== null;
        // A new source starts over: a failed or loaded image says nothing of it.
        if (
            this.hasUpdated &&
            (changed.has('src') ||
                changed.has('srcset') ||
                changed.has('sources'))
        ) {
            this.status = 'loading';
        }
        super.willUpdate(changed);
    }

    #hasSource(): boolean {
        return Boolean(this.src || this.srcset || this.sources.length);
    }

    #hasSlotted(): boolean {
        const slot = this.media?.querySelector('slot');
        // Without `flatten`, so that the built-in image is not counted as assigned.
        return (slot?.assignedElements().length ?? 0) > 0;
    }

    /** The image element in the media area: the built-in one, or the slotted one. */
    #image(): HTMLImageElement | null {
        const slot = this.media?.querySelector('slot');
        const assigned = slot?.assignedElements({ flatten: true }) ?? [];
        for (const element of assigned) {
            const img =
                element instanceof HTMLImageElement
                    ? element
                    : element.querySelector('img');
            if (img) return img;
        }
        return this.media?.querySelector('img') ?? null;
    }

    /* Nothing to load shows the fallback. An image that finished before this
       element was ready (a cache hit, server markup loaded before hydration)
       fires no event we can hear. */
    #resolve(): void {
        const slotted = this.#hasSlotted();
        if (!slotted && !this.#hasSource()) {
            this.status = 'empty';
            return;
        }
        if (this.status === 'empty') this.status = 'loading';
        if (this.status !== 'loading') return;
        const img = this.#image();
        if (!img?.complete || !(img.currentSrc || img.getAttribute('src'))) {
            return;
        }
        this.#settle(img.naturalWidth > 0 ? 'loaded' : 'error', img);
    }

    #settle(status: 'loaded' | 'error', img: HTMLImageElement | null): void {
        // The completed-image check and the image's own event can both report.
        if (this.status === status) return;
        this.status = status;
        this.slottedAlt =
            img && this.contains(img) ? img.getAttribute('alt') || '' : '';
        const detail = { src: img?.currentSrc || this.src };
        if (status === 'loaded')
            emit<ImageLoadDetail>(this, 'hmi-load', detail);
        else emit<ImageErrorDetail>(this, 'hmi-error', detail);
    }

    /* `load` and `error` do not bubble: a capture listener on the media area hears
       them from the built-in image and from a slotted one alike. */
    #onMedia = {
        capture: true,
        handleEvent: (event: Event) => {
            if (!(event.target instanceof HTMLImageElement)) return;
            // The built-in image stays in the tree, unrendered, behind a slotted one.
            if (this.#hasSlotted() && !this.contains(event.target)) return;
            this.#settle(
                event.type === 'load' ? 'loaded' : 'error',
                event.target,
            );
        },
    };

    protected override updated(): void {
        this.#resolve();
        this.#warn();
    }

    /* Once, for an image that means something but says nothing. */
    #warn(): void {
        if (this.#warned || isServer || this.alt !== undefined) return;
        if (this.#hasSlotted() || !this.#hasSource()) return;
        this.#warned = true;
        console.warn(
            `hmi-image: the image at ${this.src || this.srcset || this.sources[0]?.srcset} has no alt. Describe it, or set alt="" if it only decorates.`,
        );
    }

    #renderImage() {
        if (!this.#hasSource()) return nothing;
        const img = html`<img
            class="img"
            src=${ifDefined(this.src || undefined)}
            alt=${ifDefined(this.alt)}
            srcset=${ifDefined(this.srcset)}
            sizes=${ifDefined(this.sizes)}
            crossorigin=${ifDefined(this.crossOrigin)}
            referrerpolicy=${ifDefined(this.referrerPolicy)}
            fetchpriority=${ifDefined(this.fetchPriority)}
            loading=${this.loading}
            decoding="async"
        />`;
        if (!this.sources.length) return img;
        return html`<picture class="picture"
            >${this.sources.map(
                (source) =>
                    html`<source
                        srcset=${source.srcset}
                        type=${ifDefined(source.type)}
                        media=${ifDefined(source.media)}
                        sizes=${ifDefined(source.sizes)}
                    />`,
            )}${img}</picture
        >`;
    }

    #renderFallback() {
        if (this.status !== 'error' && this.status !== 'empty') return nothing;
        const name = (this.slottedAlt || this.alt || '').trim();
        if (this.#customFallback) {
            return html`<span part="fallback" class="fallback"
                >${
                    name
                        ? html`<span class="visually-hidden">${name}</span>`
                        : nothing
                }<slot
                    name="fallback"
                    @slotchange=${() => this.requestUpdate()}
                ></slot
            ></span>`;
        }
        return html`<span
            part="fallback"
            class="fallback"
            role=${ifDefined(name ? 'img' : undefined)}
            aria-label=${ifDefined(name || undefined)}
            ><slot name="fallback" @slotchange=${() => this.requestUpdate()}
                ><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 5h18v14H3z" />
                    <path d="M3 15l5-5 4 4 3-3 6 6" />
                    <circle cx="8.5" cy="9" r="1.5" />
                </svg>${
                    name
                        ? html`<span
                              part="caption"
                              class="caption"
                              aria-hidden="true"
                              >${name}</span
                          >`
                        : nothing
                }</slot
            ></span
        >`;
    }

    override render() {
        const loaded = this.status === 'loaded';
        const custom =
            this.placeholder !== 'shimmer' && this.placeholder !== 'none';
        const ratio = toRatio(this.ratio);
        const height = toLength(this.height);
        const style = {
            width: toLength(this.width),
            height,
            // Until it loads, an unsized shell keeps a box for the placeholder and fallback.
            'aspect-ratio':
                ratio ??
                (!loaded && height === undefined ? '16 / 9' : undefined),
            background: custom && !loaded ? this.placeholder : undefined,
            'background-size': custom && !loaded ? 'cover' : undefined,
            'background-position': custom && !loaded ? 'center' : undefined,
            'background-repeat': custom && !loaded ? 'no-repeat' : undefined,
            '--_fit': this.fit,
            '--_position': this.position,
        };
        return html`<div
            part="base"
            class=${`base radius-${this.radius}`}
            data-status=${this.status}
            style=${styleMap(style)}
        >
            ${
                this.status === 'loading' && this.placeholder === 'shimmer'
                    ? html`<span part="loader" class="loader shimmer" aria-hidden="true"></span>`
                    : nothing
            }
            <div
                part="media"
                class="media"
                ?hidden=${this.status === 'error' || this.status === 'empty'}
                @load=${this.#onMedia}
                @error=${this.#onMedia}
            >
                <slot @slotchange=${() => this.#resolve()}
                    >${this.#renderImage()}</slot
                >
            </div>
            ${this.#renderFallback()}
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-image': HmiImage;
    }
}
