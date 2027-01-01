# Lit Migration — hmi's Element Rules

Read this file **before** creating or modifying anything under `src/elements/`,
beside the composed element rules: *Elements*, *Element styles* and *Forms and
overlays*, in `.agents/lit-*.md`. Those hold what every Lit element follows.
This file holds what hmi adds to them, and what the React → Lit migration needs
until v6. It keeps the numbers R1 to R12, which the migration documents cite,
and never repeats a composed rule.

The reasoning behind the rules is in `docs/migration/adr-0001-lit-web-components.md`
and `adr-0002-agentcfg-adoption.md`; pattern-by-pattern examples are in
`docs/migration/translation-guide.md`; the order of work is in
`docs/migration/README.md` §6 and `docs/migration/tracker.md`.

Vocabulary: `<kebab>` is the element name (`area-chart`), `<Pascal>` its class
stem (`AreaChart`), the tag is `hmi-<kebab>`, the class is `Hmi<Pascal>`,
`<camel>` is the legacy React file stem (`areaChart`).

---

## R1 — Element shape

- An element's folder holds six files: the four *Element files* lists, plus
  `<kebab>.react.ts` (R10) and `<kebab>.stories.ts`.
- Runtime imports are limited to `lit`, `lit/decorators.js`,
  `lit/directives/*.js`, and `src/elements/shared/*`. **Lit is the only runtime
  dependency of the library.** No positioning libraries, no date libraries, no
  icon packages: hand-roll everything else.
- `tsconfig.app.json` already has the `target: ES2022` and
  `useDefineForClassFields: true` that standard decorators need, and
  `noImplicitOverride`.
- No imports between `src/elements/` and `src/components/` in either direction.
  The React tree is frozen until the v6 flip and then deleted.
- `src/components/<camel>.tsx` is **never edited** by a migration PR, except for
  one line: its JSDoc gains `@deprecated`, naming the wrapper that replaces it.

## R2 — Props → properties

| React | Lit |
|-------|-----|
| `variant?: 'a' \| 'b'` | `@property({ reflect: true }) accessor variant: Variant = 'a';` |
| `disabled?: boolean` | `@property({ type: Boolean, reflect: true }) accessor disabled = false;` |
| `size?: number` | `@property({ type: Number }) accessor size = 0;` |
| `items: Item[]`, `range: { … }` | `@property({ type: Array, attribute: false }) accessor items: readonly Item[] = [];` |
| multi-word prop `asIcon` | `@property({ type: Boolean, reflect: true, attribute: 'as-icon' })` |
| `children` | default `<slot>` |
| `className`, `style`, `...rest`, `ref`, `as` | dropped — the host element carries class, style, `id`, `aria-*`; the host *is* the element |
| function-typed prop | forbidden (R5), except the tier-(c) render property of R6, declared `attribute: false` |

- Document the property route for hosts that can only set string attributes:
  in Dioxus, set `el.disabled` from `onmounted`.
