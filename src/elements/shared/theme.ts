import {
    type ColorTheme,
    colorThemes,
    type Material,
    materials,
    type Scheme,
    type Structure,
    schemes,
    structures,
    type Vision,
    visions,
} from '../../configs/themes.js';

export type { ColorTheme, Material, Scheme, Structure, Vision };
export { colorThemes, materials, schemes, structures, visions };

/** The five theme axes, as `<html>` carries them. */
export interface ThemeState {
    /** Colour theme, `data-theme`: one of `colorThemes`, or a name added with `registerColorTheme()`. */
    readonly theme: ColorTheme | (string & {});
    /** Structure theme, `data-structure`: shape, density, motion and type. */
    readonly structure: Structure;
    /** Surface material, `data-material`: the finish of panels. */
    readonly material: Material;
    /** Colour scheme, `data-scheme`: `light` or `dark`, or `system` to follow the system's, as a page with no `data-scheme` does. */
    readonly scheme: Scheme;
    /** Chart colours, `data-vision`: `default`, or colours for `protanopia`, `deuteranopia` or `tritanopia`, or `colorblind`, safe for all three. */
    readonly vision: Vision;
}

/** What `setTheme()` takes: the axes to change, the others stay as they are. */
export interface ThemeChange {
    /** A colour theme in `getColorThemes()`. */
    theme?: ThemeState['theme'] | undefined;
    /** One of `structures`. */
    structure?: Structure | undefined;
    /** One of `materials`. */
    material?: Material | undefined;
    /** One of `schemes`. */
    scheme?: Scheme | undefined;
    /** One of `visions`. */
    vision?: Vision | undefined;
}

/** Called with the new state after any axis changes. */
export type ThemeListener = (state: ThemeState) => void;

type Axis = keyof ThemeState;

const AXES: readonly Axis[] = [
    'theme',
    'structure',
    'material',
    'scheme',
    'vision',
];

const ATTRIBUTE: Record<Axis, string> = {
    theme: 'data-theme',
    structure: 'data-structure',
    material: 'data-material',
    scheme: 'data-scheme',
    vision: 'data-vision',
};

// The keys v5's `ThemeProvider` saved to, unchanged.
const STORAGE_KEY: Record<Axis, string> = {
    theme: 'hmi-theme',
    structure: 'hmi-structure',
    material: 'hmi-material',
    scheme: 'hmi-scheme',
    vision: 'hmi-vision',
};

/** The state of a page whose `<html>` carries no theme attribute, and what the server reports. */
export const defaultTheme: ThemeState = Object.freeze({
    theme: 'default',
    structure: 'default',
    material: 'solid',
    scheme: 'system',
    vision: 'default',
});

let snapshot: ThemeState = defaultTheme;
let knownColorThemes: readonly string[] = colorThemes;

const listeners = new Set<ThemeListener>();
let observer: MutationObserver | undefined;

// This module needs only a document, so it asks for that and not for Lit's
// `isServer`: it has no other use for Lit, and a test that runs a DOM under
// Node's export conditions would be switched off by it.
function documentRoot(): HTMLElement | undefined {
    return typeof document === 'undefined'
        ? undefined
        : document.documentElement;
}

// The values an axis takes: for the colour theme, the ones known now.
function allowed(axis: Axis): readonly string[] {
    return axis === 'theme'
        ? knownColorThemes
        : axis === 'structure'
          ? structures
          : axis === 'material'
            ? materials
            : axis === 'scheme'
              ? schemes
              : visions;
}

function accepts(axis: Axis, value: unknown): value is string {
    return (
        typeof value === 'string' &&
        value !== '' &&
        allowed(axis).includes(value)
    );
}

function readSaved(axis: Axis): string | null {
    try {
        return localStorage.getItem(STORAGE_KEY[axis]);
    } catch {
        // Storage is blocked (private mode, a sandboxed frame): nothing is saved.
        return null;
    }
}

function save(axis: Axis, value: string): void {
    try {
        localStorage.setItem(STORAGE_KEY[axis], value);
    } catch {
        // Blocked or full: the choice applies to this page and is not kept.
    }
}

function read(root: HTMLElement): ThemeState {
    const structure = root.getAttribute(ATTRIBUTE.structure);
    const material = root.getAttribute(ATTRIBUTE.material);
    const scheme = root.getAttribute(ATTRIBUTE.scheme);
    const vision = root.getAttribute(ATTRIBUTE.vision);
    return {
        theme: root.getAttribute(ATTRIBUTE.theme) || defaultTheme.theme,
        structure: accepts('structure', structure)
            ? (structure as Structure)
            : defaultTheme.structure,
        material: accepts('material', material)
            ? (material as Material)
            : defaultTheme.material,
        scheme: accepts('scheme', scheme)
            ? (scheme as Scheme)
            : defaultTheme.scheme,
        vision: accepts('vision', vision)
            ? (vision as Vision)
            : defaultTheme.vision,
    };
}

/**
 * The theme now on `<html>`. `data-theme` is read as it stands, empty or missing
 * meaning `'default'`; `data-structure`, `data-material`, `data-scheme` and
 * `data-vision` read as `'default'`, `'solid'`, `'system'` and `'default'` unless
 * they name a built-in. The same
 * object comes back until an axis changes, so it can be a
 * `useSyncExternalStore` snapshot. Without a document (on the server) it is
 * `defaultTheme`.
 *
 * @example
 * const { theme, structure, material, scheme, vision } = getTheme();
 */
export function getTheme(): ThemeState {
    const root = documentRoot();
    if (!root) return snapshot;
    const next = read(root);
    if (AXES.some((axis) => next[axis] !== snapshot[axis])) {
        snapshot = Object.freeze(next);
    }
    return snapshot;
}

