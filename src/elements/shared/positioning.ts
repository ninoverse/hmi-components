import {
    isServer,
    type ReactiveController,
    type ReactiveControllerHost,
} from 'lit';

/** The side of the anchor a floating panel sits on. */
export type PlacementSide = 'top' | 'bottom' | 'left' | 'right';

/** How the panel lines up with the anchor along that side. */
export type PlacementAlign = 'start' | 'center' | 'end';

/** The box of an anchor and of its panel, and the viewport they are measured in, in px. */
export interface PlacementInput {
    anchor: Pick<
        DOMRect,
        'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'
    >;
    /** The panel's own size, at rest: no inset, height cap or transform. */
    panel: { width: number; height: number };
    viewport: { width: number; height: number };
    side: PlacementSide;
    align: PlacementAlign;
    /** The gap between the anchor and the panel. */
    offset: number;
    /** The anchor's direction: `start` and `end` follow it along a top or bottom side. @default 'ltr' */
    dir?: 'ltr' | 'rtl';
    /** The room kept between the panel and the viewport's edges. @default 8 */
    margin?: number;
}

/** Where a `position: fixed` panel goes, and what it may take. */
export interface Placement {
    /** The insets to write: two are `auto`. */
    top: string;
    right: string;
    bottom: string;
    left: string;
    /** The side it ended on: the one asked for, or the opposite one when that has more room. */
    side: PlacementSide;
    /** The most height the panel has room for on that side. */
    maxHeight: string;
    /** Where it grows from: the point of its edge nearest the anchor's middle. */
    origin: string;
    /** The anchor's middle along that edge, from the panel's left or top: where an arrow points from. */
    middle: string;
}

const px = (value: number) => `${Math.round(value * 100) / 100}px`;
const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(value, max));
const OPPOSITE: Record<PlacementSide, PlacementSide> = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left',
};

/**
 * Where a `position: fixed` panel goes to sit against an anchor, on the screen.
 * A panel in the top layer is positioned against the viewport. It goes on the
 * side asked for, or on the opposite side when it doesn't fit there and that
 * side has more room. A panel to the left or right that fits on neither side
 * goes below the anchor, centred on it, or above when it doesn't fit below
 * and there is more room there. Along that side it lines up as `align` says,
 * `start` and `end` following the text direction above or below the anchor, then slides
 * as far as it must to stay `margin` from the viewport's edges. It may take the
 * height its side has room for, so a tall panel scrolls inside rather than
 * leaving the screen. A panel above or to the left of its anchor is set by its
 * `bottom` or `right` inset, so it grows away from the anchor.
 */
export function placement({
    anchor,
    panel,
    viewport,
    side,
    align,
    offset,
    dir = 'ltr',
    margin = 8,
}: PlacementInput): Placement {
    const room: Record<PlacementSide, number> = {
        top: anchor.top - offset - margin,
        bottom: viewport.height - anchor.bottom - offset - margin,
        left: anchor.left - offset - margin,
        right: viewport.width - anchor.right - offset - margin,
    };
    const across = side === 'left' || side === 'right';
    const need = across ? panel.width : panel.height;
    const flipped = OPPOSITE[side];
    let placed =
        need > room[side] && room[flipped] > room[side] ? flipped : side;
    let lineUp = align;
    if (across && need > room[placed]) {
        placed =
            panel.height <= room.bottom || room.bottom >= room.top
                ? 'bottom'
                : 'top';
        lineUp = 'center';
    }
    const vertical = placed === 'top' || placed === 'bottom';
    const out: Placement = {
        top: 'auto',
        right: 'auto',
        bottom: 'auto',
        left: 'auto',
        side: placed,
        maxHeight: px(Math.max(0, viewport.height - margin * 2)),
        origin: '',
        middle: '',
    };
    // Along the side: where the panel's start (its left or top) goes, kept
    // inside the margins, and the anchor's middle measured from there.
    const along = (
        from: number,
        to: number,
        size: number,
        extent: number,
        edge: PlacementAlign,
    ) => {
        const at =
            edge === 'start'
                ? from
                : edge === 'end'
                  ? to - size
                  : (from + to - size) / 2;
        const start = clamp(
            at,
            margin,
            Math.max(margin, extent - margin - size),
        );
        return { start, middle: clamp((from + to) / 2 - start, 0, size) };
    };
    if (vertical) {
        const physical =
            dir === 'rtl' && lineUp !== 'center'
                ? lineUp === 'start'
                    ? 'end'
                    : 'start'
                : lineUp;
        const x = along(
            anchor.left,
            anchor.right,
            panel.width,
            viewport.width,
            physical,
        );
        out.left = px(x.start);
        if (placed === 'bottom') out.top = px(anchor.bottom + offset);
        else out.bottom = px(viewport.height - anchor.top + offset);
        out.maxHeight = px(Math.max(0, room[placed]));
        out.origin = `${px(x.middle)} ${placed === 'bottom' ? 'top' : 'bottom'}`;
        out.middle = px(x.middle);
    } else {
        const y = along(
            anchor.top,
            anchor.bottom,
            panel.height,
            viewport.height,
            lineUp,
        );
        out.top = px(y.start);
        if (placed === 'right') out.left = px(anchor.right + offset);
        else out.right = px(viewport.width - anchor.left + offset);
        out.origin = `${placed === 'right' ? 'left' : 'right'} ${px(y.middle)}`;
        out.middle = px(y.middle);
    }
    return out;
}