- **Presence semantics flip the v5 behaviour, and the bare attribute is the
  dangerous case.** r2wc parses the attribute string, and
  `src/web-components.ts` maps an empty-string value to `false`, so today the
  bare attribute is **off**:

  | Markup | r2wc (v5) | Lit (v6) |
  |--------|-----------|----------|
  | `<hmi-x foo>` | **false** | **true** |
  | `<hmi-x foo="true">` | true | true |
  | `<hmi-x foo="false">` | false | **true** |

  Existing HTML that reads `<hmi-button disabled>` silently changes meaning —
  no error, no type change. React consumers are unaffected: the wrapper prop
  stays a real boolean. Every element with a boolean prop **must** list this in
  its PR's behaviour-differences section; see `hmi-code`
  ([#122](https://github.com/ninoverse/hmi-components/pull/122)) for the wording.
- Controlled and uncontrolled collapse into the element owning its state.
  Provide `defaultValue`/`defaultChecked` only where the React component had
  them (form reset uses them). No `isControlled` mirror.
- **Who owns what.** An element owns the state its own interaction produces and
  the page only watches: the user's action changes the property, then fires the
  event. Outside the form controls that event is cancelable. The element changes
  first, so a listener reads the new value, and puts the old one back when the
  listener calls `preventDefault()`, unless the listener has set the property
  itself. Setting the property back from a listener vetoes too, except in React,
  where a prop that did not change does not re-render, so React consumers
  cancel. This is `hmi-pagination`, `hmi-tabs`, `hmi-stepper`, `hmi-list`,
  `hmi-accordion-item`, `hmi-carousel`, `hmi-tree` and `hmi-table`'s sort,
  selection and cell edits, as it is `hmi-chip`, `hmi-banner` and `hmi-toast`.
  A click that changes nothing, such
  as on the tab or tree node already selected, fires nothing.
  `shared/state-events.test.ts` checks each of these events, a row each: a new
  one adds its row.
- A dismissal the element carries out itself, hiding unless cancelled, is
  `hmi-dismiss` (banner, toast, chip). `hmi-close` is a dialog closing.
- **A dialog asks first.** `hmi-modal`, `hmi-drawer` and `hmi-command-palette`
  own their `open` too, but fire `hmi-close { reason }` while still open, for
  Escape, the backdrop, the close button, a chosen command or the invoker
  command `--close`, and close only if no listener called `preventDefault()`,
  as a native `<dialog>`'s `cancel` does: closing a top-layer dialog and
  opening it again would lose the focus and flash. `hmi-confirm-dialog` does
  the same with `hmi-cancel { reason }`, for Cancel, Escape and `--close`; as
  an alert dialog it waits for an answer, so a press on its backdrop does
  nothing, and nothing closes it while `loading`. A v5 guard such as
  `onClose={() => dirty ? ask() : setOpen(false)}` calls `preventDefault()`
  when it asks. `hmi-action` and `hmi-confirm` only report: the page closes the
  dialog. `shared/state-events.test.ts` checks each dialog's close event in its
  own block.
- Form controls own their value and follow the native pair: `hmi-input` and
  `hmi-change`, which are not cancelable, as native `input` and `change` are not.
- One kind of state is controlled: the element never sets the property, and
  the user's action only asks, through a cancelable event, for the page to set
  it. **The route:** `hmi-navbar` and `hmi-sidebar` highlight `current` and never
  change it, since a link with an `href` leaves the page and a router that
  cancels `hmi-nav` navigates itself.
- An event fires for what the user did, never for a property set from code, and
  `hmi-change` never fires for the value the element already has.

## R3 — State and lifecycle

| React | Lit |
|-------|-----|
| `useState` | `@state() private accessor x` |
| `useRef` to a DOM node | `@query('.sel') private accessor el!: HTMLElement` (or `@queryAll`, `@queryAssignedElements`) |
| `useRef` to a mutable value | private class field `#x` |
| `useMemo` / `useCallback` | plain getters / private methods; cache in `willUpdate()` only when measured |
| `useId` | literal ids inside the shadow root (`id="label"`); they are unique per root |
| `useEffect(() => …, [])` | `firstUpdated()` when it needs the DOM, `connectedCallback()` for listeners |
| `useEffect(…, [dep])` | `updated(changed)` guarded by `changed.has('dep')`; derive values in `willUpdate(changed)` |
| `useLayoutEffect` | `updated()` (runs before paint) |
| effect cleanup | `disconnectedCallback()` |
| `createPortal` | never — `<dialog>` or `popover` inside the element's own shadow root (R8) |
| `ResizeObserver` | observe `this` in `connectedCallback`, disconnect in `disconnectedCallback` |
| `document.body.style.overflow` lock | `lockScroll()` from `src/elements/shared/scroll-lock.ts`, while a dialog is open: `<dialog>.showModal()` makes the page inert but does not stop it scrolling |

- The element with focus is `activeElementDeep(this.getRootNode())` from
  `src/elements/shared/dom.ts`, never `document.activeElement`.
- Server rendering must hold for hmi's supported hosts: Next.js, Angular SSR and
  Dioxus fullstack.
- A root that Lit hydrates from server output fires no `slotchange` for the
  slots the server already filled. An element that reads its slots on
  `slotchange` reads them in `firstUpdated()` too, with `readSlots(this.renderRoot)`
  from `src/elements/shared/dom.ts`, or its own read, as `hmi-stat` does.
  `shared/hydration.test.ts` compares each such element, hydrated, with its
  client render: a new one adds its row.

## R4 — Styles

- `static override styles = [baseStyles, styles];`. `baseStyles`
  (`src/elements/shared/base.styles.ts`) provides
  `:host { --_base: var(--hmi-base, 8px); box-sizing: border-box; }`,
  `*, *::before, *::after { box-sizing: border-box; }`,
  `:host([hidden]) { display: none !important; }` and the `:focus-visible`
  ring. Elements never repeat these.
- **Hidden from sight only.** A node read by assistive technology and never
  seen, such as a tone word, a live region or a checkable control's native
  input, takes `visuallyHiddenStyles` from
  `src/elements/shared/visually-hidden.styles.ts` and
  `class="visually-hidden"`. It never gets a clip rule of its own.
- **Units.** `rem` is forbidden in `src/elements/`. Translate `Nrem` to
  `calc(var(--_base) * N)` (`0.125rem` → `calc(var(--_base) * 0.125)`);
  font-relative values use `em`. Theme tokens (`--space-*`, `--corner-*`) are
  used as-is; they are expressed against the same base.
- **Corners are logical.** The per-corner tokens name logical corners, so the
  shape mirrors in right-to-left text: `--corner-tl` goes on
  `border-start-start-radius`, `--corner-tr` on `border-start-end-radius`,
  `--corner-br` on `border-end-end-radius` and `--corner-bl` on
  `border-end-start-radius`, never the `border-radius` shorthand or a physical
  longhand. The one exception is a box pinned to a physical side, such as
  `hmi-drawer`'s left and right panels, which pick their tokens with `:dir()`.
  `shared/corners.test.ts` checks each element under `dir="rtl"`.
- **Selectors from the legacy CSS.** BEM block `.button` → `:host`; modifier
  `.button--primary` → `:host([variant='primary'])`; sub-element `.button__dot`
  → `.dot` carrying `part="dot"`. Keyframes and
  `@media (prefers-reduced-motion: reduce)` blocks move verbatim.
- **Themes.** The theme axes, `data-theme`, `data-structure` and
  `data-material` on `<html>`, never appear in an element's selectors. A theme
  that needs a per-element hook adds a token, `--<element>-<prop>`, to the theme
  file. The hooks defined so far, with defaults in `constants.css` and overrides
  in `structure/journal.css`: `--list-divider-style`, `--progress-track-border`,
  `--meter-track-border`, `--switch-thumb-shadow`, and `--stat-divider`, a
  `0` or `1` the stat multiplies its rule and the rule's spacing by. The skeleton's
  `--skeleton-bg` and `--skeleton-highlight` have no default either: it falls
  back to `--surface-container-high` and `--surface-container-highest`. `--kbd-font`, the key
  cap's font, has no default: the element falls back to `--font-display`, and
  `journal` and `pixel` set it to `--font-default`. `--card-flat-border`, a flat card's edge, defaults
  in `constants.css` to a mix of `--outline` and `--outline-variant`; `glass` and
  `liquid` set their stroke. The command palette's surface, `--palette-bg`,
  is a hook of a different kind: its default in
  `constants.css` is the lowest surface v5 painted, and `glass` and `liquid`
  override it with their strong surface. The drawer's, `--drawer-bg`, defaults
  to `--panel-bg-strong`, as the modal's surface.
- **Panel-like elements** (card, stat, navbar, sidebar, popover, hover-card,
  context-menu, toast, modal, drawer, command-palette, combobox listbox,
  chart-tooltip) expose `part="panel"` and paint from `--panel-bg` (or
  `--panel-bg-strong` for dialogs, drawers and listboxes), `--panel-border`,
  `--panel-filter` (a `backdrop-filter` value), `--panel-ink-bg` and
  `--panel-accent-bg` (defaults in `constants.css`, overridden by the material
  themes). Shadows keep coming from `--elevation-*`. A panel with its own text
  colour sets `--on-panel`, `--on-panel-variant` and `--on-panel-link`, which
  `hmi-text`, `hmi-heading` and `hmi-link` read before the surface roles. The
  ink card also sets `--on-panel-track`, `--on-panel-fill`,
  `--on-panel-on-fill`, `--on-panel-success`, `--on-panel-warning` and
  `--on-panel-error`, which a bar (progress, meter, slider) reads before its
  own colours, as a checkbox reads the fill and its glyph, a switch the fill
  and its thumb, and the
  skeleton reads the track for its surface. The ink and accent cards set
  `--on-panel-outline`, which a control reads before `--outline` for the edge
  that sets it apart from the card: a switch's off track, a checkbox's or
  radio's box, a field's edge, value-scale-selector's empty icons. A chart
  reads them all through the private properties `chartColours` in
  `src/elements/shared/chart.ts` sets on its host (`--_chart-text`,
  `--_chart-text-muted`, `--_chart-surface`, `--_chart-track`,
  `--_chart-grid`, `--_chart-edge`), and its series colours through
  `paletteColor()` or `CHART_PRIMARY`: the ink and accent cards set
  `--on-panel-surface`, their surface, and the ink card
  `--on-panel-chart-1` to `8`, the theme's `--inverse-chart-*`. An element
  that paints its own surface over a card's (a box with a background, each
  floating panel) puts `resetPanelColours` from
  `src/elements/shared/panel.styles.ts` in the rule of that surface, so what
  it holds reads the surface roles; a new floating panel does too, with a row
  in `src/elements/shared/panel-colours.test.ts`. Panels
  embed the shared
  liquid filter template (`renderLiquidFilter()` from
  `src/elements/shared/panel.ts`) so the liquid material's
  `--panel-filter: url('#liquid-glass') …` resolves inside the root.
- **Solid first; materials override.** An element is right under the solid
  material with the theme's colour roles, and nothing in its solid look exists
  for glass's or liquid's sake. Where a see-through material breaks it, the
  fix goes in `material/glass.css` or `material/liquid.css`: they set a token
  the element reads, whose default, in `constants.css` or the element's
  `var()` fallback, is solid's value, as `--panel-ink-bg`, the ink card's
  `--panel-ink-link`, `--panel-ink-error`, `--panel-ink-outline` and `--panel-ink-variant`, the
  accent card's `--panel-accent-outline`, and the `--panel-in-ink-*`
  surfaces of a panel inside it are. Never change solid's look, add a theme role, or
  write one material's case into an element's styles for a material's
  problem. `shared/themes.test.ts` measures every material; a review also
  lists whatever in the element's styles exists only for glass or liquid,
  and moves it to the material files.
- Part names are the role of the node. Reach for these first: `base`, `label`,
  `icon`, `panel`, `control`, `input`, `list`, `item`, `header`, `body`, `footer`.
  Where none fits, name the part for its role (`trigger`, `title`, `description`,
  `actions`, `shortcut`, `caption` are in use) and list it with `@csspart`.

## R5 — Events

- The helper is `emit(this, 'hmi-<name>', detail, { cancelable })` from
  `src/elements/shared/events.ts`.
- A React callback's event is `hmi-` plus the kebab-case of its name without
  `on`: `onChange` → `hmi-change`, `onOpenChange` → `hmi-open-change`,
  `onExpandedChange` → `hmi-expanded-change`.
- The catalog of names and `detail` shapes is in
  `docs/migration/translation-guide.md` §6: `hmi-change { value }`,
  `hmi-open-change { open }`, `hmi-close { reason? }` and the rest. A new event
  reuses a catalog name before inventing one.
- `hmi-input` per keystroke and `hmi-change` on commit is a documented change
  from v5, where `onChange` fired on every keystroke.

## R6 — Rich content and render functions

- **Singular** `ReactNode` props become named slots: `title` → `<slot name="title">`,
  `leftIcon` → `left-icon`, `rightIcon` → `right-icon`, `actions` → `actions`,
  `trigger` → `trigger`, `icon` → `icon`, `description` → `description`.
- **Array items** carry icons as a string key into the library's icon map, or as
  inline SVG rendered with `unsafeSVG` **only** from that library-owned map,
  never from consumer strings. An item with no value gets `<slot name="item-<index>">`.
- **Render functions** use three tiers, all optional:
  1. JSON cell kinds — `{ kind: 'text' | 'format' | 'badge' | 'link' | 'actions', … }`
     rendered by the element; `actions` emit `hmi-action { value, row }`.
  2. Per-cell / per-item slot overrides — `slot="cell-<rowKey>-<columnKey>"`,
     `slot="item-<key>"`.
  3. A JS-only property (`attribute: false`) accepting
     `(row) => string | TemplateResult | Node`.
  Document all three in the class JSDoc. `DialogAction[]` (modal, drawer,
  confirm-dialog) is the canonical tier-1 shape and is kept.

## R7 — Forms

- Form-associated: input, textarea, number-input, password-input, search-input,
  multi-input, checkbox, radio, radio-group, switch, slider, select, combobox,
  date-picker, color-picker, file-upload, segmented-control,
  value-scale-selector, and button, for `type="submit"` and `"reset"`.
- They use the helpers in `src/elements/shared/form.ts` (phase 4), which ports the
  semantics of `FormKind` (`text | numeric | checkable`) and `#coerce` from
  `src/web-components.ts:30,149,184-261`: checkable → `value` attribute or
  `'on'` when checked, else `null`; objects → JSON string; `null`/`undefined` →
  `null`.
- `hmi-form-control` is a layout-only wrapper marked `@deprecated`.

## R8 — Overlays

- **The dialog group** is modal, drawer, confirm-dialog and command-palette.
- **The popover group** is popover, tooltip, hover-card, context-menu, the select
  and combobox listbox, date-picker, color-picker and toast. `hmi-menu` is not in
  it: it paints nothing and is the content of a popover or a context menu. The
  select is a select-only combobox: its trigger keeps focus, and its own
  `listbox`, in an `hmi-popover`, has the highlighted option as the trigger's
  active descendant. The combobox's list is the same listbox (its rows, keys
  and styles are `src/elements/shared/listbox.ts`) in a panel of its own. A popover that holds an `hmi-menu` is a menu button: Enter, Space and
  ArrowDown on the trigger open it on the first item, ArrowUp on the last, and
  the menu's `hmi-action` closes it. A surface a menu sits in passes its padding
  down as `--_panel-padding`, which the first and last item's corners subtract. Toast uses `popover="manual"`. The tooltip and hover-card are `popover="hint"`: a
  browser without `hint` reads an unknown value as `manual`, so the attribute is
  written as it is and nothing is detected. Both extend `HmiHoverPanel`
  (`src/elements/shared/hover-panel.ts`), which owns the hover and focus timers,
  Escape and `hmi-open-change`. The context menu is `popover="manual"`: macOS and
  Linux fire `contextmenu` when the button goes down, so the light dismiss of an
  auto popover would close it as that press is released, and the element handles
  the outside press and Escape itself. It is placed at the pointer by the element,
  which clamps a point to the screen: a point has no box to measure, so it does not
  use `PositionController`.
