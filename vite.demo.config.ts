import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { colorThemes } from './scripts/color-themes-plugin';

const dirname = fileURLToPath(new URL('.', import.meta.url));
const outDir = resolve(dirname, 'dist-site/demo');

/* The all-elements page is examples/elements.html, which loads the drop-in
   bundle from ../dist/. It is copied to /demo/all/ with the bundle and the
   CSS beside it, so `pnpm build:elements` must run first (build:demo does). */
function allElementsPage(): Plugin {
    return {
        name: 'all-elements-page',
        apply: 'build',
        closeBundle() {
            const target = resolve(outDir, 'all');
            mkdirSync(target, { recursive: true });
            const page = readFileSync(
                resolve(dirname, 'examples/elements.html'),
                'utf8',
            );
            writeFileSync(
                resolve(target, 'index.html'),
                page.replaceAll('../dist/', './'),
            );
            cpSync(
                resolve(dirname, 'dist/hmi-elements.iife.js'),
                resolve(target, 'hmi-elements.iife.js'),
            );
            cpSync(
                resolve(dirname, 'public/css/themes'),
                resolve(target, 'themes'),
                { recursive: true },
            );
            cpSync(
                resolve(dirname, 'public/css/base.css'),
                resolve(target, 'base.css'),
            );
        },
    };
}

/* The demo pages under /demo/ on the docs site, Storybook being at /. Each
   page is an entry and imports only the elements it uses, from source. */
export default defineConfig({
    root: resolve(dirname, 'demo'),
    base: '/demo/',
    publicDir: false,
    // Standard decorators with `accessor` (the Lit elements) must be lowered by
    // esbuild before Rollup parses the output.
    esbuild: { target: 'es2022' },
    // React only for the pages written with the wrappers, which are .tsx.
    plugins: [colorThemes(), react({ include: /\.tsx$/ }), allElementsPage()],
    build: {
        outDir,
        emptyOutDir: true,
        target: 'es2022',
        rollupOptions: {
            input: {
                index: resolve(dirname, 'demo/index.html'),
                dashboard: resolve(dirname, 'demo/dashboard/index.html'),
                control: resolve(dirname, 'demo/control/index.html'),
                alarms: resolve(dirname, 'demo/alarms/index.html'),
                settings: resolve(dirname, 'demo/settings/index.html'),
                inbox: resolve(dirname, 'demo/inbox/index.html'),
                typography: resolve(dirname, 'demo/typography/index.html'),
                ideas: resolve(dirname, 'demo/ideas/index.html'),
                'ideas-forms': resolve(dirname, 'demo/ideas/forms/index.html'),
                'ideas-actions': resolve(
                    dirname,
                    'demo/ideas/actions/index.html',
                ),
                'ideas-display': resolve(
                    dirname,
                    'demo/ideas/display/index.html',
                ),
                'ideas-layout': resolve(
                    dirname,
                    'demo/ideas/layout/index.html',
                ),
                'ideas-charts': resolve(
                    dirname,
                    'demo/ideas/charts/index.html',
                ),
                'ideas-diagrams': resolve(
                    dirname,
                    'demo/ideas/diagrams/index.html',
                ),
                'ideas-media': resolve(dirname, 'demo/ideas/media/index.html'),
                'ideas-mockup-tools': resolve(
                    dirname,
                    'demo/ideas/mockup-tools/index.html',
                ),
            },
        },
    },
});