// The panel's border box in its own CSS pixels: computed sizes, which an entry
// animation's transform doesn't shrink and which aren't rounded, as offsetWidth is.
function restingSize(panel: HTMLElement): { width: number; height: number } {
    const style = getComputedStyle(panel);
    const extra = (...names: string[]) =>
        style.boxSizing === 'border-box'
            ? 0
            : names.reduce(
                  (sum, name) =>
                      sum +
                      (Number.parseFloat(style.getPropertyValue(name)) || 0),
                  0,
              );
    return {
        width:
            Number.parseFloat(style.width) +
            extra(
                'padding-left',
                'padding-right',
                'border-left-width',
                'border-right-width',
            ),
        height:
            Number.parseFloat(style.height) +
            extra(
                'padding-top',
                'padding-bottom',
                'border-top-width',
                'border-bottom-width',
            ),
    };
}

export interface PositionOptions {
    /** The element the panel is placed against. */
    anchor: () => Element | null | undefined;
    /** The floating panel: a `position: fixed` element, usually in the top layer. */
    panel: () => HTMLElement | null | undefined;
    /** The side of the anchor it sits on. @default 'bottom' */
    side?: () => PlacementSide;
    /** How it lines up along that side. @default 'start' */
    align?: () => PlacementAlign;
    /** The gap between the anchor and the panel, in px: a number, or a function for a base class whose subclasses differ. @default 0 */
    offset?: number | (() => number);
    /** Writes the anchor's width on the panel as `--_anchor-width`, for a `min-width`. @default false */
    matchWidth?: boolean;
    /**
     * Told when the anchor goes entirely out of view, clipped by a scroller or
     * off the screen (`true`), and when part of it is back (`false`). The
     * panel is still placed against it meanwhile: what to do with the panel is
     * the host's.
     */
    onAnchorHidden?: (hidden: boolean) => void;
}

/**
 * Keeps a floating panel against an anchor and on the screen: `start()` places
 * it, then again on every scroll (any scroller, captured), resize and size
 * change of the anchor or the panel, until `stop()`. The elements of the popover group call `start()` as
 * they open and `stop()` as they close, so nothing listens while a panel is
 * closed. It is rect maths on `position: fixed` insets; CSS anchor positioning
 * is in `TODO.md`. A panel in the top layer isn't clipped by the anchor's
 * scrollers, so with `onAnchorHidden` an `IntersectionObserver` tells the host
 * when the anchor is scrolled entirely out of view, and when it is back.
 *
 * Browser only: `start()` does nothing on the server.
 */
export class PositionController implements ReactiveController {
    readonly #options: PositionOptions;
    #abort: AbortController | undefined;
    #resize: ResizeObserver | undefined;
    #visible: IntersectionObserver | undefined;
    #hidden = false;
    #frame = 0;

    constructor(host: ReactiveControllerHost, options: PositionOptions) {
        this.#options = options;
        host.addController(this);
    }

    hostConnected(): void {}

    hostDisconnected(): void {
        this.stop();
    }

