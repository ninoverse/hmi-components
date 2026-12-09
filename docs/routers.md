# Links and routers

`hmi-breadcrumb-item`, `hmi-navbar-item` and `hmi-sidebar` render real `<a href>` links, so a
plain click is a normal page load and works with no JavaScript wiring. To hand
navigation to a router instead, there are two ways, and they can be mixed in one
navbar.

| | Listen to `hmi-nav` | Slot your router's own link |
|---|---|---|
| Elements | breadcrumbs, navbar, sidebar | navbar (an `<a>` child), sidebar (`item-<value>`) |
| Client-side routing | you call the router in the handler | the router's link does it |
| Prefetching | no | whatever the router's link does |
| In the server HTML | breadcrumbs and navbar: yes, each crumb and link is a child element; sidebar: no, `groups` is a property, so the element renders empty on the server | yes: a slotted link is light DOM |
| Active state | `current`; for breadcrumbs, the last crumb | `aria-current="page"` on your link |

## Listening to `hmi-nav`

A click on a link fires the cancelable `hmi-nav`. Its detail has the link's `value`
and its `href`; a breadcrumb's or a navbar link's `hmi-nav` comes from its
`hmi-breadcrumb-item` or `hmi-navbar-item` and bubbles out of the element. Cancel the event and navigate yourself:

```tsx
// Next.js, in a Client Component
'use client';
const router = useRouter();
const pathname = usePathname();

<Navbar
    current={pathname}
    onNav={(e) => {
        e.preventDefault();
        if (e.detail.href) router.push(e.detail.href);
    }}
>
    <NavbarItem href="/" value="/">Home</NavbarItem>
    <NavbarItem href="/docs" value="/docs">Docs</NavbarItem>
</Navbar>
```

- A modified click (ctrl, cmd, shift, alt, a non-primary button) fires nothing, so
  "open in a new tab" keeps working even when your handler cancels the event.
- A sidebar link without `href` never navigates; it only fires `hmi-nav`. A
  breadcrumb or navbar item without `href` is a button, which fires `hmi-nav` and
  offers no URL.
- The elements are controlled: they never change `current`. Set it from the route.

## Slotting your own link

A navbar takes a router's own `<a>` as a child, beside or instead of its
`hmi-navbar-item`s. A sidebar entry can be replaced whole by an element slotted as
`item-<value>`, where `<value>` is the entry's `value`. It takes a router link, a
button, or later a menu.

**`current` does not apply to your own link.** The built-in link it would mark is
not the one shown, so the active state is yours to set. What you get depends on the
element:

| What you slot | Link look (padding, radius, font, hover, focus ring) | Active state |
|---|---|---|
| a built-in entry, no slot, or an `hmi-navbar-item` | yes | from `current` |
| an `<a>`, including one a framework's link component renders, or one carrying a framework directive | yes, automatically | the same look as a current built-in link, when the `<a>` has `aria-current="page"` |
| any other element: a custom element, a button | no: style it yourself | sidebar: `aria-current="page"` on it gives the tinted background, text colour and bold weight, without the padding and radius, so style the active state yourself too; navbar: style it yourself |

A custom element can use the theme tokens in its own styles, because they inherit
into it: `--on-surface-variant` for text, `--surface-container` for the hover and
active background, `--primary-container` and `--on-primary-container` for the
sidebar's active pair, and `--ring` for the focus ring.

If you slot an element that renders its own `<a>` inside a shadow root, neither the
look nor `aria-current` reaches that inner anchor: set `aria-current` there, and
style it, from inside your element.

### Setting `aria-current` per framework

The slotted `<a>` is part of your own template, so a directive on it, a router's link
component or an event handler all work as they do anywhere else. Only
`aria-current="page"` has to end up on the rendered `<a>`, and some routers set it
for you:

| Framework | Link | `aria-current` |
|---|---|---|
| Next.js | `<Link>` | you set it, from `usePathname()` |
| React Router | `<NavLink>` | automatic when the link is active |
| Vue Router | `<RouterLink>` | automatic when the link is exact-active; `aria-current-value` changes the value |
| Angular | `<a routerLink>` | `routerLinkActive` with `ariaCurrentWhenActive="page"` |
| SvelteKit, plain HTML | `<a href>` | you set it, from the current path |

In a sidebar, the `slot` attribute has to reach the rendered `<a>`. `next/link`
forwards extra props to its anchor. Check your framework's link component the same
way. A navbar needs no slot: the `<a>` is a plain child.

```tsx
// Next.js
<Navbar>
    <Link href="/docs" aria-current={pathname === '/docs' ? 'page' : undefined}>
        Docs
    </Link>
</Navbar>
```

```html
<!-- Angular: the directives on the <a> run as usual (add CUSTOM_ELEMENTS_SCHEMA) -->
<hmi-navbar>
    <a routerLink="/docs"
       routerLinkActive ariaCurrentWhenActive="page"
       [routerLinkActiveOptions]="{ exact: true }">Docs</a>
</hmi-navbar>
```

```tsx
// React Router: NavLink sets aria-current on the anchor itself
<Sidebar groups={groups}>
    <NavLink slot="item-docs" to="/docs">Docs</NavLink>
</Sidebar>
```

## `hmi-link`

`hmi-link` renders a real `<a href>` too, in its shadow root, and fires no event of
its own: its `click` is native and composed, so a router takes it from a plain
listener. Skip a modified click, as the elements above do, so "open in a new tab"
keeps working:

```tsx
// Next.js, in a Client Component
<Link
    href="/docs"
    current={pathname === '/docs' ? 'page' : undefined}
    onClick={(e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push('/docs');
    }}
>
    Docs
</Link>
```

`aria-current` on the host does not reach the inner anchor: set `current`, which the
element forwards as `aria-current`. That also holds when you slot an `hmi-link` into
a navbar or sidebar.

## Notes

- **`'use client'`:** every file of `.../react` starts with `'use client'`, so a Server
  Component in the Next.js App Router can import a wrapper and pass it props that are
  not functions. The wrapper is still rendered on the server, and server content passed
  as children stays server-only. An event handler such as `onNav` is a function, so the
  component that passes it must be a Client Component, as above.
- **Server HTML:** a sidebar's `groups` is a property and is not rendered on the
  server. Slotted links are, so use them for navigation that must be in the server
  HTML. A navbar's links are its children, so they always are.
- **Breadcrumbs** have no item slot. A crumb with `href` is an `<a href>`; use `hmi-nav` to
  route. Its text is light DOM, so the trail is in the server HTML.
