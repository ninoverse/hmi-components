/* pnpm generate:theme <seed> --name <name> [--out <file>]

   Writes a colour theme, light and dark, from one seed colour, as
   theme-from-seed.ts derives it, to <file> or to standard output. It fails,
   writing nothing, when a text role misses WCAG AA on a surface, or when no
   chart palette passes its checks. */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
    AA,
    checkChart,
    checkContrast,
    describeChartFailure,
    generateTheme,
    themeCss,
} from './theme-from-seed.ts';

const usage =
    'usage: pnpm generate:theme <seed, such as #3a6ea5> --name <name> [--out <file>]';

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { name: { type: 'string' }, out: { type: 'string' } },
});
const [seed] = positionals;
if (!seed || !values.name || positionals.length > 1) {
    console.error(usage);
    process.exit(1);
}

try {
    const theme = generateTheme(seed);
    const failures = checkContrast(theme);
    if (failures.length > 0) {
        console.error(`Below ${AA}:1, so nothing was written:`);
        for (const f of failures) {
            console.error(
                `  ${f.scheme}: ${f.text} on ${f.on}, ${f.ratio.toFixed(2)}:1`,
            );
        }
        process.exit(1);
    }
    const chart = checkChart(theme);
    if (chart.length > 0) {
        console.error('No chart palette passes, so nothing was written:');
        for (const f of chart) console.error(`  ${describeChartFailure(f)}`);
        process.exit(1);
    }
    const css = themeCss(values.name, seed, theme);
    if (values.out) {
        writeFileSync(values.out, css);
        console.error(`Wrote ${values.out}`);
    } else process.stdout.write(css);
} catch (error) {
    console.error((error as Error).message);
    console.error(usage);
    process.exit(1);
}
