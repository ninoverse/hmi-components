/* Available theme axes, switched independently at runtime by the ThemeProvider
   (src/theme.tsx). The active color theme drives the html[data-theme] attribute
   (its light/dark variant follows prefers-color-scheme, or html[data-scheme],
   and its chart colours html[data-vision]); the active structure drives
   html[data-structure] (shape, density, motion, typography). Token values live in public/css/themes/, but for the colour
   themes', which are generated from the seeds below. */

/** Available color themes, driving `html[data-theme]`. */
export const colorThemes = ['default', 'ocean', 'forest', 'black'] as const;

/**
 * The seed colour of each built-in colour theme. Every role, light and dark,
 * derives from it, as `pnpm generate:theme` derives a custom theme: the build
 * generates `themes/color/<name>.css` from these, and no colour theme is kept
 * as CSS. `default` is warm coral, `ocean` teal and `forest` green; `black`,
 * a seed with no hue, builds the monochrome theme: near-black accents on
 * white in light, white on black in dark.
 */
export const colorThemeSeeds: Readonly<Record<ColorTheme, string>> = {
    default: '#e87a5d',
    ocean: '#2f7e8f',
    forest: '#2d8a50',
    black: '#000000',
};
/** Available structure themes, driving `html[data-structure]` (shape/density/motion/type). */
export const structures = [
    'default',
    'rounded',
    'sharp',
    'pixel',
    'journal',
] as const;

/** Available surface materials, driving `html[data-material]` (finish/translucency).
    `solid` is the default no-op; `glass` frosts panels, `liquid` adds refractive
    "liquid glass" — both compose with any color+structure. */
export const materials = ['solid', 'glass', 'liquid'] as const;

/** Available colour schemes, driving `html[data-scheme]`. `system` follows
    `prefers-color-scheme`, as a page with no `data-scheme` does; `light` and
    `dark` draw that scheme whatever the system's. */
export const schemes = ['system', 'light', 'dark'] as const;

/** Available chart visions, driving `html[data-vision]`. `default` draws the
    theme's chart colours, picked for how they look together; the other values
    swap in colours tuned for a colour-vision deficiency, every pair apart as
    that reader sees it, or, with `colorblind`, safe for all three when the
    reader's is not known. */
export const visions = [
    'default',
    'protanopia',
    'deuteranopia',
    'tritanopia',
    'colorblind',
] as const;

/** Union of color theme names (members of {@link colorThemes}). */
export type ColorTheme = (typeof colorThemes)[number];
/** Union of structure theme names (members of {@link structures}). */
export type Structure = (typeof structures)[number];
/** Union of material names (members of {@link materials}). */
export type Material = (typeof materials)[number];
/** Union of scheme names (members of {@link schemes}). */
export type Scheme = (typeof schemes)[number];
/** Union of chart vision names (members of {@link visions}). */
export type Vision = (typeof visions)[number];
