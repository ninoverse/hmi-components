/* Regenerates the pre-upgrade block of public/css/base.css from
   custom-elements.json: every declared tag gets a `:not(:defined)` rule so
   server-rendered or not-yet-upgraded markup does not flash unstyled.
   Run through `pnpm cem` (after `cem analyze`). Idempotent. */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifestPath = resolve(root, 'custom-elements.json');
const cssPath = resolve(root, 'public/css/base.css');

const START = '/* @generated not-defined start */';
const END = '/* @generated not-defined end */';

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const tags = new Set();
for (const module of manifest.modules ?? []) {
    for (const declaration of module.declarations ?? []) {
        if (declaration.customElement && declaration.tagName) {
            tags.add(declaration.tagName);
        }
    }
}

/* hmi-visually-hidden is hidden from sight only: `visibility` would also take
   its text out of the accessibility tree, and leave its width in the line,
   until the module loads. It gets its own clip rule instead. */
const CLIPPED = 'hmi-visually-hidden';
const clipRule = `${CLIPPED}:not(:defined) {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    border: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}`;

const sorted = [...tags].sort();
const hidden = sorted.filter((tag) => tag !== CLIPPED);
const body =
    sorted.length === 0
        ? '/* no elements declared yet */'
        : `${hidden.map((tag) => `${tag}:not(:defined)`).join(',\n')} {\n    visibility: hidden;\n}${tags.has(CLIPPED) ? `\n\n${clipRule}` : ''}`;

const css = readFileSync(cssPath, 'utf8');
const start = css.indexOf(START);
const end = css.indexOf(END);
if (start === -1 || end === -1 || end < start) {
    throw new Error(`${cssPath}: missing the generated block markers`);
}

const next = `${css.slice(0, start + START.length)}\n${body}\n${css.slice(end)}`;
if (next !== css) {
    writeFileSync(cssPath, next);
    console.log(`base.css: ${sorted.length} :not(:defined) rule(s) written`);
}
