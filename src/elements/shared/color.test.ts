import { describe, expect, it } from 'vitest';
import {
    colorName,
    hsvToRgb,
    hueName,
    luminance,
    normalizeColor,
    parseColor,
    parseHex,
    rgbToHsv,
    toHex,
} from './color.js';

describe('parseHex', () => {
    it('reads 3, 4, 6 and 8 digits, with or without #, in any case', () => {
        expect(parseHex('#abc')).toEqual({ r: 170, g: 187, b: 204, a: 1 });
        expect(parseHex('E87A5D')).toEqual({ r: 232, g: 122, b: 93, a: 1 });
        expect(parseHex(' #ff000080 ')).toEqual({
            r: 255,
            g: 0,
            b: 0,
            a: 128 / 255,
        });
        expect(parseHex('#f008')?.a).toBeCloseTo(136 / 255);
    });

    it('reads nothing else', () => {
        for (const text of ['', '#', '#ab', '#abcde', 'red', '#gggggg']) {
            expect(parseHex(text), text).toBeNull();
        }
    });
});

describe('parseColor', () => {
    it('reads any CSS colour the browser parses, clipped to sRGB', () => {
        expect(parseColor('teal')).toEqual({ r: 0, g: 128, b: 128, a: 1 });
        expect(parseColor('rgb(255 0 0 / 50%)')?.a).toBeCloseTo(0.5, 2);
        expect(toHex(parseColor('hsl(120 100% 25%)') as never)).toBe('#008000');
        expect(toHex(parseColor('color(display-p3 1 0 0)') as never)).toBe(
            '#ff0000',
        );
    });

    it('reads no keyword that names no colour of its own, and no text', () => {
        for (const text of ['currentcolor', 'inherit', 'nope', '']) {
            expect(parseColor(text), text).toBeNull();
        }
    });
});

describe('toHex and normalizeColor', () => {
    it('write #rrggbb, and #rrggbbaa only with alpha and a colour that isn’t opaque', () => {
        const half = { r: 255, g: 0, b: 0, a: 0.5 };
        expect(toHex(half)).toBe('#ff0000');
        expect(toHex(half, true)).toBe('#ff000080');
        expect(toHex({ ...half, a: 1 }, true)).toBe('#ff0000');
        expect(normalizeColor('#ABC')).toBe('#aabbcc');
        expect(normalizeColor(42)).toBeNull();
    });
});

describe('HSV', () => {
    it('round-trips sRGB', () => {
        for (const hex of ['#e87a5d', '#000000', '#ffffff', '#6b86b3']) {
            const rgb = parseHex(hex) as never;
            expect(toHex(hsvToRgb(rgbToHsv(rgb)))).toBe(hex);
        }
    });

    it('keeps the hue it is given for a grey', () => {
        expect(rgbToHsv({ r: 128, g: 128, b: 128, a: 1 }, 210).h).toBe(210);
        expect(rgbToHsv({ r: 0, g: 0, b: 255, a: 1 }, 10).h).toBe(240);
    });
});

describe('names', () => {
    it('names a hue', () => {
        expect(hueName(0)).toBe('red');
        expect(hueName(30)).toBe('orange');
        expect(hueName(210)).toBe('blue');
        expect(hueName(359)).toBe('red');
        expect(hueName(-20)).toBe('pink');
    });

    it('describes a colour by its lightness, chroma and hue', () => {
        const name = (hex: string) => colorName(parseHex(hex) as never);
        expect(name('#000000')).toBe('black');
        expect(name('#ffffff')).toBe('white');
        expect(name('#808080')).toBe('grey');
        expect(name('#ff0000')).toBe('vibrant red');
        expect(name('#5c3a1e')).toBe('dark brown');
        expect(name('#6b86b3')).toBe('greyish blue');
        expect(name('#e87a5d')).toBe('orange');
        expect(name('#cce5ff')).toBe('very light blue');
    });

    it('measures luminance as WCAG does', () => {
        expect(luminance({ r: 0, g: 0, b: 0, a: 1 })).toBe(0);
        expect(luminance({ r: 255, g: 255, b: 255, a: 1 })).toBe(1);
    });
});