- **Positioning** uses `PositionController` from
  `src/elements/shared/positioning.ts`: rect math with `position: fixed` insets,
  `ResizeObserver` plus scroll and resize listeners, running only while the panel
  is open. It keeps the panel on the screen: it flips to the opposite side when
  that side has more room, goes below (or above) the anchor when a left or right
  panel fits on neither side, slides along its side to stay 8px from the edges, and
  writes the height its side has room for as `--_max-height`, which a panel that
  can grow tall caps itself with and scrolls inside. `align`'s `start` and `end`
  follow the trigger's text direction above or below it. It also writes
  `--_origin`, the point nearest the anchor to grow from, and `data-side`. CSS
  anchor positioning, where `CSS.supports('anchor-name: --a')`, is not used yet:
  see `TODO.md`.
- The trigger slot sits inside a `display: contents` wrapper. There is no
  `cloneElement` equivalent and none is needed. The element gives the first
  element slotted `aria-expanded`, since a trigger cannot point at a panel inside
  a shadow root: the disclosure pattern, the panel's content read right after the
  trigger. A trigger that opens a menu or a dialog adds its own `aria-haspopup`,
  as the select and the pickers do. `aria-expanded` is the only change the
  popover makes to the consumer's nodes, and it takes it off a trigger it lets
  go. The tooltip makes one: its text, from `label` or the `label` slot, as
  the trigger's `aria-label` when the trigger has no name of its own, as its
  `aria-description` otherwise, and nothing when the text is its name
  already, leaving an attribute the trigger has of its own alone. The hover
  card makes one: `aria-details`, set as `ariaDetailsElements` to the elements
  in its default slot, which share the trigger's tree, so nothing is written on
  them; a trigger with an `aria-details` of its own keeps it. `hmi-button` and
  `hmi-link` pass a host's ARIA, these element references included, to their
  inner control through `shared/aria.ts`.
