/* Bundles each `./wc/<name>` subpath on its own, as a consumer's bundler would,
   and checks in Chromium that `hmi-<name>` is defined once the bundle runs.
   A bare `import '@ninoverse/hmi-components/wc/<name>'` keeps only what
   `sideEffects` in package.json marks, so a module it misses is tree-shaken
   away and the element never registers. The subpaths that define no element,
   such as `./wc/theme` and `./wc/chart-data`, are bundled alone too, and must
   not pull in Lit: a Server Component or Node imports them. Run after
   `pnpm build`. */
import { mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));

// The modules that define no element; the barrel defines them all.
const modules = ['theme', 'chart-data'];
const names = Object.keys(pkg.exports)
    .filter((key) => key.startsWith('./wc/'))
    .map((key) => key.slice('./wc/'.length))
    .filter((name) => !modules.includes(name));

// A consumer's project, with the package installed in node_modules by symlink,
// so the bundler reads the package's own package.json, sideEffects included.
const app = await mkdtemp(join(tmpdir(), 'hmi-subpaths-'));
await mkdir(join(app, 'node_modules', '@ninoverse'), { recursive: true });
await symlink(root, join(app, 'node_modules', pkg.name), 'dir');

async function bundle(name, source = `import '${pkg.name}/wc/${name}';`) {
    const entry = '\0entry';
    const output = await build({
        root: app,
        configFile: false,
        logLevel: 'silent',
        plugins: [
            {
                name: 'entry',
                resolveId: (id) => (id === entry ? id : null),
                load: (id) => (id === entry ? source : null),
            },
        ],
        build: {
            write: false,
            minify: false,
            rollupOptions: {
                input: entry,
                // Keep what the entry exports, so a module subpath's exports
                // survive tree-shaking, as they would in an app that uses them.
                preserveEntrySignatures: 'exports-only',
                output: { inlineDynamicImports: true },
            },
        },
    });
    const [result] = Array.isArray(output) ? output : [output];
    return result.output.find((file) => file.type === 'chunk');
}

const browser = await chromium.launch();
const failures = [];
try {
    for (const name of modules) {
        const chunk = await bundle(
            name,
            `export * from '${pkg.name}/wc/${name}';`,
        );
        const lit = Object.keys(chunk.modules).filter((id) =>
            /[\\/]node_modules[\\/](@lit|lit|lit-html|lit-element)[\\/]/.test(
                id,
            ),
        );
        if (lit.length > 0 || chunk.exports.length === 0) {
            failures.push(name);
            console.error(
                `✗ ./wc/${name}: ${lit.length ? `pulls in Lit, through ${lit[0]}` : 'exports nothing'}`,
            );
        }
    }
    for (const name of names) {
        const { code } = await bundle(name);
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.setContent('<!doctype html><html><body></body></html>');
        await page.addScriptTag({ type: 'module', content: code });
        // An inserted module script runs in a later task, after addScriptTag
        // returns: wait for the element rather than look for it at once.
        const defined = await page
            .waitForFunction(
                (tag) => customElements.get(tag) !== undefined,
                `hmi-${name}`,
                { timeout: 10_000 },
            )
            .then(
                () => true,
                () => false,
            );
        await page.close();
        if (!defined || errors.length > 0) {
            failures.push(name);
            console.error(
                `✗ ./wc/${name}: hmi-${name} ${defined ? 'defined' : 'not defined'}` +
                    ` (${code.length} bytes)${errors.length ? `, ${errors.join('; ')}` : ''}`,
            );
        }
    }
} finally {
    await browser.close();
    await rm(app, { recursive: true, force: true });
}

if (failures.length > 0) {
    console.error(
        `${failures.length} of ${names.length + modules.length} subpaths fail on their own.`,
    );
    process.exit(1);
}
console.log(
    `All ${names.length} ./wc element subpaths register their element on their own,` +
        ` and the ${modules.length} others load without Lit.`,
);
