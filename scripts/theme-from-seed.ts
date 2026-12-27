/* Builds a colour theme from one seed colour: the light and dark values of
   every colour role, and the AA check they must pass.

   The seed gives the hue and the chroma. Each role takes a tone, from 0
   (black) to 100 (white), as Material Design 3's tonal palettes do. A tone is
   CIELAB lightness, so it fixes a colour's luminance, and the contrast of two
   roles follows from their tones alone, whatever the hue: a text role sits
   far enough in tone from its surface to pass WCAG AA, 4.5:1. The colour of a
   tone is found in OKLCH, at the palette's hue and chroma, with the chroma
   reduced until it fits sRGB. */

/* Each palette's hue and chroma, in OKLCH. */
export type Palette = { hue: number; chroma: number };

/* A scheme: each token's value, light or dark. */
export type Scheme = Record<string, string>;

/* A theme: its light and dark tokens, and the chart palettes that
   <html data-vision> swaps in, which generateTheme() adds. */
export type Theme = {
    light: Scheme;
    dark: Scheme;
    visions?: Record<ChartVision, ChartColors>;
};

export type ContrastFailure = {
    scheme: 'light' | 'dark';
    text: string;
    on: string;
    ratio: number;
};

type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb {
    const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim());
    if (!match?.[1]) throw new Error(`not a hex colour: ${hex}`);
    const digits =
        match[1].length === 3
            ? [...match[1]].map((d) => d + d).join('')
            : match[1];
    return [0, 2, 4].map(
        (i) => Number.parseInt(digits.slice(i, i + 2), 16) / 255,
    ) as Rgb;
}

