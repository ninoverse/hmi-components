import { css } from 'lit';

/** How a line is drawn: whole, in dashes, in dots, or in dashes and dots. */
export type LineDash = 'solid' | 'dashed' | 'dotted' | 'dash-dot';

/** The patterns a chart hands its series in turn. */
export const LINE_DASHES: readonly LineDash[] = [
    'solid',
    'dashed',
    'dotted',
    'dash-dot',
];

/**
 * The pattern the series at `index` takes in turn: the patterns step on by
 * one more each time the eight chart colours start again, so no two of the
 * first 32 series share both their colour and their pattern.
 */
export function dashAt(index: number): LineDash {
    const i = Math.max(0, Math.floor(index));
    return LINE_DASHES[(i + Math.floor(i / 8)) % LINE_DASHES.length] ?? 'solid';
}

/** A line's `stroke-dasharray` for a stroke 2px wide with round caps, which add 1px to each end of a dash and make a dash of 0 a dot. */
export function dashArray(dash: LineDash | undefined): string | undefined {
    switch (dash) {
        case 'dashed':
            return '6 5';
        case 'dotted':
            return '0 4';
        case 'dash-dot':
            return '8 4 0 4';
        default:
            return undefined;
    }
}

/**
 * A legend's or a tooltip's short line key, `.swatch[data-marker='line']`,
 * drawn in the pattern of its line, `data-dash`: the key's background is
 * the pattern, in the key's colour.
 */
export const lineDashKeyStyles = css`
    .swatch[data-marker='line'][data-dash='dashed'] {
        background: linear-gradient(
                to right,
                currentColor 62%,
                transparent 62%
            )
            0 0 / calc(var(--_base) * 1.125) 100% repeat-x;
        border-radius: 0;
    }

    .swatch[data-marker='line'][data-dash='dotted'] {
        background: radial-gradient(
                circle closest-side,
                currentColor 92%,
                transparent
            )
            0 0 / calc(var(--_base) * 0.75) 100% round;
    }

    .swatch[data-marker='line'][data-dash='dash-dot'] {
        background: linear-gradient(
            to right,
            currentColor 0 44%,
            transparent 44% 62%,
            currentColor 62% 78%,
            transparent 78%
        );
        border-radius: 0;
    }
`;
