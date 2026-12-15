# Links and routers

`hmi-breadcrumb-item`, `hmi-navbar-item`, `hmi-sidebar-item`, `hmi-pagination`,
`hmi-stepper-item` and `hmi-tab` with an `href` render real `<a href>` links, so a
plain click is a normal page load and works with no JavaScript wiring. To hand
navigation to a router instead, there are two ways, and they can be mixed in one
navbar or sidebar.

| | Listen to `hmi-nav` | Slot your router's own link |
|---|---|---|
| Elements | breadcrumbs, navbar, sidebar, pagination, stepper and tabs with `href` | navbar and sidebar (an `<a>` child) |
| Client-side routing | you call the router in the handler | the router's link does it |
| Prefetching | no | whatever the router's link does |
| In the server HTML | yes: each crumb and link is a child element | yes: a slotted link is light DOM |
| Active state | `current`; for breadcrumbs, the last crumb | `aria-current="page"` on your link |

## Listening to `hmi-nav`

A click on a link fires the cancelable `hmi-nav`. Its detail has the link's `value`
and its `href`; it comes from the `hmi-breadcrumb-item`, `hmi-navbar-item` or
`hmi-sidebar-item` that was clicked and bubbles out of the element. Cancel the event and navigate yourself:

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
- A breadcrumb, navbar or sidebar item without `href` is a button, which fires
  `hmi-nav` and offers no URL.
- The elements are controlled: they never change `current`. Set it from the route.

## Pagination

`hmi-pagination` renders links when it has an `href`, a URL template with `{page}`:

```html
<hmi-pagination href="/posts?page={page}" page="3" total="20"></hmi-pagination>
```

Each page, and Previous and Next with `rel="prev"` and `rel="next"`, is a real
`<a href>`, so a plain click loads the page with no JavaScript wiring, and a
modified click opens it in a new tab. A plain click fires the cancelable
`hmi-nav`, with `{ value, href }`, the page's number and its URL; cancel it and
navigate yourself, as above. Like the navbar, the pager is then controlled: it
never changes `page`, so set it from the route.

```tsx
// Next.js, in a Client Component
<Pagination
    page={Number(searchParams.get('page') ?? 1)}
    total={20}
    href="/posts?page={page}"
    onNav={(e) => {
        e.preventDefault();
        router.push(e.detail.href);
    }}
/>
```

Without `href`, the pages are buttons for a view with no URL: the pager owns
`page`, changes it on a click and fires the cancelable `hmi-change` instead.

## Stepper

A step of `hmi-stepper` with an `href` is a link once the user can go back to it,
which is any step up to the furthest reached:

```html
<hmi-stepper current="payment">
    <hmi-stepper-item value="cart" href="/checkout/cart">Cart</hmi-stepper-item>
    <hmi-stepper-item value="address" href="/checkout/address">Address</hmi-stepper-item>
    <hmi-stepper-item value="payment" href="/checkout/payment">Payment</hmi-stepper-item>
</hmi-stepper>
```

A plain click fires the cancelable `hmi-nav` from the step, with `{ value, href }`,
and never `hmi-change`: like the navbar, a stepper of links leaves `current` to the
page, so set it from the route. The current step and the steps not yet reached are
text, whatever their `href`. Without `href`, a step is a button: the stepper owns
`current`, changes it on a click and fires the cancelable `hmi-change` instead.

## Tabs

A tab of `hmi-tabs` with an `href` is a link, and the tabs are then a `<nav>`
named by their `label`, with the chosen tab as the current page:

```html
<hmi-tabs label="Account" value="billing">
    <hmi-tab value="profile" href="/account/profile">Profile</hmi-tab>
    <hmi-tab value="billing" href="/account/billing">Billing</hmi-tab>
    <hmi-tab value="team" href="/account/team">Team</hmi-tab>
</hmi-tabs>
```

A plain click fires the cancelable `hmi-nav` from the tab, with `{ value, href }`,
and never `hmi-change`: tabs of links leave `value` to the page, so set it from
the route. The arrow keys don't move between links; Tab does. Without `href`,
the tabs are a tab list: they own `value`, change it on a click or an arrow key,
and fire the cancelable `hmi-change` instead.

## Slotting your own link

A navbar takes a router's own `<a>` as a child, beside or instead of its
`hmi-navbar-item`s. A sidebar takes one beside its `hmi-sidebar-item`s, as its own
child or a group's.

**`current` does not apply to your own link.** The built-in link it would mark is
not the one shown, so the active state is yours to set. What you get depends on the
element:

| What you slot | Link look (padding, radius, font, hover, focus ring) | Active state |
|---|---|---|
| an `hmi-navbar-item` or `hmi-sidebar-item` | yes | from `current` |
| an `<a>`, including one a framework's link component renders, or one carrying a framework directive | yes, automatically | the same look as a current built-in link, when the `<a>` has `aria-current="page"` |
| any other element: a custom element, a button | no: style it yourself | style it yourself |

A custom element can use the theme tokens in its own styles, because they inherit
into it: `--on-surface-variant` for text, `--surface-container` for the hover and
active background, `--primary-container` and `--on-primary-container` for the
sidebar's active pair, and `--focus-ring` for the focus ring.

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

Neither needs a `slot`: the `<a>` is a plain child of the navbar, the sidebar or a
sidebar group.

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
<Sidebar>
    <SidebarGroup label="Guides">
        <NavLink to="/docs">Docs</NavLink>
    </SidebarGroup>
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
- **Server HTML:** a navbar's and a sidebar's links are their children, so they are
  in the server HTML.
- **Breadcrumbs** have no item slot. A crumb with `href` is an `<a href>`; use `hmi-nav` to
  route. Its text is light DOM, so the trail is in the server HTML.
