import { css, nothing, type SVGTemplateResult, svg } from 'lit';

/** How a point is drawn: a circle, a square, a triangle, a diamond, a cross or a star. */
export type PointShape =
    | 'circle'
    | 'square'
    | 'triangle'
    | 'diamond'
    | 'cross'
    | 'star';

/** The shapes a chart hands its series in turn. */
export const POINT_SHAPES: readonly PointShape[] = [
    'circle',
    'square',
    'triangle',
    'diamond',
    'cross',
    'star',
];

/**
 * The shape the series at `index` takes in turn: the shapes step on by one
 * more each time the eight chart colours start again, so no two of the first
 * 48 series share both their colour and their shape.
 */
export function shapeAt(index: number): PointShape {
    const i = Math.max(0, Math.floor(index));
    return (
        POINT_SHAPES[(i + Math.floor(i / 8)) % POINT_SHAPES.length] ?? 'circle'
    );
}

const n = (v: number) => Number(v.toFixed(3));

/** The corners of a polygon centred on `cx`, `cy`: `[angle in degrees from up, radius]` each. */
const polygon = (
    cx: number,
    cy: number,
    corners: readonly (readonly [number, number])[],
): string =>
    `${corners
        .map(([deg, radius], i) => {
            const a = (deg * Math.PI) / 180;
            return `${i === 0 ? 'M' : 'L'}${n(cx + radius * Math.sin(a))},${n(cy - radius * Math.cos(a))}`;
        })
        .join('')}Z`;

/**
 * The outline of `shape` centred on `cx`, `cy`, with the area of a circle of
 * radius `r`, so no series' points look bigger than another's.
 */
export function shapePath(
    shape: PointShape,
    cx: number,
    cy: number,
    r: number,
): string {
    switch (shape) {
        case 'square': {
            const h = (r * Math.sqrt(Math.PI)) / 2;
            return `M${n(cx - h)},${n(cy - h)}H${n(cx + h)}V${n(cy + h)}H${n(cx - h)}Z`;
        }
        case 'diamond': {
            const d = r * Math.sqrt(Math.PI / 2);
            return polygon(cx, cy, [
                [0, d],
                [90, d],
                [180, d],
                [270, d],
            ]);
        }
        case 'triangle': {
            // An equilateral triangle, its centroid on the point.
            const R = r * Math.sqrt((4 * Math.PI) / (3 * Math.sqrt(3)));
            return polygon(cx, cy, [
                [0, R],
                [120, R],
                [240, R],
            ]);
        }
        case 'cross': {
            // A plus of five equal squares.
            const s = r * Math.sqrt(Math.PI / 5);
            const a = s / 2;
            const b = a + s;
            return `M${n(cx - a)},${n(cy - b)}H${n(cx + a)}V${n(cy - a)}H${n(cx + b)}V${n(cy + a)}H${n(cx + a)}V${n(cy + b)}H${n(cx - a)}V${n(cy + a)}H${n(cx - b)}V${n(cy - a)}H${n(cx - a)}Z`;
        }
        case 'star': {
            // Five points, the inner corners at d3's ratio.
            const k = Math.sin(Math.PI / 10) / Math.sin((7 * Math.PI) / 10);
            const R = r * Math.sqrt(Math.PI / (5 * k * Math.sin(Math.PI / 5)));
            return polygon(
                cx,
                cy,
                Array.from(
                    { length: 10 },
                    (_, i) => [i * 36, i % 2 === 0 ? R : R * k] as const,
                ),
            );
        }
        default:
            return `M${n(cx - r)},${n(cy)}a${n(r)},${n(r)} 0 1,0 ${n(2 * r)},0a${n(r)},${n(r)} 0 1,0 ${n(-2 * r)},0Z`;
    }
}

/**
 * A legend's or a tooltip's dot key in the shape of its points, the circle
 * included, so every key of a chart that draws shapes is the same size: the
 * shape in the key's colour, or its outline once the key is hollow. Nothing
 * without a shape, where the key's own rounded box draws the dot.
 */
export function renderShapeKey(
    shape: PointShape | undefined,
): SVGTemplateResult | typeof nothing {
    if (!shape) return nothing;
    return svg`<svg class="shape" viewBox="0 0 12 12" aria-hidden="true"><path d=${shapePath(shape, 6, 6, 4.2)} /></svg>`;
}

/**
 * The key of `.swatch[data-shape]`, beside a point drawn in that shape: its
 * box gives way to the shape, filled with the key's colour, or outlined in
 * it when the key is hollow.
 */
export const pointShapeKeyStyles = css`
    .swatch[data-shape] {
        background: transparent;
        border: 0;
        border-radius: 0;
    }

    .swatch .shape {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        fill: currentColor;
    }

    .swatch[data-inactive] .shape {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.5;
        stroke-linejoin: round;
    }

    @media (forced-colors: active) {
        .swatch[data-shape] {
            outline: none;
        }

        .swatch .shape {
            stroke: CanvasText;
            stroke-width: 1;
            paint-order: stroke;
        }
    }
`;