// Tell the listeners when the page's theme is not what they last heard.
function refresh(): void {
    const before = snapshot;
    if (getTheme() === before) return;
    for (const listener of [...listeners]) listener(snapshot);
}

function onStorage(event: StorageEvent): void {
    const axis = AXES.find((candidate) => STORAGE_KEY[candidate] === event.key);
    if (!axis || !accepts(axis, event.newValue)) return;
    documentRoot()?.setAttribute(ATTRIBUTE[axis], event.newValue);
    refresh();
}

/**
 * Changes the axes it is given: sets `data-theme`, `data-structure`,
 * `data-material`, `data-scheme` and `data-vision` on `<html>` and saves each
 * to `localStorage` under `hmi-theme`, `hmi-structure`, `hmi-material`,
 * `hmi-scheme` and `hmi-vision`. Each axis is checked on its own, and one that
 * is not a known value is left alone, with no error: `structure`, `material`,
 * `scheme` and `vision` must be in `structures`, `materials`, `schemes` and
 * `visions`, and `theme` in `getColorThemes()`. Does nothing without a
 * document.
 *
 * @example
 * setTheme({ theme: 'ocean', material: 'glass' });
 * setTheme({ scheme: 'dark' }); // `'system'` follows the system again
 * setTheme({ vision: 'deuteranopia' }); // chart colours for deuteranopia
 */
export function setTheme(change: ThemeChange): void {
    const root = documentRoot();
    if (!root) return;
    for (const axis of AXES) {
        const value = change[axis];
        if (!accepts(axis, value)) continue;
        root.setAttribute(ATTRIBUTE[axis], value);
        save(axis, value);
    }
    refresh();
}

/**
 * Applies the choices saved by `setTheme()`: for each axis, the saved value if
 * it is a known one, and otherwise whatever `<html>` already says. Call it once
 * at startup, after `registerColorTheme()` if you use custom themes, since a
 * saved name that is not registered yet is skipped. The `useTheme()` hook does
 * this on its first mount. A page that wants no flash sets the attributes before
 * first paint instead (`docs/theming.md`). Does nothing without a document.
 *
 * @example
 * restoreTheme();
 */
export function restoreTheme(): void {
    const root = documentRoot();
    if (!root) return;
    for (const axis of AXES) {
        const saved = readSaved(axis);
        if (accepts(axis, saved)) root.setAttribute(ATTRIBUTE[axis], saved);
    }
    refresh();
}

/**
 * Calls `listener` with the new state whenever `data-theme`, `data-structure`,
 * `data-material`, `data-scheme` or `data-vision` changes on `<html>`, whoever changed it: `setTheme()`, another
 * script, or another tab. While anything is subscribed the module also applies a
 * choice that another tab saves. Returns the function that stops listening.
 * Without a document it listens to nothing.
 *
 * @example
 * const stop = subscribe(({ theme }) => console.log(theme));
 */
export function subscribe(listener: ThemeListener): () => void {
    const root = documentRoot();
    if (!root) return () => undefined;
    // Nothing has kept the snapshot current since the last read; do it now, so
    // that the first change this listener hears about is a change from here.
    getTheme();
    // A wrapper, so that one function subscribed twice stops one at a time.
    const entry: ThemeListener = (state) => listener(state);
    if (listeners.size === 0) {
        observer = new MutationObserver(refresh);
        observer.observe(root, {
            attributes: true,
            attributeFilter: Object.values(ATTRIBUTE),
        });
        window.addEventListener('storage', onStorage);
    }
    listeners.add(entry);
    return () => {
        if (!listeners.delete(entry) || listeners.size > 0) return;
        observer?.disconnect();
        observer = undefined;
        window.removeEventListener('storage', onStorage);
    };
}

/**
 * Adds colour theme names that `setTheme()` and `restoreTheme()` accept, for a
 * theme whose CSS you load yourself (`[data-theme='midnight'] { --primary: … }`).
 * Names already known and empty ones are skipped. Structures and materials are
 * the built-in ones only.
 *
 * @example
 * registerColorTheme('midnight');
 * setTheme({ theme: 'midnight' });
 */
export function registerColorTheme(...names: string[]): void {
    const added = names.filter(
        (name, index) =>
            typeof name === 'string' &&
            name !== '' &&
            !knownColorThemes.includes(name) &&
            names.indexOf(name) === index,
    );
    if (added.length > 0) knownColorThemes = [...knownColorThemes, ...added];
}

/** The colour themes `setTheme()` accepts now: `colorThemes`, then the registered ones. A new array after each registration. */
export function getColorThemes(): readonly string[] {
    return knownColorThemes;
}

/**
 * A script to inline in the page's `<head>`, which applies the choices saved by
 * `setTheme()` before first paint, so a page served with the default theme does
 * not flash it. It checks each saved value as `restoreTheme()` does, against the
 * built-in axes and the colour themes registered when it is called, and does
 * nothing where storage is blocked. Its text is safe inside a `<script>`
 * element.
 *
 * @example
 * // A Next.js root layout, a Server Component:
 * <head><script dangerouslySetInnerHTML={{ __html: themeScript() }} /></head>
 */
export function themeScript(): string {
    const axes = Object.fromEntries(
        AXES.map((axis) => [
            ATTRIBUTE[axis],
            [STORAGE_KEY[axis], allowed(axis)],
        ]),
    );
    // `<` written as an escape, so no theme name can close the script.
    const data = JSON.stringify(axes).replace(/</g, '\\u003c');
    return `(function(){try{var e=document.documentElement,a=${data};for(var n in a){var v=localStorage.getItem(a[n][0]);if(v&&a[n][1].indexOf(v)>=0)e.setAttribute(n,v)}}catch(_){}})();`;
}
