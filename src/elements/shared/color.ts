/* Colour maths for the colour picker, hand-rolled as the library asks: hex text
   in and out, sRGB to HSV and back, any CSS colour read through the browser,
   and a short English description of a colour for assistive technology. */

/** A colour in sRGB: channels 0 to 255, alpha 0 to 1. */
export interface Rgba {
    r: number;
    g: number;
    b: number;
    a: number;
}

/** A colour as hue (0 to 360), saturation and value (0 to 1). */
export interface Hsv {
    h: number;
    s: number;
    v: number;
}

const HEX = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** Hex text, with or without `#`, of 3, 4, 6 or 8 digits; else `null`. */
export function parseHex(text: string): Rgba | null {
    const match = HEX.exec(text.trim());
    if (!match) return null;
    let digits = match[1] as string;
    if (digits.length <= 4) digits = [...digits].map((d) => d + d).join('');
    const channel = (i: number) => Number.parseInt(digits.slice(i, i + 2), 16);
    return {
        r: channel(0),
        g: channel(2),
        b: channel(4),
        a: digits.length === 8 ? channel(6) / 255 : 1,
    };
}

// Words a CSS colour accepts that name no colour of their own.
const KEYWORDS = new Set([
    'currentcolor',
    'inherit',
    'initial',
    'unset',
    'revert',
    'revert-layer',
]);

let context: CanvasRenderingContext2D | null | undefined;

/* A colour the browser parses, as one pixel painted on a canvas: any CSS colour,
   whatever its space, comes back in sRGB, clipped to it. */
function parseCss(text: string): Rgba | null {
    if (typeof document === 'undefined' || typeof CSS === 'undefined') {
        return null;
    }
    const css = text.trim();
    if (!css || KEYWORDS.has(css.toLowerCase())) return null;
    if (!CSS.supports('color', css)) return null;
    context ??= document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
}

/**
 * Any colour: hex with or without `#`, else a CSS colour the browser parses,
 * such as `red`, `rgb(…)` or `oklch(…)`. On the server only hex is read.
 */
export function parseColor(text: string): Rgba | null {
    return parseHex(text) ?? parseCss(text);
}

const pair = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
        .toString(16)
        .padStart(2, '0');

/** `#rrggbb`, or `#rrggbbaa` with `alpha` when the colour isn't opaque. */
export function toHex(color: Rgba, alpha = false): string {
    const hex = `#${pair(color.r)}${pair(color.g)}${pair(color.b)}`;
    return alpha && color.a < 1 ? hex + pair(color.a * 255) : hex;
}

/** Any colour as `#rrggbb` (or `#rrggbbaa` with `alpha`), or `null`. */
export function normalizeColor(text: unknown, alpha = false): string | null {
    if (typeof text !== 'string') return null;
    const color = parseColor(text);
    return color ? toHex(color, alpha) : null;
}

/** HSV from sRGB; a grey keeps `hue`, which it has none of its own. */
export function rgbToHsv({ r, g, b }: Rgba, hue = 0): Hsv {
    const [R, G, B] = [r / 255, g / 255, b / 255];
    const max = Math.max(R, G, B);
    const delta = max - Math.min(R, G, B);
    let h = hue;
    if (delta > 0) {
        if (max === R) h = 60 * (((G - B) / delta + 6) % 6);
        else if (max === G) h = 60 * ((B - R) / delta + 2);
        else h = 60 * ((R - G) / delta + 4);
    }
    return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** sRGB from HSV, with alpha `a`. */
export function hsvToRgb({ h, s, v }: Hsv, a = 1): Rgba {
    const f = (n: number) => {
        const k = (n + h / 60) % 6;
        return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
    };
    return { r: f(5), g: f(3), b: f(1), a };
}

/** The relative luminance of a colour, as WCAG defines it: 0 for black, 1 for white. */
export function luminance({ r, g, b }: Rgba): number {
    const lin = (c: number) => {
        const x = c / 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

// Hue names by the hue each ends at, in HSL degrees.
const HUES: ReadonlyArray<[number, string]> = [
    [10, 'red'],
    [45, 'orange'],
    [65, 'yellow'],
    [90, 'yellow green'],
    [150, 'green'],
    [195, 'cyan'],
    [255, 'blue'],
    [285, 'purple'],
    [330, 'magenta'],
    [350, 'pink'],
    [360, 'red'],
];

/** The name of a hue, in degrees, such as `blue`. */
export function hueName(hue: number): string {
    const h = ((hue % 360) + 360) % 360;
    return HUES.find(([end]) => h < end)?.[1] ?? 'red';
}

/**
 * A short English description of a colour, such as `dark orange`,
 * `light greyish blue` or `white`: what a screen reader says for a swatch or
 * the colour area, where a hex code would be spelt out.
 */
export function colorName(color: Rgba): string {
    const r = color.r / 255;
    const g = color.g / 255;
    const b = color.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    const { h } = rgbToHsv(color);
    const lightness =
        l < 0.2
            ? 'very dark'
            : l < 0.35
              ? 'dark'
              : l > 0.88
                ? 'very light'
                : l > 0.7
                  ? 'light'
                  : '';
    let name: string;
    if (s < 0.1 || d < 0.04) {
        if (l < 0.06) return 'black';
        if (l > 0.96) return 'white';
        name = 'grey';
    } else {
        name = hueName(h);
        if ((name === 'orange' || name === 'red') && l < 0.4 && h > 10) {
            name = 'brown';
        }
        if (s < 0.35) name = `greyish ${name}`;
        else if (s > 0.8 && l > 0.35 && l < 0.65) name = `vibrant ${name}`;
    }
    return [lightness, name].filter(Boolean).join(' ');
}
