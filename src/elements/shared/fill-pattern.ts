import { css, type SVGTemplateResult, svg } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { styleMap } from 'lit/directives/style-map.js';

/** How a mark is filled: plain, or with a fine texture of stripes, dots or a cross-hatch over its colour. */
export type FillPattern = 'solid' | 'stripes' | 'dots' | 'cross';

/** The textures a chart hands its series in turn. */
export const FILL_PATTERNS: readonly FillPattern[] = [
    'solid',
    'stripes',
    'dots',
    'cross',
];

/**
 * The texture the series at `index` takes in turn: the textures step on by
 * one more each time the eight chart colours start again, so no two of the
 * first 32 series share both their colour and their texture.
 */
export function patternAt(index: number): FillPattern {
    const i = Math.max(0, Math.floor(index));
    return (
        FILL_PATTERNS[(i + Math.floor(i / 8)) % FILL_PATTERNS.length] ?? 'solid'
    );
}

/** The texture's ink: the mark's colour, darkened, so it shows on a light colour and a dark one alike. */
const ink = (color: string) => `color-mix(in oklab, ${color} 55%, black)`;

/**
 * An SVG `<pattern>` with the `id`, for a mark's `fill: url(#id)`: `color`
 * under the texture. The tiles are in the drawing's own units, so the texture
 * runs on across neighbouring marks. `undefined` for `solid`, which needs none.
 */
export function renderFillPattern(
    id: string,
    pattern: FillPattern,
    color: string,
): SVGTemplateResult | undefined {
    if (pattern === 'solid') return undefined;
    const ground = svg`<rect width="6" height="6" style=${styleMap({ fill: color })} />`;
    const stroke = styleMap({ stroke: ink(color) });
    const texture =
        pattern === 'dots'
            ? svg`<circle cx="3" cy="3" r="1.25" style=${styleMap({ fill: ink(color) })} />`
            : svg`<path d=${pattern === 'cross' ? 'M0,3 H6 M3,0 V6' : 'M3,0 V6'} stroke-width="1.5" style=${stroke} />`;
    return svg`<pattern
        id=${id}
        class="fill-pattern"
        data-pattern=${pattern}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform=${ifDefined(pattern === 'dots' ? undefined : 'rotate(45)')}
    >${ground}${texture}</pattern>`;
}

/**
 * A legend's or a tooltip's square key, `.swatch[data-pattern]`, drawn in
 * its series' texture: the key's colour, with the texture in its darkened
 * ink over it.
 */
export const fillPatternKeyStyles = css`
    .swatch[data-pattern='stripes'] {
        background: repeating-linear-gradient(
                45deg,
                color-mix(in oklab, currentColor 55%, black) 0 1.5px,
                transparent 1.5px 4.25px
            ),
            currentColor;
    }

    .swatch[data-pattern='dots'] {
        background: radial-gradient(
                circle,
                color-mix(in oklab, currentColor 55%, black) 1.25px,
                transparent 1.5px
            )
            0 0 / 5px 5px,
            currentColor;
    }

    .swatch[data-pattern='cross'] {
        background: repeating-linear-gradient(
                45deg,
                color-mix(in oklab, currentColor 55%, black) 0 1.5px,
                transparent 1.5px 4.25px
            ),
            repeating-linear-gradient(
                -45deg,
                color-mix(in oklab, currentColor 55%, black) 0 1.5px,
                transparent 1.5px 4.25px
            ),
            currentColor;
    }

    .swatch[data-pattern][data-inactive] {
        background: transparent;
    }
`;
