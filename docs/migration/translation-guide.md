# React → Lit translation guide

Pattern-by-pattern instructions for turning one React component from
`src/components/` into a Lit element under `src/elements/`. The mandatory
rules are in `.claude/lit-migration.md` (referenced below as R1…R12); this
guide shows *how* each pattern found in the codebase maps, with before/after
snippets, and ends with a complete worked example (Button).

Contents

1. [Component shell](#1-component-shell)
2. [Props → properties](#2-props--properties)
3. [Singular rich content → slots](#3-singular-rich-content--slots)
4. [Array items → strings + per-item slots](#4-array-items--strings--per-item-slots)
5. [Render functions → three tiers](#5-render-functions--three-tiers)
6. [Event catalog](#6-event-catalog)
7. [State and lifecycle](#7-state-and-lifecycle)
8. [DOM globals inside a shadow root](#8-dom-globals-inside-a-shadow-root)
9. [Controlled / uncontrolled](#9-controlled--uncontrolled)
10. [className, rest, as, ref](#10-classname-rest-as-ref)
11. [CSS translation](#11-css-translation)
12. [Overlays](#12-overlays)
13. [Forms](#13-forms)
14. [Charts](#14-charts)
15. [Theme module](#15-theme-module)
16. [What the r2wc layer did that Lit makes obsolete](#16-what-the-r2wc-layer-did-that-lit-makes-obsolete)
17. [Worked example: Button](#17-worked-example-button)
18. [File templates](#18-file-templates)

---

## 1. Component shell

```tsx
// React — src/components/badge.tsx
import './styled/badge.styled.css';
export type BadgeProps = HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant; dot?: boolean };
export function Badge({ variant = 'neutral', dot = false, className, children, ...rest }: BadgeProps) {
    const tokens = ['badge', `badge--${variant}`];
    if (dot) tokens.push('badge--dot');
    return <span className={tokens.join(' ')} {...rest}>{children}</span>;
}
```

```ts
// Lit — src/elements/badge/badge.ts
import { html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './badge.styles.js';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'error' | 'info';

/**
 * Small status label.
 * @tag hmi-badge
 * @slot - Label text.
 * @csspart base - The badge container.
 */
@customElement('hmi-badge')
export class HmiBadge extends LitElement {
    static override styles = [baseStyles, styles];

    /** Colour role. @default 'neutral' */
    @property({ reflect: true }) accessor variant: BadgeVariant = 'neutral';

    /** Render as a dot without text. @default false */
    @property({ type: Boolean, reflect: true }) accessor dot = false;

    override render() {
        return html`<span part="base" class="base"><slot></slot></span>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-badge': HmiBadge;
    }
}
```

What moved where:

| React piece | Lit piece |
|-------------|-----------|
| side-effect CSS import | `static override styles = [baseStyles, styles]` (R4) |
| props type | `@property` accessors with JSDoc (R2) |
| BEM class string building | reflected attributes selected by `:host([variant='x'])` (R4) |
| `className` / `...rest` | dropped; the host carries them (R2) |
| `children` | `<slot>` |

## 2. Props → properties

```ts
@property({ reflect: true }) accessor variant: Variant = 'primary';          // string union
@property({ type: Boolean, reflect: true }) accessor disabled = false;        // boolean (presence semantics)
@property({ type: Number }) accessor max = 100;                               // number
@property({ type: Boolean, reflect: true, attribute: 'as-icon' }) accessor asIcon = false; // multi-word → explicit attribute
@property({ type: Array, attribute: false }) accessor items: readonly Item[] = [];        // data: JS property only
@property({ type: Object, attribute: false }) accessor range: DateRange | null = null;
@property({ attribute: false }) accessor render: ((row: Row) => string | TemplateResult | Node) | undefined; // tier-(c) only
```

Attribute naming: Lit lowercases property names for attributes by default, so
`asIcon` would become `asicon`. Always set `attribute: 'as-icon'` for multi-word
props; consumers then write `<hmi-button as-icon>` and Angular/Vue bind
`[asIcon]` / `.asIcon` to the property.

Booleans: `<hmi-button disabled>` → `true`; `<hmi-button>` → `false`;
`<hmi-button disabled="false">` → **`true`**. Dioxus and other string-attribute
hosts must omit the attribute or set the property:

```rust
hmi-button { onmounted: move |e| { /* js_sys::Reflect::set(el, "disabled", false) */ }, "Save" }
```

## 3. Singular rich content → slots

A named slot replaces every singular `ReactNode` prop. Inventory of the props
this applies to (from the v5 sources):

| Component | React prop(s) | Slot name(s) |
|-----------|---------------|--------------|
| alert, banner | `icon`, `title`, `action` | `icon`, `title`, `action` |
| blockquote | `cite` | `cite` |
| button | `leftIcon`, `rightIcon` | `left-icon`, `right-icon` |
| card | `header`, `footer` | `header`, `footer` |
| checkbox, radio, switch, meter, tooltip | `label` | `label` |
| chip, value-scale-selector | `icon` | `icon` |
| combobox, command-palette | `emptyMessage` | `empty` |
| context-menu | `menu` | `menu` |
| bullet-chart, gauge | `label` | `caption` |
| donut-chart | `centerLabel` | `center` |
| drawer, modal | `title`, `description`, `actions` | `title`, `description`, `actions` |
| confirm-dialog | `title`, `description`, `confirmLabel`, `cancelLabel` | `title`, `description`, `confirm-label`, `cancel-label` |
| empty-state | `icon`, `title`, `description`, `action` | `icon`, `title`, `description`, `action` |
| hover-card, popover, tooltip, context-menu | `trigger` | `trigger` |
| image | `fallback` | `fallback` |
| input | `leftIcon`, `rightIcon` | `left-icon`, `right-icon` |
| navbar | `brand`, `right` | `brand`, `logo`, `actions`; links are `hmi-navbar-item` children |
| select | `placeholder` | `placeholder` |
| stat | `label`, `value`, `icon`, `delta`, `helpText` | `label`, `value`, `icon`, `delta`, `help-text` |
| carousel | `slides: ReactNode[]` | `hmi-carousel-item` children |
| toast | `title`, `body` | none: `string \| Node` options of `toast.show()` |

Pattern:

```ts
// element
override render() {
    return html`
        <div part="header" class="header"><slot name="title">${this.title}</slot></div>
        <slot></slot>
        <div part="footer" class="footer"><slot name="actions"></slot></div>
    `;
}
```

```html
<!-- any host -->
<hmi-modal open>
    <span slot="title">Delete file?</span>
    <p>This cannot be undone.</p>
    <hmi-button slot="actions" variant="primary">Delete</hmi-button>
</hmi-modal>
```

```tsx
// React through the wrapper — children pass through untouched
<Modal open onClose={close}>
    <span slot="title">Delete file?</span>
    <p>This cannot be undone.</p>
    <Button slot="actions" variant="primary">Delete</Button>
</Modal>
```

Keep a string property with the same name only where the React prop was
usually a string (`title`, `label`); use it as the slot's fallback content.

## 4. Array items → strings + per-item slots

Applies to:
chart-tooltip `items[].label/value`, legend `items[].label`, list
`items[].title/subtitle/right`, menu items, radio-group
`options[].label`, segmented-control `options[].label/icon`, select
`options[].label/icon`, table `columns[].label`,
command-palette `commands[].icon/shortcut`.

Accordion is the exception: its sections are `hmi-accordion-item` children,
each with its own `open`, since a section's heading and body are the page's own
markup, and its open state belongs to the section, not to a position. So is
carousel: its slides are `hmi-carousel-item` children, each named and hidden
by itself, since a slide is the page's own markup. So is timeline: its events
are `hmi-timeline-item` children, each with its own `heading`, `time` and
`variant`, since an event is the page's own markup and a live log prepends
them, which index-keyed slots would hand to the wrong event. So are
breadcrumbs: the crumbs are `hmi-breadcrumb-item` children, each with its own
`href` and `value`, since a crumb's text is the page's own markup, a trail that
grows at its start would move index-keyed labels onto the wrong crumb, and a
server render then holds the whole trail. So is sidebar: its groups are
`hmi-sidebar-group` children and its links `hmi-sidebar-item` children, each
with its own `href` and `value`, since a link's text, icon and badge are the
page's own markup, and a server render then holds every link. So is stepper:
its steps are `hmi-stepper-item` children, each with its own `value`, `href`
and `description` slot, since a step's title is the page's own markup, a plain
HTML or server-rendered wizard then declares its steps without script, and
`steps[].label/description` with their `label-<value>` slots are gone.
So are tabs: the tabs are `hmi-tab` children, each with its own `value`,
`href`, `badge` and `icon` slot, and their panels `hmi-tab-panel` children in
the `panel` slot, since a tab's label is the page's own markup, a plain HTML
or server-rendered page then declares its tabs and panels without script, and
the tabs can link each tab to its panel. `options` with its `label-<value>`,
`icon-<value>`, `badge-<value>` and `end-<value>` slots is gone. So is tree:
its nodes are `hmi-tree-item` children, nested to any depth, each with its own
`value`, `label` (or a `label` slot), `href`, `badge`, `expanded`, `disabled`
and `has-children`, and `icon` and `end` slots, since a node's label is the
page's own markup, a plain HTML or server-rendered page then declares the
whole tree without script, a node inserted before the focused one no longer
moves the focus, and a branch can get its children when it opens. `nodes` and
`expanded` with their `label-<value>`, `icon-<value>`, `badge-<value>` and
`end-<value>` slots are gone; the label is an attribute or a slot, not the
default slot, which holds the child nodes.

Rule (R6): the field becomes `string`; icons become a string key into the
library icon map; each rendered item exposes a slot keyed by the item's
`value` (or `index` when it has none), with the string as fallback.

```ts
// element
${this.options.map(
    (option) => html`
        <label part="segment" data-value=${option.value}>
            <slot name=${`label-${option.value}`}>${option.label}</slot>
        </label>
    `,
)}
```

```html
<hmi-segmented-control options='[{"value":"day","label":"Day"},{"value":"week","label":"Week"}]'>
    <span slot="label-week"><svg>…</svg> Week <hmi-badge>3</hmi-badge></span>
</hmi-segmented-control>
```

```rust
// Dioxus
hmi-segmented-control { "options": OPTIONS_JSON,
    span { slot: "label-week", hmi-badge { "3" } " Week" }
}
```

## 5. Render functions → three tiers

| Component | React prop | Tier 1 (JSON) | Tier 2 (slot) | Tier 3 (JS property) |
|-----------|------------|---------------|---------------|----------------------|
| table | `columns[].render(row)` | `kind: 'text' \| 'format' \| 'badge' \| 'link' \| 'actions'` + `format: '{first} {last}'` | `slot="cell-<rowKey>-<columnKey>"`, `slot="header-<columnKey>"` | `columns[].render` returning `string \| TemplateResult \| Node` |
| table | `getRowKey(row)` | `row-key="id"` attribute naming the key field | — | `rowKey` may also be a function (JS only) |
| list | `renderItem(item, i)` | item fields + `format` | `slot="item-<key>"` | `renderItem` |
| image | `renderImage(props)` | — | default slot receives a custom `<img>`/`<picture>`; the shell hears its `load` and `error` | — |
| responsive-container | `children(size)` | none: a chart without `width` fills the width of its box, with `height`, `aspect` or `fit-height` | — | — |
| combobox | `filterOption(option, query)` | `filter="includes" \| "startsWith" \| "none"` | — | `filter` may be a predicate (JS only) |
| slider | `formatValue` | template string `'{value}%'` | — | the same `formatValue`, set as a property |

Table cell kinds, as `hmi-table` ships them (`TableColumn` in
`src/elements/table/table.ts`):

```ts
export interface TableColumn {
    key: string;                                       // the row property; what the column sorts by
    label: string;                                     // or the `header-<key>` slot
    sortable?: boolean;                                // false opts one column out
    rowHeader?: boolean;                               // its cells name their rows; the first column by default
    align?: 'start' | 'center' | 'end';                // mirrors right to left; 'end' lines figures up
    kind?: 'text' | 'format' | 'badge' | 'link' | 'actions'; // 'format' when `format` is set, else 'text'
    format?: string;                                   // '{first} {last}', {value} = this column's value; the text of format, badge and link cells
    badgeVariant?: BadgeVariant | Record<string, BadgeVariant> | ((value, row) => BadgeVariant); // a function is JS only
    badgeDot?: boolean;
    href?: string;                                     // '/people/{id}' for kind: 'link'; only http(s), mailto, tel and relative destinations link
    actions?: readonly DialogAction[];                 // kind: 'actions' → small <hmi-button>s → hmi-action { value, row }
    render?: (row: TableRow) => string | TemplateResult | Node; // tier 3, wins over `kind`
    style?: Record<string, string>;                    // header and cells: { width: '160px' }
}
```

Rendering order per cell: a slotted override wins (`<slot name="cell-42-actions">`
with the tier-1/tier-3 output as fallback), then `render`, then `kind`,
then plain text. There is no registry of custom kinds: a cell kind of your own is
a `render` function defined once and set on every column that needs it, or a
cell slot.

```rust
// Dioxus: a real button in a cell, no JS interop
hmi-table { "columns": COLUMNS_JSON, "rows": ROWS_JSON, "row-key": "id",
    div { slot: "cell-42-actions",
        hmi-button { variant: "ghost", onclick: move |_| edit(42), "Edit" }
    }
}
```

`src/lib/formatTemplate.utility.ts` (`applyTemplate`) moves to
`src/elements/shared/format.ts` unchanged in phase 4.

## 6. Event catalog

All events: `CustomEvent`, `bubbles: true`, `composed: true`, object `detail`.
Wrapper prop = `on` + PascalCase of the event minus `hmi-`.

| Component(s) | React callback (v5) | Event(s) | `detail` |
|--------------|---------------------|----------|----------|
| input, textarea, multi-input, color-picker | `onChange(string)` | `hmi-input` (per keystroke) + `hmi-change` (commit) | `{ value: string }` |
| number-input | `onChange(number \| null)` | `hmi-input` + `hmi-change` | `{ value: number \| null }` |
| slider | `onChange(number)` | `hmi-input` (drag) + `hmi-change` (release) | `{ value: number }` |
| value-scale-selector | `onChange(number)` | `hmi-change` | `{ value: number }` |
| checkbox, radio, switch | `onChange(boolean)` | `hmi-change` | `{ checked: boolean }` (`value` is the submitted string) |
| radio-group, segmented-control, select | `onChange(T)` | `hmi-change` | `{ value: T }` |
| stepper, tabs | `onChange(T)` | `hmi-change` (cancelable: `preventDefault()` keeps the old step or tab) | `{ value: T }` |
| combobox | `onChange(T \| null)` | `hmi-change`; `hmi-input` for the query text | `{ value: string }` (`''` for none, where v5 passed `null`) / `{ value: string }` |
| date-picker | `onChange(date \| range \| null)` | `hmi-change` | `{ value: string }` (`YYYY-MM-DD`, `''` for none, where v5 passed an ISO date-time or `null`) / `{ value: { start: string, end: string \| null } \| null }` in `range` mode |
| file-upload | `onChange(FileDescriptor[])` | `hmi-change` | `{ value: FileDescriptor[] }` |
| pagination | `onChange(page)` | `hmi-change` (cancelable: `preventDefault()` keeps the old page); with `href`, links firing `hmi-nav` (cancelable: keeps the browser from following) | `{ value: number }`; `hmi-nav` `{ value: number, href: string }` |
| multi-input | `onComplete(string)` | `hmi-complete` | `{ value: string }` |
| search-input | none in v5 (new) | `hmi-search` (Enter, changed or not, and clearing) | `{ value: string }` |
| accordion | `onOpenChange(number[])` | `hmi-open-change` from each `hmi-accordion-item` (cancelable when the user toggled it: `preventDefault()` keeps it as it was; a section closed because another opened fires it too, not cancelable) | `{ open: boolean }` |
| popover, hover-card, tooltip, context-menu | `onOpenChange(boolean)` | `hmi-open-change` | `{ open: boolean }` |
| modal, drawer, command-palette | `onClose()` (command-palette: `onOpenChange(false)`) | `hmi-close`, fired while the dialog is still open; it then closes unless cancelled (`preventDefault()` keeps it open) | `{ reason: 'escape' \| 'backdrop' \| 'button' \| 'command' }` (command-palette also `'select'`, after a command is chosen, and `'hotkey'`) |
| chip | `onClose()` / `onSelect()` | `hmi-dismiss` (cancelable, as banner's and toast's: the element hides itself unless cancelled; `hmi-close` is a dialog asking to close) / `hmi-select` (cancelable) | `{}` / `{ selected: boolean }` |
| modal, drawer, command-palette, table (`actions` cells) | `onAction(string)` (command-palette: also each command's `onSelect()`) | `hmi-action` | `{ value: string, row?: Row }` |
| menu | each `MenuItem`'s `onClick` (new) | `hmi-action`, from the menu for its chosen item; a popover or context menu around it closes | `{ value: string, item: HmiMenuItem }` |
| menu-item (`type="checkbox"` or `"radio"`) | none (new) | `hmi-change` (cancelable), when the user checks or unchecks the item, before the menu's `hmi-action` | `{ checked: boolean }` |
| confirm-dialog | `onCancel()` / `onConfirm()` | `hmi-cancel` (fired while open; it then closes unless cancelled; a press on the backdrop is no answer) / `hmi-confirm` (reports only) | `{ reason: 'button' \| 'escape' \| 'command' }` / `{}` |
| banner | `onDismiss()` | `hmi-dismiss` (cancelable) | `{}` |
| toast | none in v5 (new) | `hmi-dismiss` (cancelable; the close button only, not the timer or `toast.dismiss()`) | `{ id: number }` |
| tree | `onSelect(T)` / `onExpandedChange(T[])` | `hmi-select` / `hmi-expanded-change` (both cancelable), `hmi-nav` from a node with `href` | `{ value: T }` / `{ value: T, expanded: boolean }` / `{ value, href }` |
| command-palette | search text (internal in v5) | `hmi-input` (per keystroke) | `{ value: string }` |
| command-palette | none in v5 (new: the page listened for its own keys) | `hmi-open`, when its `hotkey` is pressed while it is closed; it then opens unless cancelled (`preventDefault()` keeps it closed) | `{ reason: 'hotkey' }` |
| navbar, sidebar | `onNav(T)` | `hmi-nav` (cancelable) | `{ value: T, href: string \| undefined }` |
| breadcrumbs | `items[].onClick()` | `hmi-nav` from each `hmi-breadcrumb-item` (cancelable), a link's or, without `href`, a button's | `{ value: string, href: string \| undefined }` |
| carousel | `onIndexChange(n)` | `hmi-index-change`, for a button, a dot, a key, a swipe or rotation (cancelable: `preventDefault()` keeps the slide, and a swipe scrolls back) | `{ index: number }` |
| list | `onReorder(items)` | `hmi-reorder` (cancelable: `preventDefault()` keeps the old order) | `{ items: ListItem[] }` |
| table | (internal sort state) | `hmi-sort` (cancelable: `preventDefault()` keeps the old sort) | `{ key: string \| null, dir: 'asc' \| 'desc' }`, `key` `null` once a third click puts back the order of `rows` |
| table (`selectable`) | none in v5 (new) | `hmi-selection-change`, when the user ticks or clears rows (cancelable: `preventDefault()` keeps the old selection) | `{ selected: string[] }`, the row keys |
| table (`editable`) | none in v5 (new) | `hmi-cell-change`, once `rows` holds an edit the user saved (cancelable: `preventDefault()` puts the old `rows` back) | `{ key: string, rowKey: string, value: unknown, previous: unknown, row: TableRow }` |
| image | `onLoad` / `onError` (and those a `renderImage` was handed) | `hmi-load` / `hmi-error` | `{ src: string }` |
| line, area, bar, scatter, radar, heatmap, donut and funnel charts | none in v5 (new) | `hmi-point-focus`, when the reader moves to a point by keyboard or pointer (reports only) | `{ series: number, index: number, value: number }` |
| line, area, bar, scatter, radar and donut charts (`legend`) | none in v5 (new) | `hmi-hidden-series-change`, when a press on the legend hides or shows a series (cancelable: `preventDefault()` keeps it as it was) | `{ hiddenSeries: number[] }` |
| legend (`toggleable`) | none in v5 (new) | `hmi-change`, when a press on an entry flips its `inactive` (cancelable: `preventDefault()` puts it back) | `{ index: number, inactive: boolean }` |

Emitting:

```ts
// src/elements/shared/events.ts (PR 2)
export function emit<T>(host: HTMLElement, type: `hmi-${string}`, detail: T, init: { cancelable?: boolean } = {}): boolean {
    return host.dispatchEvent(new CustomEvent<T>(type, { detail, bubbles: true, composed: true, ...init }));
}

// in an element that owns its state (the rule)
#requestClose(reason: ModalCloseDetail['reason']): void {
    if (emit<ModalCloseDetail>(this, 'hmi-close', { reason }, { cancelable: true })) this.open = false;
}

// in a controlled element (navbar and sidebar's route, R2): it only asks
#navigate(value: string, href: string | undefined): void {
    emit<NavDetail>(this, 'hmi-nav', { value, href }, { cancelable: true });
}
```

### Links and routers

`hmi-breadcrumb-item`, `hmi-navbar-item` and `hmi-sidebar-item` render real `<a href>`s and
fire the cancelable `hmi-nav`, which carries the `href`; a navbar takes a
router's own `<a>` as a child, and so does a sidebar or a sidebar group. The Next.js and other router
recipes, the styling and active-state rules for slotted links, and the
`'use client'` note are in [`docs/routers.md`](../routers.md).

## 7. State and lifecycle

```tsx
// React
const [open, setOpen] = useState(false);
const wrap = useRef<HTMLDivElement>(null);
useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
}, []);
useLayoutEffect(() => { measure(); }, [value]);
```

```ts
// Lit
@state() private accessor open = false;
@query('.wrap') private accessor wrap!: HTMLDivElement;
#abort: AbortController | undefined;

override connectedCallback(): void {
    super.connectedCallback();
    if (isServer) return;
    this.#abort = new AbortController();
    window.addEventListener('resize', () => this.#measure(), { signal: this.#abort.signal });
}
override disconnectedCallback(): void {
    this.#abort?.abort();
    super.disconnectedCallback();
}
override updated(changed: PropertyValues<this>): void {
    if (changed.has('value')) this.#measure();
}
```

`useId` → literal ids. Ids only need to be unique inside one shadow root:

```ts
html`<button id="trigger" aria-controls="panel">…</button><div id="panel" aria-labelledby="trigger">…</div>`
```

## 8. DOM globals inside a shadow root

| v5 code | Why it breaks | Replacement |
|---------|---------------|-------------|
| `document.addEventListener('mousedown', e => { if (!ref.current.contains(e.target)) close(); })` (`popover.tsx:89-94`, `combobox.tsx:126-131`, `contextMenu.tsx:46-50`) | `e.target` is retargeted to the host, so clicks inside the popover look outside | `if (!e.composedPath().includes(this)) close();` — or rely on `popover="auto"` light dismiss (R8) |
| `previouslyFocused.current = document.activeElement` (`modal.tsx:104`, `drawer.tsx:67`, `commandPalette.tsx:117`) | returns the host, not the inner focused node | `activeElementDeep(document)` from `shared/dom.ts` (recurse through `shadowRoot.activeElement`) |
| `document.body.style.overflow = 'hidden'` | body mutation, fights other overlays | `lockScroll()` from `shared/scroll-lock.ts`, counted so stacked dialogs share it (`showModal()` alone does not stop the page scrolling) |
| `createPortal(node, document.body)` | shadow styles do not reach a body portal | `<dialog>` / `popover` inside the root (R8) |
| `document.documentElement.scrollWidth` (`popover.tsx:72`) | fine, but only inside `PositionController` | keep inside the controller |
| `wrap.querySelector('[data-active="true"]')` (`tabs.tsx:75`) | fine (scoped to own ref) | `this.renderRoot.querySelector(...)` |

## 9. Controlled / uncontrolled

The 14 components using the `isControlled = value !== undefined` mirror
(`tabs.tsx:59-61`, `select.tsx:80-86`, …) collapse into the element owning its
state (R2 in `.claude/lit-migration.md`). Outside the form controls, the event is
cancelable:

```ts
/** Current value. A choice sets it; set it to change the selection programmatically. */
@property() accessor value = '';

// The value changes first, so a listener reads the new one; a listener that
// cancels puts the old one back, unless it has set `value` itself.
#select(next: string): void {
    if (next === this.value) return;
    const previous = this.value;
    this.value = next;
    const proceed = emit(this, 'hmi-change', { value: next }, { cancelable: true });
    if (!proceed && this.value === next) this.value = previous;
}
```

This is the shape of `hmi-pagination`, `hmi-tabs`, `hmi-stepper`, `hmi-list`
(`hmi-reorder`), `hmi-accordion-item` (`hmi-open-change`), `hmi-carousel`
(`hmi-index-change`), `hmi-tree` (`hmi-select`, `hmi-expanded-change`) and
`hmi-table` (`hmi-sort`, `hmi-selection-change`, `hmi-cell-change`). A consumer that wants to veto a change calls
`event.preventDefault()`, or sets the property back from the listener. React
consumers cancel: `@lit/react` passes a prop to the element when React
re-renders, and a state set back to the value it already had does not re-render,
so the element would keep the new value.

A form control follows the native pair and the same order, but its `hmi-input`
and `hmi-change` are not cancelable, as native `input` and `change` are not; to
veto, set `value` back. `defaultValue` is kept only on form elements (form
reset). The combobox's private `query` state must be re-derived from `value` in
`willUpdate` (the v5 version never re-syncs — a known hazard).

Controlled, by R2: `hmi-navbar` and `hmi-sidebar` (`current` is the route) and
the dialogs `hmi-modal`, `hmi-drawer`, `hmi-confirm-dialog` and
`hmi-command-palette` (`open` stays `true` until the page sets it). Their events
only ask.

## 10. className, rest, as, ref

- `className` → consumers set `class` on the host; internal nodes use fixed
  class names plus `part=`.
- `...rest` (`aria-*`, `data-*`, `id`, `title`) → live on the host natively.
  When an inner control needs them (`aria-label` on an inner `<input>`), expose
  an explicit property (`label`, `ariaLabel`) and forward it.
- `as` (box, flex, grid, text, visually-hidden) → dropped. `heading` keeps
  `level` and renders the matching `<h1>`…`<h6>` inside.
- `ref` → consumers hold the element; expose imperative methods
  (`focus()`, `show()`, `hide()`) as public methods.

## 11. CSS translation

Rules in R4. Mechanical translations:

| v5 CSS | Lit `styles` |
|--------|--------------|
| `.button { … }` | `:host { display: inline-flex; } button { … }` (or `.base`) |
| `.button--primary { … }` | `:host([variant='primary']) button { … }` |
| `.button--icon.button--small` | `:host([as-icon][size='small']) button` |
| `.button svg { … }` | `::slotted(svg) { … }` |
| `.empty-state__icon > svg` | `::slotted([slot='icon'])`: the slotted icon is the circle, inside an `aria-hidden` wrapper with `display: contents` |
| `.avatar-stack .avatar` (`avatar.styled.css:76,80`) | in `avatar-stack.styles.ts`: `::slotted(hmi-avatar) { … }` and `::slotted(hmi-avatar:not(:first-child)) { margin-inline-start: … }` |
| `[data-structure="journal"] .list__item` (`list.styled.css:92`) | `.item { border-bottom-style: var(--list-divider-style, solid); }` — `--list-divider-style` is `dashed` in `structure/journal.css` |
| `[data-structure="journal"] .progress` / `.switch__thumb` | `border: var(--progress-track-border, none)`, `box-shadow: var(--switch-thumb-shadow)` — defaults in `constants.css`, journal overrides in `structure/journal.css` |
| `[data-structure="journal"] .stat__footer` (`stat.styled.css`) | a boolean property: `:host([divider]) .footer { border-top: … dashed … }` — presence is the consumer's choice, not the theme's |
| `height: 5rem` | `height: calc(var(--_base) * 5)` |
| `border: 0.125rem solid` | `border: calc(var(--_base) * 0.125) solid` |
| `font-size: 1.75rem` | `font-size: calc(var(--_base) * 1.75)` |
| `padding: 0 var(--space-8)` | unchanged (the tokens are already expressed against `--hmi-base`) |
| `z-index: 1000` on an overlay | removed (top layer) |
| `@keyframes modal-in { … }` | verbatim inside `css\`` |
| `@media (prefers-reduced-motion: reduce)` | verbatim |
| `.button:focus-visible { … }` | `button:focus-visible { … }` (the base ring applies to `:host(:focus-visible)` only for `delegatesFocus` elements) |
| `style={{ '--slider-pct': pct }}` | `this.style.setProperty('--slider-pct', \`${pct}%\`)` in `updated()` |
| `style={{ width: \`${pct}%\` }}` | `style=${styleMap({ width: \`${pct}%\` })}` |

Selectors that must not appear in `src/elements/`: `:root`, `html`, `body`,
`[data-theme]`, `[data-structure]`, `[data-material]`, `:host-context(`, `rem`.

Global rules that no longer exist inside a root and must be handled by
`baseStyles`: `*{box-sizing}`, `:focus{outline:none}`, `:focus-visible` ring,
`button{font:inherit}` (set `font: inherit` on inner `<button>`/`<input>` in the
element styles).

## 12. Overlays

```ts
// modal.ts (sketch)
@property({ type: Boolean, reflect: true }) accessor open = false;
@query('dialog') private accessor dialog!: HTMLDialogElement;

override updated(changed: PropertyValues<this>): void {
    if (changed.has('open') && !isServer) {
        if (this.open && !this.dialog.open) {
            this.#restoreTo = activeElementDeep(document);
            this.dialog.showModal();
        } else if (!this.open && this.dialog.open) {
            this.dialog.close();
            this.#restoreTo?.focus();
        }
    }
}
#onCancel(event: Event): void {          // Escape
    event.preventDefault();
    this.#requestClose('escape');
}
#onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog) this.#requestClose('backdrop');
}
override render() {
    return html`
        <dialog part="panel" class="panel" @cancel=${this.#onCancel} @click=${this.#onBackdrop}>
            ${renderLiquidFilter()}
            <header part="header"><slot name="title" id="title">${this.title}</slot></header>
            <div part="body"><slot name="description" id="description"></slot><slot></slot></div>
            <footer part="footer"><slot name="actions">${renderDialogActions(this.actions, (v) => emit(this, 'hmi-action', { value: v }))}</slot></footer>
        </dialog>
    `;
}
```

```ts
// popover.ts (sketch)
#position = new PositionController(this, {
    anchor: () => this.triggerSlot.assignedElements()[0] ?? null,
    panel: () => this.panel,
    align: () => this.align,
    offset: 6,
    matchWidth: true,
});
override render() {
    return html`
        <span part="trigger" class="trigger" @click=${this.#onTriggerClick}><slot name="trigger"></slot></span>
        <div part="base panel" class="panel" popover="auto" @toggle=${this.#onToggle}>${renderLiquidFilter()}<slot></slot></div>
    `;
}
// `#sync()` calls `showPopover()` / `hidePopover()` and `#position.start()` / `.stop()`;
// `#onToggle` turns a close by the browser into `open = false` and `hmi-open-change`.
```

```ts
// hover-panel.ts (sketch): tooltip and hover-card extend it
#position = new PositionController(this, {
    anchor: () => this.anchor,                  // the first element in the trigger slot
    panel: () => this.panel,
    side: () => this.placementSide(),           // the subclass's `side`
    align: () => this.alignment(),              // the hover-card's `align`; centre for the tooltip
    offset: () => this.gap(),                   // 8 for the tooltip, 6 for the hover-card
});
override render() {
    return html`
        <span part="trigger" class="trigger" @mouseenter=${this.#onEnter} @mouseleave=${this.#onLeave}
              @focusin=${this.#onEnter} @focusout=${this.#onFocusOut}><slot name="trigger"></slot></span>
        <div part=${this.panelPart()} class="panel" popover="hint" role=${ifDefined(this.panelRole())}
             @toggle=${this.#onToggle} @mouseenter=${this.#onEnter} @mouseleave=${this.#onLeave}
             @focusin=${this.#onEnter} @focusout=${this.#onFocusOut}>${this.renderPanelContent()}</div>
    `;
}
// `#schedule(open)` waits `openDelayMs()` or `closeDelayMs()`, and an enter or a
// leave takes the pending one back; entering the panel cancels the close, which
// is what keeps a hover card open under the pointer. `#onFocusOut` ignores focus
// that stays inside the element (trigger to card, or within the card).
```

The hover panels (tooltip, hover-card) extend `HmiHoverPanel` in
`src/elements/shared/hover-panel.ts`, as modal and drawer extend `HmiDialog`: the
subclass brings its tag, styles, `side` (and the hover-card's `align`, delays and
`width`), the delays and gap through the protected methods, and what the panel holds
in `renderPanelContent()`. The panel is `popover="hint"`: where the browser has no
`hint`, an unknown value reads as `manual`, so there is nothing to detect. A tooltip's
trigger cannot be pointed at from a `role="tooltip"` inside the shadow root, so
`label` also becomes the trigger's `aria-description` (never over one it already has;
a `label` slot gets none, since the element never reads your DOM). The tooltip's
trigger is the `trigger` slot, as the hover-card's is, and its content is `label` or
the `label` slot.

The menu's elements have one folder each: `hmi-menu`, `hmi-menu-item` and
`hmi-menu-separator` from `Menu`, `MenuItem` and `MenuSeparator`, and `hmi-menu-group`,
which replaces `MenuLabel`: v5's label was plain text inside the menu, which a screen
reader moving by arrows never reached, while the group names its items, draws the same
heading lined up with their labels, and sets them off with its own dividers. `hmi-menu`
paints nothing, as `Menu` did: the popover or the context menu
around it is the surface, and the first and last item take that surface's corner
radii, less the padding the surface passes down as `--_panel-padding`, through
`--_radius-*` custom properties that the menu sets on them with
`::slotted(hmi-menu-item:first-child)`, since a parent cannot reach the button
inside an item's shadow root. The item is a native `<button role="menuitem">` with
`delegatesFocus`, and its activation is the native `click` (retargeted to the
host, so a consumer's `onClick` still works); a disabled item is `aria-disabled`,
keeps its focus and lets no click out. The menu is a `role="menu"` named by
`label` or the host's ARIA, and one Tab stop: it hands each item an internal
`tabStop`, which the item writes as its button's `tabindex`, so nothing is written
on the page's nodes. ArrowUp, ArrowDown, Home, End and typed letters move focus
between the rendered items it finds in its light DOM, disabled ones included, as
the WAI-ARIA menu pattern advises. Choosing an item fires `hmi-action { value }`
from the menu, with the item's `value`, which replaces v5's `onClick` on each
item and its `data-*` bookkeeping; `hmi-popover` closes on it, and, holding an
`hmi-menu`, opens from its trigger's Enter, Space and ArrowDown on the first item
and ArrowUp on the last, the menu button pattern. A press anywhere in the menu but
an item, such as a group's heading or a separator, cancels its `mousedown`, so focus
stays on the item that had it.

An item's `type` is `normal`, `checkbox` (`menuitemcheckbox`) or `radio`
(`menuitemradio`); a checkable item paints its mark, a check or a radio dot, in the
leading column in place of its icon, flips or takes its own `checked` when chosen
and fires a cancelable `hmi-change`, and Space toggles a checkbox item without a
click, so the menu stays open. A radio item's group is the radio items with the same
parent, such as an `hmi-menu-group`: a `role="group"` named by its `label`, which it
draws as a heading lined up with the item labels, and set off by dividers it draws
itself from internal `separatorBefore` and `separatorAfter` the menu hands it, one
between adjacent groups and none beside an `hmi-menu-separator`
(`hide-separators` turns them off). Those dividers and the separator are one line,
which reaches past the surface's padding, the `--_panel-padding` the popover and
the context menu pass down, to meet its border, where v5's `.menu__sep` reached a
fixed half base past the items and so stopped short in a popover; it draws in
`GrayText` in forced colours. The menu hands each separator an internal `collapsed`,
the host's `:state(collapsed)`, when no shown row or group is on one side of it or
another is right before it, so hidden items leave no line at an edge and never two
in a row, where v5 drew every `<hr>` the page wrote. Its heading is v5's label, small bold capitals,
at 11px where v5's was 10px, and wraps a word too long for the menu. When any item has an icon or is
checkable, the menu hands every item an internal `leadColumn`, written in
`updated()` as `tabStop` is, so every row keeps one leading column and the labels
line up. An `href` makes the row an `<a role="menuitem">`. The row's
name is its label, `label`, or the host's ARIA through `shared/aria.ts`; the
shortcut is `aria-hidden` and describes the row, isolated left to right so `⌘N`
doesn't draw as `N⌘` in right-to-left text.

`hmi-context-menu` is `popover="manual"`: macOS and Linux fire `contextmenu` when the
button goes down, so the light dismiss of an auto popover would close it as that
press is released, and the element closes it itself: on an outside press (not a
right-click on the trigger, which moves it), focus moving out, Escape, a scroll that
moves the trigger, a resize and the menu's `hmi-action`, as `hmi-popover` does. A
scroll is measured, not counted: v5 closed on any `scroll` event, so a scroll made
just before the right-click, whose event lands a frame later, a scroll box elsewhere
on the page, or the card itself scrolling closed it. Escape is taken on the window,
capture phase, by the last context menu opened, and stopped there, so a dialog
around it stays open. It places itself at the pointer: a point has
no box for `PositionController` to measure, so the element sets `left` and `top`
from the `contextmenu` event's `clientX` and `clientY`. The card opens below and
after the point (left of it in right-to-left text), flips to the other side along
an axis where it doesn't fit and that side has more room, is then pushed 8px inside
the screen, all by the card's layout size (not its bounding box: the entry animation
scales that), and grows from the corner at the point; v5 only clamped, so near the
edges the card slid under the pointer. A card taller than the screen scrolls inside.
The trigger slot's wrapper listens for `contextmenu`, which bubbles from anything in
the trigger; a context menu inside another one's trigger marks the event it took, so
the outer one stays shut. A touch held 500 ms on the trigger opens it too, since
Safari on iPhone and iPad fires no `contextmenu`. Every open the user makes moves
focus to the menu's first item through `focusItem()`; after a press Chromium draws
no ring there. The browser gives focus back on close only to what had it when that
was inside the popover in the node tree, and the menu is slotted, so the element
restores it.

`hmi-select` composes `hmi-popover` in its own root, and extends `HmiFormField`. Where v5
built its list from `Menu` and `MenuItem`, the element follows the WAI-ARIA select-only
combobox, as browsers expose a native `<select>`: the trigger is a native
`<button slot="trigger" role="combobox">` in that root, named by the label alone, with the
chosen option's label as its text, and the list is the select's own `role="listbox"` of
`role="option"` rows, with `aria-selected` and `aria-disabled`, drawn as the menu's rows
are. Focus never leaves the trigger: the highlighted option is its `aria-activedescendant`,
which the keys and the pointer move, so hover then Enter chooses, and a press on the list
is cancelled so focus stays put. The keys are the pattern's: the arrows, Home, End,
PageUp and PageDown over the enabled options without wrapping, typing to jump, Enter,
Space or Alt+ArrowUp to choose, Tab to choose and move on, and, on the closed select,
the arrows, Enter, Space, Alt+ArrowDown, Home, End or a letter to open it. The select owns
`value` and `open`: it listens for the popover's `hmi-open-change`, stops it and fires its
own, so what leaves the element is the select's event, and `open` set from code reaches
the popover and fires nothing. The chosen option carries v5's check mark, in the row's
leading column. A slotted node renders in one place, so `label-<value>` and `icon-<value>`
are the list's and the trigger shows the label text (the `selected-<value>` slot that
would give the trigger rich content is in `TODO.md`). An icon slot sits in its own box and
`slotchange` hides it while empty. The list opens with the chosen option in its middle,
and the highlight is scrolled into view as it moves; `PositionController` keeps a panel's
scroll position as it measures the panel without its height cap. The select is named as
a native field is: by `label`, the host's `aria-label` or `aria-labelledby`, or a
`<label>` on the page, and after a failed submit it draws and reads invalid,
`:state(user-invalid)`, until the user chooses.

`hmi-combobox` is not built on `hmi-popover`: its field is the trigger, and `hmi-popover`
toggles on a click on its trigger and light-dismisses on a press there, while the combobox
keeps focus in the field. The list is its own `popover="manual"` panel, placed under the
bordered field by `PositionController` (6px below, `matchWidth`) and closed by the element:
on an outside press (a `pointerdown` on the document, checked with `composedPath()`,
listening only while open), on Escape, on a choice and when the field loses focus. The
field is a native `<input role="combobox">` in the combobox's own root, not an `hmi-input`:
`aria-controls` and `aria-activedescendant` cannot cross a shadow boundary into the list.
Inside the panel is the select's listbox: `shared/listbox.ts` holds the rows (check mark,
`icon-<value>` slot, label and description), the arrow, Home, End, PageUp and PageDown
moves without wrapping, and their styles, and the panel takes the panel surface. The
highlighted option is the active descendant and `aria-selected` marks the chosen one (v5
put it on the highlighted one). The list opens on typing, ArrowDown or ArrowUp,
Alt+ArrowDown and a click on the field, not on focus (v5 opened it on focus, so Tab
through a form opened every list), and the arrow toggles it; Home and End move the caret.
Leaving the field, by Tab or a press outside, chooses the option whose label is typed
exactly, accents and case aside, and otherwise puts the chosen label back; `auto-select`
makes Tab choose the highlighted option too. A `mousedown` on an option, on the list and
on the clear button is prevented, so the field never loses focus to them and a blur always
means the user left. `query` is the text in the field, and it follows `value`: v5's
`useState(selected?.label)` ran once, so a `value` set from outside left the field stale.
`willUpdate` puts the chosen label into the field when `value` changes, and when `options`
change while the field still shows the label it last put there (`#synced`), so options
that arrive after the value fill the field in, and options replaced by a server search
never overwrite text the user is typing. `loading` marks such a search busy; the empty
and loading messages are a `role="status"` beside the list, so they are announced and the
listbox is never empty.

`hmi-date-picker` is a field, as `<input type="date">` is: day, month and year are `role="spinbutton"`
segments in a named `role="group"`, typed digit by digit (each moves on when no further digit could
follow), stepped with the arrows, and cleared with Backspace, in the order, digits and separator of the
locale. A button beside them opens the calendar, a `popover="manual"` panel in the picker's own root placed
by `PositionController`, as the combobox's list is; the picker closes it on an outside press, focus leaving
and Escape. The calendar is rendered only while the picker is open, because it needs today and `render()`
may not call `new Date()` (SSR and hydration would disagree); `willUpdate` reads the clock as `open` turns
on, and builds the view on the month of the value, else today, within `min` and `max`, every time. Dates
are days, not instants: `shared/dates.ts` does the calendar maths on year, month and day at local midnight,
so no daylight-saving change or time zone moves a date. v5 reported `toISOString()` of local midnight,
whose date part is the day before in every zone east of UTC; the element reports `YYYY-MM-DD`, as
`<input type="date">` does, and reads a `Date` or an ISO date-time (a v5 value) as its local day. The
calendar is a modal `dialog` (Tab wraps inside it) holding a `role="grid"` whose days are cells that take
real focus, one in the Tab order (v5 kept focus on the grid and drew a ring on a virtual day), so the arrow
keys, Home, End, PageUp and PageDown move the focus itself and a screen reader reads the day; its title
opens a grid of years, then of months. A day out of `min`/`max` is `aria-disabled` and still focusable, so
the arrows cross the bound, and a typed date out of them is `rangeUnderflow` or `rangeOverflow`. In a range
the first day pressed waits in the calendar, and the value changes, with one `hmi-change`, once the second
is chosen; closing the calendar drops a lone start. The locale is the page's `lang` (the nearest one), and
its week info the first day of the week; `locale`, `week-start`, `numbering-system` and `date-order`
override them.

`hmi-color-picker` is a field, as the date picker is: a text field that takes a colour as typed, with a swatch
button at its start that opens a `popover="manual"` panel placed by `PositionController`. The panel draws its own
colour area (saturation across, brightness up) and hue slider, an opacity slider with `alpha`, the browser's
`EyeDropper` where it exists, the swatches and Clear; v5's `<input type="color">` opened a chooser outside the page
that no test, theme or screen reader could reach. The colour maths and parsing are in `src/elements/shared/color.ts`:
`parseColor` reads hex with or without `#` and, in the browser, any CSS colour, by painting it on a 1px canvas,
so `teal`, `rgb()`, `hsl()` and `oklch()` work and a wide-gamut colour is clipped to sRGB. The picker holds
`#rrggbb` in lower case (`#rrggbbaa` with `alpha` when not opaque), writes a `value` set from code back in that form,
and keeps the hue in an `hsv` state of its own, since a grey or black has none and the hue slider must not jump.
`''` is no colour and the default: v5 always held one, so `required` meant nothing. While typing only a full hex is
taken; anything else on Enter or when the field is left, and text that is no colour stays as `badInput` until the
field is left. The picker reports the native pair: `hmi-input` for every change as it happens and `hmi-change` when
a colour is committed and differs from the last committed one, kept as `#committed`. A drag fires `hmi-input` and
commits on release; a key press on a slider commits, as a native range does. The panel is a modal dialog: Tab wraps
inside it, and Escape, a press outside and the field scrolling away close it and give focus back to the swatch
button. The swatches are a `radiogroup` whose Up and Down keys move a row, measured from the layout, and each is
named: by its `label`, or by `colorName`, which describes a colour in words ("dark greyish blue"), since a hex code
means nothing read aloud.

The modal's machinery is the `HmiDialogBase` class in `src/elements/shared/dialog.ts` (the `<dialog>`, `open`, the scroll lock, focus restore, Escape and the backdrop press), and `HmiDialog` adds a title, a description and footer actions to it; the dialog group (modal, drawer) extends `HmiDialog`, and the command palette and the confirm dialog, which have none of those, extend the base and render their own content through `renderDialog()`. A dialog built this way asks first (R2 in `.claude/lit-migration.md`):
`requestClose()` emits the cancelable `hmi-close` while the dialog is open and
sets `open` to `false` unless a listener cancelled it, and `#onClose` shows the
`<dialog>` again when the browser closed it by itself and `hmi-close` was
cancelled (a second Escape with no other interaction in between cannot be
cancelled natively). The base also answers the invoker commands `--open`,
`--close` and `--toggle`, and gives focus to a slotted `[autofocus]`, which the
browser's dialog focusing steps miss on a custom element. The page's scroll lock is `lockScroll()` from
`src/elements/shared/scroll-lock.ts`, taken while the dialog is open, because
`showModal()` makes the page inert but does not stop it scrolling; the footer's
`DialogAction[]` is `renderDialogActions()` from
`src/elements/shared/dialog-actions.ts`. A press on the backdrop reaches the
`<dialog>` itself, so it is told from a press on the panel's padding by comparing
the pointer with the dialog's rectangle. The confirm dialog overrides
`requestClose()` to ask with its own `hmi-cancel`, and to ignore the backdrop and
anything while `loading`, and `focusOnOpen()` to start on Cancel or Confirm; it
takes the modal's styles, and `ScrollingBodyController` makes its body a tab
stop while it scrolls, as in the modal and drawer.

`hmi-command-palette` is a native `<dialog>` like the other dialogs, replacing v5's portal, its document-level Escape and
scrim listeners, its body-overflow handling and its 310 ms exit-animation timer (it closes at once, and keeps the enter
animation). Choosing a command fires `hmi-action { value }` and then the cancelable `hmi-close` with `reason: 'select'`,
as Escape and a press outside fire it with `'escape'` and `'backdrop'`, and the palette closes unless one is cancelled, so
one listener sees every way it closes, as the single `onOpenChange` did. The field is a plain `<input
role="combobox">` in the palette's root, so `aria-activedescendant` resolves to an option; the highlight is
`aria-selected`, is clamped inside the listed commands, goes back to the first when the text changes, and is scrolled
into view (v5's never was). `query` is cleared whenever the palette opens, except for one that is open from the start, so
a consumer that wants a starting text sets it after opening; `filter` and `hmi-input` are the combobox's, for a page that
searches a server. A group is a `role="group"` named by its heading in the listbox, where v5 hid the heading from
assistive technology and, for a command without a group between two of one, printed no heading for the second. The surface
is `--palette-bg`: the lowest surface under the solid material, as v5 painted it, and the strong panel surface under glass
and liquid.

`hmi-toast` is the stack, and `shared/toast.ts` is the queue: module-level state, the one place the library keeps any,
because `toast.show()` has to work from code that never touches the DOM. It is v5's store with the same calls and
the same timers (4000 ms by default, `0` to stay, the exit flagged first and the toast removed 220 ms later), with
immutable items so a render reads a snapshot, and with no effect on the server, where a module-level queue would
leak between requests (`show()` returns 0 there). `toast.show()` returns a number, as in v5, so `hmi-dismiss` carries
`{ id: number }`. `title` and `body` are `string | Node`: Lit renders a node as it is, so a framework consumer builds
one in a detached element, where v5 took any `ReactNode`. New in v6: an `action` (`{ label, onAction }`), a button
that runs it and dismisses the toast.

The stack is a `popover="manual"` in the element's own root, opened when the element connects and kept open, a
region landmark named by `label` while it shows the queue. It holds two visually hidden live regions, polite and
assertive, and announces each toast once, as it shows, with its tone first ("Error:", reworded by `variantLabels`):
a danger toast in the assertive one. The toasts themselves are no live regions, so nothing is announced twice. Empty,
the stack is zero-sized and ignores the pointer. `placement` puts it at the bottom or the top, at the start, centre or
end, which mirror in right to left, and below 480px wide it spans the screen. It shows `max` toasts at a time, 3 by
default; the others wait, their clocks not started. Every clock stops while the pointer or focus is in the stack, so
no toast moves from under the pointer, and while the page is hidden (`holdToasts()` and `releaseToasts()` in the
store, by key); v5's ran straight through. An opt-in `hotkey` focuses the newest toast and Escape gives focus back;
when the focused toast goes, focus moves to the next one, or back. The close button fires the cancelable
`hmi-dismiss` and the queue dismisses the toast unless a listener cancelled it.

One stack shows the queue at a time, the last one connected (`claimToasts()` in the store). A modal dialog makes
everything outside it inert, the page's stack included, so `HmiDialogBase` draws an `hmi-toast` inside its own
`<dialog>` while it is open: it takes the queue from the stack it covers, with that stack's settings, and fires
`hmi-dismiss` on it, and gives the queue back when the dialog closes. Inside the dialog the toasts are above the scrim,
can be clicked and focused, and are announced; the ones already up are not announced again. v5 drew the toast above
the dialog with a `z-index` but left it outside the dialog's focus trap. The dialog names the tag without importing
it, so a page that never defines `hmi-toast` pays nothing.

`PositionController` (`src/elements/shared/positioning.ts`): a `ReactiveController`
whose `start()` places the panel, then again on every scroll (captured), resize
and size change of the anchor or the panel, observed with a `ResizeObserver` and
an `AbortController`, until `stop()`. The pure `placement()` it uses turns an
anchor's box, a side (`top`, `bottom`, `left`, `right`), an alignment (`start`,
`center`, `end`) and a gap into `position: fixed` insets, and a `translate` for a
centred panel (not a `transform`, which an entry animation would replace). CSS
anchor positioning (`anchor-name`, `position-anchor`) is not used yet: `TODO.md`.

## 13. Forms

```ts
// src/elements/shared/form.ts (phase 4) — semantics ported from src/web-components.ts:30,149,184-261
export type FormKind = 'text' | 'numeric' | 'checkable';
export function coerceFormValue(kind: FormKind, value: unknown, host: HTMLElement): string | null {
    if (kind === 'checkable') return value ? (host.getAttribute('value') ?? 'on') : null;
    if (value === null || value === undefined) return null;
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}
```

Every form element:

```ts
static formAssociated = true;
static override shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
readonly #internals = this.attachInternals();

@property() accessor name = '';
@property() accessor value = '';
@property({ type: Boolean, reflect: true }) accessor required = false;
@property({ type: Boolean, reflect: true }) accessor disabled = false;
@property() accessor label = '';
@property() accessor hint = '';
@property() accessor error = '';
#defaultValue = '';

override firstUpdated(): void { this.#defaultValue = this.value; this.#syncForm(); }
override updated(changed: PropertyValues<this>): void {
    if (changed.has('value') || changed.has('required') || changed.has('error')) this.#syncForm();
}
formResetCallback(): void { this.value = this.#defaultValue; }
formDisabledCallback(disabled: boolean): void { this.disabled = disabled; }
formStateRestoreCallback(state: string | File | FormData | null): void { if (typeof state === 'string') this.value = state; }

#syncForm(): void {
    this.#internals.setFormValue(coerceFormValue('text', this.value, this));
    const missing = this.required && this.value === '';
    this.#internals.setValidity(
        missing ? { valueMissing: true } : this.error ? { customError: true } : {},
        missing ? 'Please fill out this field.' : this.error,
        this.control,
    );
}

override render() {
    return html`
        ${this.label ? html`<label part="label" for="control">${this.label}${this.required ? html`<span aria-hidden="true">*</span>` : nothing}</label>` : nothing}
        <input id="control" part="control" .value=${live(this.value)} ?required=${this.required} ?disabled=${this.disabled}
            aria-describedby="hint error" aria-invalid=${this.error ? 'true' : nothing}
            @input=${this.#onInput} @change=${this.#onChange} />
        ${this.hint ? html`<div id="hint" part="hint">${this.hint}</div>` : nothing}
        ${this.error ? html`<div id="error" part="error" role="alert">${this.error}</div>` : nothing}
    `;
}
```

`hmi-form-control` stays as a layout wrapper (label above, hint below) for
non-form children and is marked `@deprecated` in favour of the props above.
`src/lib/controlledTextCaret.utility.ts` is not needed: the element owns the
native input, so no async echo occurs.

### Binding model

The form elements are native form controls through `ElementInternals`, so they
work in a plain `<form>` with no framework binding. Binding is **explicit** in
every host: a property in, an event out. There is no `v-model`, `ngModel` or
`bind:value` support (Angular and Svelte adapters are post-v6 TODOs in
`TODO.md`).

| What | How it works |
|------|--------------|
| Submit | `name` plus `value` reach `FormData` and the form's submit. Text is a string, a number its string, an object a JSON string, and files real `File` entries. |
| Validation | `required` gives the native `valueMissing` message. A non-empty `error` string gives a `customError` with that text, sets `aria-invalid` and shows the message. `form.checkValidity()` and `reportValidity()` work. |
| Reset | `form.reset()` restores `value` to what it was at the first render. The `value` attribute is the initial value. |
| Disabled | `<fieldset disabled>` disables the control (`formDisabledCallback`). |
| Events | `hmi-input` on every keystroke and `hmi-change` on commit, both `detail: { value }`, bubbling and composed. |
| Ownership | The element owns the state. To veto a change, listen and set `value` back. |

Per host:

| Host | Value in | Value out |
|------|----------|-----------|
| Plain HTML | `el.value = …` or the `value` attribute | `addEventListener('hmi-input', e => e.detail.value)`, or `new FormData(form)` on submit |
| React | `value`, `defaultValue` props | `onInput` (per keystroke, v5's `onChange`) and `onChange` (commit): both receive the event, so read `e.detail.value` |
| Vue | `:value` | `@hmi-input="e => v = e.detail.value"` |
| Angular | `[value]` | `(hmi-input)="v = $event.detail.value"`, or `FormData` on submit; `ngModel` and reactive forms need an adapter (post-v6) |
| Dioxus | attributes from strings | the form's `values()` for strings; `web_sys` for events, objects and files |

`hmi-file-upload` exposes the selected files as `el.files` (a `File[]`). Its
`hmi-change` detail carries serialisable `FileDescriptor`s, but the submitted
form holds the real `File`s. A host without access to the element's shadow DOM
(Dioxus) reads them from `el.files` or from `FormData`, as in the README's
`web_sys` pattern for events:

```rust
// Unverified: written from the web platform, not run in a Dioxus app (see
// TODO.md, "Dioxus: verify the form recipe").
use wasm_bindgen::JsCast;
use web_sys::{File, FormData, HtmlFormElement};

// From `onmounted` on the form: the submitted form holds the real files.
fn files_of(form: &HtmlFormElement, name: &str) -> Vec<File> {
    let data = FormData::new_with_form(form).unwrap();
    js_sys::Array::from(&data.get_all(name))
        .iter()
        .filter_map(|f| f.dyn_into::<File>().ok())
        .collect()
}

// Or from the element itself, `el` being the `hmi-file-upload` element:
// `js_sys::Reflect::get(&el, &"files".into())` is a JS array of `File`.
```

`hmi-change` carries `FileDescriptor`s only. Dioxus's own `files()` reads a
native input and does not see into the element's shadow DOM.

## 14. Charts

The charts are pure functions of props and port almost verbatim:

- `<svg class="line-chart">` → `<svg part="base">` inside the root. The data
  is `type: Array, attribute: false` properties, in one shape per kind of
  chart. Line, area, bar, radar and heatmap take `series`, each
  `{ label, data, color? }`, with `labels` for the categories: v5's `name` is
  `label`, radar's `axes` is `labels`, and a heatmap's rows (`data`, with
  `yLabels`) are series, its `xLabels` the `labels`. A series' `data` is a list
  of numbers, one per category, or of `{ label, value }`, which places itself:
  `categoryData()` in `src/elements/shared/chart.ts` lines them up, and
  `labels` is then only needed for their order. Donut and funnel take `items`,
  each `{ label, value, color? }`, as `hmi-legend` and `hmi-chart-tooltip` do
  (v5's `segments` and `stages`). The scatter plot's series take `label` for
  `name`; the sparkline keeps `data`, numbers or `{ label, value }`, and gauge
  and bullet `value`. The sparkline's `showDot` is `marks="last"`.
- Colour props default to `'var(--primary)'` strings written into `style`
  attributes (`style=${styleMap({ stroke: color })}`) so tokens resolve;
  structural strokes (grid lines) live in `styles`.
- `CartesianGrid` has no element: a custom element cannot live inside an
  `<svg>`, and a grid drawn beside a chart can't line up with its plot. The
  charts draw their own through `renderCartesianGrid(options)` in
  `src/elements/shared/chart.ts`, with `cartesianGridStyles` for the line
  stroke.
- `ResponsiveContainer` has no element either: every chart extends
  `HmiSizedChart` from `src/elements/shared/sized-chart.ts`. Without `width` it
  fills the width of its box, through a `ResizeObserver` on the host, and
  follows it; the height is `height`, `width / aspect` with `aspect`, or the
  height the page gives it with `fit-height`. v5's `size` is gone: donut and
  radar draw square and the gauge's dial at 2:1 through a default `aspect`,
  the heatmap fits its cells to its width, up to `cell-size`, and the
  sparkline is 15 by 2.5 base, 120 by 20 at the default base, where the page
  doesn't size it. A React
  `children(size)` render prop becomes a chart with no `width`.
- `Legend` and `ChartTooltip` stay standalone; the tooltip is a panel-like element
  (`--panel-ink-bg`), and its `title` is `heading`, since a `title` property would
  collide with the native `title` attribute.
- On every chart `aria-label` becomes `label`, the accessible name. Without it
  a chart names itself by its kind and its data, such as “Line chart, 2
  series, Jan to Jun”, and `description` adds a longer one, a `<desc>` the
  `<svg>` points to. Where v5's `label` was visible text, it is a `caption`
  slot, on `hmi-bullet-chart` and on `hmi-gauge`, whose default caption is
  the value (`hide-value` removes it).
- `foreignObject` content (the donut's `centerLabel`, v5) becomes an HTML box over
  the SVG holding the slot, so it is real text for assistive technology. The
  host places the box, and the `<svg>` is the `base` part.
- The donut's `gap` is in px, the width of the space between two segments
  from the rim to the hole, a quarter of `--hmi-base` by default; v5's was in
  degrees, so it widened towards the rim. Past `max-items`, 8 by default, the
  smallest items fold into one “Other” segment (`other-label`), and each share
  is of the segments shown.
- The funnel draws a centred bar per stage at its own width, with a
  connector between neighbours showing the drop, where v5 drew trapezoids
  from one stage's width to the next's, which `shape="trapezoids"` keeps,
  with half a base between stages. Its shares are of the first stage,
  and the tooltip and table add the share of the stage before; v5's were of
  the largest. Every stage takes `--chart-1`, the label column fits its
  labels up to a third of the width, `gap` is 1.5 base by default, and
  without `height` the chart grows with its stages.
  `orientation="horizontal"`, new, runs the stages along the line, each
  label under its column.
- The bar chart's `orientation="horizontal"`, new, runs the bars across and
  the categories down the side, as the funnel's does its stages: the charts
  that lay out two ways take `orientation`, as tabs and the stepper do.
- Every chart's series and segments default to the theme's chart
  colours, `--chart-1` to `--chart-8`, in turn: `paletteColor(index)` in
  `src/elements/shared/chart.ts`.

## 15. Theme module

```ts
// src/elements/shared/theme.ts, built to dist/wc/theme.js (HmiElements.theme in the drop-in bundle)
export const defaultTheme: ThemeState;
export function getTheme(): ThemeState; // reads html[data-*]; the same object until an axis changes
export function setTheme(change: ThemeChange): void; // sets html[data-*] and saves (hmi-theme, hmi-structure, hmi-material); an unknown value is ignored, axis by axis
export function restoreTheme(): void; // applies the saved choices
export function subscribe(listener: (state: ThemeState) => void): () => void;
export function registerColorTheme(...names: string[]): void; // v5's customThemes
export function getColorThemes(): readonly string[];
export { colorThemes, structures, materials }; // and the types ColorTheme, Structure, Material
```

`src/react/use-theme.ts` wraps it with `useSyncExternalStore` and is exported
as `useTheme` from `./react`. It returns `{ theme, structure, material, set }`
(v5's returned `setTheme`, `setStructure`, `setMaterial` and the three lists;
`set({ theme: 'ocean' })` replaces the setters and the lists are imports). There
is no provider and no provider element; the first mount in the page applies the
saved choices, and the anti-flash inline script in `index.html` stays as
documented in `docs/theming.md`.

## 16. What the r2wc layer did that Lit makes obsolete

| `src/web-components.ts` mechanism | Lit replacement |
|-----------------------------------|-----------------|
| `CAPTURED` symbol + `SlottedChildren` (`:37, :64-77, :169-181`) | native `<slot>` |
| `withChildren()` / `HostElementContext` / `usePortalTarget` | `<dialog>` and `popover` inside the root |
| `toDashedCase` attribute mapping | `@property({ attribute })` |
| `attributeChangedCallback` falsy override (`:213-227`, the bare-boolean bug) | Lit `Boolean` converter (presence semantics) |
| `events: { onChange: { bubbles: true } }` unprefixed `change` | `hmi-*` events (R5) |
| `static formAssociated` + `FormKind` + `#coerce` (`:149, :184-261`) | `shared/form.ts` (same semantics) |
| upgrade-properties loop (`:160-168`) | Lit handles pre-upgrade property values |
| `src/lib/triggerAnchor.tsx` (`cloneElement`) | `<slot name="trigger">` + `assignedElements()` |
| `src/lib/controlledTextCaret.utility.ts` | not needed |
| `src/lib/formatTemplate.utility.ts` | moved to `shared/format.ts` |

## 17. Worked example: Button

Source: `src/components/button.tsx` + `src/components/styled/button.styled.css`.

### API mapping sheet

| React prop | Element property / attribute | Slot | Event | Part |
|------------|------------------------------|------|-------|------|
| `variant` | `variant` (reflected) | | | |
| `size` | `size` (reflected) | | | |
| `leftIcon` | | `left-icon` | | |
| `rightIcon` | | `right-icon` | | |
| `asIcon` | `asIcon` / `as-icon` (reflected) | | | |
| `disabled` (native) | `disabled` (reflected) | | | |
| `type` (native, default `button`) | `type` | | | |
| `children` | | default | | |
| `onClick` (native) | | | native `click` (composed) | |
| `className` / `...rest` | host `class`, `id`, `aria-*` | | | |
| — | | | | `base` (inner `<button>`) |

Behaviour differences to list in the PR: `type="submit"` reaches the host
form through `ElementInternals` instead of DOM ancestry; the focus ring is
drawn on the inner button (delegated focus).

### `src/elements/button/button.ts`

```ts
import { html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './button.styles.js';

export type ButtonVariant =
    | 'primary'
    | 'secondary'
    | 'ghost'
    | 'soft'
    | 'danger'
    | 'link';
export type ButtonSize = 'small' | 'medium' | 'large';
export type ButtonType = 'button' | 'submit' | 'reset';

/**
 * Interactive button styled with MD3 tokens. `type="submit"` and
 * `type="reset"` act on the host form.
 *
 * @tag hmi-button
 * @slot - Label.
 * @slot left-icon - Rendered before the label.
 * @slot right-icon - Rendered after the label.
 * @csspart base - The inner `<button>`.
 */
@customElement('hmi-button')
export class HmiButton extends LitElement {
    static override styles = [baseStyles, styles];
    static formAssociated = true;
    static override shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    /** Visual style. @default 'primary' */
    @property({ reflect: true }) accessor variant: ButtonVariant = 'primary';

    /** Control height. @default 'medium' */
    @property({ reflect: true }) accessor size: ButtonSize = 'medium';

    /** Square, icon-only button. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'as-icon' })
    accessor asIcon = false;

    /** Disables interaction. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** Native button type. @default 'button' */
    @property() accessor type: ButtonType = 'button';

    readonly #internals = this.attachInternals();

    #onClick(): void {
        if (this.type === 'submit') this.#internals.form?.requestSubmit();
        else if (this.type === 'reset') this.#internals.form?.reset();
    }

    override render() {
        return html`
            <button
                part="base"
                type=${this.type}
                ?disabled=${this.disabled}
                @click=${this.#onClick}
            >
                <slot name="left-icon"></slot>
                <slot></slot>
                <slot name="right-icon"></slot>
            </button>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-button': HmiButton;
    }
}
```

### `src/elements/button/button.styles.ts`

A 1:1 port of `button.styled.css`: `.button` → `button`, `.button--x` →
`:host([variant='x']) button`, `.button svg` → `::slotted(svg)`, every `rem` →
`calc(var(--_base) * N)`.

```ts
import { css } from 'lit';

/* Asymmetric "leaf" corner with elevation-driven press feedback.
   Rest: elevation-1 → hover: elevation-3 → active: elevation-0 + 1px nudge. */
export const styles = css`
    :host {
        display: inline-flex;
        vertical-align: middle;
    }

    button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: var(--space-4);
        height: calc(var(--_base) * 5);
        padding: 0 var(--space-8);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        border: calc(var(--_base) * 0.125) solid transparent;
        background: transparent;
        color: var(--on-background);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 600;
        letter-spacing: -0.005em;
        cursor: default;
        user-select: none;
        white-space: nowrap;
        box-shadow: var(--elevation-1);
        position: relative;
        transition:
            box-shadow var(--duration-short-3) var(--easing-standard),
            background var(--duration-short-3) var(--easing-standard),
            border-color var(--duration-short-3) var(--easing-standard),
            color var(--duration-short-3) var(--easing-standard),
            transform var(--duration-short-1) var(--easing-emphasized-accelerate);
    }

    button:hover {
        box-shadow: var(--elevation-3);
    }

    button:not([disabled]):active {
        box-shadow: var(--elevation-0);
        transform: translateY(calc(var(--_base) * 0.125));
        transition-duration: var(--duration-short-1);
    }

    ::slotted(svg) {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
        flex: none;
    }

    button[disabled] {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    button:focus-visible {
        outline: calc(var(--_base) * 0.25) solid var(--_focus-ring);
        outline-offset: calc(var(--_base) * 0.25);
    }

    /* Variants */
    :host([variant='primary']) button {
        background: var(--primary);
        color: var(--on-primary);
    }
    :host([variant='primary']) button:hover {
        background: color-mix(in oklab, var(--primary) 92%, #000 8%);
    }

    :host([variant='secondary']) button {
        background: var(--surface-container-lowest);
        color: var(--on-background);
        border-color: var(--outline-variant);
    }
    :host([variant='secondary']) button:hover {
        background: var(--surface-container);
        border-color: var(--outline);
    }

    :host([variant='ghost']) button {
        color: var(--on-background);
        box-shadow: none;
    }
    :host([variant='ghost']) button:hover {
        background: var(--surface-container-high);
        box-shadow: none;
    }
    :host([variant='ghost']) button:active {
        box-shadow: none;
    }

    :host([variant='soft']) button {
        background: var(--primary-container);
        color: var(--on-primary-container);
    }
    :host([variant='soft']) button:hover {
        background: color-mix(
            in oklab,
            var(--primary-container) 80%,
            var(--primary) 20%
        );
    }

    :host([variant='danger']) button {
        background: var(--error);
        color: var(--on-error);
    }
    :host([variant='danger']) button:hover {
        background: color-mix(in oklab, var(--error) 92%, #000 8%);
    }

    :host([variant='link']) button {
        height: auto;
        padding: 0;
        color: var(--ref-primary-40);
        text-decoration: underline;
        text-decoration-thickness: calc(var(--_base) * 0.125);
        text-underline-offset: calc(var(--_base) * 0.375);
        text-decoration-color: color-mix(
            in oklab,
            var(--ref-primary-40) 40%,
            transparent
        );
        box-shadow: none;
    }
    :host([variant='link']) button:hover {
        text-decoration-color: var(--ref-primary-40);
        box-shadow: none;
    }
    :host([variant='link']) button:active {
        box-shadow: none;
        transform: none;
    }

    /* Sizes */
    :host([size='small']) button {
        height: calc(var(--_base) * 4);
        padding: 0 var(--space-6);
        font-size: calc(var(--_base) * 1.5);
    }
    :host([size='large']) button {
        height: calc(var(--_base) * 6);
        padding: 0 var(--space-10);
        font-size: calc(var(--_base) * 2);
    }

    :host([as-icon]) button {
        width: calc(var(--_base) * 5);
        padding: 0;
    }
    :host([as-icon][size='small']) button {
        width: calc(var(--_base) * 4);
    }
    :host([as-icon][size='large']) button {
        width: calc(var(--_base) * 6);
    }
`;
```

### `src/elements/button/button.react.ts`

```ts
import { createComponent } from '@lit/react';
import * as React from 'react';
import { HmiButton } from './button.js';

export type { ButtonSize, ButtonType, ButtonVariant } from './button.js';

/* No `events` map: click is a native, composed event. */
export const Button = createComponent({
    tagName: 'hmi-button',
    elementClass: HmiButton,
    react: React,
    displayName: 'Button',
});
```

### `src/elements/button/button.stories.ts`

`Components/Forms/Button` with stories `Default`, `Variants` (all six),
`Sizes`, `Icons` (`<svg slot="left-icon">`), `Disabled`, `IconOnly`.

### `src/elements/button/button.test.ts`

`registers`, `renders [part="base"]`, `reflects variant`, `reflects size`,
`reflects as-icon`, `boolean attribute presence (disabled)`, `projects the
left-icon slot`, `type="submit" calls form.requestSubmit` (spy on a wrapping
`<form>`), `exposes roles` (inner `button` has no explicit role), `mounts
through the React wrapper` (`onClick` fires).

### Consumer diff

```tsx
// v5
import { Button } from '@ninoverse/hmi-components';
<Button variant="primary" leftIcon={<Icon />} onClick={save}>Save</Button>

// v6
import { Button } from '@ninoverse/hmi-components/react/button';
<Button variant="primary" onClick={save}><Icon slot="left-icon" />Save</Button>
```

```html
<!-- plain HTML / Dioxus / Angular / Vue -->
<hmi-button variant="primary"><svg slot="left-icon">…</svg>Save</hmi-button>
```

## 18. File templates

hmi's templates for the six files. `/new-element` starts from the generic four
in `.agents/new-element/`, and `.agents/new-element.local.md` adds what these
already hold: the prefix, `baseStyles`, the React wrapper, the story and the
wrapper test. Placeholders: `<kebab>`, `<Pascal>`, `<Category>`.

### `<kebab>.ts`

```ts
import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import { styles } from './<kebab>.styles.js';

export type <Pascal>Variant = 'primary' | 'secondary';

export interface <Pascal>ChangeDetail {
    value: string;
}

/**
 * <One-line description from the React JSDoc.>
 *
 * @tag hmi-<kebab>
 * @slot - Default content.
 * @slot icon - Leading icon.
 * @csspart base - Root interactive node.
 * @fires {CustomEvent<<Pascal>ChangeDetail>} hmi-change - Value committed.
 */
@customElement('hmi-<kebab>')
export class Hmi<Pascal> extends LitElement {
    static override styles = [baseStyles, styles];

    /** Visual style. @default 'primary' */
    @property({ reflect: true }) accessor variant: <Pascal>Variant = 'primary';

    /** Disables interaction. @default false */
    @property({ type: Boolean, reflect: true }) accessor disabled = false;

    /** Current value. */
    @property() accessor value = '';

    /** Data items (JS property only). */
    @property({ type: Array, attribute: false }) accessor items: readonly string[] = [];

    @state() private accessor open = false;

    @query('[part="base"]') private accessor base!: HTMLElement;

    #abort: AbortController | undefined;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#abort = new AbortController();
        // document/window listeners go here with { signal: this.#abort.signal }
    }

    override disconnectedCallback(): void {
        this.#abort?.abort();
        super.disconnectedCallback();
    }

    #setValue(next: string): void {
        if (next === this.value) return;
        this.value = next;
        emit<<Pascal>ChangeDetail>(this, 'hmi-change', { value: next });
    }

    override render() {
        return html`
            <div part="base" class="base" ?data-open=${this.open}>
                <slot name="icon"></slot>
                <slot></slot>
                ${this.items.length > 0
                    ? html`<ul part="list">
                          ${this.items.map(
                              (item) => html`<li part="item">
                                  <slot name=${`label-${item}`}>${item}</slot>
                              </li>`,
                          )}
                      </ul>`
                    : nothing}
            </div>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-<kebab>': Hmi<Pascal>;
    }
}
```

Form-associated elements add the block from [§13](#13-forms).

### `<kebab>.styles.ts`

```ts
import { css } from 'lit';

export const styles = css`
    :host {
        display: inline-flex;
    }

    .base {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        height: calc(var(--_base) * 2.75);
        padding: 0 var(--space-4);
        border-start-start-radius: var(--corner-tl);
        border-start-end-radius: var(--corner-tr);
        border-end-end-radius: var(--corner-br);
        border-end-start-radius: var(--corner-bl);
        background: var(--surface-container);
        color: var(--on-surface-variant);
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.5);
    }

    :host([variant='primary']) .base {
        background: var(--primary-container);
        color: var(--on-primary-container);
    }

    :host([disabled]) .base {
        opacity: var(--state-disabled-opacity);
        cursor: not-allowed;
    }

    ::slotted(svg) {
        width: calc(var(--_base) * 2);
        height: calc(var(--_base) * 2);
        flex: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .base {
            transition: none;
        }
    }
`;
```

### `<kebab>.react.ts`

```ts
import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { Hmi<Pascal>, type <Pascal>ChangeDetail } from './<kebab>.js';

export type { <Pascal>ChangeDetail, <Pascal>Variant } from './<kebab>.js';

export const <Pascal> = createComponent({
    tagName: 'hmi-<kebab>',
    elementClass: Hmi<Pascal>,
    react: React,
    displayName: '<Pascal>',
    events: {
        onChange: 'hmi-change' as EventName<CustomEvent<<Pascal>ChangeDetail>>,
    },
});
```

### `<kebab>.stories.ts`

```ts
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './<kebab>.js';
import type { Hmi<Pascal> } from './<kebab>.js';

type Args = Pick<Hmi<Pascal>, 'variant' | 'disabled'>;

const meta = {
    title: 'Components/<Category>/<Pascal>',
    component: 'hmi-<kebab>',
    tags: ['autodocs'],
    args: { variant: 'primary', disabled: false },
    render: (args) => html`
        <hmi-<kebab> variant=${ifDefined(args.variant)} ?disabled=${args.disabled}>
            Label
        </hmi-<kebab>>
    `,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { <Pascal> } from '@ninoverse/hmi-components/react/<kebab>'`",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Variants: Story = {
    render: () => html`
        ${(['primary', 'secondary'] as const).map(
            (variant) => html`<hmi-<kebab> variant=${variant}>${variant}</hmi-<kebab>> `,
        )}
    `,
};
```

Controls and the props/events/slots/parts tables come from
`custom-elements.json` (`setCustomElementsManifest` in `.storybook/preview.ts`,
added in PR 2).

### `<kebab>.test.ts` (Vitest, browser mode)

```ts
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './<kebab>.js';
import type { Hmi<Pascal> } from './<kebab>.js';
import { <Pascal> } from './<kebab>.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<Hmi<Pascal>> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as Hmi<Pascal>;
    await el.updateComplete;
    return el;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-<kebab>', () => {
    it('registers', () => {
        expect(customElements.get('hmi-<kebab>')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-<kebab>>Hi</hmi-<kebab>>`);
        expect(el.shadowRoot?.querySelector('[part="base"]')).not.toBeNull();
    });

    it('reflects variant', async () => {
        const el = await fixture(html`<hmi-<kebab> variant="secondary"></hmi-<kebab>>`);
        expect(el.variant).toBe('secondary');
        el.variant = 'primary';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('primary');
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(html`<hmi-<kebab> disabled></hmi-<kebab>>`);
        expect(el.disabled).toBe(true);
        el.removeAttribute('disabled');
        await el.updateComplete;
        expect(el.disabled).toBe(false);
    });

    it('dispatches hmi-change with { value }', async () => {
        const el = await fixture(html`<hmi-<kebab>></hmi-<kebab>>`);
        const spy = vi.fn();
        document.addEventListener('hmi-change', spy, { once: true }); // proves bubbles + composed
        // trigger the interaction on el.shadowRoot here
        expect(spy).toHaveBeenCalledOnce();
        expect(spy.mock.calls[0]?.[0]).toMatchObject({
            detail: { value: expect.any(String) },
            bubbles: true,
            composed: true,
        });
    });

    it('projects the icon slot', async () => {
        const el = await fixture(html`<hmi-<kebab>><svg slot="icon"></svg></hmi-<kebab>>`);
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>('slot[name="icon"]');
        expect(slot?.assignedElements()).toHaveLength(1);
    });

    // form-associated elements only
    it('submits its value and resets', async () => {
        const form = document.createElement('form');
        document.body.append(form);
        render(html`<hmi-<kebab> name="f" value="x"></hmi-<kebab>>`, form);
        const el = form.firstElementChild as Hmi<Pascal>;
        await el.updateComplete;
        expect(new FormData(form).get('f')).toBe('x');
        el.value = 'y';
        await el.updateComplete;
        form.reset();
        await el.updateComplete;
        expect(el.value).toBe('x');
    });

    it('exposes roles', async () => {
        const el = await fixture(html`<hmi-<kebab>></hmi-<kebab>>`);
        expect(el.shadowRoot?.querySelector('[part="base"]')?.getAttribute('role')).toBe(null);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const onChange = vi.fn();
        await act(async () => {
            createRoot(mount).render(createElement(<Pascal>, { variant: 'secondary', onChange }, 'Hi'));
        });
        const el = mount.querySelector('hmi-<kebab>') as Hmi<Pascal>;
        expect(el.variant).toBe('secondary');
        el.dispatchEvent(new CustomEvent('hmi-change', { detail: { value: 'y' }, bubbles: true, composed: true }));
        expect(onChange).toHaveBeenCalledOnce();
    });
});
```

### `<kebab>.ssr.test.ts` (Vitest, Node)

```ts
// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './<kebab>.js';

it('renders declarative shadow DOM on the server', async () => {
    const out = await collectResult(
        render(html`<hmi-<kebab> variant="primary">Hi</hmi-<kebab>>`),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('Hi');
});
```
