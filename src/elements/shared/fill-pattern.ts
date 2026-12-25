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

/**
 * An SVG `<pattern>` with the `id`, for a mark's `fill: url(#id)`: the
 * texture in `color` on a neutral ground, which `fillPatternStyles` paints.
 * The tiles are in the drawing's own units, so the texture runs on across
 * neighbouring marks. `undefined` for `solid`, which needs none.
 */
export function renderFillPattern(
    id: string,
    pattern: FillPattern,
    color: string,
): SVGTemplateResult | undefined {
    if (pattern === 'solid') return undefined;
    const texture =
        pattern === 'dots'
            ? svg`<circle cx="3" cy="3" r="1.5" style=${styleMap({ fill: color })} />`
            : svg`<path d=${pattern === 'cross' ? 'M0,3 H6 M3,0 V6' : 'M3,0 V6'} stroke-width="2" style=${styleMap({ stroke: color })} />`;
    return svg`<pattern
        id=${id}
        class="fill-pattern"
        data-pattern=${pattern}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform=${ifDefined(pattern === 'dots' ? undefined : 'rotate(45)')}
    ><rect class="fill-pattern__ground" width="6" height="6" />${texture}</pattern>`;
}

/** The neutral ground under a `renderFillPattern()` texture, for the chart's styles. */
export const fillPatternStyles = css`
    .fill-pattern__ground {
        fill: var(--surface-container-highest);
    }
`;

/**
 * A legend's or a tooltip's square key, `.swatch[data-pattern]`, drawn as
 * its series' bars are: the texture in the key's colour on the neutral
 * ground, outlined in that colour.
 */
export const fillPatternKeyStyles = css`
    .swatch[data-pattern='stripes'],
    .swatch[data-pattern='dots'],
    .swatch[data-pattern='cross'] {
        --_ground: var(--surface-container-highest);
        box-shadow: inset 0 0 0 calc(var(--_base) * 0.1875) currentColor;
    }

    .swatch[data-pattern='stripes'] {
        background: repeating-linear-gradient(
                45deg,
                currentColor 0 2px,
                transparent 2px 4.25px
            ),
            var(--_ground);
    }

    .swatch[data-pattern='dots'] {
        background: radial-gradient(
                circle,
                currentColor 1px,
                transparent 1.25px
            )
            1.5px 1.5px / 4px 4px,
            var(--_ground);
    }

    .swatch[data-pattern='cross'] {
        background: repeating-linear-gradient(
                45deg,
                currentColor 0 2px,
                transparent 2px 4.25px
            ),
            repeating-linear-gradient(
                -45deg,
                currentColor 0 2px,
                transparent 2px 4.25px
            ),
            var(--_ground);
    }

    .swatch[data-pattern][data-inactive] {
        background: transparent;
        box-shadow: none;
    }
`;