- **The hover panels** stay open while the pointer is on the trigger or the
  panel, keyboard focus is on the trigger, or any focus is in the panel; focus
  a press gave the trigger holds nothing. Leaving the trigger always leaves the
  pointer 100 ms to cross onto the panel, whatever the close delay. Escape
  closes the last one opened, on the window before anything else hears it, and
  goes no further, so a dialog or popover around it stays open. A panel that
  closes with focus inside gives it back to the trigger, which opens nothing
  for it.
- **A `popover="auto"` element owns its `open`.** The browser closes it on an
  outside click, on Escape and when another popover opens, and that cannot be
  cancelled, so `<prefix>-open-change` reports a change that has happened. It
  fires for what the user did, never for `open` set from code. A dialog can stop
  its own closing, so it asks first with a cancelable `hmi-close` (R2).
- **Without the Popover API** the same panel is a fixed-position element the
  element shows and hides, closing it on an outside press or Escape itself;
  `@supports not selector(:popover-open)` carries its CSS.
- Focus is captured with `activeElementDeep(document)` before opening, and
  `supportsPopover()` in `src/elements/shared/dom.ts` is the one popover check.
  The browser gives focus back on close only to what had it when that was inside
  the popover in the node tree, which slotted content (a context menu's items) is
  not: an element that moves focus into slotted content gives it back itself.

## R9 — Layout primitives

box, flex, grid, spacer, aspect-ratio, scroll-area, visually-hidden and divider
are real elements: `:host { display: … }` plus reflected attributes mapped to
CSS (`:host([direction='column'])`), numeric values via host custom properties
(`--_gap`). Grid and aspect-ratio keep their value on an inner `base` part
instead, through `styleMap`, so the server writes it and a string cannot
escape into a stylesheet: grid's template as `--_columns`, aspect-ratio's
`aspect-ratio`. Grid's base inherits the host's grid properties, so the host's
`style` and `class` still lay it out.
Spacer's sizes are the structure's `--space-*` steps, as flex's and grid's
`gap`, and its `flex-basis` spaces along a flex container whatever its `axis`.
Scroll-area's host is itself the scroll container, so a height, a flex or grid
track, padding and the native scroll API apply to it; `maxHeight` reaches it
as `--_max-height`, set in the browser, so a server render holds the limit
only as CSS.

## R10 — React wrapper

- `<kebab>.react.ts` is exactly:
  `createComponent({ tagName, elementClass, react: React, displayName, events })`.
  Event keys are the React callback names (`onChange`, `onInput`, `onClose`)
  typed `'hmi-change' as EventName<CustomEvent<XChangeDetail>>`.
- Re-export the element's detail interfaces and value unions. No JSX, no logic,
  no default export.
- Exported from `src/react/index.ts` (alphabetical) and mapped in
  `package.json` as `./react/<kebab>`.
- The wrapper keeps the React component's PascalCase name (`Button`,
  `AreaChart`).