    /** Places the panel now, and keeps it placed. */
    start(): void {
        if (isServer) return;
        this.stop();
        this.update();
        this.#abort = new AbortController();
        const { signal } = this.#abort;
        const schedule = () => this.#schedule();
        window.addEventListener('scroll', schedule, {
            capture: true,
            passive: true,
            signal,
        });
        window.addEventListener('resize', schedule, { signal });
        this.#resize = new ResizeObserver(schedule);
        const anchor = this.#options.anchor();
        const panel = this.#options.panel();
        if (anchor) this.#resize.observe(anchor);
        if (panel) this.#resize.observe(panel);
        const onAnchorHidden = this.#options.onAnchorHidden;
        if (anchor && onAnchorHidden) {
            // The implicit root clips the anchor by every scroller it is in and
            // by the screen. Its first report is the anchor as it is now.
            this.#visible = new IntersectionObserver((entries) => {
                const hidden = !entries.at(-1)?.isIntersecting;
                if (hidden === this.#hidden) return;
                this.#hidden = hidden;
                onAnchorHidden(hidden);
            });
            this.#visible.observe(anchor);
        }
    }

    /** Stops following the anchor. */
    stop(): void {
        this.#abort?.abort();
        this.#abort = undefined;
        this.#resize?.disconnect();
        this.#resize = undefined;
        this.#visible?.disconnect();
        this.#visible = undefined;
        this.#hidden = false;
        if (this.#frame) cancelAnimationFrame(this.#frame);
        this.#frame = 0;
    }

    /**
     * Places the panel once. It writes the insets, `--_max-height` (the
     * height its side has room for), `--_origin` (where it grows from),
     * `--_anchor-middle` (the anchor's middle along the panel's edge, from its
     * left or top, where an arrow points from) and `data-side` (the side it
     * ended on), for the panel's styles to use. Sizes
     * are measured in the panel's own CSS pixels, so CSS `zoom` on an ancestor
     * moves nothing.
     */
    update(): void {
        if (isServer) return;
        const anchor = this.#options.anchor();
        const panel = this.#options.panel();
        if (!anchor || !panel) return;
        const zoom = panel.currentCSSZoom || 1;
        const box = anchor.getBoundingClientRect();
        const scaled = {
            left: box.left / zoom,
            top: box.top / zoom,
            right: box.right / zoom,
            bottom: box.bottom / zoom,
            width: box.width / zoom,
            height: box.height / zoom,
        };
        if (this.#options.matchWidth) {
            panel.style.setProperty('--_anchor-width', `${scaled.width}px`);
        }
        // Measured at rest, at the viewport's corner with no height cap, so a
        // panel near an edge isn't measured squeezed. Without the cap a panel
        // that scrolls inside loses its scroll position, which is put back.
        const scrollTop = panel.scrollTop;
        panel.style.setProperty('top', '0px');
        panel.style.setProperty('left', '0px');
        panel.style.setProperty('right', 'auto');
        panel.style.setProperty('bottom', 'auto');
        panel.style.removeProperty('--_max-height');
        const offset = this.#options.offset ?? 0;
        const place = placement({
            anchor: scaled,
            panel: restingSize(panel),
            viewport: {
                width: document.documentElement.clientWidth / zoom,
                height: document.documentElement.clientHeight / zoom,
            },
            side: this.#options.side?.() ?? 'bottom',
            align: this.#options.align?.() ?? 'start',
            offset: typeof offset === 'function' ? offset() : offset,
            dir: getComputedStyle(anchor).direction === 'rtl' ? 'rtl' : 'ltr',
        });
        for (const name of ['top', 'right', 'bottom', 'left'] as const) {
            panel.style.setProperty(name, place[name]);
        }
        panel.style.setProperty('--_max-height', place.maxHeight);
        if (scrollTop) panel.scrollTop = scrollTop;
        panel.style.setProperty('--_origin', place.origin);
        panel.style.setProperty('--_anchor-middle', place.middle);
        panel.dataset.side = place.side;
    }

    // Scroll, resize and size changes arrive in bursts: place once a frame.
    #schedule(): void {
        if (this.#frame) return;
        this.#frame = requestAnimationFrame(() => {
            this.#frame = 0;
            this.update();
        });
    }
}
