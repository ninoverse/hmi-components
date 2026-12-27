# Theming

Every component in `@ninoverse/hmi-components` is styled entirely with CSS custom
properties (design tokens). Theming means swapping the values behind those tokens —
no per-component configuration, and the same mechanism works in React, in the Lit
elements and in plain HTML.

## The theme axes

Themes are split into five independent axes, each driven by a `data-*` attribute on
an ancestor element (usually `<html>`; `data-scheme` and `data-vision` only on `<html>`):

| Axis | Attribute | What it controls | Values |
|------|-----------|------------------|--------|
| **Color** | `html[data-theme]` | Palette / color roles, each in a light and a dark variant, which the scheme picks. | `default`, `ocean`, `forest`, `black` |
| **Structure** | `html[data-structure]` | Shape (corner radii), density (spacing), motion (easing/duration) and typography. | `default`, `rounded`, `sharp`, `pixel`, `journal` |
| **Material** | `html[data-material]` | Surface treatment of panels: flat, frosted glass, or liquid refraction. | `solid`, `glass`, `liquid` |
| **Scheme** | `html[data-scheme]` | Light or dark. Absent, or `system`, follows `prefers-color-scheme`; `light` and `dark` draw that scheme whatever the system's, native controls and scrollbars included. | `system`, `light`, `dark` |
| **Vision** | `html[data-vision]` | The chart colours. Absent, or `default`, draws the theme's own; the others swap in colours a reader with that colour-vision deficiency tells apart, or, with `colorblind`, colours safe for all three when the page doesn't know which. | `default`, `protanopia`, `deuteranopia`, `tritanopia`, `colorblind` |

The axes combine freely (4 × 5 × 3 = 60 looks, each light and dark, with its chart colours for any vision). The canonical value
lists are exported from the package so you don't have to hardcode them:

```ts
import { colorThemes, materials, structures } from '@ninoverse/hmi-components';
// colorThemes → ['default', 'ocean', 'forest', 'black']
// structures  → ['default', 'rounded', 'sharp', 'pixel', 'journal']
// materials   → ['solid', 'glass', 'liquid']
import { schemes, visions } from '@ninoverse/hmi-components/wc/theme';
// schemes     → ['system', 'light', 'dark']
// visions     → ['default', 'protanopia', 'deuteranopia', 'tritanopia', 'colorblind']
```

Persistence keys in `localStorage`: `hmi-theme`, `hmi-structure`, `hmi-material`, and
`hmi-scheme` and `hmi-vision` for the v6 module. v5's `ThemeProvider` has no scheme or
vision: set `data-scheme` and `data-vision` yourself, or with `setTheme({ scheme, vision })`
from the v6 module.

## React: `ThemeProvider` + `useTheme` (v5)

For React apps, `ThemeProvider` manages the three axes at runtime. It persists each
choice to `localStorage` and reflects it onto `html[data-theme]` /
`html[data-structure]` / `html[data-material]`, so a change re-themes the whole tree
instantly.

```tsx
import { ThemeProvider } from '@ninoverse/hmi-components';
import '@ninoverse/hmi-components/style.css';

export function App() {
    return (
        <ThemeProvider defaultTheme="ocean" defaultStructure="rounded">
            <Dashboard />
        </ThemeProvider>
    );
}
```

`useTheme()` reads the active axes and their setters from anywhere inside the
provider — ideal for a theme switcher:

```tsx
import { useTheme } from '@ninoverse/hmi-components';

function ThemeSwitcher() {
    const { theme, setTheme, structure, setStructure, colorThemes, structures } =
        useTheme();

    return (
        <>
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                {colorThemes.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select value={structure} onChange={(e) => setStructure(e.target.value)}>
                {structures.map((s) => <option key={s}>{s}</option>)}
            </select>
        </>
    );
}
```

`useTheme()` throws if used outside a `ThemeProvider`.

