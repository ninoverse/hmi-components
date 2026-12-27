import { describe, expect, it } from 'vitest';
import { colors } from '../src/configs/colors.ts';
import { colorThemeSeeds } from '../src/configs/themes.ts';
import {
    AA,
    CHART_CONTRAST,
    CHART_CVD,
    CHART_NORMAL,
    CHART_SLOTS,
    CHART_VISIONS,
    checkChart,
    checkContrast,
    contrast,
    distance,
    generateTheme,
    isMonochrome,
    MONOCHROME_CHROMA,
    parseHex,
    tertiaryHue,
    themeCss,
    tone,
    toPalette,
} from './theme-from-seed.ts';

/* Seeds across the hue circle at three chromas, the corners of sRGB, greys,
   and the built-in themes' seeds. */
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
    ...Object.values(colorThemeSeeds),
];

// Each seed's theme, made once: the chart palettes take a moment.
const themes = new Map<string, ReturnType<typeof generateTheme>>();
const themeOf = (seed: string) => {
    const theme = themes.get(seed) ?? generateTheme(seed);
    themes.set(seed, theme);
    return theme;
};

describe('generateTheme', () => {
    it.each(seeds)('%s meets AA in every pair, light and dark', (seed) => {
        expect(checkContrast(themeOf(seed))).toEqual([]);
    });

    it('defines every colour role, the two reference tones the elements read, and no other', () => {
        const expected = new Set([
            ...Object.values(colors),
            '--ref-primary-40',
            '--ref-neutral-60',
        ]);
        const { light, dark } = generateTheme('#3a6ea5');
        expect(new Set(Object.keys(light))).toEqual(expected);
        expect(new Set(Object.keys(dark))).toEqual(expected);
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

describe('a monochrome seed', () => {
    const black = generateTheme('#000000');

    it('is any seed below the chroma threshold, and no seed above it', () => {
        for (const seed of ['#000000', '#ffffff', '#808080', '#3d3d3d']) {
            expect(isMonochrome(seed)).toBe(true);
        }
        const faint = tone({ hue: 40, chroma: MONOCHROME_CHROMA * 1.5 }, 50);
        expect(isMonochrome(faint)).toBe(false);
        for (const seed of Object.values(colorThemeSeeds).slice(0, 3)) {
            expect(isMonochrome(seed)).toBe(false);
        }
    });

    it('builds one theme from black, white or a grey', () => {
        expect(generateTheme('#ffffff')).toEqual(black);
        expect(generateTheme('#808080')).toEqual(black);
    });

    it('puts near-black accents on white in light, and white on black in dark', () => {
        expect(black.light['--primary']).toBe('#0b0b0b');
        expect(black.light['--ref-primary-40']).toBe('#0b0b0b');
        expect(black.light['--background']).toBe('#ffffff');
        expect(black.light['--surface']).toBe('#ffffff');
        expect(black.dark['--primary']).toBe('#ffffff');
        expect(black.dark['--ref-primary-40']).toBe('#ffffff');
        expect(black.dark['--background']).toBe('#000000');
        expect(black.dark['--surface']).toBe('#000000');
    });

    it('keeps primary, secondary and tertiary apart, with a slate blue tertiary', () => {
        for (const scheme of [black.light, black.dark]) {
            const [primary, secondary, tertiary] = [
                '--primary',
                '--secondary',
                '--tertiary',
            ].map((role) => scheme[role] as string) as [string, string, string];
            expect(contrast(primary, secondary)).toBeGreaterThan(1.5);
            expect(toPalette(secondary).chroma).toBeLessThan(0.001);
            const blue = toPalette(tertiary);
            expect(blue.chroma).toBeGreaterThan(0.08);
            expect(Math.abs(blue.hue - 266)).toBeLessThan(6);
        }
    });

    it('keeps the status colours of every other theme', () => {
        const coral = generateTheme(colorThemeSeeds.default);
        for (const role of ['error', 'success', 'warning']) {
            for (const token of [`--${role}`, `--${role}-container`]) {
                expect(black.light[token]).toBe(coral.light[token]);
                expect(black.dark[token]).toBe(coral.dark[token]);
            }
        }
    });
});

describe('the shadow', () => {
    it('is a dark tone of the neutral in light, so it carries the tint, and black in dark', () => {
        const coral = generateTheme(colorThemeSeeds.default);
        const shadow = toPalette(coral.light['--shadow'] as string);
        const seed = toPalette(colorThemeSeeds.default).hue;
        expect(shadow.chroma).toBeGreaterThan(0.005);
        expect(Math.abs(shadow.hue - seed)).toBeLessThan(10);
        expect(
            contrast(coral.light['--shadow'] as string, '#000000'),
        ).toBeLessThan(1.5);
        expect(
            toPalette(generateTheme('#000000').light['--shadow'] as string)
                .chroma,
        ).toBeLessThan(0.001);
        expect(coral.dark['--shadow']).toBe('#000000');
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

describe('the chart palette', () => {
    const chart = (scheme: Record<string, string>) =>
        Array.from(
            { length: CHART_SLOTS },
            (_, i) => scheme[`--chart-${i + 1}`] as string,
        );

    it.each(
        seeds,
    )("%s holds 3:1 on every surface and keeps its pairs apart, in the default palette and each vision's, light and dark", (seed) => {
        expect(checkChart(themeOf(seed))).toEqual([]);
    });

    it('starts with the primary, light and dark, in every palette', () => {
        for (const seed of Object.values(colorThemeSeeds)) {
            const { light, dark, visions } = themeOf(seed);
            expect(light['--chart-1']).toBe(light['--primary']);
            expect(dark['--chart-1']).toBe(dark['--primary']);
            for (const vision of CHART_VISIONS) {
                expect(visions?.[vision].light[0]).toBe(light['--primary']);
                expect(visions?.[vision].dark[0]).toBe(dark['--primary']);
            }
        }
    });

    it("gives the inverse surface the other scheme's colours, in the same order", () => {
        for (const seed of Object.values(colorThemeSeeds)) {
            const { light, dark } = themeOf(seed);
            for (let i = 1; i <= CHART_SLOTS; i++) {
                expect(light[`--inverse-chart-${i}`]).toBe(
                    dark[`--chart-${i}`],
                );
                expect(dark[`--inverse-chart-${i}`]).toBe(
                    light[`--chart-${i}`],
                );
            }
        }
    });

    it("reports an inverse colour too faint on the inverse surface, in the default palette and a vision's", () => {
        const theme = generateTheme('#3a6ea5');
        theme.dark['--inverse-chart-4'] = theme.dark[
            '--inverse-surface'
        ] as string;
        const deutan = theme.visions?.deuteranopia.dark as string[];
        deutan[2] = theme.light['--inverse-surface'] as string;
        const failures = checkChart(theme);
        expect(failures).toContainEqual(
            expect.objectContaining({
                palette: 'default',
                scheme: 'dark',
                tokens: ['--inverse-chart-4', '--inverse-surface'],
                check: 'contrast',
            }),
        );
        expect(failures).toContainEqual(
            expect.objectContaining({
                palette: 'deuteranopia',
                scheme: 'light',
                tokens: ['--inverse-chart-3', '--inverse-surface'],
                check: 'contrast',
            }),
        );
    });

    it('takes the curated hues, less the one nearest the primary, or amber in a monochrome theme', () => {
        // OKLCH hues: blue, orange, teal, pink, violet, green, amber, red.
        const curated = [255, 55, 185, 350, 295, 140, 80, 25];
        const nearest = (hue: number) =>
            curated.reduce((a, b) => {
                const off = (h: number) => {
                    const d = Math.abs(h - hue) % 360;
                    return Math.min(d, 360 - d);
                };
                return off(b) < off(a) ? b : a;
            });
        for (const seed of [...Object.values(colorThemeSeeds), '#3a6ea5']) {
            const theme = themeOf(seed);
            const hues = chart(theme.light)
                .slice(1)
                .map((hex) => nearest(toPalette(hex).hue));
            const dropped = curated.filter((h) => !hues.includes(h));
            expect(new Set(hues).size).toBe(7);
            expect(dropped).toEqual([
                isMonochrome(seed)
                    ? 80
                    : nearest(
                          toPalette(theme.light['--primary'] as string).hue,
                      ),
            ]);
        }
    });

    it('gives each vision a palette of its own, tuned to it', () => {
        const theme = themeOf(colorThemeSeeds.default);
        const palettes = [
            chart(theme.light).join(),
            ...CHART_VISIONS.map((v) => theme.visions?.[v].light.join()),
        ];
        expect(new Set(palettes).size).toBe(CHART_VISIONS.length + 1);
        // The default is not held to colour blindness; deuteranopia's palette
        // keeps every pair apart as its reader sees them.
        const all = (colours: string[], vision: 'deuteranopia') =>
            Math.min(
                ...colours.flatMap((a, i) =>
                    colours.slice(i + 1).map((b) => distance(a, b, vision)),
                ),
            );
        expect(
            all(theme.visions?.deuteranopia.light ?? [], 'deuteranopia'),
        ).toBeGreaterThanOrEqual(CHART_CVD);
        expect(all(chart(theme.light), 'deuteranopia')).toBeLessThan(CHART_CVD);
    });

    it('gives eight different colours, and keeps each hue in its place in dark', () => {
        for (const seed of Object.values(colorThemeSeeds)) {
            const theme = themeOf(seed);
            const [light, dark] = [chart(theme.light), chart(theme.dark)];
            expect(new Set(light).size).toBe(CHART_SLOTS);
            // The same hue, light and dark, past the primary.
            light.slice(1).forEach((hex, i) => {
                const [a, b] = [
                    toPalette(hex).hue,
                    toPalette(dark[i + 1] as string).hue,
                ];
                const d = Math.abs(a - b) % 360;
                expect(Math.min(d, 360 - d)).toBeLessThan(25);
            });
        }
    });

    it('measures its gates as the checks name them', () => {
        expect([CHART_NORMAL, CHART_CVD, CHART_CONTRAST]).toEqual([15, 8, 3]);
        // Red and green, apart in full colour, run together under deuteranopia.
        const [red, green] = ['#b23a3a', '#5f7f1a'];
        expect(distance(red, green, 'normal')).toBeGreaterThan(CHART_NORMAL);
        expect(distance(red, green, 'deuteranopia')).toBeLessThan(CHART_CVD);
    });

    it('reports a colour too close to its neighbour, or too faint on a surface', () => {
        const theme = generateTheme('#3a6ea5');
        theme.light['--chart-3'] = theme.light['--chart-2'] as string;
        theme.dark['--chart-5'] = theme.dark['--surface'] as string;
        const failures = checkChart(theme);
        expect(failures).toContainEqual(
            expect.objectContaining({
                palette: 'default',
                scheme: 'light',
                tokens: ['--chart-2', '--chart-3'],
                check: 'normal',
            }),
        );
        expect(failures).toContainEqual(
            expect.objectContaining({
                palette: 'default',
                scheme: 'dark',
                tokens: ['--chart-5', '--surface'],
                check: 'contrast',
            }),
        );
    });

    it("reports any two colours of a deficiency's palette too close for its reader, not only neighbours", () => {
        const theme = generateTheme('#3a6ea5');
        const tritan = theme.visions?.tritanopia.dark as string[];
        tritan[6] = tritan[1] as string;
        expect(checkChart(theme)).toContainEqual(
            expect.objectContaining({
                palette: 'tritanopia',
                scheme: 'dark',
                tokens: ['--chart-2', '--chart-7'],
                check: 'tritanopia',
            }),
        );
    });
});

describe('themeCss', () => {
    it('writes the light roles under the name, and the dark ones under prefers-color-scheme and data-scheme', () => {
        const theme = generateTheme('#3A6EA5');
        const css = themeCss('brand', '#3A6EA5', theme);
        const [light = '', dark = ''] = css.split(
            '@media (prefers-color-scheme: dark)',
        );
        expect(light).toContain("[data-theme='brand'] {");
        expect(light).toContain(`--primary: ${theme.light['--primary']};`);
        expect(dark).toContain(
            "[data-theme='brand']:where(:root:not([data-scheme='light']), :root:not([data-scheme='light']) *) {",
        );
        expect(dark).toContain(`--primary: ${theme.dark['--primary']};`);
        // And again outside the query, for <html data-scheme="dark">.
        const [, chosen = ''] = dark.split(
            "[data-theme='brand']:where(:root[data-scheme='dark'], :root[data-scheme='dark'] *) {",
        );
        expect(chosen).toContain(`--primary: ${theme.dark['--primary']};`);
        expect(css).toContain('pnpm generate:theme #3a6ea5 --name brand');
    });

    it("writes each vision's chart colours under data-vision, light then dark, after the theme's own", () => {
        const theme = generateTheme('#3A6EA5');
        const css = themeCss('brand', '#3A6EA5', theme);
        const colours = theme.visions?.deuteranopia as {
            light: string[];
            dark: string[];
        };
        const on = "[data-vision='deuteranopia']";
        const block = (selector: string) => {
            const at = css.indexOf(`${selector} {`);
            expect(at).toBeGreaterThan(-1);
            return css.slice(at, css.indexOf('}', at));
        };
        const light = block(
            `[data-theme='brand']:where(:root${on}, :root${on} *)`,
        );
        const system = block(
            `[data-theme='brand']:where(:root:not([data-scheme='light'])${on}, :root:not([data-scheme='light'])${on} *)`,
        );
        const chosen = block(
            `[data-theme='brand']:where(:root[data-scheme='dark']${on}, :root[data-scheme='dark']${on} *)`,
        );
        expect(light).toContain(`--chart-2: ${colours.light[1]};`);
        expect(system).toContain(`--chart-2: ${colours.dark[1]};`);
        expect(chosen).toContain(`--chart-8: ${colours.dark[7]};`);
        // The inverse surface's are the other scheme's.
        expect(light).toContain(`--inverse-chart-2: ${colours.dark[1]};`);
        expect(system).toContain(`--inverse-chart-2: ${colours.light[1]};`);
        expect(chosen).toContain(`--inverse-chart-8: ${colours.light[7]};`);
        // Only the chart colours change.
        expect(light).not.toContain('--primary');
        // After the theme's own dark block, so they win where both apply.
        expect(css.indexOf(light)).toBeGreaterThan(
            css.indexOf(
                "[data-theme='brand']:where(:root[data-scheme='dark'], :root[data-scheme='dark'] *) {",
            ),
        );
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