- The browser tests end with `mounts through the React wrapper`: `createRoot`
  and `act`, the properties set, and each `onX` receiving its event.

## R11 — Package surface during the migration

- Element subpath `./wc/<kebab>` → `dist/wc/<kebab>.js`; wrapper subpath
  `./react/<kebab>` → `dist/react/<kebab>.js`; barrels `./wc`, `./react`;
  drop-in bundle `./elements` → `dist/hmi-elements.iife.js`; global sheet
  `./base.css`. The root export and `./<kebab>` stay React until the v6 flip.
- Until 6.0.0 these subpaths, the drop-in bundle's global `HmiElements`, and
  each element's and wrapper's API are a preview: a change to them ships as a
  `fix`, never with `!`. Only the React root, `./theme`, `./style.css`, the
  r2wc bundle, the theme token names and `--hmi-base` are breaking to change
  (`AGENTS.md`, *The package's public surface*).
- `sideEffects` lists `./dist/wc/*.js` (elements self-register) and
  `./dist/chunks/*.js` (shared code, such as a class another element extends).
  `pnpm check:subpaths` checks that each `./wc/<name>` registers on its own.
- Never load `hmi-elements.iife.js` and `hmi-components.iife.js` on the same
  page: both define the same tags and the second `customElements.define`
  throws.
- New components are built as Lit elements only. **Never add a React component
  to `src/components/` again.**

## R12 — Definition of done (one element)

Review an element PR with *Element review*, then this list for what is hmi's.
A migration PR copies it into its description and ticks every box.

```
- [ ] src/elements/<kebab>/ has <kebab>.ts, .styles.ts, .react.ts, .stories.ts, .test.ts, .ssr.test.ts
- [ ] pnpm run ci green: lint (no new biome-ignore), typecheck, both test projects, build
- [ ] The build wrote dist/wc/<kebab>.js, dist/react/<kebab>.js, dist/elements/<kebab>/<kebab>.d.ts + .react.d.ts, and dist/hmi-elements.iife.js
- [ ] Browser tests: the Element tests blocks, then mounts through the React wrapper
- [ ] pnpm cem run; custom-elements.json lists the element with all props, slots, parts, events
- [ ] Story in the right category, one story per prop axis, React usage snippet in docs
- [ ] React wrapper exports every event as onX and re-exports detail/value types
- [ ] examples/elements.html exercises the element
- [ ] src/elements/index.ts, src/react/index.ts, vite.config.ts, package.json exports updated, alphabetical
- [ ] No rem, theme axes only through tokens, part= on base/panel, --panel-* used if panel-like
- [ ] API table with a React column in the PR body; behaviour differences from the React version listed (incl. hmi-input/hmi-change and boolean attributes)
- [ ] Visual check against the React section of src/App.tsx (default axes; plus journal + glass for panel-like) approved by the user
- [ ] docs/migration/tracker.md row → Done with the PR link, in the PR itself
- [ ] src/components/<camel>.tsx untouched but for its @deprecated line
```
