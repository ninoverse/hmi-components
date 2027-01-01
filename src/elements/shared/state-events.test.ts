import { html, render, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import '../index.js';

/* Every element whose own interaction changes its state follows one rule
   (R2 in .claude/lit-migration.md): the user's action changes the property,
   then fires a cancelable event that bubbles out of the shadow root.
   `preventDefault()` puts the old state back, unless the listener set the
   property itself, and a change made from code fires nothing. Each row is
   one such event, so a new element, or a change to one of these, that breaks
   the rule fails here.

   A dialog asks first instead: its close event fires while it is still open,
   and it closes only if no listener cancelled it, as a native `<dialog>`'s
   `cancel` does, so a veto never closes it and opens it again. */

type Host = HTMLElement & { updateComplete: Promise<boolean> };

const part = (el: Element, name: string, index = 0) =>
    el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`)[
        index
    ] as HTMLElement;

const key = (target: Element, k: string, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: k,
            bubbles: true,
            cancelable: true,
            composed: true,
            ...init,
        }),
    );

interface Row {
    name: string;
    event: string;
    template: TemplateResult;
    /** The user's action; one that takes a render, such as opening an editor, returns a promise. */
    act: (el: Host) => unknown;
    /** The state the event is about, as a comparable value. */
    read: (el: Host) => unknown;
    detail: object;
    /** A third state a listener sets while it cancels, which then stays. */
    other?: { set: (el: Host) => void; state: unknown };
    /** The same change, made from code. */
    program: (el: Host) => void;
}

const rows = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c' }];
const tree = html`<hmi-tree
    ><hmi-tree-item value="a" label="A"
        ><hmi-tree-item value="a1" label="A1"></hmi-tree-item></hmi-tree-item
    ><hmi-tree-item value="b" label="B"></hmi-tree-item
    ><hmi-tree-item value="c" label="C"></hmi-tree-item
></hmi-tree>`;
const treeItem = (el: Host, value: string) =>
    el.querySelector(`hmi-tree-item[value="${value}"]`) as Host & {
        expanded: boolean;
    };
const ids = (items: { id: string }[]) => items.map((i) => i.id).join('');

const cases: readonly Row[] = [
    {
        name: 'hmi-chip',
        event: 'hmi-select',
        template: html`<hmi-chip selectable>Filter</hmi-chip>`,
        act: (el) => part(el, 'control').click(),
        read: (el) => (el as Host & { selected: boolean }).selected,
        detail: { selected: true },
        program: (el) => {
            (el as Host & { selected: boolean }).selected = true;
        },
    },
    {
        name: 'hmi-menu-item',
        event: 'hmi-change',
        template: html`<hmi-menu-item type="checkbox">Show grid</hmi-menu-item>`,
        act: (el) => part(el, 'base').click(),
        read: (el) => (el as Host & { checked: boolean }).checked,
        detail: { checked: true },
        program: (el) => {
            (el as Host & { checked: boolean }).checked = true;
        },
    },
    {
        name: 'hmi-tabs',
        event: 'hmi-change',
        template: html`<hmi-tabs value="a"
            ><hmi-tab value="a">A</hmi-tab><hmi-tab value="b">B</hmi-tab
            ><hmi-tab value="c">C</hmi-tab></hmi-tabs
        >`,
        act: (el) =>
            part(
                el.querySelectorAll('hmi-tab')[1] as Element,
                'control',
            ).click(),
        read: (el) => (el as Host & { value: string }).value,
        detail: { value: 'b' },
        other: {
            set: (el) => {
                (el as Host & { value: string }).value = 'c';
            },
            state: 'c',
        },
        program: (el) => {
            (el as Host & { value: string }).value = 'b';
        },
    },
    {
        name: 'hmi-toggle-group',
        event: 'hmi-change',
        template: html`<hmi-toggle-group value="a"
            ><hmi-button value="a">A</hmi-button><hmi-button value="b">B</hmi-button
            ><hmi-button value="c">C</hmi-button></hmi-toggle-group
        >`,
        act: (el) =>
            (el.querySelectorAll('hmi-button')[1] as HTMLElement).click(),
        read: (el) => (el as Host & { value: string }).value,
        detail: { value: 'b' },
        other: {
            set: (el) => {
                (el as Host & { value: string }).value = 'c';
            },
            state: 'c',
        },
        program: (el) => {
            (el as Host & { value: string }).value = 'b';
        },
    },
    {
        name: 'hmi-pagination',
        event: 'hmi-change',
        template: html`<hmi-pagination page="1" total="5"></hmi-pagination>`,
        act: (el) => part(el, 'next').click(),
        read: (el) => (el as Host & { page: number }).page,
        detail: { value: 2 },
        other: {
            set: (el) => {
                (el as Host & { page: number }).page = 4;
            },
            state: 4,
        },
        program: (el) => {
            (el as Host & { page: number }).page = 2;
        },
    },
    {
        name: 'hmi-stepper',
        event: 'hmi-change',
        template: html`<hmi-stepper current="c"
            ><hmi-stepper-item value="a">A</hmi-stepper-item
            ><hmi-stepper-item value="b">B</hmi-stepper-item
            ><hmi-stepper-item value="c">C</hmi-stepper-item></hmi-stepper
        >`,
        act: (el) =>
            part(
                el.querySelectorAll('hmi-stepper-item')[1] as Element,
                'control',
            ).click(),
        read: (el) => (el as Host & { current: string }).current,
        detail: { value: 'b' },
        other: {
            set: (el) => {
                (el as Host & { current: string }).current = 'a';
            },
            state: 'a',
        },
        program: (el) => {
            (el as Host & { current: string }).current = 'b';
        },
    },
    {
        name: 'hmi-accordion-item',
        event: 'hmi-open-change',
        template: html`<hmi-accordion-item heading="A">a</hmi-accordion-item>`,
        act: (el) => part(el, 'trigger').click(),
        read: (el) => (el as Host & { open: boolean }).open,
        detail: { open: true },
        program: (el) => {
            (el as Host & { open: boolean }).open = true;
        },
    },
    {
        name: 'hmi-carousel',
        event: 'hmi-index-change',
        template: html`<hmi-carousel
            ><hmi-carousel-item>One</hmi-carousel-item
            ><hmi-carousel-item>Two</hmi-carousel-item
            ><hmi-carousel-item>Three</hmi-carousel-item></hmi-carousel
        >`,
        act: (el) => part(el, 'next').click(),
        read: (el) => (el as Host & { index: number }).index,
        detail: { index: 1 },
        other: {
            set: (el) => {
                (el as Host & { index: number }).index = 2;
            },
            state: 2,
        },
        program: (el) => {
            (el as Host & { index: number }).index = 1;
        },
    },
    {
        name: 'hmi-list',
        event: 'hmi-reorder',
        template: html`<hmi-list reorderable .items=${rows}></hmi-list>`,
        act: (el) => key(part(el, 'handle'), 'ArrowDown', { altKey: true }),
        read: (el) => ids((el as Host & { items: { id: string }[] }).items),
        detail: { items: [rows[1], rows[0], rows[2]] },
        other: {
            set: (el) => {
                (el as Host & { items: unknown[] }).items = [
                    rows[2],
                    rows[1],
                    rows[0],
                ];
            },
            state: 'cba',
        },
        program: (el) => {
            (el as Host & { items: unknown[] }).items = [
                rows[1],
                rows[0],
                rows[2],
            ];
        },
    },
    {
        name: 'hmi-table',
        event: 'hmi-sort',
        template: html`<hmi-table
            .columns=${[
                { key: 'name', label: 'Name', sortable: true },
                { key: 'n', label: 'N', sortable: true },
            ]}
            .rows=${[{ name: 'b', n: 1 }, { name: 'a', n: 2 }]}
        ></hmi-table>`,
        act: (el) => part(el, 'sort').click(),
        read: (el) => {
            const t = el as Host & { sortKey: string | null; sortDir: string };
            return `${t.sortKey} ${t.sortDir}`;
        },
        detail: { key: 'name', dir: 'asc' },
        other: {
            set: (el) => {
                const t = el as Host & { sortKey: string; sortDir: string };
                t.sortKey = 'n';
                t.sortDir = 'desc';
            },
            state: 'n desc',
        },
        program: (el) => {
            (el as Host & { sortKey: string }).sortKey = 'name';
        },
    },
    {
        name: 'hmi-table',
        event: 'hmi-selection-change',
        template: html`<hmi-table
            selectable
            .columns=${[{ key: 'name', label: 'Name' }]}
            .rows=${[{ name: 'a' }, { name: 'b' }]}
        ></hmi-table>`,
        act: (el) =>
            (
                part(el, 'select-box', 1).shadowRoot?.querySelector(
                    'input',
                ) as HTMLInputElement
            ).click(),
        read: (el) => (el as Host & { selected: string[] }).selected.join(),
        detail: { selected: ['0'] },
        other: {
            set: (el) => {
                (el as Host & { selected: string[] }).selected = ['1'];
            },
            state: '1',
        },
        program: (el) => {
            (el as Host & { selected: string[] }).selected = ['0', '1'];
        },
    },
    {
        name: 'hmi-table',
        event: 'hmi-cell-change',
        template: html`<hmi-table
            editable
            .columns=${[
                { key: 'name', label: 'Name' },
                { key: 'n', label: 'N', editable: true },
            ]}
            .rows=${[{ name: 'a', n: 1 }]}
        ></hmi-table>`,
        act: async (el) => {
            part(el, 'cell', 1).dispatchEvent(
                new MouseEvent('dblclick', { bubbles: true, composed: true }),
            );
            await el.updateComplete;
            const input = part(el, 'editor') as HTMLInputElement;
            input.value = '5';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            key(input, 'Enter');
        },
        read: (el) => (el as Host & { rows: { n: number }[] }).rows[0]?.n,
        detail: {
            key: 'n',
            rowKey: '0',
            value: 5,
            previous: 1,
            row: { name: 'a', n: 5 },
        },
        other: {
            set: (el) => {
                (el as Host & { rows: object[] }).rows = [{ name: 'a', n: 9 }];
            },
            state: 9,
        },
        program: (el) => {
            (el as Host & { rows: object[] }).rows = [{ name: 'a', n: 2 }];
        },
    },
    {
        name: 'hmi-tree',
        event: 'hmi-select',
        template: tree,
        act: (el) => part(treeItem(el, 'b'), 'row').click(),
        read: (el) => (el as Host & { selected?: string }).selected,
        detail: { value: 'b' },
        other: {
            set: (el) => {
                (el as Host & { selected?: string }).selected = 'c';
            },
            state: 'c',
        },
        program: (el) => {
            (el as Host & { selected?: string }).selected = 'b';
        },
    },
    {
        name: 'hmi-legend toggleable',
        event: 'hmi-change',
        template: html`<hmi-legend
            toggleable
            .items=${[
                { label: 'Revenue', color: 'red' },
                { label: 'Costs', color: 'blue' },
            ]}
        ></hmi-legend>`,
        act: (el) => part(el, 'toggle', 1).click(),
        read: (el) =>
            (el as Host & { items: { inactive?: boolean }[] }).items.map(
                (item) => !!item.inactive,
            ),
        detail: { index: 1, inactive: true },
        other: {
            set: (el) => {
                (el as Host & { items: unknown[] }).items = [
                    { label: 'Revenue', color: 'red', inactive: true },
                    { label: 'Costs', color: 'blue' },
                ];
            },
            state: [true, false],
        },
        program: (el) => {
            (el as Host & { items: unknown[] }).items = [
                { label: 'Revenue', color: 'red' },
                { label: 'Costs', color: 'blue', inactive: true },
            ];
        },
    },
    {
        name: 'hmi-line-chart legend',
        event: 'hmi-hidden-series-change',
        template: html`<hmi-line-chart
            legend
            .labels=${['Jan', 'Feb']}
            .series=${[
                { label: 'Revenue', data: [1, 2] },
                { label: 'Costs', data: [2, 1] },
            ]}
        ></hmi-line-chart>`,
        act: (el) => part(part(el, 'legend'), 'toggle', 1).click(),
        read: (el) => (el as Host & { hiddenSeries: number[] }).hiddenSeries,
        detail: { hiddenSeries: [1] },
        other: {
            set: (el) => {
                (el as Host & { hiddenSeries: number[] }).hiddenSeries = [0];
            },
            state: [0],
        },
        program: (el) => {
            (el as Host & { hiddenSeries: number[] }).hiddenSeries = [1];
        },
    },
    {
        name: 'hmi-tree',
        event: 'hmi-expanded-change',
        template: tree,
        act: (el) => part(treeItem(el, 'a'), 'chevron').click(),
        read: (el) => treeItem(el, 'a').expanded,
        detail: { value: 'a', expanded: true },
        program: (el) => {
            treeItem(el, 'a').expanded = true;
        },
    },
];

async function fixture(template: TemplateResult): Promise<Host> {
    const host = document.createElement('div');
    host.style.width = '400px';
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as Host;
    await el.updateComplete;
    return el;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('state events', () => {
    for (const row of cases) {
        describe(`${row.name} ${row.event}`, () => {
            it('changes first, then fires a cancelable, composed event', async () => {
                const el = await fixture(row.template);
                let event: CustomEvent | undefined;
                let during: unknown;
                const listen = (e: Event) => {
                    event = e as CustomEvent;
                    during = row.read(el);
                };
                document.addEventListener(row.event, listen);
                const before = row.read(el);
                await row.act(el);
                await el.updateComplete;
                document.removeEventListener(row.event, listen);
                expect(event?.detail).toEqual(row.detail);
                expect(event?.bubbles).toBe(true);
                expect(event?.composed).toBe(true);
                expect(event?.cancelable).toBe(true);
                expect(during).not.toEqual(before);
                expect(row.read(el)).toEqual(during);
            });

            it('puts the old state back when cancelled', async () => {
                const el = await fixture(row.template);
                const before = row.read(el);
                el.addEventListener(row.event, (e) => e.preventDefault());
                await row.act(el);
                await el.updateComplete;
                expect(row.read(el)).toEqual(before);
            });

            if (row.other) {
                const other = row.other;
                it('keeps a state the cancelling listener set', async () => {
                    const el = await fixture(row.template);
                    el.addEventListener(row.event, (e) => {
                        e.preventDefault();
                        other.set(el);
                    });
                    await row.act(el);
                    await el.updateComplete;
                    expect(row.read(el)).toEqual(other.state);
                });
            }

            it('fires nothing for a change from code', async () => {
                const el = await fixture(row.template);
                let fired = 0;
                el.addEventListener(row.event, () => {
                    fired += 1;
                });
                row.program(el);
                await el.updateComplete;
                expect(fired).toBe(0);
            });
        });
    }
});

interface DialogRow {
    name: string;
    event: string;
    template: TemplateResult;
    /** The user's action that asks to close it. */
    act: (el: Host) => void;
}

type Dialog = Host & { open: boolean };

const inner = (el: Element) =>
    el.shadowRoot?.querySelector('hmi-modal') as Element;

const dialogs: readonly DialogRow[] = [
    {
        name: 'hmi-modal',
        event: 'hmi-close',
        template: html`<hmi-modal open heading="Edit"></hmi-modal>`,
        act: (el) => part(el, 'close').click(),
    },
    {
        name: 'hmi-drawer',
        event: 'hmi-close',
        template: html`<hmi-drawer open heading="Filters"></hmi-drawer>`,
        act: (el) => part(el, 'close').click(),
    },
    {
        name: 'hmi-command-palette',
        event: 'hmi-close',
        template: html`<hmi-command-palette open></hmi-command-palette>`,
        act: (el) =>
            el.dispatchEvent(
                Object.assign(new Event('command'), { command: '--close' }),
            ),
    },
    {
        name: 'hmi-confirm-dialog',
        event: 'hmi-cancel',
        template: html`<hmi-confirm-dialog open heading="Delete?"></hmi-confirm-dialog>`,
        act: (el) => part(el, 'cancel').click(),
    },
];

describe('dialog close events', () => {
    for (const row of dialogs) {
        describe(`${row.name} ${row.event}`, () => {
            const settle = async (el: Dialog) => {
                await el.updateComplete;
                const modal = inner(el) as Host | undefined;
                await modal?.updateComplete;
            };

            it('asks while open, with a cancelable, composed event, then closes', async () => {
                const el = (await fixture(row.template)) as Dialog;
                let event: CustomEvent | undefined;
                let during: boolean | undefined;
                const listen = (e: Event) => {
                    event = e as CustomEvent;
                    during = el.open;
                };
                document.addEventListener(row.event, listen);
                row.act(el);
                await settle(el);
                document.removeEventListener(row.event, listen);
                expect(event?.bubbles).toBe(true);
                expect(event?.composed).toBe(true);
                expect(event?.cancelable).toBe(true);
                expect(during).toBe(true);
                expect(el.open).toBe(false);
            });

            it('stays open when cancelled', async () => {
                const el = (await fixture(row.template)) as Dialog;
                el.addEventListener(row.event, (e) => e.preventDefault());
                row.act(el);
                await settle(el);
                expect(el.open).toBe(true);
            });

            it('fires nothing when open is set from code', async () => {
                const el = (await fixture(row.template)) as Dialog;
                let fired = 0;
                el.addEventListener(row.event, () => {
                    fired += 1;
                });
                el.open = false;
                await settle(el);
                el.open = true;
                await settle(el);
                expect(fired).toBe(0);
            });
        });
    }
});
