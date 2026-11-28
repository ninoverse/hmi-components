import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    AA,
    checkContrast,
    contrast,
    generateTheme,
    parseHex,
    tertiaryHue,
    themeCss,
    tone,
    toPalette,
} from './theme-from-seed.ts';

/* Seeds across the hue circle at three chromas, the corners of sRGB, greys,
   and the built-in themes' primaries. */
const seeds = [
    ...Array.from({ length: 24 }, (_, i) => i * 15).flatMap((hue) =>
        [0.05, 0.12, 0.3].map((chroma) => tone({ hue, chroma }, 55)),
    ),
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#ffff00',
    '#00ffff',
    '#ff00ff',
    '#000000',
    '#ffffff',
    '#808080',
    '#e87a5d',
    '#2f7e8f',
    '#3f7d5c',
];

const tokensOf = (css: string) =>
    new Set([...css.matchAll(/(--[a-z0-9-]+):/g)].map(([, name]) => name));

describe('generateTheme', () => {
    it.each(seeds)('%s meets AA in every pair, light and dark', (seed) => {
        expect(checkContrast(generateTheme(seed))).toEqual([]);
    });

    it('defines every token a built-in colour theme does, and no other', () => {
        const ocean = readFileSync(
            new URL('../public/css/themes/color/ocean.css', import.meta.url),
            'utf8',
        );
        const { light, dark } = generateTheme('#3a6ea5');
        expect(new Set(Object.keys(light))).toEqual(tokensOf(ocean));
        expect(new Set(Object.keys(dark))).toEqual(tokensOf(ocean));
    });

    it('keeps the seed hue in the primary role', () => {
        for (const seed of ['#e87a5d', '#2f7e8f', '#7b3fbf', '#c49a00']) {
            const { light, dark } = generateTheme(seed);
            const hue = toPalette(seed).hue;
            for (const primary of [light['--primary'], dark['--primary']]) {
                const diff = Math.abs(toPalette(primary as string).hue - hue);
                expect(Math.min(diff, 360 - diff)).toBeLessThan(6);
            }
        }
    });
});

describe('tertiaryHue', () => {
    const apart = (a: number, b: number) => {
        const d = Math.abs(a - b) % 360;
        return Math.min(d, 360 - d);
    };

    it('stays 60 degrees from the seed, and 60 from red, amber and green', () => {
        for (let seed = 0; seed < 360; seed++) {
            const hue = tertiaryHue(seed);
            expect(apart(hue, seed)).toBeGreaterThanOrEqual(60);
            for (const status of [27, 75, 145]) {
                expect(apart(hue, status)).toBeGreaterThanOrEqual(60);
            }
        }
    });

    it('is blue for a seed far from blue', () => {
        expect(tertiaryHue(36)).toBe(266);
        expect(tertiaryHue(145)).toBe(266);
    });
});

describe('tone', () => {
    it('sets the luminance, so contrast follows from tones alone', () => {
        const ratio = (hue: number, a: number, b: number) =>
            contrast(
                tone({ hue, chroma: 0.1 }, a),
                tone({ hue, chroma: 0.1 }, b),
            );
        for (const hue of [0, 90, 180, 270]) {
            expect(ratio(hue, 40, 100)).toBeCloseTo(ratio(0, 40, 100), 1);
            expect(ratio(hue, 30, 90)).toBeCloseTo(ratio(0, 30, 90), 1);
        }
    });

    it('is black at 0 and white at 100', () => {
        expect(tone({ hue: 200, chroma: 0.2 }, 0)).toBe('#000000');
        expect(tone({ hue: 200, chroma: 0.2 }, 100)).toBe('#ffffff');
    });

    it('returns a seed at its own tone', () => {
        const seed = '#2f7e8f';
        const palette = toPalette(seed);
        // Contrast with black grows with luminance alone.
        const lightness = (hex: string) => contrast(hex, '#000000');
        const found = Array.from({ length: 101 }, (_, t) =>
            tone(palette, t),
        ).reduce((best, hex) =>
            Math.abs(lightness(hex) - lightness(seed)) <
            Math.abs(lightness(best) - lightness(seed))
                ? hex
                : best,
        );
        const [a, b] = [parseHex(found), parseHex(seed)];
        for (const i of [0, 1, 2]) {
            expect(Math.abs((a[i] as number) - (b[i] as number))).toBeLessThan(
                0.04,
            );
        }
    });
});

describe('checkContrast', () => {
    it('reports a text role below AA, with its scheme and ratio', () => {
        const theme = generateTheme('#3a6ea5');
        theme.dark['--on-surface-variant'] = theme.dark['--surface'] as string;
        const failures = checkContrast(theme);
        expect(failures.length).toBeGreaterThan(0);
        expect(failures[0]).toMatchObject({
            scheme: 'dark',
            text: '--on-surface-variant',
        });
        expect(failures.every(({ ratio }) => ratio < AA)).toBe(true);
    });
});

describe('themeCss', () => {
    it('writes the light roles under the name, and the dark ones under prefers-color-scheme', () => {
        const theme = generateTheme('#3A6EA5');
        const css = themeCss('brand', '#3A6EA5', theme);
        const [light = '', dark = ''] = css.split(
            '@media (prefers-color-scheme: dark)',
        );
        expect(light).toContain("[data-theme='brand'] {");
        expect(light).toContain(`--primary: ${theme.light['--primary']};`);
        expect(dark).toContain("[data-theme='brand'] {");
        expect(dark).toContain(`--primary: ${theme.dark['--primary']};`);
        expect(css).toContain('pnpm generate:theme #3a6ea5 --name brand');
    });

    it('refuses a name that is no data-theme value', () => {
        expect(() =>
            themeCss("x'] *, ['", '#3a6ea5', generateTheme('#3a6ea5')),
        ).toThrow(/theme names/);
    });

    it('refuses a seed that is not a hex colour', () => {
        expect(() => generateTheme('blue')).toThrow(/not a hex colour/);
    });
});
