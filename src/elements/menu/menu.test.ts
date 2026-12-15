import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../menu-item/menu-item.js';
import '../menu-group/menu-group.js';
import '../menu-separator/menu-separator.js';
import './menu.js';
import type { HmiMenu, MenuActionDetail } from './menu.js';
import { Menu } from './menu.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiMenu;
    await el.updateComplete;
    for (const item of el.querySelectorAll('hmi-menu-item')) {
        await (item as unknown as { updateComplete: Promise<unknown> })
            .updateComplete;
    }
    return el;
}

const base = (el: HmiMenu) =>
    el.shadowRoot?.querySelector('[part="base"]') as HTMLElement;
const items = (el: HmiMenu) =>
    Array.from(el.querySelectorAll('hmi-menu-item')) as HTMLElement[];
const itemButton = (item: Element) =>
    item.shadowRoot?.querySelector('button') as HTMLButtonElement;
const focused = (el: HmiMenu) =>
    items(el).indexOf(document.activeElement as HTMLElement);

const FULL = html`<hmi-menu label="Actions">
    <hmi-menu-item id="a">New file</hmi-menu-item>
    <hmi-menu-item id="b" disabled>Open…</hmi-menu-item>
    <hmi-menu-item id="c">Save</hmi-menu-item>
    <hmi-menu-separator></hmi-menu-separator>
    <hmi-menu-item id="d" danger>Delete</hmi-menu-item>
</hmi-menu>`;

