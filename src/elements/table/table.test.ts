import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import type { HmiBadge } from '../badge/badge.js';
import type { HmiButton } from '../button/button.js';
import type { HmiCheckbox } from '../checkbox/checkbox.js';
import type { HmiLink } from '../link/link.js';
import './table.js';
import type {
    HmiTable,
    TableActionDetail,
    TableCellChangeDetail,
    TableColumn,
    TableRow,
    TableSelectionChangeDetail,
    TableSortDetail,
} from './table.js';
import { Table } from './table.react.js';

const ROWS: TableRow[] = [
    { id: 'ada', name: 'Ada Lovelace', commits: 142, status: 'active' },
    { id: 'alan', name: 'Alan Turing', commits: 87, status: 'pending' },
    { id: 'grace', name: 'Grace Hopper', commits: 231, status: 'active' },
    { id: 'linus', name: 'Linus Torvalds', commits: 64, status: 'idle' },
];

/** Rows too wide for a narrow table: no word in them can wrap. */
const WIDE: TableRow[] = [
    {
        name: 'Hydraulicpressuredrop',
        commits: 'Conveyorjamcleared',
        status: 'Calibrationdue',
    },
];

const COLUMNS: TableColumn[] = [
    { key: 'name', label: 'Name' },
    {
        key: 'commits',
        label: 'Commits',
        style: { textAlign: 'right', width: '120px' },
    },
    { key: 'status', label: 'Status', sortable: false },
];

async function fixture(template: ReturnType<typeof html>): Promise<HmiTable> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiTable;
    await el.updateComplete;
    return el;
}

const plain = (columns: TableColumn[] = COLUMNS, rows: TableRow[] = ROWS) =>
    fixture(html`<hmi-table .columns=${columns} .rows=${rows}></hmi-table>`);

const parts = (el: HmiTable, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );

/** The text of one column's cells, top to bottom. */
const columnText = (el: HmiTable, index: number) =>
    parts(el, 'row').map((row) =>
        row.querySelectorAll('[part~="cell"]')[index]?.textContent?.trim(),
    );

const cell = (el: HmiTable, row: number, column: number) =>
    parts(el, 'row')[row]?.querySelectorAll<HTMLElement>('[part~="cell"]')[
        column
    ] as HTMLElement;

const header = (el: HmiTable, label: string) =>
    parts(el, 'header').find(
        (th) => th.textContent?.trim() === label,
    ) as HTMLElement;

const sortButton = (el: HmiTable, label: string) =>
    header(el, label).querySelector<HTMLButtonElement>('[part~="sort"]');

const slot = (el: HmiTable, name: string) =>
    el.shadowRoot?.querySelector<HTMLSlotElement>(`slot[name="${name}"]`);

type AxNode = {
    role?: { value: string };
    name?: { value: string };
    description?: { value: string };
    ignored?: boolean;
};

