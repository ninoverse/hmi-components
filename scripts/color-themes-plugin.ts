import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { colorThemeSeeds } from '../src/configs/themes.ts';
import {
    checkChart,
    checkContrast,
    describeChartFailure,
    generateTheme,
    themeCss,
} from './theme-from-seed.ts';

const dir = fileURLToPath(
    new URL('../public/css/themes/color/', import.meta.url),
);

/* Writes public/css/themes/color/<name>.css for each built-in colour theme,
   from its seed in src/configs/themes.ts. The files are generated, and
   gitignored, so every Vite config that serves or reads them, the dev server,
   the builds, Storybook, the demo pages and the tests, writes them first. A
   seed whose theme misses AA, or whose chart colours can't pass, stops the
   build. A file already current is left
   alone, so a watcher sees no change. */
export function writeColorThemes(): void {
    mkdirSync(dir, { recursive: true });
    for (const [name, seed] of Object.entries(colorThemeSeeds)) {
        const theme = generateTheme(seed);
        const failures = checkContrast(theme);
        if (failures.length > 0) {
            throw new Error(
                `the ${name} colour theme misses AA: ${failures
                    .map(
                        (f) =>
                            `${f.scheme} ${f.text} on ${f.on}, ${f.ratio.toFixed(2)}:1`,
                    )
                    .join('; ')}`,
            );
        }
        const chart = checkChart(theme);
        if (chart.length > 0) {
            throw new Error(
                `the ${name} colour theme has no chart palette that passes: ${chart
                    .map(describeChartFailure)
                    .join('; ')}`,
            );
        }
        const css = themeCss(name, seed, theme, {
            root: name === 'default',
            source: 'the build, from colorThemeSeeds in src/configs/themes.ts',
        });
        const file = resolve(dir, `${name}.css`);
        if (!existsSync(file) || readFileSync(file, 'utf8') !== css) {
            writeFileSync(file, css);
        }
    }
}

export function colorThemes(): Plugin {
    return { name: 'color-themes', config: writeColorThemes };
}