const toHex = (rgb: Rgb) =>
    `#${rgb
        .map((c) =>
            Math.round(Math.min(1, Math.max(0, c)) * 255)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;

const toLinear = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const fromLinear = (c: number) =>
    c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

/* Relative luminance from linear sRGB. */
const luminanceOf = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* OKLCH to linear sRGB, unclamped, after Björn Ottosson's OKLab. */
function oklchToLinear(l: number, c: number, h: number): Rgb {
    const a = c * Math.cos((h * Math.PI) / 180);
    const b = c * Math.sin((h * Math.PI) / 180);
    const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
        -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
        -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
    ];
}

/* The seed's hue and chroma in OKLCH. */
export function toPalette(hex: string): Palette {
    const [r, g, b] = parseHex(hex).map(toLinear) as Rgb;
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const hue = ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
    return { hue, chroma: Math.hypot(a, bb) };
}

/* The luminance of a CIELAB lightness. */
const toneLuminance = (tone: number) =>
    tone > 8 ? ((tone + 16) / 116) ** 3 : tone / 903.2962962;

const EPSILON = 1e-6;
const inGamut = (rgb: Rgb) =>
    rgb.every((c) => c >= -EPSILON && c <= 1 + EPSILON);

/* The OKLCH lightness at which a hue and chroma reach a luminance. */
function lightnessFor(y: number, c: number, h: number): number {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (luminanceOf(oklchToLinear(mid, c, h)) < y) lo = mid;
        else hi = mid;
    }
    return (lo + hi) / 2;
}

/* A palette's colour at a tone: its hue, its chroma or as much of it as sRGB
   holds at that luminance, and the luminance the tone sets. */
export function tone({ hue, chroma }: Palette, t: number): string {
    if (t >= 100) return '#ffffff';
    if (t <= 0) return '#000000';
    const y = toneLuminance(t);
    const at = (c: number) => oklchToLinear(lightnessFor(y, c, hue), c, hue);
    let best = at(0);
    if (inGamut(at(chroma))) best = at(chroma);
    else {
        let [lo, hi] = [0, chroma];
        for (let i = 0; i < 24; i++) {
            const mid = (lo + hi) / 2;
            const rgb = at(mid);
            if (inGamut(rgb)) [lo, best] = [mid, rgb];
            else hi = mid;
        }
    }
    return toHex(best.map(fromLinear) as Rgb);
}

/* The status roles keep their meaning in every theme, so their hues are
   fixed: red for error, green for success, amber for warning. */
const STATUS = {
    error: { hue: 27, chroma: 0.19 },
    success: { hue: 145, chroma: 0.14 },
    warning: { hue: 75, chroma: 0.14 },
} as const;

const apart = (a: number, b: number) => {
    const d = Math.abs(a - b) % 360;
    return Math.min(d, 360 - d);
};

/* The tertiary role is also the info tone of alerts and banners, so it must
   never read as a status: its hue is the one farthest from red, amber and
   green, which is blue, unless that sits within 60 degrees of the seed; then
   the hue at least 60 degrees from the seed that is farthest from them. */
export function tertiaryHue(seed: number): number {
    const statuses = Object.values(STATUS).map(({ hue }) => hue);
    let best = 0;
    let bestApart = -1;
    for (let hue = 0; hue < 360; hue++) {
        if (apart(hue, seed) < 60) continue;
        const nearest = Math.min(...statuses.map((s) => apart(hue, s)));
        if (nearest > bestApart) [best, bestApart] = [hue, nearest];
    }
    return best;
}

/* A seed below this chroma, black, white or a grey, has no hue to carry: at
   the accent tones it would give primary, secondary and tertiary one grey.
   It builds a monochrome theme instead, as MONOCHROME sets it out. */
export const MONOCHROME_CHROMA = 0.02;

export const isMonochrome = (seed: string) =>
    toPalette(seed).chroma < MONOCHROME_CHROMA;

/* Every palette a theme draws from, derived from the seed. A monochrome
   seed's tertiary takes a chroma of its own, at the hue tertiaryHue() gives
   it, slate blue, so info keeps a colour. */
export function palettes(seed: string) {
    const { hue, chroma } = toPalette(seed);
    return {
        primary: { hue, chroma },
        secondary: { hue, chroma: Math.min(chroma * 0.33, 0.04) },
        tertiary: {
            hue: tertiaryHue(hue),
            chroma:
                chroma < MONOCHROME_CHROMA
                    ? 0.12
                    : Math.min(chroma * 0.6, 0.12),
        },
        neutral: { hue, chroma: Math.min(chroma * 0.1, 0.012) },
        neutralVariant: { hue, chroma: Math.min(chroma * 0.2, 0.025) },
        ...STATUS,
    };
}

type Tones = { light: number; dark: number };
const t = (light: number, dark: number): Tones => ({ light, dark });

/* Each accent role's tones, as Material Design 3 sets them. */
const ACCENT = {
    '': t(40, 80),
    on: t(100, 20),
    container: t(90, 30),
    'on-container': t(10, 90),
};

const accent = (role: string) =>
    Object.entries(ACCENT).map(([part, tones]) => {
        const name =
            part === ''
                ? role
                : part === 'on'
                  ? `on-${role}`
                  : part === 'container'
                    ? `${role}-container`
                    : `on-${role}-container`;
        return [name, tones] as const;
    });

type Roles = ReturnType<typeof palettes>;

/* Each token, its palette and its tones. --ref-primary-40 is the link and
   heading colour, --ref-neutral-60 the placeholder's: both are text, so both
   meet AA on every surface. */
const ROLES: ReadonlyArray<readonly [string, keyof Roles, Tones]> = [
    ['ref-primary-40', 'primary', t(40, 80)],
    ['ref-neutral-60', 'neutralVariant', t(40, 75)],
    ...(['primary', 'secondary', 'tertiary', 'error'] as const).flatMap((p) =>
        accent(p).map(([name, tones]) => [name, p, tones] as const),
    ),
    ['background', 'neutral', t(98, 6)],
    ['on-background', 'neutral', t(10, 90)],
    ['surface', 'neutral', t(98, 6)],
    ['on-surface', 'neutral', t(10, 90)],
    ['surface-variant', 'neutralVariant', t(90, 30)],
    ['on-surface-variant', 'neutralVariant', t(30, 80)],
    ['surface-container-lowest', 'neutral', t(100, 4)],
    ['surface-container-low', 'neutral', t(96, 10)],
    ['surface-container', 'neutral', t(94, 12)],
    ['surface-container-high', 'neutral', t(92, 17)],
    ['surface-container-highest', 'neutral', t(90, 22)],
    ['outline', 'neutralVariant', t(50, 60)],
    ['outline-variant', 'neutralVariant', t(80, 30)],
    ['inverse-surface', 'neutral', t(12, 92)],
    ['inverse-on-surface', 'neutral', t(95, 15)],
    ['inverse-primary', 'primary', t(80, 40)],
    ...(['success', 'warning'] as const).flatMap((p) =>
        accent(p).map(([name, tones]) => [name, p, tones] as const),
    ),
];

/* The tones a monochrome seed takes where they differ from ROLES: primary,
   with the link and heading colour, near black in light and white in dark,
   on a white page in light and a black one in dark. The rest keep their
   tones, so secondary is a mid grey and the containers step from the page as
   in any theme. */
const MONOCHROME: Readonly<Record<string, Tones>> = {
    'ref-primary-40': t(3, 100),
    primary: t(3, 100),
    background: t(100, 0),
    surface: t(100, 0),
    'surface-container-lowest': t(100, 0),
};

const rgba = (hex: string, alpha: number) => {
    const [r, g, b] = parseHex(hex).map((c) => Math.round(c * 255));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/* The light and dark values of every colour token, from one seed. The light
   shadow is a dark tone of the neutral, so it carries the theme's tint; the
   dark one is black, which reads on a dark page. */
export function generateTheme(seed: string): Theme {
    const p = palettes(seed);
    const monochrome = isMonochrome(seed);
    const scheme = (mode: 'light' | 'dark'): Scheme => {
        const out: Scheme = {};
        for (const [name, palette, tones] of ROLES) {
            const set = (monochrome && MONOCHROME[name]) || tones;
            out[`--${name}`] = tone(p[palette], set[mode]);
        }
        out['--shadow'] = mode === 'light' ? tone(p.neutral, 15) : '#000000';
        out['--scrim'] =
            mode === 'light'
                ? rgba(tone(p.neutral, 10), 0.32)
                : 'rgba(0, 0, 0, 0.6)';
        return out;
    };
    const theme: Theme = { light: scheme('light'), dark: scheme('dark') };
    const chart = chartPalette(theme);
    for (const mode of MODES) {
        chart[mode].forEach((hex, i) => {
            theme[mode][`--chart-${i + 1}`] = hex;
            theme[mode][`--inverse-chart-${i + 1}`] = chart[other(mode)][
                i
            ] as string;
        });
    }
    return { ...theme, visions: chartVisions(theme) };
}

/* The chart palette: --chart-1 to --chart-8, the colours a chart gives its
   series in turn. --chart-1 is the theme's primary, so a chart of one series
   wears the theme's colour. The other seven are clear, familiar hues, picked
   for how they look together. A series is a mark, so each colour holds 3:1
   on every surface, and it stands apart, for full colour vision, from the
   colours a reader compares it with. A page whose readers need more sets
   <html data-vision>: each theme also carries a palette tuned for
   protanopia, one for deuteranopia and one for tritanopia, and one safe for
   all three at once, which take the chart colours' place there. */

export const CHART_SLOTS = 8;

export type ChartColors = { light: string[]; dark: string[] };

/* The gates, as Euclidean distance in OKLab ×100: 15 for full colour
   vision, and 8 under each deficiency simulated after Machado, Oliveira and
   Fernandes (2009) at full severity. A mark holds 3:1 on its surface. */
export const CHART_NORMAL = 15;
export const CHART_CVD = 8;
export const CHART_CONTRAST = 3;

/* The default's hues in OKLCH, blue, orange, teal, pink, violet, green,
   amber and red, at one chroma and, in each scheme, one lightness, moved
   away from the surfaces only as far as a hue needs to hold 3:1. A theme
   takes seven: it drops the hue nearest its primary, which that colour
   stands for, or amber in a monochrome theme, whose primary has no hue. */
const CURATED_HUES = [255, 55, 185, 350, 295, 140, 80, 25];
const CURATED_CHROMA = 0.17;
const CURATED_LIGHTNESS = { light: 0.61, dark: 0.78 };
const MONOCHROME_DROPS = 80;

const MODES = ['light', 'dark'] as const;
type Mode = (typeof MODES)[number];

/* The other scheme, whose chart colours a scheme's inverse surface takes:
   an ink card is the inverse surface, as light as the dark scheme's surfaces
   are in light and as dark as the light scheme's in dark. */
const other = (mode: Mode): Mode => (mode === 'light' ? 'dark' : 'light');

/* An OKLCH colour, with as much of its chroma as sRGB holds. */
function oklch(l: number, c: number, h: number): string {
    let best = oklchToLinear(l, 0, h);
    if (inGamut(oklchToLinear(l, c, h))) best = oklchToLinear(l, c, h);
    else {
        let [lo, hi] = [0, c];
        for (let i = 0; i < 24; i++) {
            const mid = (lo + hi) / 2;
            const rgb = oklchToLinear(l, mid, h);
            if (inGamut(rgb)) [lo, best] = [mid, rgb];
            else hi = mid;
        }
    }
    return toHex(best.map(fromLinear) as Rgb);
}

const luminance = (hex: string) =>
    luminanceOf(parseHex(hex).map(toLinear) as Rgb);

// Each scheme's surface luminances, worked out once.
const surfaceLuminances = new WeakMap<Scheme, number[]>();

/* Whether a colour holds 3:1 on every surface of a scheme. */
function holds(theme: Theme, mode: Mode, hex: string): boolean {
    let ys = surfaceLuminances.get(theme[mode]);
    if (!ys) {
        ys = SURFACES.map((s) => luminance(theme[mode][s] as string));
        surfaceLuminances.set(theme[mode], ys);
    }
    const y = luminance(hex);
    return ys.every(
        (on) =>
            (Math.max(y, on) + 0.05) / (Math.min(y, on) + 0.05) >=
            CHART_CONTRAST,
    );
}

/* The colour at lightness `l`, moved away from the surfaces 0.01 at a time,
   darker in light and lighter in dark, until it holds 3:1 on every one. */
function onSurfaces(
    theme: Theme,
    mode: Mode,
    l: number,
    c: number,
    h: number,
): string {
    const step = mode === 'light' ? -0.01 : 0.01;
    let hex = oklch(l, c, h);
    for (let i = 0; i < 60 && !holds(theme, mode, hex); i++) {
        hex = oklch(l + step * (i + 1), c, h);
    }
    return hex;
}

const primaryOf = (theme: Theme) => ({
    light: theme.light['--primary'] as string,
    dark: theme.dark['--primary'] as string,
});

/* Every order of `items`. */
function* orders<T>(items: readonly T[]): Generator<T[]> {
    if (items.length <= 1) {
        yield [...items];
        return;
    }
    for (let i = 0; i < items.length; i++) {
        const rest = [...items.slice(0, i), ...items.slice(i + 1)];
        for (const tail of orders(rest)) yield [items[i] as T, ...tail];
    }
}

/* The default chart colours of a theme, light and dark: the primary, then
   CURATED_HUES less the one it drops, in the order, of every order of the
   seven, whose closest checked pair, light or dark, is furthest apart for
   full colour vision; the first such order on a tie. A series keeps its
   place in both schemes. */
export function chartPalette(theme: Theme): ChartColors {
    const primary = primaryOf(theme);
    const { hue, chroma } = toPalette(primary.light);
    const drop =
        chroma < MONOCHROME_CHROMA
            ? MONOCHROME_DROPS
            : CURATED_HUES.reduce((a, b) =>
                  apart(b, hue) < apart(a, hue) ? b : a,
              );
    const colours = [
        primary,
        ...CURATED_HUES.filter((h) => h !== drop).map((h) => ({
            light: onSurfaces(
                theme,
                'light',
                CURATED_LIGHTNESS.light,
                CURATED_CHROMA,
                h,
            ),
            dark: onSurfaces(
                theme,
                'dark',
                CURATED_LIGHTNESS.dark,
                CURATED_CHROMA,
                h,
            ),
        })),
    ];
    const n = colours.length;
    const near = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) =>
            Math.min(
                ...MODES.map((m) =>
                    distance(
                        colours[i]?.[m] as string,
                        colours[j]?.[m] as string,
                        'normal',
                    ),
                ),
            ),
        ),
    );
    let found = Array.from({ length: n }, (_, i) => i);
    let furthest = -1;
    for (const rest of orders(found.slice(1))) {
        const order = [0, ...rest];
        const closest = Math.min(
            ...CHART_PAIRS.map(
                ([i, j]) =>
                    near[order[i] as number]?.[order[j] as number] as number,
            ),
        );
        if (closest > furthest) [found, furthest] = [order, closest];
    }
    const pick = (m: Mode) => found.map((i) => colours[i]?.[m] as string);
    return { light: pick('light'), dark: pick('dark') };
}

/* The colour-blind palette's pool: thirteen hues around the circle, each at
   three tones in light and three in dark, any light one with any dark one,
   inside the 3:1 band of every surface: in light at most tone 54, 3:1 on
   surface-variant's tone 90; in dark at least tone 61, 3:1 on its tone 30.
   The palette takes one colour of a hue at most. */
const CHART_HUES = [
    25, 45, 70, 95, 130, 155, 180, 205, 230, 255, 280, 310, 340,
];
const CHART_CHROMA = 0.16;
const CHART_LIGHT_TONES = [32, 42, 52];
const CHART_DARK_TONES = [64, 74, 84];

export const CHART_POOL: ReadonlyArray<{ hue: number; tones: Tones }> =
    CHART_HUES.flatMap((hue) =>
        CHART_LIGHT_TONES.flatMap((light) =>
            CHART_DARK_TONES.map((dark) => ({ hue, tones: t(light, dark) })),
        ),
    );

const MACHADO = {
    protanopia: [
        [0.152286, 1.052583, -0.204868],
        [0.114503, 0.786281, 0.099216],
        [-0.003882, -0.048116, 1.051998],
    ],
    deuteranopia: [
        [0.367322, 0.860646, -0.227968],
        [0.280085, 0.672501, 0.047413],
        [-0.01182, 0.04294, 0.968881],
    ],
    tritanopia: [
        [1.255528, -0.076749, -0.178779],
        [-0.078411, 0.930809, 0.147602],
        [0.004733, 0.691367, 0.3039],
    ],
} as const;

export type Vision = 'normal' | keyof typeof MACHADO;
export const VISIONS: readonly Vision[] = [
    'normal',
    'protanopia',
    'deuteranopia',
    'tritanopia',
];

function oklab([r, g, b]: Rgb): Rgb {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

/* A colour as someone with `vision` sees it, in OKLab. */
function seen(hex: string, vision: Vision): Rgb {
    const rgb = parseHex(hex).map(toLinear) as Rgb;
    if (vision === 'normal') return oklab(rgb);
    const clamp = (c: number) => Math.min(1, Math.max(0, c));
    return oklab(
        MACHADO[vision].map(([x, y, z]) =>
            clamp(x * rgb[0] + y * rgb[1] + z * rgb[2]),
        ) as Rgb,
    );
}

/* How far apart two colours look with `vision`, in OKLab ×100. */
export function distance(a: string, b: string, vision: Vision): number {
    const [x, y] = [seen(a, vision), seen(b, vision)];
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
}

/* The pairs a palette is checked on: each slot and the next, and any two of
   the first three. */
export const CHART_PAIRS: ReadonlyArray<readonly [number, number]> = [
    ...Array.from({ length: CHART_SLOTS - 1 }, (_, i) => [i, i + 1] as const),
    [0, 2],
];

/* The palette safe for all three deficiencies at once, for <html
   data-vision="colorblind">. Candidates are CHART_POOL's colours that hold
   3:1 on every surface and stand apart from the primary for full colour
   vision, both light and dark. From the primary, it adds one candidate at a
   time, one per hue, trying first the one furthest from every colour taken
   so far, and takes the first order whose checked pairs all pass, in light
   and dark at once, so a series keeps its place in both. If none passes, it
   gives the order it reached the furthest with, and checkChart() says what
   fails. */
export function colorblindPalette(theme: Theme): ChartColors {
    const modes = MODES;
    const primary = primaryOf(theme);
    const pool = CHART_POOL.map(({ hue, tones }) => ({
        hue,
        light: tone({ hue, chroma: CHART_CHROMA }, tones.light),
        dark: tone({ hue, chroma: CHART_CHROMA }, tones.dark),
    })).filter((c) =>
        modes.every(
            (m) =>
                holds(theme, m, c[m]) &&
                distance(primary[m], c[m], 'normal') >= CHART_NORMAL,
        ),
    );
    // Index 0 is the primary; a pair's score is its worse mode's, worked
    // out when the search first needs it, from each colour as seen once.
    const colours = [{ hue: Number.NaN, ...primary }, ...pool];
    const n = colours.length;
    const looks = colours.map((c) =>
        modes.map((m) => VISIONS.map((v) => seen(c[m], v))),
    );
    const score = new Float64Array(n * n).fill(Number.NaN);
    const at = (i: number, j: number) => {
        let v = score[i * n + j] as number;
        if (Number.isNaN(v)) {
            v = Number.POSITIVE_INFINITY;
            for (let m = 0; m < modes.length; m++) {
                VISIONS.forEach((vision, k) => {
                    const [x, y] = [looks[i]?.[m]?.[k], looks[j]?.[m]?.[k]];
                    if (!x || !y) return;
                    const d =
                        Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
                    const gate = vision === 'normal' ? CHART_NORMAL : CHART_CVD;
                    v = Math.min(v, d / gate);
                });
            }
            score[i * n + j] = v;
            score[j * n + i] = v;
        }
        return v;
    };
    // How far a candidate is from every colour taken so far.
    const apartFrom = (taken: number[], c: number) =>
        Math.min(...taken.map((o) => at(o, c)));
    const order = [0];
    let furthest = [0];
    const search = (): boolean => {
        if (order.length > furthest.length) furthest = [...order];
        if (order.length === CHART_SLOTS) return true;
        const last = order[order.length - 1] as number;
        const next = Array.from({ length: n }, (_, c) => c)
            .filter(
                (c) =>
                    c > 0 &&
                    at(last, c) >= 1 &&
                    (order.length !== 2 || at(order[0] as number, c) >= 1) &&
                    !order.some((o) => colours[o]?.hue === colours[c]?.hue),
            )
            .map((c) => [c, apartFrom(order, c)] as const)
            .sort((a, b) => b[1] - a[1])
            .map(([c]) => c);
        for (const c of next) {
            order.push(c);
            if (search()) return true;
            order.pop();
        }
        return false;
    };
    const found = search() ? order : furthest;
    const pick = (m: 'light' | 'dark') =>
        found.map((i) => colours[i]?.[m] as string);
    return { light: pick('light'), dark: pick('dark') };
}

/* The palettes for one deficiency each draw from this pool: every 10° of
   hue at four chromas and five lightnesses, a light one paired with a dark
   one, each moved to hold 3:1 on every surface. */
const VISION_HUES = Array.from({ length: 36 }, (_, i) => i * 10);
const VISION_CHROMAS = [0.07, 0.11, 0.15, 0.19];
const VISION_LIGHTNESS: ReadonlyArray<readonly [number, number]> = [
    [0.36, 0.95],
    [0.4, 0.92],
    [0.46, 0.86],
    [0.52, 0.8],
    [0.56, 0.76],
    [0.6, 0.72],
    [0.63, 0.69],
];

/* How much full colour vision weighs in a palette for one deficiency: a
   pair 12 apart for everyone else counts as much as one 8 apart for its
   reader, so a series stays clear to the people they share the chart with. */
const VISION_NORMAL = 9;

export type Deficiency = Exclude<Vision, 'normal'>;

/* The palette for readers with one deficiency, for <html data-vision> set to
   it. With only that vision to serve, it keeps every pair apart, not only
   neighbours: the primary, then the seven from the pool that stand furthest
   apart from it and from each other as that reader sees them, weighed with
   full colour vision. It starts from the pool's furthest-first choice, then
   swaps a colour for a pool colour while that brings the pairs apart, as
   `measure` says. Neighbours come in the order that keeps each one
   furthest from the last. */
/* The pool's colours that hold 3:1 on every surface, light and dark. */
export function visionPool(theme: Theme): { light: string; dark: string }[] {
    const seenPool = new Set<string>();
    const pool: { light: string; dark: string }[] = [];
    for (const h of VISION_HUES) {
        for (const c of VISION_CHROMAS) {
            for (const [ll, ld] of VISION_LIGHTNESS) {
                const colour = {
                    light: onSurfaces(theme, 'light', ll, c, h),
                    dark: onSurfaces(theme, 'dark', ld, c, h),
                };
                const key = `${colour.light}${colour.dark}`;
                if (
                    seenPool.has(key) ||
                    !MODES.every((m) => holds(theme, m, colour[m]))
                ) {
                    continue;
                }
                seenPool.add(key);
                pool.push(colour);
            }
        }
    }
    return pool;
}

export function visionPalette(
    theme: Theme,
    vision: Deficiency,
    pool = visionPool(theme),
): ChartColors {
    const colours = [primaryOf(theme), ...pool];
    const n = colours.length;
    const looks = colours.map((c) =>
        MODES.map((m) => [seen(c[m], vision), seen(c[m], 'normal')] as const),
    );
    const scores = new Float64Array(n * n).fill(Number.NaN);
    const score = (i: number, j: number) => {
        let v = scores[i * n + j] as number;
        if (Number.isNaN(v)) {
            v = Number.POSITIVE_INFINITY;
            for (let m = 0; m < MODES.length; m++) {
                const [a, b] = [looks[i]?.[m], looks[j]?.[m]];
                if (!a || !b) continue;
                const d = (x: Rgb, y: Rgb) =>
                    Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
                v = Math.min(
                    v,
                    d(a[0], b[0]) / CHART_CVD,
                    d(a[1], b[1]) / VISION_NORMAL,
                );
            }
            scores[i * n + j] = v;
            scores[j * n + i] = v;
        }
        return v;
    };
    // A palette's closest pair, and its closeness: the sum over pairs of
    // their score to the power −4, which the closest pairs dominate.
    const measure = (picked: number[]) => {
        let [closest, sum] = [Number.POSITIVE_INFINITY, 0];
        for (let a = 0; a < picked.length; a++) {
            for (let b = a + 1; b < picked.length; b++) {
                const v = score(picked[a] as number, picked[b] as number);
                closest = Math.min(closest, v);
                sum += v ** -4;
            }
        }
        return { closest, sum };
    };
    const picked = [0];
    while (picked.length < CHART_SLOTS) {
        let [best, bestApart] = [-1, -1];
        for (let c = 1; c < n; c++) {
            if (picked.includes(c)) continue;
            const nearest = Math.min(...picked.map((p) => score(p, c)));
            if (nearest > bestApart) [best, bestApart] = [c, nearest];
        }
        picked.push(best);
    }
    // Swap while a swap lowers the closeness, then while one moves the
    // closest pair further apart, or keeps it and lowers the closeness.
    let current = measure(picked);
    for (const better of [
        (next: typeof current) => next.sum < current.sum - 1e-12,
        (next: typeof current) =>
            next.closest > current.closest + 1e-12 ||
            (next.closest >= current.closest - 1e-12 &&
                next.sum < current.sum - 1e-12),
    ]) {
        for (let pass = 0, swapped = true; swapped && pass < 20; pass++) {
            swapped = false;
            for (let slot = 1; slot < CHART_SLOTS; slot++) {
                // The pairs without this slot, measured once; a candidate
                // adds its pairs with the others.
                const others = picked.filter((_, i) => i !== slot);
                const rest = measure(others);
                for (let c = 1; c < n; c++) {
                    if (picked.includes(c)) continue;
                    let [closest, sum] = [rest.closest, rest.sum];
                    for (const o of others) {
                        const v = score(c, o);
                        closest = Math.min(closest, v);
                        sum += v ** -4;
                    }
                    const next = { closest, sum };
                    if (better(next)) {
                        picked[slot] = c;
                        [current, swapped] = [next, true];
                    }
                }
            }
        }
    }
    const order = [0];
    const rest = picked.slice(1);
    while (rest.length > 0) {
        const last = order[order.length - 1] as number;
        const next = rest.reduce((a, b) =>
            score(last, b) > score(last, a) ? b : a,
        );
        order.push(next);
        rest.splice(rest.indexOf(next), 1);
    }
    const pick = (m: Mode) => order.map((i) => colours[i]?.[m] as string);
    return { light: pick('light'), dark: pick('dark') };
}

/* The palettes <html data-vision> picks: one per deficiency, and one safe
   for all three when the page doesn't know which its reader has. */
export const CHART_VISIONS = [
    'protanopia',
    'deuteranopia',
    'tritanopia',
    'colorblind',
] as const;
export type ChartVision = (typeof CHART_VISIONS)[number];

export function chartVisions(theme: Theme): Record<ChartVision, ChartColors> {
    const pool = visionPool(theme);
    return {
        protanopia: visionPalette(theme, 'protanopia', pool),
        deuteranopia: visionPalette(theme, 'deuteranopia', pool),
        tritanopia: visionPalette(theme, 'tritanopia', pool),
        colorblind: colorblindPalette(theme),
    };
}

export type ChartFailure = {
    /* The palette: the default, or the one for a data-vision. */
    palette: 'default' | ChartVision;
    scheme: 'light' | 'dark';
    /* The tokens: one on a surface, or a pair. */
    tokens: [string, string];
    /* What fails: contrast, or the vision the pair is too close in. */
    check: 'contrast' | Vision;
    value: number;
};

/* Every pair of slots, for the palettes of one deficiency. */
const ALL_PAIRS: ReadonlyArray<readonly [number, number]> = Array.from(
    { length: CHART_SLOTS },
    (_, i) =>
        Array.from(
            { length: CHART_SLOTS - i - 1 },
            (_, k) => [i, i + k + 1] as const,
        ),
).flat();

/* What each palette must pass, besides 3:1 on every surface: the default,
   its checked pairs for full colour vision; one deficiency's, every pair as
   its reader sees it; the colour-blind one, its checked pairs in every
   vision. */
export const CHART_GATES: Record<
    'default' | ChartVision,
    {
        pairs: ReadonlyArray<readonly [number, number]>;
        visions: readonly Vision[];
    }
> = {
    default: { pairs: CHART_PAIRS, visions: ['normal'] },
    protanopia: { pairs: ALL_PAIRS, visions: ['protanopia'] },
    deuteranopia: { pairs: ALL_PAIRS, visions: ['deuteranopia'] },
    tritanopia: { pairs: ALL_PAIRS, visions: ['tritanopia'] },
    colorblind: { pairs: CHART_PAIRS, visions: VISIONS },
};

/* Each chart colour below 3:1 on a surface, and each pair too close for
   its palette's gate, light and dark, in the default palette and each
   data-vision one; each inverse chart colour, the other scheme's, below 3:1
   on the inverse surface; a missing colour or palette too. */
export function checkChart(theme: Theme): ChartFailure[] {
    const failures: ChartFailure[] = [];
    const token = (i: number) => `--chart-${i + 1}`;
    for (const palette of ['default', ...CHART_VISIONS] as const) {
        const colours =
            palette === 'default' ? undefined : theme.visions?.[palette];
        if (palette !== 'default' && !colours) {
            throw new Error(`no ${palette} chart palette`);
        }
        const { pairs, visions } = CHART_GATES[palette];
        for (const scheme of MODES) {
            const value = (i: number) => {
                const hex = colours
                    ? colours[scheme][i]
                    : theme[scheme][token(i)];
                if (!hex)
                    throw new Error(`${scheme} has no ${palette} ${token(i)}`);
                return hex;
            };
            for (let i = 0; i < CHART_SLOTS; i++) {
                const inverse = `--inverse-chart-${i + 1}`;
                const hex = colours
                    ? colours[other(scheme)][i]
                    : theme[scheme][inverse];
                if (!hex)
                    throw new Error(`${scheme} has no ${palette} ${inverse}`);
                const ratio = contrast(
                    hex,
                    theme[scheme]['--inverse-surface'] as string,
                );
                if (ratio < CHART_CONTRAST) {
                    failures.push({
                        palette,
                        scheme,
                        tokens: [inverse, '--inverse-surface'],
                        check: 'contrast',
                        value: ratio,
                    });
                }
            }
            for (let i = 0; i < CHART_SLOTS; i++) {
                for (const on of SURFACES) {
                    const ratio = contrast(
                        value(i),
                        theme[scheme][on] as string,
                    );
                    if (ratio < CHART_CONTRAST) {
                        failures.push({
                            palette,
                            scheme,
                            tokens: [token(i), on],
                            check: 'contrast',
                            value: ratio,
                        });
                    }
                }
            }
            for (const [i, j] of pairs) {
                for (const vision of visions) {
                    const d = distance(value(i), value(j), vision);
                    const gate = vision === 'normal' ? CHART_NORMAL : CHART_CVD;
                    if (d < gate) {
                        failures.push({
                            palette,
                            scheme,
                            tokens: [token(i), token(j)],
                            check: vision,
                            value: d,
                        });
                    }
                }
            }
        }
    }
    return failures;
}

/* A failure in words, for the build's error and the generator's. */
export const describeChartFailure = (f: ChartFailure) =>
    `${f.palette === 'default' ? '' : `${f.palette} palette, `}${
        f.check === 'contrast'
            ? `${f.scheme} ${f.tokens[0]} on ${f.tokens[1]}, ${f.value.toFixed(2)}:1`
            : `${f.scheme} ${f.tokens[0]} and ${f.tokens[1]} under ${f.check}, ${f.value.toFixed(1)} apart`
    }`;

/* WCAG 2 contrast of two hex colours. */
export function contrast(a: string, b: string): number {
    const [x, y] = [a, b].map((hex) =>
        luminanceOf(parseHex(hex).map(toLinear) as Rgb),
    ) as [number, number];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const SURFACES = [
    '--background',
    '--surface',
    '--surface-variant',
    '--surface-container-lowest',
    '--surface-container-low',
    '--surface-container',
    '--surface-container-high',
    '--surface-container-highest',
];

/* The text the elements set straight on a surface: body and muted text, the
   link and placeholder tones, and each accent role, which headings, badges
   and text buttons use as text. */
const TEXTS = [
    '--on-surface',
    '--on-surface-variant',
    '--ref-primary-40',
    '--ref-neutral-60',
    '--primary',
    '--secondary',
    '--tertiary',
    '--error',
    '--success',
    '--warning',
];

/* Each pair the theme must hold at 4.5:1, text first. */
export const PAIRS: ReadonlyArray<readonly [string, string]> = [
    ...TEXTS.flatMap((text) => SURFACES.map((on) => [text, on] as const)),
    ...[
        'primary',
        'secondary',
        'tertiary',
        'error',
        'success',
        'warning',
    ].flatMap(
        (role) =>
            [
                [`--on-${role}`, `--${role}`],
                [`--on-${role}-container`, `--${role}-container`],
            ] as const,
    ),
    ['--on-background', '--background'],
    ['--inverse-on-surface', '--inverse-surface'],
    ['--inverse-primary', '--inverse-surface'],
];

export const AA = 4.5;

/* Each pair below AA, in either scheme. */
export function checkContrast(theme: Theme): ContrastFailure[] {
    return (['light', 'dark'] as const).flatMap((scheme) =>
        PAIRS.map(([text, on]) => {
            const [fg, bg] = [theme[scheme][text], theme[scheme][on]];
            if (!fg || !bg)
                throw new Error(`${scheme} has no ${!fg ? text : on}`);
            return { scheme, text, on, ratio: contrast(fg, bg) };
        }).filter(({ ratio }) => ratio < AA),
    );
}

/* Where the dark roles apply: under a dark system unless <html
   data-scheme="light">, and always under <html data-scheme="dark">, on <html>
   and below it. In :where(), so a rule keeps its selector's specificity. */
const SYSTEM_DARK =
    ":where(:root:not([data-scheme='light']), :root:not([data-scheme='light']) *)";
const CHOSEN_DARK =
    ":where(:root[data-scheme='dark'], :root[data-scheme='dark'] *)";

/* The theme as a stylesheet, light then dark. `root` also applies it where
   no data-theme is set, as the default theme is, and `source` says what wrote
   it, for its header. */
export function themeCss(
    name: string,
    seed: string,
    theme: Theme,
    {
        root = false,
        source = `\`pnpm generate:theme ${seed.toLowerCase()} --name ${name}\``,
    }: { root?: boolean; source?: string } = {},
): string {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
        throw new Error(
            `theme names are lowercase letters, digits and hyphens: ${name}`,
        );
    }
    const block = (scheme: Scheme, indent: string) =>
        Object.entries(scheme)
            .map(([token, value]) => `${indent}${token}: ${value};`)
            .join('\n');
    const selector = (indent: string, when = '') =>
        [...(root ? [':where(:root)'] : []), `[data-theme='${name}']`]
            .map((part) => `${indent}${part}${when}`)
            .join(',\n');
    // Each data-vision palette: its light colours, then its dark ones where
    // the dark roles apply, after the theme's own, so they take their place.
    const visions = CHART_VISIONS.map((vision) => {
        const colours = theme.visions?.[vision];
        if (!colours) return '';
        const chart = (mode: Mode, indent: string) =>
            colours[mode]
                .map(
                    (hex, i) =>
                        `${indent}--chart-${i + 1}: ${hex};\n${indent}--inverse-chart-${i + 1}: ${colours[other(mode)][i]};`,
                )
                .join('\n');
        const on = `[data-vision='${vision}']`;
        return `
${selector('', `:where(:root${on}, :root${on} *)`)} {
${chart('light', '    ')}
}

@media (prefers-color-scheme: dark) {
${selector('    ', `:where(:root:not([data-scheme='light'])${on}, :root:not([data-scheme='light'])${on} *)`)} {
${chart('dark', '        ')}
    }
}

${selector('', `:where(:root[data-scheme='dark']${on}, :root[data-scheme='dark']${on} *)`)} {
${chart('dark', '    ')}
}
`;
    }).join('');
    return `/* The ${name} colour theme, generated from ${seed.toLowerCase()} by ${source}.
   Every text role meets WCAG AA, 4.5:1, on every surface, light and dark,
   and every chart colour 3:1, its neighbours apart for full colour vision;
   the inverse chart colours, the other scheme's, hold 3:1 on the inverse
   surface, for an ink card.
   Dark applies where the system is dark and <html data-scheme> is not light,
   or where it is dark. <html data-vision> swaps in chart colours for
   protanopia, deuteranopia, tritanopia, or all three ("colorblind"). Change
   the seed rather than a value here. */

${selector('')} {
${block(theme.light, '    ')}
}

@media (prefers-color-scheme: dark) {
${selector('    ', SYSTEM_DARK)} {
${block(theme.dark, '        ')}
    }
}

${selector('', CHOSEN_DARK)} {
${block(theme.dark, '    ')}
}
${visions}`;
}