afterEach(async () => {
    document.body.replaceChildren();
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-menu', () => {
    it('registers', () => {
        expect(customElements.get('hmi-menu')).toBeDefined();
    });

    it('is a transparent column that gaps its children by 1px', async () => {
        const el = await fixture(FULL);
        expect(getComputedStyle(el).display).toBe('block');
        const style = getComputedStyle(base(el));
        expect(style.display).toBe('flex');
        expect(style.flexDirection).toBe('column');
        expect(style.rowGap).toBe('1px');
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        expect(style.borderTopWidth).toBe('0px');
        expect(style.boxShadow).toBe('none');
    });

    it('is a menu named by label, with a base part', async () => {
        const el = await fixture(FULL);
        expect(base(el).getAttribute('part')).toBe('base');
        expect(base(el).getAttribute('role')).toBe('menu');
        expect(base(el).getAttribute('aria-label')).toBe('Actions');
        el.label = '';
        await el.updateComplete;
        expect(base(el).hasAttribute('aria-label')).toBe(false);
    });

    it('projects its children into the base', async () => {
        const el = await fixture(FULL);
        const slot = base(el).querySelector('slot') as HTMLSlotElement;
        expect(slot.assignedElements().map((e) => e.localName)).toEqual([
            'hmi-menu-item',
            'hmi-menu-item',
            'hmi-menu-item',
            'hmi-menu-separator',
            'hmi-menu-item',
        ]);
    });

    describe('corner radii', () => {
        const TOKENS =
            '--corner-tl: 11px; --corner-tr: 12px; --corner-br: 13px; --corner-bl: 14px; --corner-extra-small: 3px';
        const radii = (item: Element) => {
            const style = getComputedStyle(itemButton(item));
            return [
                style.borderTopLeftRadius,
                style.borderTopRightRadius,
                style.borderBottomRightRadius,
                style.borderBottomLeftRadius,
            ];
        };

        it('gives the first item the top corners of the surface and the last the bottom ones', async () => {
            const el = await fixture(
                html`<hmi-menu style="${TOKENS}">
                    <hmi-menu-item>One</hmi-menu-item>
                    <hmi-menu-item>Two</hmi-menu-item>
                    <hmi-menu-item>Three</hmi-menu-item>
                </hmi-menu>`,
            );
            const [first, middle, last] = items(el);
            expect(radii(first as Element)).toEqual([
                '11px',
                '12px',
                '3px',
                '3px',
            ]);
            expect(radii(middle as Element)).toEqual([
                '3px',
                '3px',
                '3px',
                '3px',
            ]);
            expect(radii(last as Element)).toEqual([
                '3px',
                '3px',
                '13px',
                '14px',
            ]);
        });

        it('gives a single item all four, and no item after a label the top ones', async () => {
            const single = await fixture(
                html`<hmi-menu style="${TOKENS}"><hmi-menu-item>One</hmi-menu-item></hmi-menu>`,
            );
            expect(radii(items(single)[0] as Element)).toEqual([
                '11px',
                '12px',
                '13px',
                '14px',
            ]);
            const labelled = await fixture(
                html`<hmi-menu style="${TOKENS}">
                    <hmi-menu-group label="Group">
                        <hmi-menu-item>One</hmi-menu-item>
                        <hmi-menu-item>Two</hmi-menu-item>
                    </hmi-menu-group>
                </hmi-menu>`,
            );
            expect(radii(items(labelled)[0] as Element)).toEqual([
                '3px',
                '3px',
                '3px',
                '3px',
            ]);
            expect(radii(items(labelled)[1] as Element)).toEqual([
                '3px',
                '3px',
                '13px',
                '14px',
            ]);
        });

        it("takes the surface's corners less the padding it passes down, never below the items' own", async () => {
            const el = await fixture(
                html`<hmi-menu
                    style="${TOKENS}; --_panel-padding: 10px; --corner-tl: 22px; --corner-tr: 22px; --corner-br: 12px; --corner-bl: 4px"
                >
                    <hmi-menu-item>One</hmi-menu-item>
                    <hmi-menu-item>Two</hmi-menu-item>
                </hmi-menu>`,
            );
            const [first, last] = items(el);
            expect(radii(first as Element).slice(0, 2)).toEqual([
                '12px',
                '12px',
            ]);
            // 12 − 10 and 4 − 10 fall below the items' own 3px.
            expect(radii(last as Element).slice(2)).toEqual(['3px', '3px']);
        });
    });

    describe('keyboard', () => {
        it('moves focus to the next item on ArrowDown, a disabled one included', async () => {
            const el = await fixture(FULL);
            items(el)[0]?.focus();
            expect(focused(el)).toBe(0);
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(1);
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(2);
        });

        it('skips an item that is not rendered', async () => {
            const el = await fixture(FULL);
            (items(el)[2] as HTMLElement).hidden = true;
            items(el)[1]?.focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(3);
            await userEvent.keyboard('{ArrowUp}');
            expect(focused(el)).toBe(1);
        });

        it('wraps from the last item to the first, and from the first to the last on ArrowUp', async () => {
            const el = await fixture(FULL);
            items(el)[3]?.focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(0);
            await userEvent.keyboard('{ArrowUp}');
            expect(focused(el)).toBe(3);
            await userEvent.keyboard('{ArrowUp}');
            expect(focused(el)).toBe(2);
        });

        it('moves to the first and last enabled items on Home and End', async () => {
            const el = await fixture(FULL);
            items(el)[2]?.focus();
            await userEvent.keyboard('{Home}');
            expect(focused(el)).toBe(0);
            await userEvent.keyboard('{End}');
            expect(focused(el)).toBe(3);
        });

        it('keeps the page from scrolling on the keys it handles, and ignores the rest', async () => {
            const el = await fixture(FULL);
            items(el)[0]?.focus();
            const prevented: Record<string, boolean> = {};
            document.addEventListener('keydown', (event) => {
                prevented[event.key] = event.defaultPrevented;
            });
            await userEvent.keyboard('{ArrowDown}');
            await userEvent.keyboard('a');
            await userEvent.keyboard('{ArrowLeft}');
            expect(prevented.ArrowDown).toBe(true);
            expect(prevented.a).toBe(false);
            expect(prevented.ArrowLeft).toBe(false);
        });

        it('ignores a key pressed with a modifier', async () => {
            const el = await fixture(FULL);
            items(el)[0]?.focus();
            await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
            expect(focused(el)).toBe(0);
        });

        it('goes to the first item on ArrowDown, and the last on ArrowUp, from a focusable that is not an item', async () => {
            const el = await fixture(
                html`<hmi-menu>
                    <button id="own">Own</button>
                    <hmi-menu-item>One</hmi-menu-item>
                    <hmi-menu-item>Two</hmi-menu-item>
                </hmi-menu>`,
            );
            (el.querySelector('#own') as HTMLElement).focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(0);
            (el.querySelector('#own') as HTMLElement).focus();
            await userEvent.keyboard('{ArrowUp}');
            expect(focused(el)).toBe(1);
        });

        it('does nothing in a menu with no rendered item', async () => {
            const el = await fixture(
                html`<hmi-menu>
                    <button id="own">Own</button>
                    <hmi-menu-item hidden>One</hmi-menu-item>
                </hmi-menu>`,
            );
            (el.querySelector('#own') as HTMLElement).focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(document.activeElement).toBe(el.querySelector('#own'));
        });

        it('finds items nested in a wrapper', async () => {
            const el = await fixture(
                html`<hmi-menu>
                    <div><hmi-menu-item>One</hmi-menu-item></div>
                    <div><hmi-menu-item>Two</hmi-menu-item></div>
                </hmi-menu>`,
            );
            items(el)[0]?.focus();
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(1);
        });

        it('is one Tab stop: the first enabled item, then out of the menu', async () => {
            const el = await fixture(
                html`<div>
                    <button id="before">Before</button>
                    <hmi-menu>
                        <hmi-menu-item disabled>Zero</hmi-menu-item>
                        <hmi-menu-item>One</hmi-menu-item>
                        <hmi-menu-item>Two</hmi-menu-item>
                    </hmi-menu>
                    <button id="after">After</button>
                </div>`,
            ).then((div) => div.querySelector('hmi-menu') as HmiMenu);
            await Promise.all(
                items(el).map(
                    (i) =>
                        (i as unknown as { updateComplete: Promise<unknown> })
                            .updateComplete,
                ),
            );
            (document.getElementById('before') as HTMLElement).focus();
            await userEvent.tab();
            expect(focused(el)).toBe(1);
            await userEvent.tab();
            expect(document.activeElement?.id).toBe('after');
        });

        it('keeps the item last focused as its Tab stop', async () => {
            const el = await fixture(
                html`<div>
                    <hmi-menu>
                        <hmi-menu-item>One</hmi-menu-item>
                        <hmi-menu-item>Two</hmi-menu-item>
                        <hmi-menu-item>Three</hmi-menu-item>
                    </hmi-menu>
                    <button id="after">After</button>
                </div>`,
            ).then((div) => div.querySelector('hmi-menu') as HmiMenu);
            items(el)[0]?.focus();
            await userEvent.keyboard('{End}');
            await userEvent.tab();
            expect(document.activeElement?.id).toBe('after');
            await userEvent.tab({ shift: true });
            expect(focused(el)).toBe(2);
        });

        it('moves its Tab stop when that item is hidden or removed', async () => {
            const el = await fixture(FULL);
            const tabStops = () =>
                items(el).filter(
                    (item) => itemButton(item).tabIndex === 0,
                ) as Element[];
            expect(tabStops()).toEqual([items(el)[0]]);
            (items(el)[0] as HTMLElement).hidden = true;
            await new Promise((r) => setTimeout(r));
            await Promise.all(
                items(el).map(
                    (i) =>
                        (i as unknown as { updateComplete: Promise<unknown> })
                            .updateComplete,
                ),
            );
            expect(tabStops()).toEqual([items(el)[2]]);
        });

        it('finds the next item by its first letters, cycling on a repeated letter', async () => {
            const el = await fixture(
                html`<hmi-menu>
                    <hmi-menu-item shortcut="⌘C">Copy</hmi-menu-item>
                    <hmi-menu-item><span slot="icon">P</span>Cut</hmi-menu-item>
                    <hmi-menu-item>Paste</hmi-menu-item>
                    <hmi-menu-item>Paste special</hmi-menu-item>
                    <hmi-menu-item>Clear</hmi-menu-item>
                </hmi-menu>`,
            );
            items(el)[0]?.focus();
            await userEvent.keyboard('p');
            expect(focused(el)).toBe(2);
            await userEvent.keyboard('c');
            await new Promise((r) => setTimeout(r, 600));
            expect(focused(el)).toBe(2);
            await userEvent.keyboard('c');
            expect(focused(el)).toBe(4);
            await userEvent.keyboard('c');
            expect(focused(el)).toBe(0);
            await new Promise((r) => setTimeout(r, 600));
            await userEvent.keyboard('{Shift>}C{/Shift}u');
            expect(focused(el)).toBe(1);
        });

        it('leaves letters typed in a field inside it alone', async () => {
            const el = await fixture(
                html`<hmi-menu>
                    <input id="field" />
                    <hmi-menu-item>Paste</hmi-menu-item>
                </hmi-menu>`,
            );
            (el.querySelector('#field') as HTMLInputElement).focus();
            await userEvent.keyboard('p');
            expect((el.querySelector('#field') as HTMLInputElement).value).toBe(
                'p',
            );
            expect(document.activeElement?.id).toBe('field');
        });

        it('focuses its first or last item on focusItem()', async () => {
            const el = await fixture(FULL);
            el.focusItem();
            expect(focused(el)).toBe(0);
            el.focusItem('last');
            expect(focused(el)).toBe(3);
        });

        it('activates the focused item on Enter without closing or moving focus', async () => {
            const el = await fixture(FULL);
            let clicked = '';
            el.addEventListener('click', (e) => {
                clicked = (e.target as HTMLElement).id;
            });
            items(el)[2]?.focus();
            await userEvent.keyboard('{Enter}');
            expect(clicked).toBe('c');
            expect(focused(el)).toBe(2);
        });
    });

    describe('hmi-action', () => {
        const VALUED = html`<hmi-menu label="Actions">
            <hmi-menu-item value="new">New file</hmi-menu-item>
            <hmi-menu-item value="open" disabled>Open…</hmi-menu-item>
            <hmi-menu-item><span slot="icon">+</span>No value</hmi-menu-item>
        </hmi-menu>`;
        const actions = () => {
            const seen: CustomEvent<MenuActionDetail>[] = [];
            document.addEventListener('hmi-action', (e) =>
                seen.push(e as CustomEvent<MenuActionDetail>),
            );
            return seen;
        };

        it('fires on a click with the item and its value, bubbling, composed and not cancelable', async () => {
            const el = await fixture(VALUED);
            const seen = actions();
            await userEvent.click(items(el)[0] as HTMLElement);
            expect(seen).toHaveLength(1);
            const [event] = seen as [CustomEvent<MenuActionDetail>];
            expect(event.target).toBe(el);
            expect(event.detail.value).toBe('new');
            expect(event.detail.item).toBe(items(el)[0]);
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(false);
        });

        it('fires on Enter and on Space, with an empty value when the item has none', async () => {
            const el = await fixture(VALUED);
            const seen = actions();
            items(el)[0]?.focus();
            await userEvent.keyboard('{Enter}');
            items(el)[2]?.focus();
            await userEvent.keyboard(' ');
            expect(seen.map((e) => e.detail.value)).toEqual(['new', '']);
        });

        it('fires nothing for a disabled item, a group’s heading or the gap between items', async () => {
            const el = await fixture(html`<hmi-menu>
                <hmi-menu-group label="Group">
                    <hmi-menu-item value="a" disabled>A</hmi-menu-item>
                </hmi-menu-group>
            </hmi-menu>`);
            const seen = actions();
            await userEvent.click(items(el)[0] as HTMLElement, { force: true });
            items(el)[0]?.focus();
            await userEvent.keyboard('{Enter}');
            await userEvent.click(
                el.querySelector('hmi-menu-group') as HTMLElement,
                { position: { x: 20, y: 4 } },
            );
            expect(seen).toHaveLength(0);
        });
    });

    describe('separators', () => {
        const drawn = (el: HmiMenu) =>
            Array.from(el.querySelectorAll('hmi-menu-separator')).map(
                (separator) => getComputedStyle(separator).display !== 'none',
            );
        const settle = async (el: HmiMenu) => {
            await new Promise((r) => setTimeout(r));
            for (const separator of el.querySelectorAll('hmi-menu-separator')) {
                await (
                    separator as unknown as { updateComplete: Promise<unknown> }
                ).updateComplete;
            }
        };

        it('draws none at the top or bottom, and one of several in a row', async () => {
            const el = await fixture(html`<hmi-menu label="Edges">
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-item>Cut</hmi-menu-item>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-item>Copy</hmi-menu-item>
                <hmi-menu-separator></hmi-menu-separator>
            </hmi-menu>`);
            await settle(el);
            expect(drawn(el)).toEqual([false, true, false, false]);
        });

        it('draws one where hidden items leave two together, and follows them as they show', async () => {
            const el = await fixture(html`<hmi-menu label="Permissions">
                <hmi-menu-item>Open</hmi-menu-item>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-item id="share" hidden>Share</hmi-menu-item>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-group label="Sort by">
                    <hmi-menu-item type="radio" checked>Name</hmi-menu-item>
                </hmi-menu-group>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-item id="delete" hidden>Delete</hmi-menu-item>
            </hmi-menu>`);
            await settle(el);
            expect(drawn(el)).toEqual([true, false, false]);
            (el.querySelector('#share') as HTMLElement).hidden = false;
            (el.querySelector('#delete') as HTMLElement).hidden = false;
            await settle(el);
            expect(drawn(el)).toEqual([true, true, true]);
        });
    });

    describe('pointer', () => {
        it('keeps focus on its item when a press lands on a group’s heading or a separator', async () => {
            const el =
                await fixture(html`<hmi-menu label="Edit" style="--space-2: 4px; --space-4: 8px; --space-5: 10px">
                <hmi-menu-item>Cut</hmi-menu-item>
                <hmi-menu-separator></hmi-menu-separator>
                <hmi-menu-group label="Clipboard" hide-separators>
                    <hmi-menu-item>Copy</hmi-menu-item>
                </hmi-menu-group>
            </hmi-menu>`);
            await (
                el.querySelector('hmi-menu-group') as HTMLElement & {
                    updateComplete: Promise<unknown>;
                }
            ).updateComplete;
            items(el)[0]?.focus();
            await userEvent.click(
                el.querySelector('hmi-menu-group') as HTMLElement,
                { position: { x: 20, y: 4 } },
            );
            expect(focused(el)).toBe(0);
            await userEvent.click(
                el.querySelector('hmi-menu-separator') as HTMLElement,
                { force: true },
            );
            expect(focused(el)).toBe(0);
            await userEvent.keyboard('{ArrowDown}');
            expect(focused(el)).toBe(1);
        });

        it('moves focus to the item under the pointer once focus is in the menu', async () => {
            const el = await fixture(FULL);
            items(el)[0]?.focus();
            await userEvent.hover(items(el)[3] as HTMLElement);
            expect(focused(el)).toBe(3);
            await userEvent.keyboard('{ArrowUp}');
            expect(focused(el)).toBe(2);
        });

        it('leaves focus alone while it is outside the menu', async () => {
            const el = await fixture(FULL);
            const field = document.createElement('input');
            document.body.prepend(field);
            field.focus();
            await userEvent.hover(items(el)[2] as HTMLElement);
            expect(document.activeElement).toBe(field);
        });
    });

    describe('name', () => {
        it('takes its name from aria-label or aria-labelledby on the host', async () => {
            const el = await fixture(
                html`<hmi-menu aria-label="Clipboard"
                    ><hmi-menu-item>Cut</hmi-menu-item></hmi-menu
                >`,
            );
            expect(base(el).getAttribute('aria-label')).toBe('Clipboard');
            el.label = 'Edit';
            await el.updateComplete;
            expect(base(el).getAttribute('aria-label')).toBe('Edit');
            const heading = document.createElement('h2');
            heading.id = 'menu-heading';
            heading.textContent = 'File';
            document.body.prepend(heading);
            const named = await fixture(
                html`<hmi-menu aria-labelledby="menu-heading"
                    ><hmi-menu-item>Open</hmi-menu-item></hmi-menu
                >`,
            );
            expect(
                (
                    base(named) as HTMLElement & {
                        ariaLabelledByElements: Element[];
                    }
                ).ariaLabelledByElements,
            ).toEqual([heading]);
        });
    });
});

describe('Menu (React wrapper)', () => {
    it('mounts through the React wrapper, with its label and onAction', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(createElement(Menu, { label: 'Actions' }));
        });
        const el = host.querySelector('hmi-menu') as HmiMenu;
        await el.updateComplete;
        expect(el.label).toBe('Actions');
        expect(base(el).getAttribute('aria-label')).toBe('Actions');
        const values: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Menu,
                    {
                        label: 'Actions',
                        onAction: (e: CustomEvent<MenuActionDetail>) =>
                            values.push(e.detail.value),
                    },
                    createElement('hmi-menu-item', { value: 'copy' }, 'Copy'),
                ),
            );
        });
        await userEvent.click(el.querySelector('hmi-menu-item') as HTMLElement);
        expect(values).toEqual(['copy']);
        await act(async () => root.unmount());
    });
});