> **v6:** `ThemeProvider` and this `useTheme()` are replaced by a framework-agnostic
> module and a hook that needs no provider, with the same attributes and the same
> `localStorage` keys: see [the theme module and `useTheme` (v6)](#the-theme-module-and-usetheme-v6).

> **Avoiding a flash of the default theme.** `ThemeProvider` sets the `data-*`
> attributes after mount. To prevent a flash before hydration, also set
> `data-theme` / `data-structure` / `data-material` on `<html>` in your HTML shell —
> or inline `themeScript()` from `@ninoverse/hmi-components/wc/theme` in `<head>`, which
> reads the same `localStorage` keys and applies them before first paint. The v6 module
> and hook restore the saved choice after first paint too, so the same applies.

## The theme module and `useTheme` (v6)

A module that works in any framework, and a React hook on top of it. `<html>` is the
source of truth: `getTheme()` reads its attributes, `setTheme()` writes them and
saves the choice, and importing the module does nothing.

```ts
import {
    colorThemes, // the built-in values: also structures, materials, schemes
    getColorThemes, // the built-in colour themes, then the registered ones
    getTheme, // { theme, structure, material, scheme }: the same object until an axis changes
    registerColorTheme, // registerColorTheme('midnight'): adds a colour theme name
    restoreTheme, // applies the saved choices
    setTheme, // setTheme({ theme: 'ocean', material: 'glass' }): sets the attributes and saves
    subscribe, // subscribe((state) => …): returns the function that stops it
    themeScript, // the inline <head> script that applies the saved choices before first paint
} from '@ninoverse/hmi-components/wc/theme';
```

The drop-in bundle has the same functions as `HmiElements.theme`. In React, `useTheme()`
returns the five axes and `set`, which is `setTheme`, and re-renders when anything
changes them:

```tsx
import { useTheme } from '@ninoverse/hmi-components/react';
import { colorThemes } from '@ninoverse/hmi-components/wc/theme';

function ThemeSwitcher() {
    const { theme, set } = useTheme();
    return (
        <select value={theme} onChange={(e) => set({ theme: e.target.value })}>
            {colorThemes.map((t) => <option key={t}>{t}</option>)}
        </select>
    );
}
```

- **Defaults** are the attributes on `<html>` in your HTML shell. With none, the state
  is `default`, `default`, `solid`, `system` and `default`. `data-theme` is read as it
  stands, and a missing, empty or unknown `data-structure`, `data-material`,
  `data-scheme` or `data-vision` reads as `default`, `solid`, `system` or `default`.
- **`setTheme()`** changes the axes it is given and leaves the others. Each axis is
  checked on its own, and one that is not a known value is left alone, with no error:
  `structure`, `material`, `scheme` and `vision` must be built in, and `theme` in
  `getColorThemes()`. `setTheme({ scheme: 'system' })` sets `data-scheme="system"`,
  which follows the system as a missing attribute does, and saves that choice.
- **Saved choices** are applied by `restoreTheme()`, which you call once at startup, and
  by `useTheme()` on its first mount in the page. A saved value that is not a known one
  is skipped. Register your custom colour themes first, or a saved one is skipped too.
- **Custom colour themes** are CSS you load (`[data-theme='midnight'] { … }`) and a name
  you register with `registerColorTheme('midnight')` at startup. A custom structure or
  material is applied by setting its `data-*` attribute yourself; the module reports
  it as `default` or `solid`.
- **A change by anything else**, such as a script that sets `data-theme`, reaches
  `subscribe()` listeners and the hook. While something is subscribed (the hook does), a
  choice that another tab saves is applied here too.
- **Storage that is blocked** (private mode, a sandboxed frame) never throws: the
  choice applies to the page and is not saved.
- **On the server** there is no document: `getTheme()` and the hook give the defaults,
  and the other functions do nothing. The hook gives the defaults while hydrating, too,
  and the browser's attributes arrive with the next render. To have the saved theme in
  the first paint, see [server components and server rendering](#server-components-and-server-rendering).
- **One copy per bundle.** `registerColorTheme()` is remembered by the copy of the
  module it is called on, and the drop-in bundle has its own, as the toast queue does.

Moving from v5:

| v5 | v6 |
|----|----|
| `<ThemeProvider defaultTheme="ocean" defaultStructure="rounded">` | `<html data-theme="ocean" data-structure="rounded">` in your shell |
| `useTheme()` returns `theme`, `setTheme(name)`, `structure`, `setStructure(name)`, `material`, `setMaterial(name)` and the three lists | `{ theme, structure, material, scheme, set }`, with `set({ theme: name })`; the lists are imports from `wc/theme` |
| light or dark from the system only | `set({ scheme: 'dark' })`, or `data-scheme` in your shell |
| `customThemes={['midnight']}` | `registerColorTheme('midnight')` |
| throws outside the provider | needs no provider and never throws |

### In each framework

Each of these imports from `@ninoverse/hmi-components/wc/theme` and reads and writes the
same attributes and keys, so one page can mix them. Call `restoreTheme()` once at startup
(the React hook does it for you), after `registerColorTheme()` if you use custom colour
themes.

**Plain HTML**, with the drop-in bundle:

```html
<script src="…/dist/hmi-elements.iife.js"></script>
<script>
    const { theme } = HmiElements;
    theme.restoreTheme();
    theme.subscribe((state) => (readout.textContent = JSON.stringify(state)));
    ocean.onclick = () => theme.setTheme({ theme: 'ocean', material: 'glass' });
</script>
```

**React**: `useTheme()` and a switcher for three of the axes; a scheme switcher is the same, with `schemes` and `set({ scheme })`.

```tsx
import { useTheme } from '@ninoverse/hmi-components/react';
import {
    colorThemes,
    type Material,
    materials,
    type Structure,
    structures,
} from '@ninoverse/hmi-components/wc/theme';

export function ThemeSwitcher() {
    const { theme, structure, material, set } = useTheme();
    return (
        <>
            <select value={theme} onChange={(e) => set({ theme: e.target.value })}>
                {colorThemes.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select value={structure} onChange={(e) => set({ structure: e.target.value as Structure })}>
                {structures.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select value={material} onChange={(e) => set({ material: e.target.value as Material })}>
                {materials.map((m) => <option key={m}>{m}</option>)}
            </select>
        </>
    );
}
```

**Vue 3**: a composable over `subscribe`. The state starts as the defaults and is read
after mount, so a server-rendered page hydrates without a mismatch.

```ts
// useTheme.ts
import { onBeforeUnmount, onMounted, shallowRef } from 'vue';
import {
    defaultTheme,
    getTheme,
    restoreTheme,
    setTheme,
    subscribe,
} from '@ninoverse/hmi-components/wc/theme';

let restored = false;

export function useTheme() {
    const state = shallowRef(defaultTheme);
    let stop: (() => void) | undefined;
    onMounted(() => {
        if (!restored) {
            restored = true;
            restoreTheme();
        }
        state.value = getTheme();
        stop = subscribe((next) => (state.value = next));
    });
    onBeforeUnmount(() => stop?.());
    return { state, set: setTheme };
}
```

```vue
<script setup lang="ts">
import { colorThemes } from '@ninoverse/hmi-components/wc/theme';
import { useTheme } from './useTheme';

const { state, set } = useTheme();
</script>

<template>
    <select :value="state.theme" @change="set({ theme: ($event.target as HTMLSelectElement).value })">
        <option v-for="t in colorThemes" :key="t">{{ t }}</option>
    </select>
</template>
```

**Angular**: a service that keeps a signal.

```ts
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import {
    defaultTheme,
    getTheme,
    restoreTheme,
    setTheme,
    subscribe,
    type ThemeChange,
} from '@ninoverse/hmi-components/wc/theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
    readonly state = signal(defaultTheme);
    readonly set = (change: ThemeChange) => setTheme(change);

    constructor() {
        restoreTheme(); // does nothing under Angular SSR, where there is no document
        this.state.set(getTheme());
        inject(DestroyRef).onDestroy(subscribe((next) => this.state.set(next)));
    }
}
```

```html
<select [value]="theme.state().theme" (change)="theme.set({ theme: $any($event.target).value })">
    @for (t of colorThemes; track t) { <option>{{ t }}</option> }
</select>
```

Here `theme = inject(ThemeService)` and `colorThemes` is imported from `wc/theme`.

**Svelte 5 / SvelteKit**: a `readable` store, whose start and stop functions are `subscribe`'s.

```ts
// theme.ts
import { readable } from 'svelte/store';
import {
    defaultTheme,
    getTheme,
    restoreTheme,
    setTheme,
    subscribe,
} from '@ninoverse/hmi-components/wc/theme';

restoreTheme(); // does nothing on the server

export const theme = readable(defaultTheme, (set) => {
    set(getTheme());
    return subscribe(set);
});
export { setTheme };
```

```svelte
<script lang="ts">
    import { colorThemes } from '@ninoverse/hmi-components/wc/theme';
    import { theme, setTheme } from './theme';
</script>

<select value={$theme.theme} onchange={(e) => setTheme({ theme: e.currentTarget.value })}>
    {#each colorThemes as t}<option>{t}</option>{/each}
</select>
```

**Dioxus** (`dioxus-web` or a webview): load the bundle in the HTML shell and restore there,
so Rust needs no startup code. The functions are the bundle's `HmiElements.theme`, reached
through `document::eval` (Dioxus 0.6).

```html
<script src="hmi-elements.iife.js"></script>
<script>HmiElements.theme.restoreTheme();</script>
```

```rust
#[component]
fn ThemePicker() -> Element {
    let mut theme = use_signal(|| "default".to_string());

    use_effect(move || {
        // the state now, and again whenever it changes
        let mut eval = document::eval(
            "const send = (s) => dioxus.send(s.theme);
             send(HmiElements.theme.getTheme());
             HmiElements.theme.subscribe(send);",
        );
        spawn(async move {
            while let Ok(name) = eval.recv::<String>().await {
                theme.set(name);
            }
        });
    });

    rsx! {
        select {
            value: "{theme}",
            onchange: move |e| {
                document::eval(&format!("HmiElements.theme.setTheme({{ theme: '{}' }})", e.value()));
            },
            for t in ["default", "ocean", "forest", "black"] { option { "{t}" } }
        }
    }
}
```

The `format!` puts the value into JavaScript, which is safe for the fixed options of a
`<select>` and not for text a user types.

### Server components and server rendering

On the server there is no document and no `localStorage`: the module reads the defaults and
does nothing, and `useTheme()` returns the defaults. That makes server rendering safe, and
it means the server never sees the user's saved choice. To have the right theme in the first
paint, choose one of the two ways below.

In the Next.js App Router:

- `.../wc/theme` has no React and no side effects, so a Server Component can import it, for
  `colorThemes`, `structures` and `materials`.
- `useTheme()` uses hooks that React's server build does not export, so call it from a file
  that starts with `'use client'`. The files of `.../react` start with `'use client'`, which
  lets a Server Component import a wrapper (see [Links and routers](./routers.md#notes)), but
  a hook is still called only from a Client Component.

**A. Static pages: an inline script.** The script sets the attributes before first paint,
and the module and hook then read them. `suppressHydrationWarning` is needed because the
script changes `<html>` before React hydrates. The pages stay static.

`themeScript()` writes that script: it applies what `setTheme()` saved, checked as
`restoreTheme()` checks it, against the built-in axes and the colour themes registered when
it is called, so call `registerColorTheme()` first if you have your own.

```tsx
// app/layout.tsx: a Server Component
import { themeScript } from '@ninoverse/hmi-components/wc/theme';

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" data-theme="default" data-structure="default" data-material="solid" suppressHydrationWarning>
            <head><script dangerouslySetInnerHTML={{ __html: themeScript() }} /></head>
            <body>{children}</body>
        </html>
    );
}
```

**B. Dynamic pages: a cookie.** Mirror the choice into a cookie from the client, and let the
layout read it, so the first byte of HTML carries the theme. Reading `cookies()` makes every
route under that layout render dynamically, and the first visit after you add this has one
flash, until the cookie exists.

```tsx
// app/theme-cookie.tsx
'use client';
import { useEffect } from 'react';
import {
    getTheme,
    restoreTheme,
    subscribe,
    type ThemeState,
} from '@ninoverse/hmi-components/wc/theme';

const write = (state: ThemeState) => {
    for (const [axis, value] of Object.entries(state))
        document.cookie = `hmi-${axis}=${value}; path=/; max-age=31536000; samesite=lax`;
};

export function ThemeCookie() {
    useEffect(() => {
        const stop = subscribe(write); // every later change, whoever makes it
        restoreTheme(); // a choice saved before the cookie existed
        write(getTheme());
        return stop;
    }, []);
    return null;
}
```

```tsx
// app/layout.tsx: a Server Component (Next 15: cookies() is async)
import { cookies } from 'next/headers';
import { colorThemes, materials, schemes, structures } from '@ninoverse/hmi-components/wc/theme';
import { ThemeCookie } from './theme-cookie';

// Never trust a cookie: only a known value reaches the attribute.
const pick = <T extends string>(list: readonly T[], value: string | undefined, fallback: T) =>
    list.includes(value as T) ? (value as T) : fallback;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
    const jar = await cookies();
    return (
        <html
            lang="en"
            data-theme={pick(colorThemes, jar.get('hmi-theme')?.value, 'default')}
            data-structure={pick(structures, jar.get('hmi-structure')?.value, 'default')}
            data-material={pick(materials, jar.get('hmi-material')?.value, 'solid')}
            data-scheme={pick(schemes, jar.get('hmi-scheme')?.value, 'system')}
            suppressHydrationWarning
        >
            <body><ThemeCookie />{children}</body>
        </html>
    );
}
```

If you registered custom colour themes, validate with `getColorThemes()` instead, after
calling `registerColorTheme()` in a module that both the layout and the client import.

The other server-rendered hosts get the defaults on the server as well, and the same two
ways apply: the inline script goes in the HTML shell, and for the cookie you read the
request's cookie where the framework gives it to you (Nuxt's `useCookie`, SvelteKit's
`event.cookies` in `hooks.server.ts` or a layout load, Angular SSR's request) and put the
four attributes on `<html>`.

## Non-React / Web Components: pure CSS

The tokens come entirely from the theme stylesheets; the theme module above only sets
the attributes. Set them on `<html>` (or any ancestor) and load the
token CSS in order: constants first, then **one** color theme, **one** structure
theme and optionally **one** material.

```html
<html data-theme="forest" data-structure="sharp" data-material="glass">
    <head>
        <link rel="stylesheet" href="…/dist/themes/constants.css" />
        <link rel="stylesheet" href="…/dist/themes/color/forest.css" />
        <link rel="stylesheet" href="…/dist/themes/structure/sharp.css" />
        <link rel="stylesheet" href="…/dist/themes/material/glass.css" />
        <link rel="stylesheet" href="…/dist/hmi-components.css" />  <!-- v5 bundle; base.css for the Lit elements -->
    </head>
</html>
```

Switching themes is just changing the attribute value (and swapping the stylesheet
if you only ship a subset). When installed from npm, the theme files are exposed
under the `./themes/*` subpath. See the
[Web Components section of the README](../README.md#use-as-web-components) for the
full setup, including the Google Fonts link.

## Theme rules during the Lit migration

The Lit elements render inside a Shadow DOM. Custom properties inherit through
shadow boundaries, so every token below keeps working unchanged. Global selectors
do **not** cross the boundary, which changes how themes may be written:

- **Theme files define only custom properties.** A theme never selects a
  component class, an element or `body`. The material files (`glass.css`,
  `liquid.css`) are token-only since 5.7: they set the panel tokens below and
  no longer style the v5 React components, which therefore render with the
  solid look under `glass` and `liquid` until they are migrated.
- **Panel tokens.** Panel-like elements (card, navbar, sidebar, popover, hover-card,
  context-menu, toast, modal, drawer, command-palette, combobox listbox, menu,
  chart-tooltip) paint from `--panel-bg` (`--panel-bg-strong` for dialogs,
  drawers and listboxes), `--panel-border`, `--panel-filter` (a `backdrop-filter`
  value), `--panel-ink-bg` and `--panel-accent-bg`; shadows keep coming from
  `--elevation-*`. Defaults live in `constants.css`; `glass` and `liquid`
  override them. Each of those elements also exposes `part="panel"` for
  anything a token cannot express: `hmi-card::part(panel) { … }`.
- **The ink card under glass and liquid.** Their ink is see-through, so the
  materials set what the solid ink doesn't need, and solid keeps the card's
  defaults:
  - `--panel-ink-link`, the link and primary tone in the card: the theme's
    `--inverse-primary` by default, 35% of it toward the card's text under
    `liquid`, and under `glass` in dark;
  - `--panel-ink-error`, its error tone and the meter and slider error fills:
    the card's mix of `--error` by default, `--error-container`, the deep
    error red, under `glass` and `liquid` in dark;
  - `--panel-in-ink-bg`, `--panel-in-ink-bg-strong`, `--panel-in-ink-border`
    and `--panel-in-ink-filter`, what a panel inside the card, such as a stat,
    paints from: the panel tokens by default, the solid surface under `glass`
    and `liquid`, since a see-through panel can't lift text off the ink;
  - `--drawer-in-ink-bg` and `--palette-in-ink-bg`, the same for the drawer
    and the command palette opened from the card, which paint from hooks of
    their own: `--drawer-bg` and `--palette-bg` by default, the solid surfaces
    under `glass` and `liquid`, so every panel opened from an ink card is solid
    there;
  - `--panel-ink-outline`, the edges of the controls in the card: the card's
    mix of its text by default, 80% of it under `liquid`, whose sheen and
    page pull the edges toward the card.
  - `--panel-ink-variant`, the card's muted text, such as a chart's labels:
    the card's text 90% over the ink by default, its full text colour under
    `liquid`, whose sheen lifts the top of the ink toward its text in light.
- **The accent card under liquid.** In dark, liquid's sheen and the page
  through the card pull it toward its controls' edges, so `liquid` sets
  `--panel-accent-outline`, the accent card's `--on-panel-outline`, to its
  text at 75% over its surface rather than 60%: 3.8:1 or more where it was
  2.9:1.
- **Control edges on a panel.** `hmi-switch`'s off track, the box of
  `hmi-checkbox` and `hmi-radio`, and the edge of every field (`hmi-input`,
  `hmi-textarea`, `hmi-number-input`, `hmi-multi-input`, `hmi-select`,
  `hmi-combobox`, `hmi-date-picker`, `hmi-color-picker`, `hmi-file-upload`)
  read `--on-panel-outline` before `--outline`. The `ink` and `accent` cards
  set it, so the edges hold 3:1 against the card in every look, where
  `--outline` fell to 1.5:1 in a liquid ink card and 2.9:1 in a solid accent
  card in dark. `src/elements/shared/themes.test.ts` measures each edge
  against what is behind it, on the page and in the default, ink and accent
  cards, in every look.
- **Text on a panel.** `hmi-text`, `hmi-heading` and `hmi-link` read
  `--on-panel`, `--on-panel-variant` and `--on-panel-link`, and fall back to
  `--on-surface`, `--on-surface-variant` and `--primary`. `hmi-card`
  sets them for what it holds: the inverse text roles on `ink`, and
  `--on-primary-container` on `accent`, so text from those elements stays
  readable on the card's surface. A default card sets them back, and so does
  every element that paints its own surface over them: a box with a
  background, and each floating panel (popover, hover card, context menu, the
  combobox list, the date picker's calendar, toast, modal, drawer, confirm
  dialog, command palette, the colour picker's panel; the select through
  its popover). They reset
  every `--on-panel*` token with `resetPanelColours` from
  `src/elements/shared/panel.styles.ts`, so what they hold reads the surface
  roles, as on the page, wherever they are declared.
- **The focus ring on a panel.** Every element draws its ring in
  `--on-panel-focus-ring` before `--focus-ring`. The ink card and the tooltip
  set it to the ink's link colour, `--panel-ink-link` where a material sets it,
  else `--inverse-primary`: `--primary` falls to 1:1 on the inverse surface,
  where this holds 3.8:1 or more in every look. The other cards and every
  floating panel leave it unset. An invalid field's ring is
  `--on-panel-error`, else `--error`. Chip, menu item and segmented control
  draw their ring over a fill of their own, which keeps the page's colours in
  an ink card, so they keep `--focus-ring`; a chosen pill tab, filled with
  `--on-panel-fill` in an ink card, draws it in `--on-panel-on-fill`.
  `src/elements/shared/themes.test.ts` measures each ring against what is
  behind it in every look.
- **Bars on an ink card.** `hmi-progress`, `hmi-meter` and `hmi-slider` read
  `--on-panel-track` for the empty track, `--on-panel-fill` for progress's and
  slider's fill, and `--on-panel-success`, `--on-panel-warning` and
  `--on-panel-error` for meter's levels and slider's error, before their own
  colours and hooks. `hmi-skeleton` reads `--on-panel-track` for its surface,
  and the track mixed 8% toward `--on-panel` for its highlight: 1.8:1 against
  the ink card in light and 1.5:1 in dark, where `--surface-container-high`
  was a pale slab on it. `hmi-checkbox` fills a checked or mixed box with
  `--on-panel-fill` and draws its glyph in `--on-panel-on-fill`, 9.6:1 and
  5.3:1 against the ink card in light and dark, where `--primary` was 2.5:1
  and 1.4:1. `hmi-switch` paints its on track in `--on-panel-fill`, its thumb
  in `--on-panel-on-fill` and its off track in `--on-panel-outline`: 9.7:1 and
  5.3:1 on, 5.5:1 and 4.2:1 off, against the ink card in light and dark, where
  `--primary` was 2.5:1 and 1.4:1. The `accent` card sets `--on-panel-outline`
  too, its text 60% over its surface, 4.6:1 and 3.6:1 where `--outline` was
  3.5:1 and 2.9:1. Only the `ink` card sets the rest: the track is its text at
  20% over the inverse surface, the fill `--inverse-primary`, the fill's
  glyph `--inverse-surface`, and the levels
  the status colours mixed 35% toward its text. Every fill is 3.6:1 or more
  against the track, in every look, light and dark, and
  `src/elements/shared/themes.test.ts` holds them to 3:1. Against the card
  they are 5.2:1 or more under the solid material; the glass and liquid
  materials thin the card, to as little as 2.8:1 under liquid's sheen.
  Without them the empty track drew in `--surface-container-high`, a bar that
  read as full.
- **Charts on an ink or accent card.** Every chart reads the card's colours
  before the page's: its labels, ticks, legend, captions, scales and a donut's
  or gauge's centre take `--on-panel` and `--on-panel-variant`; a gauge's
  empty track and a funnel's gaps `--on-panel-track`; its grid and a
  heatmap's missing cells `--on-panel-track`, else `--outline-variant`; a bar
  chart's zero line, a bullet's thresholds and a donut's “Other” segment
  `--on-panel-outline`; and the edges that part its marks, a bullet's
  knockouts and the surface a heatmap mixes its shades into
  `--on-panel-surface`, which the `ink` card sets to `--inverse-surface` and
  the `accent` card to `--primary-container`. The `ink` card also sets
  `--on-panel-chart-1` to `--on-panel-chart-8`, which a chart takes before
  `--chart-1` to `--chart-8`, from the theme's `--inverse-chart-1` to
  `--inverse-chart-8`: the other scheme's chart colours, in the same order,
  3.2:1 or more on the inverse surface, where the page's fell to 1.4:1 in
  dark and `--chart-1` to 2.5:1 in light. A gauge's, heatmap's and
  sparkline's default colour, `--primary`, becomes `--on-panel-chart-1`
  there. Under `liquid` in light the sheen lifts the top of the ink toward
  its text, so `liquid` sets `--panel-ink-variant`, the card's muted text, to
  its full text colour. `src/elements/shared/themes.test.ts` measures each
  chart's text against what is behind it in both cards, and the marks and a
  gauge's arc in the ink card, in every look. A theme written by hand without
  `--inverse-chart-*` keeps its chart colours on the ink card.
- **Dark elevation.** In the dark scheme, `constants.css` casts `--elevation-1`
  to `--elevation-5` in the `--shadow` role at 30 to 50%, since the light
  shadows don't show on a near-black page. Journal, glass and liquid keep their
  own elevation.
- **Per-element hooks** replace the journal-specific rules that v5 keeps inside
  component CSS: `--list-divider-style`, `--progress-track-border`,
  `--meter-track-border`, `--switch-thumb-shadow`, and `--stat-divider`, `1`
  or `0`, which draws the stat's dashed rule over its footer, with its spacing
  (defaults in `constants.css`, overridden by `structure/journal.css`). The
  meter's fills are `--success`, `--warning` and `--error`, and the progress
  bar's `--primary`: 5.2:1 or more against the track in light and 8.4:1 or more
  in dark, in a generated colour theme. The empty track barely shows against
  the page, 1.05:1 to 1.3:1; journal draws its edge with `--meter-track-border` and
  `--progress-track-border`, an `--outline` line, and an app can too.
  `--card-flat-border` is a flat card's edge, a step deeper than
  `--outline-variant` under the solid material, and the material's stroke under
  `glass` and `liquid`. `--kbd-font` is the key cap's font: it has no default,
  so the cap falls back to `--font-display`, and `structure/journal.css` and
  `structure/pixel.css` set it to `--font-default`, since Caveat and VT323
  are hard to read at a key's size. `--skeleton-bg` and `--skeleton-highlight`
  are the skeleton's surface and sweeping highlight. They have no default: the
  element falls back to `--surface-container-high` and
  `--surface-container-highest`, as v5 painted, which is 1.0:1 against a
  `--surface-container-high` container in every look and 1.05:1 to 1.3:1
  against the page. On such a container, set `--skeleton-bg:
  var(--surface-container-highest)`; for a placeholder that shows on any
  surface, `--skeleton-bg: color-mix(in srgb, var(--on-surface) 12%,
  var(--surface-container-high))` and `--skeleton-highlight: color-mix(in
  srgb, var(--on-surface) 6%, var(--surface-container-highest))`, 1.26:1 to
  1.38:1 against the container. The cap's arrows and key symbols
  come from `hmi-key-symbols`, an `@font-face` in `base.css` limited to those
  glyphs and drawn from the system's own symbol font. `--palette-bg` is the
  command palette's surface: the lowest
  surface under the solid material, as in v5, and the strong panel surface under
  `glass` and `liquid`. The combobox list is a panel, as the select's is. `--drawer-bg`, the drawer's, defaults to
  `--panel-bg-strong`, as the modal's surface, and its edges facing the page
  are drawn in `--panel-border`.
- **Sizing base.** The elements never use `rem`. They size from `--hmi-base`
  (`8px` by default, set in `base.css`), so a host app keeps its own root font
  size. Scale the whole library with `:root { --hmi-base: 10px; }`, on the root
  only: the elements read the root's value, which `base.css` keeps as
  `--_hmi-root-base`, so `--hmi-base` set on an element or a container changes
  nothing. Every theme
  token that carries a length (`--space-*`, `--corner-*`, `--elevation-*`, the
  material rims) is expressed as `calc(var(--hmi-base, 8px) * N)`. For the v5
  React tree, whose `html { font-size: 8px }` makes `1rem = 8px`, the values are
  identical.
- **Liquid refraction.** The `liquid` material references an SVG filter
  (`url('#liquid-glass')`). Elements embed that filter inside their own shadow root
  so it resolves everywhere; the document-level copy in `index.html` is only needed
  for the v5 React components.
- **`base.css`** (`public/css/base.css` → `dist/base.css`) is the only global
  stylesheet the Lit elements need besides the themes: `--hmi-base`, `body`
  defaults, `::selection`, native lists, the `glass`/`liquid` body backdrops and
  the pre-upgrade `:not(:defined)` rules generated from `custom-elements.json`
  by `pnpm cem`. The React demo and Storybook load it too.
- **Native lists.** Every `<ul>` and `<ol>` outside a shadow root, such as a
  bulleted or numbered list in running text, takes the structure's indent,
  `--space-12`, no block margins, and markers in `--on-panel-link`, else
  `--primary`: the primary colour on the page, and the card's own link colour
  in an ink card. Numbers take tabular figures. Font, size and colour inherit
  from the text around the list; `base.css` sets `body` at `hmi-text`'s body
  copy, `--hmi-base * 1.75`, so a list on the page matches the paragraphs
  beside it, and the layout spaces it as it spaces `hmi-text`. Every rule sits in `:where()`, at the lowest specificity,
  so any rule of the page wins: a nav list's `padding: 0` and
  `list-style: none` still hold, and `li::marker { color: … }` recolours the
  markers.

## Token reference

All tokens are CSS custom properties. Reference them in your own CSS with
`var(--token)`. Light/dark variants of the color roles follow `prefers-color-scheme`,
or `html[data-scheme]` where a page chooses one.

### Color roles

Follows Material Design 3 naming. Each role typically has an `--on-*` pair for
content drawn on top of it.

- **Accents:** `--primary` / `--on-primary` (+ `--primary-container` / `--on-primary-container`), and the same shape for `--secondary`, `--tertiary`, `--error`, `--success`, `--warning`.
- **Surfaces:** `--background` / `--on-background`, `--surface` / `--on-surface`, `--surface-variant` / `--on-surface-variant`, and the tonal tiers `--surface-container-lowest` → `--surface-container-low` → `--surface-container` → `--surface-container-high` → `--surface-container-highest`.
- **Lines & effects:** `--outline`, `--outline-variant`, `--shadow`, `--scrim`.
- **Inverse:** `--inverse-surface`, `--inverse-on-surface`, `--inverse-primary`.
- **Charts:** `--chart-1` to `--chart-8`, the colours a chart gives its series, segments or stages in turn when they set none. `--chart-1` is the theme's `--primary`, so a chart of one series wears the theme's colour; the theme generator picks the other seven per theme (see [below](#generating-a-colour-theme-from-one-colour)). A legend beside a chart lists them in the same order: `var(--chart-1)`, `var(--chart-2)` and so on.
- **Inverse charts:** `--inverse-chart-1` to `--inverse-chart-8`, the other scheme's chart colours in the same order, for the inverse surface, where they hold 3:1: an ink card gives them to the charts it holds.
- **Focus ring:** `--focus-ring`, the active `--primary` at full strength, which every theme holds to 4.5:1 on every surface. In an ink card the elements take `--on-panel-focus-ring` instead (see [Theme rules during the Lit migration](#theme-rules-during-the-lit-migration)). `--ring`, v5's ring at 50% of `--primary`, is read only by the legacy React components and goes with them at 6.0.0.

The complete role → property map is exported as `colors` for imperative use
(see [Reading tokens from JS](#reading-tokens-from-js)).

### Shape

- Scale: `--corner-none`, `--corner-extra-small`, `--corner-small`, `--corner-medium`, `--corner-large`, `--corner-extra-large`, `--corner-full`.
- Per-corner overrides drive the signature asymmetric "notch": `--corner-tl`, `--corner-tr`, `--corner-br`, `--corner-bl`.
  The Lit elements read them as logical corners, so the shape mirrors in
  right-to-left text: `tl` is the start corner of the first line, `tr` its end,
  `br` the end corner of the last line and `bl` its start. Under `dir="ltr"`
  they are the top-left, top-right, bottom-right and bottom-left corners, as
  their names say; under `dir="rtl"` the large `tl` corner of the default
  structure is top right. A drawer stays on the physical side it names, so only
  the corners facing the screen are round, and which tokens they take follows
  the direction. The v5 React components read the tokens as physical corners.

Values vary by structure theme (`default`, `rounded`, `sharp`, `pixel`, `journal`).

### Spacing & density

A 2dp-based scale: `--space-0` (`0`) through `--space-14`. Components reference
these; their concrete values shift with the structure theme to provide density
theming. Legacy aliases `--spacing-0` … `--spacing-9` map onto the active
`--space-*` scale.

> v5 React components: base font size is `8px` (set on `html` by `globals.css`),
> so `1rem = 8px`. Lit elements: the same scale is derived from `--hmi-base`.

### Elevation

Shadow per level: `--elevation-0` (none) through `--elevation-5`. The `journal`
structure overrides them.

### Motion

- **Easing:** `--easing-standard`, `--easing-emphasized` (+ `-decelerate` / `-accelerate` variants), `--easing-linear`, `--easing-spring`.
- **Duration:** `--duration-short-1…4`, `--duration-medium-1…4`, `--duration-long-1…4`, `--duration-extra-long-1…4` (50ms → 1000ms).

### Typography

Font-family stacks are exposed as tokens and selected per structure theme into the
active UI/display fonts:

- `--font-quicksand`, `--font-oxanium`, `--font-rubik-glitch`, `--font-press-start-2p`, `--font-pixelify-sans`, `--font-caveat`, `--font-vt323`
- `--font-default` (active UI font), `--font-display` (active display font)
- `--font-mono` (monospace role, consumed by `hmi-code`). Unlike the families
  above it is a system stack, so it needs no Google Font; a structure theme can
  override it like any other token.

The matching Google Fonts URL is exported as `googleFontsHref`. Fonts must be loaded
by the document (`<link>`); `@font-face` cannot be declared inside a shadow root.

### Material

`--glass-*` and `--liquid-*` tokens describe the frosted and refractive surfaces;
the `--panel-*` tokens above are what the elements actually consume.

### State layers

MD3 state-layer opacities: `--state-hover-opacity`, `--state-focus-opacity`,
`--state-pressed-opacity`, `--state-dragged-opacity`, `--state-disabled-opacity`,
`--state-disabled-container-opacity`.

## Reading tokens from JS

The `colors` and `fonts` maps expose token names so you can read computed values
imperatively (e.g. to color a `<canvas>` or chart):

```ts
import { colors, fonts } from '@ninoverse/hmi-components';

const styles = getComputedStyle(document.documentElement);
const primary = styles.getPropertyValue(colors.primary).trim();   // e.g. "#e87a5d"
const uiFont = styles.getPropertyValue(fonts.quicksand).trim();
```

## Custom themes

Because theming is pure CSS, a custom theme is just a stylesheet that overrides the
relevant token set:

- **Custom color theme:** generate it from one colour, as [below](#generating-a-colour-theme-from-one-colour), then load it and set `data-theme="your-name"`.
- **Custom structure theme:** copy a file from `public/css/themes/structure/` and redefine the shape/density/motion/type tokens under `[data-structure='your-name']`.
- **Custom material:** copy a file from `public/css/themes/material/` and redefine the `--panel-*` tokens under `[data-material='your-name']`. Do not add component selectors — they will not reach into the elements.

Pure-CSS / Web Component consumers can point at your stylesheet directly. In React (v5),
`ThemeProvider`'s pickers are populated from the const arrays in `colorThemes` /
`structures` / `materials`; a fully custom value not in those lists can still be
applied by setting the `data-*` attribute yourself. In v6, a custom colour theme is
added with `registerColorTheme()`, and a custom structure or material is applied by
setting the attribute.

### Generating a colour theme from one colour

A colour theme is about 50 roles in two schemes, and the roles depend on each other:
a text role is only readable at a certain distance in lightness from every surface it
sits on. Rather than pick them by hand, give one colour, the seed, to the generator in
this repository:

```bash
pnpm generate:theme '#3a6ea5' --name brand --out brand.css
```

It writes `[data-theme='brand']`, light and dark, with every token a built-in colour
theme defines, and nothing else. The dark tokens apply under a dark system unless
`<html data-scheme="light">`, and under `<html data-scheme="dark">` whatever the system's,
so a generated theme follows the scheme axis. Without `--out` it prints the stylesheet.

The four built-in colour themes are made the same way, and kept only as seeds:
`colorThemeSeeds` in `src/configs/themes.ts` gives `default` coral `#e87a5d`, `ocean`
teal `#2f7e8f`, `forest` green `#2d8a50` and `black` `#000000`. Each Vite and Vitest config generates
`public/css/themes/color/<name>.css` from them when it starts, and `pnpm build` ships
the files in `dist/themes/color/`, so the package still holds ready-made CSS. No
colour theme is kept as CSS in the repository: to change one, change its seed.

- **The seed sets the hue and the colourfulness.** The primary palette keeps both; the
  secondary is the same hue, muted; the neutrals carry a trace of the hue; and
  `--error`, `--success` and `--warning` keep red, green and amber in every theme, so
  their meaning never changes. The tertiary is also the info tone of alerts and
  banners, so it takes blue, the hue farthest from those three, or, for a seed within
  60° of blue, the hue at least 60° from the seed that sits farthest from them.
- **Lightness comes from tones.** As in Material Design 3, each role sits at a tone
  from 0, black, to 100, white: `--primary` at 40 in light and 80 in dark, its text at
  100 and 20, the surface containers between 90 and 100 in light and 4 and 22 in
  dark. A tone fixes a colour's luminance whatever its hue, so the contrast of two
  roles follows from their tones alone. The colour of each tone is found in OKLCH,
  with its chroma reduced until it fits sRGB. So `--primary` is the seed's hue and
  colourfulness at the lightness its contrast needs, not the seed itself.
- **A seed with no hue builds a monochrome theme.** Black, white or any grey, below an
  OKLCH chroma of 0.02, would give primary, secondary and tertiary the same grey. Such
  a seed puts `--primary` and the link and heading tone at 3 in light and 100 in dark,
  near black and white, on a page at 100 and 0, white and black; secondary stays a mid
  grey, and tertiary takes a slate blue, so info keeps a colour.
  `black` is this theme.
- **Charts get eight colours of their own.** `--chart-1` is `--primary`. The other
  seven are clear, familiar hues: blue, orange, teal, pink, violet, green, amber and
  red in OKLCH (hues 255, 55, 185, 350, 295, 140, 80 and 25, chroma 0.17), less the
  one nearest the primary, which it stands for, or amber in a monochrome theme. They
  share one lightness in each scheme, 0.61 in light and 0.78 in dark, moved away from
  the surfaces only as far as a hue needs to hold 3:1 on every one. The generator
  orders them so each colour and the next, and any two of the first three, stand as
  far apart for full colour vision as they can, at least 15 in OKLab ×100. Light and
  dark keep the same hues in the same order, so a series keeps its colour across
  schemes, and each scheme's `--inverse-chart-1` to `--inverse-chart-8` are the other
  scheme's, which hold 3:1 on the inverse surface, an ink card's. A chart of more than three series in a scatter plot, where any two can sit
  side by side, or of more than eight, needs a second cue as well as colour: the
  scatter plot's `shapes`, the line and area charts' and the bar chart's `patterns`,
  labels or a table.
- **Colour-blind readers get chart colours of their own, on request.** The default
  palette is chosen for how it looks, not for colour blindness. `<html data-vision>`
  swaps in another for the whole page, each from the same theme, starting from
  `--primary` and holding 3:1 on every surface. For `protanopia`, `deuteranopia` and
  `tritanopia`, the generator picks seven colours from a pool of every 10° of hue at
  four chromas and seven lightnesses, so that every pair, not only neighbours, stands
  8 or more apart as that reader sees them, simulated after Machado, Oliveira and
  Fernandes (2009), while staying as far apart as it can for everyone else. For
  `colorblind`, when the page doesn't know the reader's deficiency, it picks from 13
  hues at three tones per scheme until each colour and the next, and any two of the
  first three, stand 15 apart for full colour vision and 8 under all three
  deficiencies at once, the palette every chart used before. Let your readers choose
  it, with `setTheme({ vision })`, rather than guess.
- **Shadows follow the theme.** `--shadow` is a dark tone of the neutral in light, so
  the elevations carry the theme's tint, and black in dark.
- **It checks WCAG AA before writing.** Every text role, the link, placeholder and
  accent tones included, must reach 4.5:1 on every surface, and each `--on-*` role on
  its own fill, in both schemes; and every chart colour, in each palette, 3:1 on every
  surface, its pairs apart as above. A pair below that fails the command, and nothing is
  written, and a built-in seed that fails stops the build.
  `src/elements/shared/themes.test.ts` also paints the built-in themes in every
  structure and material, light and dark, so a change to an element that breaks
  generated themes fails the tests.

Treat the file as output: to change the theme, run the command again with another
seed rather than editing a value, which the check no longer covers. Load the file
beside the other theme stylesheets, then register the name, as for any custom colour
theme:

```ts
import { registerColorTheme, setTheme } from '@ninoverse/hmi-components/wc/theme';

registerColorTheme('brand');
setTheme({ theme: 'brand' });
```