/** The roles, names and descriptions Chromium's accessibility tree exposes, in order. */
async function axNodes(roles: string[]): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes
        .filter((n) => !n.ignored && roles.includes(n.role?.value ?? ''))
        .map((n) =>
            [
                n.role?.value,
                `"${n.name?.value ?? ''}"`,
                n.description?.value ? `(${n.description.value})` : '',
            ]
                .filter(Boolean)
                .join(' '),
        );
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-table', () => {
    it('registers', () => {
        expect(customElements.get('hmi-table')).toBeDefined();
    });

    it('renders', async () => {
        const el = await plain();
        const base = el.shadowRoot?.querySelector('[part~="base"]');
        expect(base).not.toBeNull();
        const box = base?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('renders a header per column and a row per row, in order', async () => {
        const el = await plain();
        expect(parts(el, 'header').map((th) => th.textContent?.trim())).toEqual(
            ['Name', 'Commits', 'Status'],
        );
        expect(parts(el, 'row')).toHaveLength(4);
        expect(columnText(el, 0)).toEqual([
            'Ada Lovelace',
            'Alan Turing',
            'Grace Hopper',
            'Linus Torvalds',
        ]);
        expect(columnText(el, 1)).toEqual(['142', '87', '231', '64']);
    });

    it('shows a missing value as nothing and a boolean as its word', async () => {
        const el = await plain(
            [
                { key: 'a', label: 'A' },
                { key: 'b', label: 'B' },
                { key: 'c', label: 'C' },
            ],
            [{ a: null, b: undefined, c: false }],
        );
        expect(columnText(el, 0)).toEqual(['']);
        expect(columnText(el, 1)).toEqual(['']);
        expect(columnText(el, 2)).toEqual(['false']);
    });

    it('paints the last row without a bottom border', async () => {
        const el = await plain();
        // The test page loads no theme, so the token the border reads is set here.
        el.style.setProperty('--outline-variant', 'rgb(1 2 3)');
        expect(getComputedStyle(cell(el, 0, 0)).borderBottomWidth).not.toBe(
            '0px',
        );
        expect(getComputedStyle(cell(el, 3, 0)).borderBottomWidth).toBe('0px');
    });

    it('applies a column style to its header and cells', async () => {
        const el = await plain();
        for (const target of [header(el, 'Commits'), cell(el, 1, 1)]) {
            const style = getComputedStyle(target);
            expect(style.textAlign).toBe('right');
            expect(target.style.width).toBe('120px');
        }
        expect(getComputedStyle(cell(el, 1, 0)).textAlign).toBe('start');
    });

    it('sets a column at the start by default, and at its align', async () => {
        const el = await plain([
            { key: 'name', label: 'Name' },
            { key: 'commits', label: 'Commits', align: 'end' },
            { key: 'status', label: 'Status', align: 'center' },
        ]);
        expect(getComputedStyle(header(el, 'Name')).textAlign).toBe('start');
        expect(getComputedStyle(cell(el, 0, 0)).textAlign).toBe('start');
        expect(getComputedStyle(header(el, 'Commits')).textAlign).toBe('end');
        expect(getComputedStyle(cell(el, 0, 1)).textAlign).toBe('end');
        expect(getComputedStyle(cell(el, 0, 1)).fontVariantNumeric).toBe(
            'tabular-nums',
        );
        expect(getComputedStyle(cell(el, 0, 2)).textAlign).toBe('center');
    });

    it('keeps a column as wide as its longest word in a panel that wraps anywhere', async () => {
        const host = document.createElement('div');
        host.style.cssText = 'width: 200px; overflow-wrap: anywhere';
        document.body.append(host);
        render(
            html`<hmi-table
                .columns=${[
                    { key: 'a', label: 'Station' },
                    { key: 'b', label: 'Message' },
                    { key: 'c', label: 'Severity' },
                ]}
                .rows=${[
                    { a: 'Press', b: 'Hydraulic pressure drop', c: 'critical' },
                ]}
            ></hmi-table>`,
            host,
        );
        const el = host.firstElementChild as HmiTable;
        await el.updateComplete;
        const base = el.shadowRoot?.querySelector(
            '[part~="base"]',
        ) as HTMLElement;
        expect(getComputedStyle(base).overflowWrap).toBe('break-word');
        // The frame scrolls rather than wrap a word letter by letter.
        expect(base.scrollWidth).toBeGreaterThan(base.clientWidth);
        const word = cell(el, 0, 1);
        expect(word.getBoundingClientRect().width).toBeGreaterThan(60);
    });

    it('lets the text of a header be selected', async () => {
        const el = await plain();
        expect(getComputedStyle(header(el, 'Status')).userSelect).not.toBe(
            'none',
        );
    });

    it('reflects variant', async () => {
        const el = await plain();
        expect(el.variant).toBe('framed');
        el.variant = 'plain';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('plain');
        el.setAttribute('variant', 'framed');
        await el.updateComplete;
        expect(el.variant).toBe('framed');
    });

    it('drops the frame and takes the panel colours when plain', async () => {
        const el = await fixture(
            html`<hmi-table
                variant="plain"
                style="--on-panel: rgb(10, 20, 30); --surface-container-high: rgb(200, 0, 0)"
                .columns=${COLUMNS}
                .rows=${ROWS}
            ></hmi-table>`,
        );
        const base = el.shadowRoot?.querySelector(
            '[part~="base"]',
        ) as HTMLElement;
        const style = getComputedStyle(base);
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        expect(style.borderTopWidth).toBe('0px');
        expect(getComputedStyle(cell(el, 0, 1)).color).toBe('rgb(10, 20, 30)');
        expect(getComputedStyle(cell(el, 0, 0)).paddingInlineStart).toBe('0px');
    });

    it('shows the empty slot, falling back to empty-label, when there are no rows', async () => {
        const el = await plain(COLUMNS, []);
        const empty = parts(el, 'empty')[0] as HTMLTableCellElement;
        expect(empty.colSpan).toBe(3);
        expect(empty.textContent?.trim()).toBe('No data');
        expect(parts(el, 'row')).toHaveLength(0);
        el.emptyLabel = 'No people yet';
        await el.updateComplete;
        expect(empty.textContent?.trim()).toBe('No people yet');
        const custom = document.createElement('span');
        custom.slot = 'empty';
        custom.textContent = 'Invite someone';
        el.append(custom);
        expect(slot(el, 'empty')?.assignedElements()).toEqual([custom]);
        el.rows = ROWS;
        await el.updateComplete;
        expect(parts(el, 'empty')).toHaveLength(0);
    });

    describe('names', () => {
        it('names the table with label, and with the host aria-label', async () => {
            const el = await fixture(
                html`<hmi-table label="People" .columns=${COLUMNS} .rows=${ROWS}></hmi-table>`,
            );
            const table = el.shadowRoot?.querySelector('table') as HTMLElement;
            expect(table.getAttribute('aria-label')).toBe('People');
            el.label = undefined;
            el.setAttribute('aria-label', 'Team');
            await el.updateComplete;
            expect(table.getAttribute('aria-label')).toBe('Team');
        });

        it('names the table with the host aria-labelledby', async () => {
            const host = document.createElement('div');
            document.body.append(host);
            render(
                html`<h2 id="people">Team members</h2>
                    <hmi-table aria-labelledby="people" .columns=${COLUMNS} .rows=${ROWS}></hmi-table>`,
                host,
            );
            const el = host.querySelector('hmi-table') as HmiTable;
            await el.updateComplete;
            const table = el.shadowRoot?.querySelector(
                'table',
            ) as HTMLElement & {
                ariaLabelledByElements: Element[] | null;
            };
            expect(table.ariaLabelledByElements).toEqual([
                host.querySelector('h2'),
            ]);
        });

        it('projects caption slot, shown only when filled', async () => {
            const el = await plain();
            const caption = parts(el, 'caption')[0] as HTMLElement;
            expect(caption.hidden).toBe(true);
            const text = document.createElement('span');
            text.slot = 'caption';
            text.textContent = 'Contributors';
            el.append(text);
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await el.updateComplete;
            expect(slot(el, 'caption')?.assignedElements()).toEqual([text]);
            expect(caption.hidden).toBe(false);
            expect(caption.getBoundingClientRect().height).toBeGreaterThan(0);
        });
    });

    describe('row headers', () => {
        it('makes the first column the row header', async () => {
            const el = await plain();
            const first = cell(el, 0, 0);
            expect(first.tagName).toBe('TH');
            expect(first.getAttribute('scope')).toBe('row');
            expect(first.matches('[part~="row-header"]')).toBe(true);
            expect(cell(el, 0, 1).tagName).toBe('TD');
            expect(getComputedStyle(first).fontWeight).toBe(
                getComputedStyle(cell(el, 0, 1)).fontWeight,
            );
        });

        it('moves the row header to a column with rowHeader, or drops it', async () => {
            const el = await plain([
                { key: 'commits', label: 'Commits' },
                { key: 'name', label: 'Name', rowHeader: true },
            ]);
            expect(cell(el, 0, 0).tagName).toBe('TD');
            expect(cell(el, 0, 1).tagName).toBe('TH');
            el.columns = [
                { key: 'name', label: 'Name', rowHeader: false },
                { key: 'commits', label: 'Commits' },
            ];
            await el.updateComplete;
            expect(parts(el, 'row-header')).toHaveLength(0);
        });

        it('leaves a row whose naming value is missing without a row header', async () => {
            const el = await plain(COLUMNS, [
                { name: '', commits: 1 },
                { name: 'Ada', commits: 2 },
            ]);
            expect(cell(el, 0, 0).tagName).toBe('TD');
            expect(cell(el, 1, 0).tagName).toBe('TH');
        });

        it('describes each action button by its row header', async () => {
            const el = await plain(
                [
                    { key: 'name', label: 'Name' },
                    {
                        key: 'id',
                        label: 'Actions',
                        kind: 'actions',
                        actions: [{ label: 'Edit', value: 'edit' }],
                    },
                ],
                ROWS,
            );
            const button = cell(el, 1, 1).querySelector(
                'hmi-button',
            ) as HmiButton;
            await button.updateComplete;
            const inner = button.shadowRoot?.querySelector(
                'button',
            ) as HTMLElement & {
                ariaDescribedByElements: Element[] | null;
            };
            expect(inner.ariaDescribedByElements).toEqual([cell(el, 1, 0)]);
            expect(cell(el, 1, 0).textContent?.trim()).toBe('Alan Turing');
        });

        it('reads row headers and named actions in the accessibility tree', async () => {
            await fixture(
                html`<hmi-table
                    label="People"
                    no-sort
                    .columns=${[
                        { key: 'name', label: 'Name' },
                        {
                            key: 'id',
                            label: 'Actions',
                            kind: 'actions',
                            actions: [{ label: 'Edit', value: 'edit' }],
                        },
                    ]}
                    .rows=${ROWS.slice(0, 2)}
                ></hmi-table>`,
            );
            const nodes = await axNodes(['table', 'rowheader', 'button']);
            expect(nodes.sort()).toEqual(
                [
                    'table "People"',
                    'rowheader "Ada Lovelace"',
                    'button "Edit" (Ada Lovelace)',
                    'rowheader "Alan Turing"',
                    'button "Edit" (Alan Turing)',
                ].sort(),
            );
        });
    });

    describe('scrolling', () => {
        it('makes a frame that scrolls a named tab stop, and not one that fits', async () => {
            const host = document.createElement('div');
            host.style.width = '160px';
            document.body.append(host);
            render(
                html`<hmi-table
                    label="People"
                    no-sort
                    .columns=${COLUMNS}
                    .rows=${WIDE}
                ></hmi-table>`,
                host,
            );
            const el = host.firstElementChild as HmiTable;
            await el.updateComplete;
            // The frame is measured once laid out, after the next frame.
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await el.updateComplete;
            const base = el.shadowRoot?.querySelector(
                '[part~="base"]',
            ) as HTMLElement;
            expect(base.getAttribute('tabindex')).toBe('0');
            expect(base.getAttribute('role')).toBe('region');
            expect(base.getAttribute('aria-label')).toBe('People');
            host.style.width = '900px';
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await el.updateComplete;
            expect(base.hasAttribute('tabindex')).toBe(false);
            expect(base.hasAttribute('role')).toBe(false);
        });
    });

    describe('cells', () => {
        it('formats a cell with a template over the row and {value}', async () => {
            const el = await plain(
                [
                    {
                        key: 'commits',
                        label: 'Commits',
                        format: '{value} commits ({name})',
                    },
                ],
                ROWS,
            );
            expect(columnText(el, 0)[0]).toBe('142 commits (Ada Lovelace)');
        });

        it('keeps text for kind text even when format is set', async () => {
            const el = await plain(
                [
                    {
                        key: 'commits',
                        label: 'C',
                        kind: 'text',
                        format: '{value}!',
                    },
                ],
                ROWS,
            );
            expect(columnText(el, 0)[0]).toBe('142');
        });

        it('lets render win, and accepts a string, a template and a node', async () => {
            const el = await plain(
                [
                    {
                        key: 'name',
                        label: 'A',
                        kind: 'badge',
                        render: (row) => `<${String(row.id)}>`,
                    },
                    {
                        key: 'name',
                        label: 'B',
                        render: (row) => html`<i>${String(row.id)}</i>`,
                    },
                    {
                        key: 'name',
                        label: 'C',
                        render: (row) => {
                            const node = document.createElement('b');
                            node.textContent = String(row.commits);
                            return node;
                        },
                    },
                ],
                ROWS,
            );
            expect(cell(el, 0, 0).textContent?.trim()).toBe('<ada>');
            expect(cell(el, 0, 0).querySelector('hmi-badge')).toBeNull();
            expect(cell(el, 1, 1).querySelector('i')?.textContent).toBe('alan');
            expect(cell(el, 2, 2).querySelector('b')?.textContent).toBe('231');
        });

        it('shows a badge with a fixed variant, a map or a function', async () => {
            const el = await plain(
                [
                    {
                        key: 'status',
                        label: 'Fixed',
                        kind: 'badge',
                        badgeVariant: 'info',
                        badgeDot: true,
                    },
                    {
                        key: 'status',
                        label: 'Map',
                        kind: 'badge',
                        badgeVariant: { active: 'success', pending: 'warning' },
                    },
                    {
                        key: 'status',
                        label: 'Fn',
                        kind: 'badge',
                        badgeVariant: (value, row) =>
                            value === 'idle' && row.id === 'linus'
                                ? 'danger'
                                : 'primary',
                    },
                ],
                ROWS,
            );
            const badge = (row: number, column: number) =>
                cell(el, row, column).querySelector('hmi-badge') as HmiBadge;
            expect(badge(0, 0).variant).toBe('info');
            expect(badge(0, 0).dot).toBe(true);
            expect(badge(0, 0).textContent?.trim()).toBe('active');
            expect([0, 1, 3].map((r) => badge(r, 1).variant)).toEqual([
                'success',
                'warning',
                'default',
            ]);
            expect(badge(0, 1).dot).toBe(false);
            expect([0, 3].map((r) => badge(r, 2).variant)).toEqual([
                'primary',
                'danger',
            ]);
        });

        it('shows a link whose href is a template over the row', async () => {
            const el = await plain(
                [
                    {
                        key: 'name',
                        label: 'Name',
                        kind: 'link',
                        href: '/people/{id}',
                    },
                ],
                ROWS,
            );
            const link = cell(el, 1, 0).querySelector('hmi-link') as HmiLink;
            await link.updateComplete;
            expect(link.textContent?.trim()).toBe('Alan Turing');
            expect(
                link.shadowRoot?.querySelector('a')?.getAttribute('href'),
            ).toBe('/people/alan');
        });

        it('leaves text where a link would run script', async () => {
            const el = await plain(
                [{ key: 'url', label: 'U', kind: 'link', href: '{url}' }],
                [
                    { url: 'javascript:alert(1)' },
                    { url: ' JavaScript:alert(1)' },
                    { url: 'data:text/html,x' },
                    { url: 'https://example.com/a' },
                    { url: 'mailto:ada@example.com' },
                ],
            );
            expect(
                parts(el, 'row').map(
                    (row) => row.querySelector('hmi-link') !== null,
                ),
            ).toEqual([false, false, false, true, true]);
            expect(columnText(el, 0)[0]).toBe('javascript:alert(1)');
        });

        it('shows the text of a link without an href', async () => {
            const el = await plain([{ key: 'name', label: 'N', kind: 'link' }]);
            expect(cell(el, 0, 0).querySelector('hmi-link')).toBeNull();
            expect(columnText(el, 0)[0]).toBe('Ada Lovelace');
        });

        it('renders a small button per action', async () => {
            const el = await plain(
                [
                    {
                        key: 'id',
                        label: 'Actions',
                        kind: 'actions',
                        actions: [
                            { label: 'Edit', value: 'edit' },
                            {
                                label: 'Delete',
                                value: 'delete',
                                variant: 'danger',
                            },
                        ],
                    },
                ],
                ROWS,
            );
            const buttons = cell(el, 0, 0).querySelectorAll('hmi-button');
            expect(
                Array.from(buttons).map((b) => b.textContent?.trim()),
            ).toEqual(['Edit', 'Delete']);
            expect(buttons[0]?.getAttribute('size')).toBe('small');
            expect(buttons[1]?.getAttribute('variant')).toBe('danger');
            expect(buttons[0]?.getAttribute('part')).toBe('action');
        });
    });

    describe('slots', () => {
        it('projects header-<columnKey> slot', async () => {
            const el = await fixture(
                html`<hmi-table .columns=${COLUMNS} .rows=${ROWS}
                    ><b slot="header-name">Who</b></hmi-table
                >`,
            );
            expect(slot(el, 'header-name')?.assignedElements()).toHaveLength(1);
            expect(slot(el, 'header-commits')?.assignedElements()).toHaveLength(
                0,
            );
            expect(slot(el, 'header-commits')?.textContent?.trim()).toBe(
                'Commits',
            );
        });

        it('projects cell-<rowKey>-<columnKey> slot, named by the row-key field', async () => {
            const el = await fixture(
                html`<hmi-table row-key="id" .columns=${COLUMNS} .rows=${ROWS}
                    ><i slot="cell-grace-status">yes</i></hmi-table
                >`,
            );
            expect(
                slot(el, 'cell-grace-status')?.assignedElements(),
            ).toHaveLength(1);
            expect(
                slot(el, 'cell-ada-status')?.assignedElements(),
            ).toHaveLength(0);
            expect(slot(el, 'cell-ada-status')?.textContent?.trim()).toBe(
                'active',
            );
        });

        it('names a row by its position without a row-key', async () => {
            const el = await fixture(
                html`<hmi-table .columns=${COLUMNS} .rows=${ROWS}
                    ><i slot="cell-2-name">x</i></hmi-table
                >`,
            );
            expect(slot(el, 'cell-2-name')?.assignedElements()).toHaveLength(1);
            expect(el.rowKey).toBeUndefined();
        });

        it('names a row with a function, given the row and its position', async () => {
            const el = await fixture(
                html`<hmi-table
                    .rowKey=${(row: TableRow, index: number) =>
                        `${String(row.id)}-${index}`}
                    .columns=${COLUMNS}
                    .rows=${ROWS}
                ></hmi-table>`,
            );
            expect(slot(el, 'cell-alan-1-name')).not.toBeNull();
            expect(slot(el, 'cell-alan-0-name')).toBeNull();
        });

        it('falls back to the position for a row without the field', async () => {
            const el = await fixture(
                html`<hmi-table
                    row-key="id"
                    .columns=${[{ key: 'name', label: 'N' }]}
                    .rows=${[{ name: 'x' }, { id: 'b', name: 'y' }]}
                ></hmi-table>`,
            );
            expect(slot(el, 'cell-0-name')).not.toBeNull();
            expect(slot(el, 'cell-b-name')).not.toBeNull();
        });

        it('keeps a cell slot with its row when sorted', async () => {
            const el = await fixture(
                html`<hmi-table row-key="id" .columns=${COLUMNS} .rows=${ROWS}
                    ><i slot="cell-linus-status">mine</i></hmi-table
                >`,
            );
            const rowOf = () =>
                parts(el, 'row').findIndex((r) =>
                    r.querySelector('slot[name="cell-linus-status"]'),
                );
            expect(rowOf()).toBe(3);
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(rowOf()).toBe(0);
        });
    });

    describe('sorting', () => {
        it('sorts ascending and then flips, and fires hmi-sort', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-sort', listener);
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(columnText(el, 1)).toEqual(['64', '87', '142', '231']);
            expect(el.sortKey).toBe('commits');
            expect(el.sortDir).toBe('asc');
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(columnText(el, 1)).toEqual(['231', '142', '87', '64']);
            expect(el.sortDir).toBe('desc');
            document.removeEventListener('hmi-sort', listener);
            expect(listener).toHaveBeenCalledTimes(2);
        });

        it('puts back the order of rows on a third click, and reports a null key', async () => {
            const el = await plain();
            const listener = vi.fn();
            el.addEventListener('hmi-sort', listener);
            for (let i = 0; i < 3; i++) sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(el.sortKey).toBeNull();
            expect(el.sortDir).toBe('asc');
            expect(columnText(el, 1)).toEqual(['142', '87', '231', '64']);
            expect(header(el, 'Commits').hasAttribute('aria-sort')).toBe(false);
            const event = listener.mock
                .calls[2]?.[0] as CustomEvent<TableSortDetail>;
            expect(event.detail).toEqual({ key: null, dir: 'asc' });
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(el.sortKey).toBe('commits');
        });

        it('keeps the descending sort when a listener cancels the third click', async () => {
            const el = await plain();
            sortButton(el, 'Commits')?.click();
            sortButton(el, 'Commits')?.click();
            el.addEventListener('hmi-sort', (e) => e.preventDefault());
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(el.sortKey).toBe('commits');
            expect(el.sortDir).toBe('desc');
        });

        it('dispatches hmi-sort with detail', async () => {
            const el = await plain();
            const listener = vi.fn();
            document.addEventListener('hmi-sort', listener, { once: true });
            sortButton(el, 'Name')?.click();
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<TableSortDetail>;
            expect(event.detail).toEqual({ key: 'name', dir: 'asc' });
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(true);
            expect(el.sortKey).toBe('name');
        });

        it('keeps the old sort when a listener cancels hmi-sort', async () => {
            const el = await plain();
            const before = columnText(el, 1);
            el.addEventListener('hmi-sort', (e) => e.preventDefault());
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(el.sortKey).toBeNull();
            expect(el.sortDir).toBe('asc');
            expect(columnText(el, 1)).toEqual(before);
        });

        it('starts a new column ascending', async () => {
            const el = await plain();
            sortButton(el, 'Commits')?.click();
            sortButton(el, 'Commits')?.click();
            sortButton(el, 'Name')?.click();
            await el.updateComplete;
            expect(el.sortKey).toBe('name');
            expect(el.sortDir).toBe('asc');
            expect(columnText(el, 0)[0]).toBe('Ada Lovelace');
        });

        it('sorts numbers as numbers, text with locale order, and missing values last', async () => {
            const el = await plain(
                [
                    { key: 'n', label: 'N' },
                    { key: 's', label: 'S' },
                ],
                [
                    { n: 10, s: 'b' },
                    { n: 9, s: null },
                    { n: 100, s: 'a' },
                ],
            );
            sortButton(el, 'N')?.click();
            await el.updateComplete;
            expect(columnText(el, 0)).toEqual(['9', '10', '100']);
            sortButton(el, 'S')?.click();
            await el.updateComplete;
            expect(columnText(el, 1)).toEqual(['a', 'b', '']);
            sortButton(el, 'S')?.click();
            await el.updateComplete;
            expect(columnText(el, 1)).toEqual(['b', 'a', '']);
        });

        it('reads digits in text as numbers, and sorts dates by time', async () => {
            const el = await plain(
                [
                    { key: 'item', label: 'Item' },
                    { key: 'code', label: 'Code' },
                    { key: 'when', label: 'When' },
                ],
                [
                    { item: 'Item 10', code: '10', when: new Date(2026, 2, 1) },
                    { item: 'Item 2', code: '9', when: new Date(2026, 11, 24) },
                    {
                        item: 'Item 1',
                        code: '100',
                        when: new Date(2026, 0, 15),
                    },
                ],
            );
            sortButton(el, 'Item')?.click();
            await el.updateComplete;
            expect(columnText(el, 0)).toEqual(['Item 1', 'Item 2', 'Item 10']);
            sortButton(el, 'Code')?.click();
            await el.updateComplete;
            expect(columnText(el, 1)).toEqual(['9', '10', '100']);
            sortButton(el, 'When')?.click();
            await el.updateComplete;
            expect(columnText(el, 0)).toEqual(['Item 1', 'Item 10', 'Item 2']);
        });

        it('shows a date in the page language, in a cell and a template', async () => {
            const date = new Date(2026, 0, 15);
            const host = document.createElement('div');
            host.lang = 'it';
            document.body.append(host);
            render(
                html`<hmi-table
                    .columns=${[
                        { key: 'when', label: 'When' },
                        { key: 'when', label: 'Due', format: 'due {value}' },
                    ]}
                    .rows=${[{ when: date }]}
                ></hmi-table>`,
                host,
            );
            const el = host.firstElementChild as HmiTable;
            await el.updateComplete;
            const shown = date.toLocaleDateString('it');
            expect(columnText(el, 0)).toEqual([shown]);
            expect(columnText(el, 1)).toEqual([`due ${shown}`]);
        });

        it('shows an arrow up when ascending, down when descending, and a two-way arrow when sortable', async () => {
            const el = await plain();
            const path = (label: string) =>
                header(el, label)
                    .querySelector('[part~="sort-icon"] path')
                    ?.getAttribute('d');
            const twoWay = path('Name');
            sortButton(el, 'Name')?.click();
            await el.updateComplete;
            const up = path('Name');
            expect(up).not.toBe(twoWay);
            expect(path('Commits')).toBe(twoWay);
            const icon = header(el, 'Name').querySelector(
                '[part~="sort-icon"]',
            ) as HTMLElement;
            expect(getComputedStyle(icon).transform).toBe('none');
            sortButton(el, 'Name')?.click();
            await el.updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 400));
            expect(getComputedStyle(icon).transform).not.toBe('none');
        });

        it('takes a click anywhere in the header cell', async () => {
            const el = await plain();
            const th = header(el, 'Commits');
            const box = th.getBoundingClientRect();
            const hit = el.shadowRoot?.elementFromPoint(
                box.left + 2,
                box.bottom - 2,
            );
            expect(hit).toBe(sortButton(el, 'Commits'));
        });

        it('stops its transitions under reduced motion', async () => {
            const el = await plain();
            // The test page loads no theme, so the timing the transitions read is set here.
            el.style.setProperty('--duration-short-3', '150ms');
            el.style.setProperty('--easing-standard', 'ease');
            el.style.setProperty('--easing-spring', 'ease');
            const session = cdp();
            await session.send('Emulation.setEmulatedMedia', {
                features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            });
            try {
                const durations = (n: Element) =>
                    getComputedStyle(n)
                        .transitionDuration.split(',')
                        .map((d) => d.trim());
                for (const node of [
                    sortButton(el, 'Name') as Element,
                    header(el, 'Name').querySelector(
                        '[part~="sort-icon"]',
                    ) as Element,
                    parts(el, 'row')[0] as Element,
                ]) {
                    expect(durations(node).every((d) => d === '0s')).toBe(true);
                }
            } finally {
                await session.send('Emulation.setEmulatedMedia', {
                    features: [],
                });
            }
        });

        it('shows the sorted rows without reordering rows', async () => {
            const el = await plain();
            const before = [...el.rows];
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(el.rows).toEqual(before);
            expect(el.rows[0]).toBe(before[0]);
        });

        it('hands the original row object to a cell, sorted or not', async () => {
            const seen: TableRow[] = [];
            const el = await plain(
                [
                    {
                        key: 'name',
                        label: 'Name',
                        render: (row) => {
                            seen.push(row);
                            return String(row.name);
                        },
                    },
                    { key: 'commits', label: 'Commits' },
                ],
                ROWS,
            );
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(seen.every((row) => ROWS.includes(row))).toBe(true);
        });

        it('marks the sorted header and no other', async () => {
            const el = await plain();
            expect(header(el, 'Commits').getAttribute('data-sort')).toBe(
                'idle',
            );
            expect(header(el, 'Commits').hasAttribute('aria-sort')).toBe(false);
            expect(header(el, 'Status').hasAttribute('data-sort')).toBe(false);
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(header(el, 'Commits').getAttribute('data-sort')).toBe('asc');
            expect(header(el, 'Commits').getAttribute('aria-sort')).toBe(
                'ascending',
            );
            expect(header(el, 'Name').getAttribute('data-sort')).toBe('idle');
            expect(header(el, 'Name').hasAttribute('aria-sort')).toBe(false);
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            expect(header(el, 'Commits').getAttribute('aria-sort')).toBe(
                'descending',
            );
            expect(header(el, 'Commits').getAttribute('data-sort')).toBe(
                'desc',
            );
        });

        it('gives no sort button to a column with sortable: false', async () => {
            const el = await plain();
            expect(sortButton(el, 'Status')).toBeNull();
            expect(parts(el, 'sort')).toHaveLength(2);
        });

        it('sorts from the keyboard', async () => {
            const el = await plain();
            sortButton(el, 'Commits')?.focus();
            await userEvent.keyboard('{Enter}');
            await el.updateComplete;
            expect(el.sortKey).toBe('commits');
            expect(columnText(el, 1)[0]).toBe('64');
        });

        it('starts sorted from sort-key and sort-dir, without an event', async () => {
            const listener = vi.fn();
            document.addEventListener('hmi-sort', listener);
            const el = await fixture(
                html`<hmi-table
                    sort-key="commits"
                    sort-dir="desc"
                    .columns=${COLUMNS}
                    .rows=${ROWS}
                ></hmi-table>`,
            );
            document.removeEventListener('hmi-sort', listener);
            expect(el.sortKey).toBe('commits');
            expect(el.sortDir).toBe('desc');
            expect(columnText(el, 1)).toEqual(['231', '142', '87', '64']);
            expect(listener).not.toHaveBeenCalled();
        });

        it('follows the sort-key and sort-dir attributes, and clears when sort-key is removed', async () => {
            const el = await plain();
            el.setAttribute('sort-key', 'name');
            el.setAttribute('sort-dir', 'desc');
            await el.updateComplete;
            expect(el.sortKey).toBe('name');
            expect(columnText(el, 0)[0]).toBe('Linus Torvalds');
            sortButton(el, 'Name')?.click();
            await el.updateComplete;
            expect(el.sortDir).toBe('asc');
            el.removeAttribute('sort-key');
            await el.updateComplete;
            expect(el.sortKey).toBeNull();
            expect(columnText(el, 0)[0]).toBe('Ada Lovelace');
            expect(columnText(el, 1)).toEqual(['142', '87', '231', '64']);
        });

        it('boolean attribute presence', async () => {
            const el = await fixture(
                html`<hmi-table no-sort .columns=${COLUMNS} .rows=${ROWS}></hmi-table>`,
            );
            expect(el.noSort).toBe(true);
            expect(parts(el, 'sort')).toHaveLength(0);
            expect(header(el, 'Commits').hasAttribute('data-sort')).toBe(false);
            el.removeAttribute('no-sort');
            await el.updateComplete;
            expect(el.noSort).toBe(false);
            expect(parts(el, 'sort')).toHaveLength(2);
        });

        it('still shows a sort set from code under no-sort', async () => {
            const el = await fixture(
                html`<hmi-table
                    no-sort
                    sort-key="commits"
                    .columns=${COLUMNS}
                    .rows=${ROWS}
                ></hmi-table>`,
            );
            expect(columnText(el, 1)).toEqual(['64', '87', '142', '231']);
            expect(header(el, 'Commits').getAttribute('aria-sort')).toBe(
                'ascending',
            );
        });
    });

    describe('actions', () => {
        it('dispatches hmi-action with detail', async () => {
            const el = await plain(
                [
                    {
                        key: 'id',
                        label: 'Actions',
                        kind: 'actions',
                        actions: [
                            { label: 'Edit', value: 'edit' },
                            { label: 'Delete', value: 'delete' },
                        ],
                    },
                ],
                ROWS,
            );
            const listener = vi.fn();
            document.addEventListener('hmi-action', listener, { once: true });
            (
                cell(el, 2, 0).querySelectorAll('hmi-button')[1] as HmiButton
            ).click();
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<TableActionDetail>;
            expect(event.detail.value).toBe('delete');
            expect(event.detail.row).toBe(ROWS[2]);
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
        });

        it('names the row that was sorted into place', async () => {
            const el = await plain(
                [
                    { key: 'commits', label: 'Commits' },
                    {
                        key: 'id',
                        label: 'Actions',
                        kind: 'actions',
                        actions: [{ label: 'Open', value: 'open' }],
                    },
                ],
                ROWS,
            );
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            const rows: TableRow[] = [];
            el.addEventListener('hmi-action', (event) =>
                rows.push((event as CustomEvent<TableActionDetail>).detail.row),
            );
            (cell(el, 0, 1).querySelector('hmi-button') as HmiButton).click();
            expect(rows[0]?.id).toBe('linus');
        });
    });

    describe('selection', () => {
        const selectable = (selected: string[] = []) =>
            fixture(html`<hmi-table
                selectable
                row-key="id"
                .columns=${COLUMNS}
                .rows=${ROWS}
                .selected=${selected}
                ><button slot="bulk-actions">Delete</button></hmi-table
            >`);

        const boxes = (el: HmiTable) =>
            parts(el, 'select-box') as unknown as HmiCheckbox[];

        /** The box of the header, then of each row, as the user sees them. */
        const ticks = (el: HmiTable) =>
            boxes(el).map((box) =>
                box.indeterminate ? '-' : box.checked ? 'x' : ' ',
            );

        /** Clicks a box where a user would: on its label, the box itself. */
        const click = async (
            el: HmiTable,
            index: number,
            options: { shift?: boolean } = {},
        ) => {
            const box = boxes(el)[index]?.shadowRoot?.querySelector(
                '[part~="box"]',
            ) as HTMLElement;
            if (options.shift) await userEvent.keyboard('{Shift>}');
            await userEvent.click(box);
            if (options.shift) await userEvent.keyboard('{/Shift}');
            await el.updateComplete;
        };

        it('adds no checkbox column unless selectable', async () => {
            const el = await plain();
            expect(parts(el, 'select')).toHaveLength(0);
            expect(parts(el, 'bulk')).toHaveLength(0);
        });

        it('reflects selectable', async () => {
            const el = await selectable();
            expect(el.hasAttribute('selectable')).toBe(true);
            el.selectable = false;
            await el.updateComplete;
            expect(el.hasAttribute('selectable')).toBe(false);
            expect(parts(el, 'select')).toHaveLength(0);
        });

        it('puts a box first in the header and in each row, before the cells', async () => {
            const el = await selectable();
            const headerRow = el.shadowRoot?.querySelector('thead tr');
            expect(headerRow?.firstElementChild?.getAttribute('part')).toBe(
                'header select',
            );
            expect(boxes(el)).toHaveLength(5);
            for (const row of parts(el, 'row')) {
                expect(row.firstElementChild?.getAttribute('part')).toBe(
                    'select',
                );
            }
            expect(columnText(el, 0)).toEqual([
                'Ada Lovelace',
                'Alan Turing',
                'Grace Hopper',
                'Linus Torvalds',
            ]);
        });

        it('names each box after its row, and the header box after all rows', async () => {
            const el = await selectable();
            expect(
                boxes(el).map((box) => box.getAttribute('aria-label')),
            ).toEqual([
                'Select all rows',
                'Select Ada Lovelace',
                'Select Alan Turing',
                'Select Grace Hopper',
                'Select Linus Torvalds',
            ]);
            el.selectAllLabel = 'Alle auswählen';
            el.selectRowLabel = '{row} auswählen';
            await el.updateComplete;
            expect(boxes(el)[1]?.getAttribute('aria-label')).toBe(
                'Ada Lovelace auswählen',
            );
            expect(boxes(el)[0]?.getAttribute('aria-label')).toBe(
                'Alle auswählen',
            );
        });

        it('names a box by its position when its row has no header', async () => {
            const el = await fixture(html`<hmi-table
                selectable
                .columns=${[{ key: 'name', label: 'Name', rowHeader: false }]}
                .rows=${ROWS.slice(0, 2)}
            ></hmi-table>`);
            expect(boxes(el)[2]?.getAttribute('aria-label')).toBe('Select 2');
        });

        it('shows selected from code without an event', async () => {
            const listener = vi.fn();
            document.addEventListener('hmi-selection-change', listener);
            const el = await selectable(['alan']);
            expect(ticks(el)).toEqual(['-', ' ', 'x', ' ', ' ']);
            el.selected = ['ada', 'alan', 'grace', 'linus'];
            await el.updateComplete;
            expect(ticks(el)).toEqual(['x', 'x', 'x', 'x', 'x']);
            expect(listener).not.toHaveBeenCalled();
            document.removeEventListener('hmi-selection-change', listener);
        });

        it('selects one row, marks it, and fires hmi-selection-change', async () => {
            const el = await selectable();
            const listener = vi.fn();
            el.addEventListener('hmi-selection-change', listener);
            await click(el, 2);
            expect(el.selected).toEqual(['alan']);
            expect(ticks(el)).toEqual(['-', ' ', 'x', ' ', ' ']);
            expect(
                parts(el, 'row').map((row) =>
                    row.hasAttribute('data-selected'),
                ),
            ).toEqual([false, true, false, false]);
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<TableSelectionChangeDetail>;
            expect(event.detail).toEqual({ selected: ['alan'] });
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(true);
            await click(el, 2);
            expect(el.selected).toEqual([]);
            expect(ticks(el)).toEqual([' ', ' ', ' ', ' ', ' ']);
        });

        it("lets no box's own hmi-change out of the table", async () => {
            const el = await selectable();
            const listener = vi.fn();
            document.addEventListener('hmi-change', listener);
            await click(el, 1);
            await click(el, 0);
            expect(listener).not.toHaveBeenCalled();
            document.removeEventListener('hmi-change', listener);
        });

        it('selects every row from the header, shows a dash for some, and clears all', async () => {
            const el = await selectable();
            await click(el, 0);
            expect(el.selected).toEqual(['ada', 'alan', 'grace', 'linus']);
            expect(ticks(el)).toEqual(['x', 'x', 'x', 'x', 'x']);
            await click(el, 3);
            expect(ticks(el)).toEqual(['-', 'x', 'x', ' ', 'x']);
            // A box showing a dash selects every row.
            await click(el, 0);
            expect(ticks(el)).toEqual(['x', 'x', 'x', 'x', 'x']);
            await click(el, 0);
            expect(el.selected).toEqual([]);
            expect(ticks(el)).toEqual([' ', ' ', ' ', ' ', ' ']);
        });

        it('selects a range with Shift and a click, in the order shown', async () => {
            const el = await selectable();
            // Sorted by commits ascending: Linus, Alan, Ada, Grace.
            sortButton(el, 'Commits')?.click();
            await el.updateComplete;
            await click(el, 1);
            await click(el, 3, { shift: true });
            expect([...el.selected].sort()).toEqual(['ada', 'alan', 'linus']);
            expect(ticks(el)).toEqual(['-', 'x', 'x', 'x', ' ']);
            // Shift on a selected row clears from the last pick to it.
            await click(el, 2, { shift: true });
            expect(el.selected).toEqual(['linus']);
        });

        it('selects a range with Shift and Space', async () => {
            const el = await selectable();
            await click(el, 1);
            boxes(el)[3]?.focus();
            await userEvent.keyboard('{Shift>} {/Shift}');
            await el.updateComplete;
            expect(el.selected).toEqual(['ada', 'alan', 'grace']);
        });

        it('keeps the old selection when a listener cancels', async () => {
            const el = await selectable(['ada']);
            el.addEventListener('hmi-selection-change', (e) =>
                e.preventDefault(),
            );
            await click(el, 2);
            expect(el.selected).toEqual(['ada']);
            expect(ticks(el)).toEqual(['-', 'x', ' ', ' ', ' ']);
            await click(el, 0);
            expect(el.selected).toEqual(['ada']);
            expect(ticks(el)).toEqual(['-', 'x', ' ', ' ', ' ']);
        });

        it('keeps a selection a listener sets itself', async () => {
            const el = await selectable();
            el.addEventListener('hmi-selection-change', () => {
                el.selected = ['grace'];
            });
            await click(el, 1);
            expect(el.selected).toEqual(['grace']);
            expect(ticks(el)).toEqual(['-', ' ', ' ', 'x', ' ']);
        });

        it('keeps keys with no row, without counting them', async () => {
            const el = await selectable(['gone', 'ada']);
            expect(parts(el, 'bulk-count')[0]?.textContent?.trim()).toBe(
                '1 of 4 selected',
            );
            await click(el, 0);
            expect(el.selected).toEqual([
                'gone',
                'ada',
                'alan',
                'grace',
                'linus',
            ]);
            await click(el, 0);
            expect(el.selected).toEqual(['gone']);
        });

        it('names rows by position without a row-key', async () => {
            const el = await fixture(html`<hmi-table
                selectable
                .columns=${COLUMNS}
                .rows=${ROWS}
            ></hmi-table>`);
            await click(el, 3);
            expect(el.selected).toEqual(['2']);
        });

        it('shows the bar with the count and the buttons only while a row is selected', async () => {
            const el = await selectable();
            const bar = parts(el, 'bulk')[0] as HTMLElement;
            expect(bar.hidden).toBe(true);
            expect(bar.checkVisibility()).toBe(false);
            await click(el, 1);
            await click(el, 3);
            expect(bar.checkVisibility()).toBe(true);
            expect(parts(el, 'bulk-count')[0]?.textContent?.trim()).toBe(
                '2 of 4 selected',
            );
            const button = el.querySelector('button');
            expect(button?.assignedSlot?.name).toBe('bulk-actions');
            expect(button?.checkVisibility()).toBe(true);
            el.selectionLabel = '{count}/{total}';
            await el.updateComplete;
            expect(parts(el, 'bulk-count')[0]?.textContent?.trim()).toBe('2/4');
        });

        it('announces the count in a status, as it changes', async () => {
            const el = await selectable();
            const status = el.shadowRoot?.querySelector('[role="status"]');
            expect(status?.textContent?.trim()).toBe('0 of 4 selected');
            await click(el, 1);
            expect(status?.textContent?.trim()).toBe('1 of 4 selected');
            expect(
                parts(el, 'bulk-count')[0]?.getAttribute('aria-hidden'),
            ).toBe('true');
            expect(await axNodes(['status'])).toEqual(['status ""']);
        });

        it('reaches the bar buttons and the boxes from the keyboard', async () => {
            const el = await selectable(['ada']);
            const button = el.querySelector('button') as HTMLButtonElement;
            button.focus();
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(boxes(el)[0]);
            await userEvent.tab();
            // The sort button of the first column comes next.
            await userEvent.tab();
            await userEvent.tab();
            expect(el.shadowRoot?.activeElement).toBe(boxes(el)[1]);
        });

        it('disables the header box and spans the checkbox column when there are no rows', async () => {
            const el = await fixture(html`<hmi-table
                selectable
                .columns=${COLUMNS}
                .rows=${[]}
            ></hmi-table>`);
            expect(boxes(el)[0]?.disabled).toBe(true);
            expect(parts(el, 'empty')[0]?.getAttribute('colspan')).toBe('4');
        });

        it('reads the boxes in the accessibility tree', async () => {
            await selectable(['alan']);
            // The tree lists the header's box last, so compare them sorted.
            expect((await axNodes(['checkbox'])).sort()).toEqual([
                'checkbox "Select Ada Lovelace"',
                'checkbox "Select Alan Turing"',
                'checkbox "Select Grace Hopper"',
                'checkbox "Select Linus Torvalds"',
                'checkbox "Select all rows"',
            ]);
        });
    });

    describe('editing', () => {
        // Wider than a phone, where the editor is a card; the sheet's own
        // tests narrow it.
        beforeAll(() => page.viewport(1000, 800));
        afterAll(() => page.viewport(414, 896));

        const RECIPES: TableRow[] = [
            { id: 'a', recipe: 'Base A', temp: 72, note: 'ok' },
            { id: 'b', recipe: 'Base B', temp: 78, note: 'hot' },
            { id: 'g', recipe: 'Glaze', temp: 65, note: '' },
        ];
        const EDIT_COLUMNS: TableColumn[] = [
            { key: 'recipe', label: 'Recipe' },
            { key: 'temp', label: 'Temp', editable: true, min: 1, max: 99 },
            { key: 'note', label: 'Note', editable: true, sortable: false },
        ];

        const grid = (
            columns: TableColumn[] = EDIT_COLUMNS,
            rows: TableRow[] = RECIPES,
        ) =>
            fixture(html`<div>
                <button id="before">Before</button
                ><hmi-table
                    editable
                    row-key="id"
                    label="Recipes"
                    .columns=${columns}
                    .rows=${rows}
                ></hmi-table
                ><button id="after">After</button>
            </div>`).then((host) => {
                const el = host.querySelector('hmi-table') as HmiTable;
                return el.updateComplete.then(() => el);
            });

        const focused = (el: HmiTable) => {
            const active = el.shadowRoot?.activeElement as HTMLElement | null;
            return active?.textContent?.trim() ?? null;
        };

        const editor = (el: HmiTable) =>
            el.shadowRoot?.querySelector<HTMLInputElement>(
                '[part~="editor"]',
            ) ?? null;

        /** Tabs into the grid from the button before it. */
        const enter = async (el: HmiTable) => {
            (document.getElementById('before') as HTMLElement).focus();
            await userEvent.tab();
            await el.updateComplete;
        };

        const press = async (el: HmiTable, keys: string) => {
            await userEvent.keyboard(keys);
            await el.updateComplete;
            await el.updateComplete;
        };

        /** Moves to the temperature of a row, from the grid's first cell. */
        const toTemp = async (el: HmiTable, row: number) => {
            await enter(el);
            await press(el, `${'{ArrowDown}'.repeat(row + 1)}{ArrowRight}`);
        };

        it('is no grid, and adds no tab stops, unless editable', async () => {
            const el = await plain();
            const table = el.shadowRoot?.querySelector('table');
            expect(table?.getAttribute('role')).toBeNull();
            expect(el.shadowRoot?.querySelectorAll('[tabindex]')).toHaveLength(
                0,
            );
        });

        it('reflects editable, and drops the tab stops when turned off', async () => {
            const el = await grid();
            expect(el.hasAttribute('editable')).toBe(true);
            expect(
                el.shadowRoot?.querySelector('table')?.getAttribute('role'),
            ).toBe('grid');
            el.editable = false;
            await el.updateComplete;
            expect(
                el.shadowRoot?.querySelector('table')?.getAttribute('role'),
            ).toBeNull();
            expect(el.shadowRoot?.querySelectorAll('[tabindex]')).toHaveLength(
                0,
            );
        });

        it('has one Tab stop, the first header, and Tab leaves it', async () => {
            const el = await grid();
            await enter(el);
            expect(focused(el)).toBe('Recipe');
            await userEvent.tab();
            expect(document.activeElement?.id).toBe('after');
            await userEvent.tab({ shift: true });
            expect(focused(el)).toBe('Recipe');
        });

        it('moves with the arrow keys, Home, End and Ctrl', async () => {
            const el = await grid();
            await enter(el);
            await press(el, '{ArrowDown}');
            expect(focused(el)).toBe('Base A');
            await press(el, '{ArrowRight}');
            expect(focused(el)).toBe('72');
            await press(el, '{ArrowDown}{ArrowDown}{ArrowDown}');
            expect(focused(el)).toBe('65');
            await press(el, '{End}');
            expect(focused(el)).toBe('');
            await press(el, '{Home}');
            expect(focused(el)).toBe('Glaze');
            await press(el, '{ArrowLeft}');
            expect(focused(el)).toBe('Glaze');
            await press(el, '{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}');
            expect(focused(el)).toBe('Recipe');
            await press(el, '{Control>}{End}{/Control}');
            expect(focused(el)).toBe('');
            await press(el, '{ArrowLeft}');
            expect(focused(el)).toBe('65');
            await press(el, '{Control>}{Home}{/Control}');
            expect(focused(el)).toBe('Recipe');
        });

        it('swaps Left and Right in right-to-left text', async () => {
            const el = await grid();
            el.dir = 'rtl';
            await enter(el);
            await press(el, '{ArrowDown}{ArrowLeft}');
            expect(focused(el)).toBe('72');
            await press(el, '{ArrowRight}');
            expect(focused(el)).toBe('Base A');
        });

        it('comes back to the cell it left, and to one clicked', async () => {
            const el = await grid();
            await toTemp(el, 1);
            expect(focused(el)).toBe('78');
            await userEvent.tab();
            await userEvent.tab({ shift: true });
            expect(focused(el)).toBe('78');
            await userEvent.click(cell(el, 2, 0));
            await el.updateComplete;
            expect(focused(el)).toBe('Glaze');
            expect(
                el.shadowRoot?.querySelectorAll('[tabindex="0"]'),
            ).toHaveLength(1);
        });

        it('marks the cells that cannot be edited as read-only', async () => {
            const el = await grid();
            expect(cell(el, 0, 0).getAttribute('aria-readonly')).toBe('true');
            expect(cell(el, 0, 1).hasAttribute('aria-readonly')).toBe(false);
        });

        it('edits on Enter with the value selected, saves on Enter, and fires hmi-cell-change', async () => {
            const original = RECIPES.map((row) => ({ ...row }));
            const el = await grid();
            const before = el.rows;
            const listener = vi.fn();
            el.addEventListener('hmi-cell-change', listener);
            await toTemp(el, 1);
            await press(el, '{Enter}');
            const input = editor(el) as HTMLInputElement;
            expect(el.shadowRoot?.activeElement).toBe(input);
            expect(input.type).toBe('number');
            expect(input.value).toBe('78');
            expect(input.getAttribute('aria-label')).toBe('Temp');
            await press(el, '80{Enter}');
            expect(editor(el)).toBeNull();
            expect(focused(el)).toBe('80');
            expect(listener).toHaveBeenCalledOnce();
            const event = listener.mock
                .calls[0]?.[0] as CustomEvent<TableCellChangeDetail>;
            expect(event.detail).toEqual({
                key: 'temp',
                rowKey: 'b',
                value: 80,
                previous: 78,
                row: { id: 'b', recipe: 'Base B', temp: 80, note: 'hot' },
            });
            expect(event.bubbles).toBe(true);
            expect(event.composed).toBe(true);
            expect(event.cancelable).toBe(true);
            // A copy of rows, with a copy of the row; the page's own untouched.
            expect(el.rows).not.toBe(before);
            expect(el.rows[1]).toBe(event.detail.row);
            expect(el.rows[0]).toBe(before[0]);
            expect(RECIPES).toEqual(original);
        });

        it('starts an edit with a typed character, on F2 and on a double click', async () => {
            const el = await grid();
            await toTemp(el, 0);
            await press(el, '5');
            expect(editor(el)?.value).toBe('5');
            await press(el, '1{Enter}');
            expect(el.rows[0]?.temp).toBe(51);
            await press(el, '{ArrowRight}{F2}');
            expect(editor(el)?.value).toBe('ok');
            await press(el, '{Escape}');
            await userEvent.dblClick(cell(el, 2, 2));
            await el.updateComplete;
            expect(editor(el)?.value).toBe('');
            expect(el.shadowRoot?.activeElement).toBe(editor(el));
        });

        it('frames the cell a pointer focused, with a tint and a pencil tab where it can be edited', async () => {
            const el = await grid();
            el.style.setProperty('--focus-ring', 'rgb(1 2 3)');
            el.style.setProperty('--outline', 'rgb(4 5 6)');
            const shown = (target: HTMLElement) => {
                const { outlineStyle, outlineColor } = getComputedStyle(target);
                const pencil = getComputedStyle(target, '::before');
                return {
                    frame: outlineStyle === 'none' ? null : outlineColor,
                    pencil:
                        pencil.content === 'none'
                            ? null
                            : pencil.opacity === '1'
                              ? 'tab'
                              : 'faint',
                };
            };
            const note = cell(el, 2, 2);
            const width = note.getBoundingClientRect().width;
            expect(shown(note)).toEqual({ frame: null, pencil: 'faint' });
            await userEvent.click(note);
            expect(note.matches(':focus-visible')).toBe(false);
            expect(shown(note)).toEqual({
                frame: 'rgb(1, 2, 3)',
                pencil: 'tab',
            });
            expect(note.getBoundingClientRect().width).toBe(width);
            // A cell that can't be edited: a grey frame, and no tab.
            const recipe = cell(el, 0, 0);
            await userEvent.click(recipe);
            expect(shown(recipe)).toEqual({
                frame: 'rgb(4, 5, 6)',
                pencil: null,
            });
            // The cell keeps its own while its editor is open.
            await userEvent.dblClick(note);
            await el.updateComplete;
            expect(editor(el)).not.toBeNull();
            expect(shown(note)).toEqual({
                frame: 'rgb(1, 2, 3)',
                pencil: 'tab',
            });
        });

        it('starts an edit with a touch on the cell that has focus', async () => {
            const el = await grid();
            const tap = async (target: HTMLElement, pointerType: string) => {
                target.dispatchEvent(
                    new PointerEvent('pointerdown', {
                        pointerType,
                        bubbles: true,
                        composed: true,
                    }),
                );
                target.focus();
                target.click();
                await el.updateComplete;
            };
            const target = cell(el, 2, 2);
            await tap(target, 'touch');
            expect(editor(el)).toBeNull();
            expect(el.shadowRoot?.activeElement).toBe(target);
            await tap(target, 'mouse');
            expect(editor(el)).toBeNull();
            await tap(target, 'touch');
            expect(editor(el)).not.toBeNull();
            expect(el.shadowRoot?.activeElement).toBe(editor(el));
        });

        it('cancels on Escape without an event, and keeps Escape inside', async () => {
            const el = await grid();
            const listener = vi.fn();
            el.addEventListener('hmi-cell-change', listener);
            const outside = vi.fn();
            document.addEventListener('keydown', outside);
            await toTemp(el, 0);
            await press(el, '{Enter}9{Escape}');
            expect(editor(el)).toBeNull();
            expect(focused(el)).toBe('72');
            expect(el.rows).toBe(RECIPES);
            expect(listener).not.toHaveBeenCalled();
            expect(
                outside.mock.calls.some(
                    ([e]) => (e as KeyboardEvent).key === 'Escape',
                ),
            ).toBe(false);
            document.removeEventListener('keydown', outside);
        });

        it('saves on Tab and moves to the next cell, or back with Shift', async () => {
            const el = await grid();
            await toTemp(el, 0);
            await press(el, '{Enter}60{Tab}');
            expect(el.rows[0]?.temp).toBe(60);
            expect(focused(el)).toBe('ok');
            await press(el, '{Enter}fine{Shift>}{Tab}{/Shift}');
            expect(el.rows[0]?.note).toBe('fine');
            expect(focused(el)).toBe('60');
        });

        it('saves when the editor loses focus', async () => {
            const el = await grid();
            await toTemp(el, 0);
            await press(el, '{Enter}61');
            (document.getElementById('after') as HTMLElement).focus();
            await el.updateComplete;
            expect(editor(el)).toBeNull();
            expect(el.rows[0]?.temp).toBe(61);
        });

        it('refuses a value outside min and max, keeps the editor open with the message, and fires nothing', async () => {
            const el = await grid();
            const listener = vi.fn();
            el.addEventListener('hmi-cell-change', listener);
            await toTemp(el, 0);
            await press(el, '{Enter}0{Enter}');
            const input = editor(el) as HTMLInputElement;
            expect(input).not.toBeNull();
            expect(el.shadowRoot?.activeElement).toBe(input);
            expect(input.value).toBe('0');
            expect(input.getAttribute('aria-invalid')).toBe('true');
            const error = parts(el, 'edit-error')[0];
            expect(error?.getAttribute('role')).toBe('alert');
            expect(error?.textContent?.trim()).toBe(input.validationMessage);
            expect(input.getAttribute('aria-describedby')).toBe(error?.id);
            expect(listener).not.toHaveBeenCalled();
            expect(el.rows[0]?.temp).toBe(72);
            // Tab and leaving it refuse it too.
            await press(el, '{Tab}');
            expect(editor(el)).not.toBeNull();
            (document.getElementById('after') as HTMLElement).focus();
            await el.updateComplete;
            expect(editor(el)).not.toBeNull();
            // Typing clears the message; a good value saves.
            editor(el)?.focus();
            await press(el, '{Control>}a{/Control}5');
            expect(parts(el, 'edit-error')).toHaveLength(0);
            await press(el, '{Enter}');
            expect(el.rows[0]?.temp).toBe(5);
            expect(listener).toHaveBeenCalledOnce();
        });

        it('refuses an empty required value, a text off its pattern, and what validate refuses', async () => {
            const el = await grid([
                { key: 'recipe', label: 'Recipe' },
                {
                    key: 'temp',
                    label: 'Temp',
                    editable: true,
                    required: true,
                    validate: (value) =>
                        typeof value === 'number' && value % 2 === 1
                            ? 'Must be even'
                            : null,
                },
                {
                    key: 'note',
                    label: 'Note',
                    editable: true,
                    pattern: '[a-z]*',
                },
            ]);
            await toTemp(el, 0);
            await press(el, '{Enter}{Backspace}{Enter}');
            expect(editor(el)?.validity.valueMissing).toBe(true);
            await press(el, '7{Enter}');
            expect(parts(el, 'edit-error')[0]?.textContent?.trim()).toBe(
                'Must be even',
            );
            await press(el, '{Backspace}8{Enter}');
            expect(el.rows[0]?.temp).toBe(8);
            await press(el, '{ArrowRight}{Enter}OK{Enter}');
            expect(editor(el)?.validity.patternMismatch).toBe(true);
            await press(el, '{Escape}');
            expect(el.rows[0]?.note).toBe('ok');
        });

        it('keeps a number from a number editor, null for an empty one, and text from a text editor', async () => {
            const el = await grid(
                [
                    { key: 'recipe', label: 'Recipe' },
                    { key: 'temp', label: 'Temp', editable: true },
                    {
                        key: 'note',
                        label: 'Note',
                        editable: true,
                        editor: 'number',
                    },
                    {
                        key: 'code',
                        label: 'Code',
                        editable: true,
                        editor: 'text',
                    },
                ],
                [{ id: 'a', recipe: 'A', temp: 1, note: '', code: 7 }],
            );
            await toTemp(el, 0);
            await press(el, '{Enter}{Backspace}{Enter}');
            expect(el.rows[0]?.temp).toBeNull();
            await press(el, '{ArrowRight}{Enter}2.5{Enter}');
            expect(el.rows[0]?.note).toBe(2.5);
            await press(el, '{ArrowRight}{Enter}{Backspace}8{Enter}');
            expect(el.rows[0]?.code).toBe('8');
        });

        it('fires nothing for a value that did not change', async () => {
            const el = await grid();
            const listener = vi.fn();
            el.addEventListener('hmi-cell-change', listener);
            await toTemp(el, 0);
            await press(el, '{Enter}{Enter}');
            expect(listener).not.toHaveBeenCalled();
            expect(el.rows).toBe(RECIPES);
            expect(el.changes).toEqual([]);
        });

        it('puts the old rows back when a listener cancels, and keeps rows a listener sets', async () => {
            const el = await grid();
            const cancel = (e: Event) => e.preventDefault();
            el.addEventListener('hmi-cell-change', cancel);
            await toTemp(el, 0);
            await press(el, '{Enter}50{Enter}');
            expect(el.rows).toBe(RECIPES);
            expect(focused(el)).toBe('72');
            expect(cell(el, 0, 1).hasAttribute('data-changed')).toBe(false);
            el.removeEventListener('hmi-cell-change', cancel);
            const mine = [{ id: 'a', recipe: 'Mine', temp: 1, note: '' }];
            el.addEventListener('hmi-cell-change', (e) => {
                e.preventDefault();
                el.rows = mine;
            });
            await press(el, '{Enter}50{Enter}');
            expect(el.rows).toBe(mine);
        });

        it('marks the edited cells until clearChanges(), and lists them in changes', async () => {
            const el = await grid();
            await toTemp(el, 0);
            await press(el, '{Enter}50{Enter}{ArrowDown}{Enter}51{Enter}');
            expect(cell(el, 0, 1).hasAttribute('data-changed')).toBe(true);
            expect(cell(el, 1, 1).hasAttribute('data-changed')).toBe(true);
            expect(cell(el, 2, 1).hasAttribute('data-changed')).toBe(false);
            expect(el.changes).toEqual([
                { row: 'a', key: 'temp' },
                { row: 'b', key: 'temp' },
            ]);
            el.clearChanges();
            await el.updateComplete;
            expect(el.changes).toEqual([]);
            expect(cell(el, 0, 1).hasAttribute('data-changed')).toBe(false);
        });

        it('marks a value in rows that fails its checks, with the message', async () => {
            const el = await grid(EDIT_COLUMNS, [
                { id: 'a', recipe: 'Base A', temp: -5, note: '' },
                { id: 'b', recipe: 'Base B', temp: 50, note: '' },
            ]);
            await el.updateComplete;
            const bad = cell(el, 0, 1);
            expect(bad.hasAttribute('data-invalid')).toBe(true);
            expect(bad.getAttribute('aria-invalid')).toBe('true');
            expect(bad.getAttribute('aria-description')).toMatch(/1/);
            expect(cell(el, 1, 1).hasAttribute('data-invalid')).toBe(false);
            el.rows = [{ id: 'a', recipe: 'Base A', temp: 5, note: '' }];
            await el.updateComplete;
            await el.updateComplete;
            expect(cell(el, 0, 1).hasAttribute('data-invalid')).toBe(false);
        });

        it('edits only text and format cells of editable columns', async () => {
            const el = await grid([
                {
                    key: 'recipe',
                    label: 'Recipe',
                    editable: true,
                    kind: 'badge',
                },
                {
                    key: 'temp',
                    label: 'Temp',
                    editable: true,
                    render: (row) => `${row.temp}°`,
                },
                {
                    key: 'note',
                    label: 'Note',
                    editable: true,
                    format: '“{value}”',
                },
            ]);
            await enter(el);
            await press(el, '{ArrowDown}{Enter}');
            expect(editor(el)).toBeNull();
            await press(el, '{ArrowRight}{Enter}');
            expect(editor(el)).toBeNull();
            await press(el, '{ArrowRight}{Enter}');
            expect(editor(el)?.value).toBe('ok');
        });

        it('focuses the sort button, the checkbox and the link a cell holds', async () => {
            const el = await fixture(html`<hmi-table
                editable
                selectable
                row-key="id"
                .columns=${[
                    { key: 'name', label: 'Name', kind: 'link', href: '/{id}' },
                    { key: 'status', label: 'Status', sortable: false },
                ]}
                .rows=${ROWS.slice(0, 2)}
            ></hmi-table>`);
            const tabbable = Array.from(
                el.shadowRoot?.querySelectorAll<HTMLElement>('[tabindex]') ??
                    [],
            ).filter((node) => node.tabIndex === 0);
            expect(tabbable).toHaveLength(1);
            expect(tabbable[0]?.localName).toBe('hmi-checkbox');
            tabbable[0]?.focus();
            await press(el, '{ArrowRight}');
            expect(el.shadowRoot?.activeElement?.className).toBe('sort');
            await press(el, '{ArrowDown}');
            expect(el.shadowRoot?.activeElement?.localName).toBe('hmi-link');
            await press(el, '{ArrowLeft}');
            expect(el.shadowRoot?.activeElement?.localName).toBe(
                'hmi-checkbox',
            );
            // Shift and Space select the row from any of its cells.
            await press(el, '{ArrowRight}{ArrowRight}{Shift>} {/Shift}');
            expect(el.selected).toEqual(['ada']);
        });

        it('moves into an actions cell with Enter, between its buttons with the arrows, and out with Escape', async () => {
            const el = await grid([
                { key: 'recipe', label: 'Recipe' },
                {
                    key: 'id',
                    label: 'Actions',
                    sortable: false,
                    kind: 'actions',
                    actions: [
                        { label: 'Edit', value: 'edit' },
                        { label: 'Delete', value: 'delete' },
                    ],
                },
            ]);
            const buttons = () =>
                Array.from(
                    cell(el, 0, 1).querySelectorAll<HmiButton>('hmi-button'),
                );
            expect(buttons().every((b) => b.tabStop === false)).toBe(true);
            await enter(el);
            await press(el, '{ArrowDown}{ArrowRight}');
            expect(el.shadowRoot?.activeElement).toBe(cell(el, 0, 1));
            await press(el, '{Enter}');
            expect(el.shadowRoot?.activeElement).toBe(buttons()[0]);
            await press(el, '{ArrowRight}');
            expect(el.shadowRoot?.activeElement).toBe(buttons()[1]);
            await press(el, '{Escape}');
            expect(el.shadowRoot?.activeElement).toBe(cell(el, 0, 1));
            el.editable = false;
            await el.updateComplete;
            expect(buttons().every((b) => b.tabStop === undefined)).toBe(true);
        });

        it('reads as a grid, with read-only and editable cells', async () => {
            await grid();
            const nodes = await axNodes(['grid', 'gridcell', 'rowheader']);
            expect(nodes[0]).toBe('grid "Recipes"');
            expect(nodes).toContain('rowheader "Base A"');
            expect(nodes).toContain('gridcell "72"');
        });

        it('marks the cells that open an editor', async () => {
            const el = await grid();
            const row = el.shadowRoot?.querySelectorAll('[part~="row"]')[0];
            const cells = Array.from(
                row?.querySelectorAll<HTMLElement>('[part~="cell"]') ?? [],
            );
            expect(cells.map((c) => c.hasAttribute('data-editable'))).toEqual([
                false,
                true,
                true,
            ]);
            el.editable = false;
            await el.updateComplete;
            expect(el.shadowRoot?.querySelector('[data-editable]')).toBeNull();
        });

        it('lights the save button only for a new value that passes its checks', async () => {
            const el = await grid();
            await toTemp(el, 0);
            await press(el, '{Enter}');
            const save = () => parts(el, 'edit-save')[0];
            expect(save()?.textContent?.trim()).toBe('Save');
            expect(parts(el, 'edit-cancel')[0]?.textContent?.trim()).toBe(
                'Cancel',
            );
            // The value it opened with.
            expect(save()?.getAttribute('aria-disabled')).toBe('true');
            await press(el, '{Control>}a{/Control}50');
            expect(save()?.hasAttribute('aria-disabled')).toBe(false);
            // Over max: dimmed, and no message until a save is refused.
            await press(el, '0');
            expect(save()?.getAttribute('aria-disabled')).toBe('true');
            expect(parts(el, 'edit-error')).toHaveLength(0);
            // Back to the old value.
            await press(el, '{Control>}a{/Control}72');
            expect(save()?.getAttribute('aria-disabled')).toBe('true');
            // A typed character opens it lit, when it is a new value.
            await press(el, '{Escape}5');
            expect(save()?.hasAttribute('aria-disabled')).toBe(false);
        });

        it('saves and cancels with its buttons, keeping focus in the editor', async () => {
            const el = await grid();
            const listener = vi.fn();
            el.addEventListener('hmi-cell-change', listener);
            await toTemp(el, 0);
            await press(el, '{Enter}{Control>}a{/Control}50');
            // Cancel: no blur saves the value first.
            await userEvent.click(parts(el, 'edit-cancel')[0] as HTMLElement);
            await el.updateComplete;
            expect(editor(el)).toBeNull();
            expect(listener).not.toHaveBeenCalled();
            expect(el.rows[0]?.temp).toBe(72);
            expect(el.shadowRoot?.activeElement).toBe(cell(el, 0, 1));
            // Save.
            await press(el, '{Enter}{Control>}a{/Control}50');
            await userEvent.click(parts(el, 'edit-save')[0] as HTMLElement);
            await el.updateComplete;
            expect(editor(el)).toBeNull();
            expect(listener).toHaveBeenCalledOnce();
            expect(el.rows[0]?.temp).toBe(50);
            expect(el.shadowRoot?.activeElement).toBe(cell(el, 0, 1));
            // A dimmed save refuses a failing value, with its message.
            await press(el, '{Enter}{Control>}a{/Control}0');
            // Playwright counts aria-disabled as disabled; the button still works.
            await userEvent.click(parts(el, 'edit-save')[0] as HTMLElement, {
                force: true,
            });
            await el.updateComplete;
            expect(editor(el)).not.toBeNull();
            expect(parts(el, 'edit-error')).toHaveLength(1);
        });

        it('names its buttons from cancel-edit-label and save-edit-label', async () => {
            const el = await grid();
            el.setAttribute('cancel-edit-label', 'Annulla');
            el.setAttribute('save-edit-label', 'Salva');
            await toTemp(el, 0);
            await press(el, '{Enter}');
            expect(parts(el, 'edit-cancel')[0]?.textContent?.trim()).toBe(
                'Annulla',
            );
            expect(parts(el, 'edit-save')[0]?.textContent?.trim()).toBe(
                'Salva',
            );
        });

        it('opens a card under its cell in the top layer, named after its row', async () => {
            const el = await grid();
            await toTemp(el, 0);
            const row =
                el.shadowRoot?.querySelector<HTMLElement>('[part~="row"]');
            const height = row?.getBoundingClientRect().height;
            await press(el, '{Enter}0{Enter}');
            const card = parts(el, 'edit-card')[0] as HTMLElement;
            expect(card.matches(':popover-open')).toBe(true);
            expect(card.getAttribute('role')).toBe('group');
            expect(card.getAttribute('aria-label')).toBe('Base A');
            expect(card.contains(editor(el))).toBe(true);
            expect(card.contains(parts(el, 'edit-error')[0] ?? null)).toBe(
                true,
            );
            const target = cell(el, 0, 1);
            expect(target.hasAttribute('data-editing')).toBe(true);
            expect(target.textContent?.trim()).toBe('72');
            expect(card.getBoundingClientRect().top).toBeGreaterThanOrEqual(
                target.getBoundingClientRect().bottom,
            );
            // Its row keeps its height.
            expect(row?.getBoundingClientRect().height).toBe(height);
            await press(el, '{Escape}');
            expect(parts(el, 'edit-card')).toHaveLength(0);
        });

        it("shows the text around the value in its column's format beside the field", async () => {
            const el = await grid(
                [
                    { key: 'recipe', label: 'Recipe' },
                    {
                        key: 'temp',
                        label: 'Temp',
                        editable: true,
                        format: '~{value} {unit}',
                    },
                ],
                RECIPES.map((r) => ({ ...r, unit: '°C' })),
            );
            await toTemp(el, 0);
            await press(el, '{Enter}');
            const affixes = el.shadowRoot?.querySelectorAll('.edit-affix');
            expect([...(affixes ?? [])].map((a) => a.textContent)).toEqual([
                '~',
                '°C',
            ]);
            expect(editor(el)?.getAttribute('aria-describedby')).toBe(
                'edit-prefix edit-suffix',
            );
        });

        describe('on a phone', () => {
            beforeAll(() => page.viewport(414, 896));
            afterAll(() => page.viewport(1000, 800));

            const sheet = (el: HmiTable) =>
                parts(el, 'edit-sheet')[0] as
                    | (HTMLElement & { open: boolean })
                    | undefined;

            it('opens a bottom sheet titled with its row', async () => {
                const el = await grid();
                await toTemp(el, 0);
                await press(el, '{Enter}');
                const drawer = sheet(el);
                expect(drawer?.tagName).toBe('HMI-DRAWER');
                expect(drawer?.getAttribute('side')).toBe('bottom');
                expect(drawer?.getAttribute('heading')).toBe('Base A');
                expect(drawer?.open).toBe(true);
                expect(drawer?.contains(editor(el))).toBe(true);
                expect(parts(el, 'edit-card')).toHaveLength(0);
                await vi.waitFor(() =>
                    expect(el.shadowRoot?.activeElement).toBe(editor(el)),
                );
            });

            it('saves on Enter and its save button, and not when the field loses focus', async () => {
                const el = await grid();
                await toTemp(el, 0);
                await press(el, '{Enter}{Control>}a{/Control}50');
                editor(el)?.blur();
                await el.updateComplete;
                expect(sheet(el)).toBeDefined();
                expect(el.rows[0]?.temp).toBe(72);
                await userEvent.click(parts(el, 'edit-save')[0] as HTMLElement);
                await el.updateComplete;
                expect(sheet(el)).toBeUndefined();
                expect(el.rows[0]?.temp).toBe(50);
                await press(el, '{Enter}{Control>}a{/Control}40{Enter}');
                expect(sheet(el)).toBeUndefined();
                expect(el.rows[0]?.temp).toBe(40);
            });

            it('cancels from its close button', async () => {
                const el = await grid();
                const listener = vi.fn();
                el.addEventListener('hmi-cell-change', listener);
                await toTemp(el, 0);
                await press(el, '{Enter}{Control>}a{/Control}50');
                const close =
                    sheet(el)?.shadowRoot?.querySelector<HTMLElement>(
                        '[part~="close"]',
                    );
                await userEvent.click(close as HTMLElement);
                await el.updateComplete;
                expect(sheet(el)).toBeUndefined();
                expect(listener).not.toHaveBeenCalled();
                expect(el.rows[0]?.temp).toBe(72);
            });
        });
    });

    it('draws lines between the columns with column-lines', async () => {
        const el = await plain();
        el.style.setProperty('--outline-variant', 'rgb(1 2 3)');
        const lines = () =>
            [header(el, 'Name'), cell(el, 0, 0), cell(el, 0, 1)].map(
                (c) =>
                    getComputedStyle(c as HTMLElement).borderInlineStartStyle,
            );
        expect(lines()).toEqual(['none', 'none', 'none']);
        el.columnLines = true;
        await el.updateComplete;
        expect(el.hasAttribute('column-lines')).toBe(true);
        // None before the first column.
        expect(lines()).toEqual(['none', 'none', 'solid']);
    });

    it('exposes a table with column headers', async () => {
        const el = await plain();
        const table = el.shadowRoot?.querySelector('[part~="table"]');
        expect(table?.tagName).toBe('TABLE');
        expect(
            parts(el, 'header').every(
                (th) => th.getAttribute('scope') === 'col',
            ),
        ).toBe(true);
        expect(sortButton(el, 'Name')?.getAttribute('type')).toBe('button');
    });
});

