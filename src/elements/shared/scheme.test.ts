/// <reference types="vite/client" />
// The Playwright provider's types give `cdp()` its `send`.
/// <reference types="@vitest/browser-playwright" />
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import baseCss from '../../../public/css/base.css?inline';
import blackColour from '../../../public/css/themes/color/black.css?inline';
import defaultColour from '../../../public/css/themes/color/default.css?inline';
import forestColour from '../../../public/css/themes/color/forest.css?inline';
import oceanColour from '../../../public/css/themes/color/ocean.css?inline';
import constantsCss from '../../../public/css/themes/constants.css?inline';
import glassCss from '../../../public/css/themes/material/glass.css?inline';
import liquidCss from '../../../public/css/themes/material/liquid.css?inline';
import defaultStructure from '../../../public/css/themes/structure/default.css?inline';
import journalStructure from '../../../public/css/themes/structure/journal.css?inline';
import pixelStructure from '../../../public/css/themes/structure/pixel.css?inline';
import roundedStructure from '../../../public/css/themes/structure/rounded.css?inline';
import sharpStructure from '../../../public/css/themes/structure/sharp.css?inline';

/* <html data-scheme> draws light or dark whatever the system's: in every
   look, a page that chooses a scheme reads every token the page whose system
   is in that scheme reads, and `system`, like no data-scheme, follows the
   system. The theme files write the dark tokens twice, under the media query
   and for data-scheme="dark", so this also keeps the two copies in step. */

const colours = ['default', 'ocean', 'forest', 'black'] as const;
const structures = ['default', 'rounded', 'sharp', 'pixel', 'journal'] as const;
const materials = ['solid', 'glass', 'liquid'] as const;
const schemes = ['light', 'dark'] as const;
type Scheme = (typeof schemes)[number];

const sheets = [
    constantsCss,
    defaultColour,
    oceanColour,
    forestColour,
    blackColour,
    defaultStructure,
    roundedStructure,
    sharpStructure,
    pixelStructure,
    journalStructure,
    glassCss,
    liquidCss,
    baseCss,
].join('\n');

// Every custom property the theme files set.
const tokens = [
    ...new Set([...sheets.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map(([, n]) => n)),
] as string[];

const html = document.documentElement;
const style = document.createElement('style');

async function system(scheme: Scheme) {
    await cdp().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-color-scheme', value: scheme }],
    });
}

function read(on: Element = html): Record<string, string> {
    const computed = getComputedStyle(on);
    return Object.fromEntries([
        // A custom property keeps its source's line breaks and indents.
        ...tokens.map((name) => [
            name,
            computed.getPropertyValue(name).trim().replace(/\s+/g, ' '),
        ]),
        ['color-scheme', computed.colorScheme],
    ]);
}

function choose(scheme: string | null) {
    if (scheme === null) html.removeAttribute('data-scheme');
    else html.setAttribute('data-scheme', scheme);
}

beforeAll(() => {
    style.textContent = sheets;
    document.head.append(style);
});

afterAll(async () => {
    style.remove();
    for (const name of [
        'data-theme',
        'data-structure',
        'data-material',
        'data-scheme',
    ]) {
        html.removeAttribute(name);
    }
    await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

describe('data-scheme draws its scheme whatever the system', () => {
    it('finds the tokens to compare', () => {
        expect(tokens).toContain('--primary');
        expect(tokens).toContain('--elevation-1');
        expect(tokens).toContain('--glass-surface');
        expect(tokens).toContain('--liquid-rim');
    });

    for (const colour of colours) {
        for (const structure of structures) {
            for (const material of materials) {
                it(`${colour} ${structure} ${material}`, async () => {
                    html.setAttribute('data-theme', colour);
                    html.setAttribute('data-structure', structure);
                    html.setAttribute('data-material', material);
                    const mismatches: string[] = [];
                    for (const wanted of schemes) {
                        choose(null);
                        await system(wanted);
                        const expected = read();
                        for (const host of schemes) {
                            await system(host);
                            for (const chosen of [wanted, 'system', null]) {
                                // `system` and no attribute follow the system.
                                if (chosen !== wanted && host !== wanted)
                                    continue;
                                choose(chosen);
                                const got = read();
                                const want =
                                    chosen === wanted
                                        ? {
                                              ...expected,
                                              'color-scheme': wanted,
                                          }
                                        : expected;
                                for (const name of Object.keys(want)) {
                                    if (got[name] !== want[name]) {
                                        mismatches.push(
                                            `${name} with data-scheme=${chosen} on a ${host} system: ${got[name]}, not ${want[name]}`,
                                        );
                                    }
                                }
                            }
                        }
                    }
                    choose(null);
                    expect(mismatches).toEqual([]);
                });
            }
        }
    }

    it('reaches inside an element, whose tokens come from <html>', async () => {
        html.setAttribute('data-theme', 'ocean');
        html.setAttribute('data-material', 'glass');
        const inner = document.createElement('div');
        document.body.append(inner);
        choose(null);
        await system('dark');
        const dark = read(inner);
        await system('light');
        choose('dark');
        expect(read(inner)).toEqual({ ...dark, 'color-scheme': 'dark' });
        inner.remove();
        choose(null);
    });
});