describe('Table (React wrapper)', () => {
    it('takes the properties and calls onSort and onAction', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onSort = vi.fn();
        const onAction = vi.fn();
        await act(async () => {
            root.render(
                createElement(Table, {
                    columns: [
                        { key: 'name', label: 'Name' },
                        {
                            key: 'id',
                            label: 'Actions',
                            kind: 'actions',
                            actions: [{ label: 'Open', value: 'open' }],
                        },
                    ],
                    rows: ROWS,
                    rowKey: (row: TableRow) => String(row.id),
                    noSort: false,
                    onSort,
                    onAction,
                }),
            );
        });
        const el = host.querySelector('hmi-table') as HmiTable;
        await el.updateComplete;
        expect(parts(el, 'row')).toHaveLength(4);
        expect(slot(el, 'cell-ada-name')).not.toBeNull();
        sortButton(el, 'Name')?.click();
        expect(onSort).toHaveBeenCalledOnce();
        expect(onSort.mock.calls[0]?.[0].detail).toEqual({
            key: 'name',
            dir: 'asc',
        });
        await el.updateComplete;
        (cell(el, 0, 1).querySelector('hmi-button') as HmiButton).click();
        expect(onAction).toHaveBeenCalledOnce();
        expect(onAction.mock.calls[0]?.[0].detail.value).toBe('open');
        await act(async () => root.unmount());
    });

    it('turns sorting off with noSort', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(Table, {
                    columns: COLUMNS,
                    rows: ROWS,
                    noSort: true,
                }),
            );
        });
        const el = host.querySelector('hmi-table') as HmiTable;
        await el.updateComplete;
        expect(el.noSort).toBe(true);
        expect(parts(el, 'sort')).toHaveLength(0);
        await act(async () => root.unmount());
    });

    it('selects rows and calls onSelectionChange', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onSelectionChange = vi.fn();
        await act(async () => {
            root.render(
                createElement(Table, {
                    columns: COLUMNS,
                    rows: ROWS,
                    rowKey: 'id',
                    selectable: true,
                    selected: ['ada'],
                    onSelectionChange,
                }),
            );
        });
        const el = host.querySelector('hmi-table') as HmiTable;
        await el.updateComplete;
        expect(el.selectable).toBe(true);
        expect(el.selected).toEqual(['ada']);
        await userEvent.click(
            parts(el, 'select-box')[2]?.shadowRoot?.querySelector(
                '[part~="box"]',
            ) as HTMLElement,
        );
        expect(onSelectionChange).toHaveBeenCalledOnce();
        expect(onSelectionChange.mock.calls[0]?.[0].detail).toEqual({
            selected: ['ada', 'alan'],
        });
        await act(async () => root.unmount());
    });

    it('edits cells and calls onCellChange', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onCellChange = vi.fn();
        await act(async () => {
            root.render(
                createElement(Table, {
                    columns: [
                        { key: 'name', label: 'Name' },
                        { key: 'commits', label: 'Commits', editable: true },
                    ],
                    rows: ROWS,
                    rowKey: 'id',
                    editable: true,
                    onCellChange,
                }),
            );
        });
        const el = host.querySelector('hmi-table') as HmiTable;
        await el.updateComplete;
        expect(el.editable).toBe(true);
        await userEvent.dblClick(cell(el, 0, 1));
        await el.updateComplete;
        await userEvent.keyboard('{Control>}a{/Control}150{Enter}');
        expect(onCellChange).toHaveBeenCalledOnce();
        expect(onCellChange.mock.calls[0]?.[0].detail).toMatchObject({
            key: 'commits',
            rowKey: 'ada',
            value: 150,
            previous: 142,
        });
        await act(async () => root.unmount());
    });
});
