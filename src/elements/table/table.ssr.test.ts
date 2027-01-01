// @vitest-environment node
import { render } from '@lit-labs/ssr';
import { collectResult } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';
import { expect, it } from 'vitest';
import './table.js';

it('renders declarative shadow DOM with the headers and rows on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-table
                sort-key="commits"
                sort-dir="desc"
                row-key="id"
                .columns=${[
                    { key: 'name', label: 'Name' },
                    {
                        key: 'commits',
                        label: 'Commits',
                        style: { textAlign: 'right' },
                    },
                    {
                        key: 'status',
                        label: 'Status',
                        kind: 'badge',
                        badgeVariant: { active: 'success' },
                    },
                    {
                        key: 'id',
                        label: 'Profile',
                        kind: 'link',
                        href: '/people/{id}',
                    },
                ]}
                .rows=${[
                    { id: 'ada', name: 'Ada', commits: 142, status: 'active' },
                    {
                        id: 'alan',
                        name: 'Alan',
                        commits: 87,
                        status: 'pending',
                    },
                ]}
            ></hmi-table>`,
        ),
    );
    expect(out).toContain('<template shadowroot');
    expect(out).toContain('part="base"');
    expect(out).toContain('<table');
    expect(out).toContain('Commits');
    expect(out).toContain('aria-sort="descending"');
    expect(out).toContain('text-align:right');
    expect(out).toContain('name="cell-ada-name"');
    // The first column names its rows.
    expect(out).toContain('scope="row"');
    expect(out).toContain('Ada');
    expect(out).toContain('<hmi-badge');
    expect(out).toContain('variant="success"');
    expect(out).toContain('/people/ada');
    // Sorted by commits, descending: Ada's row comes before Alan's.
    expect(out.indexOf('cell-ada-name')).toBeLessThan(
        out.indexOf('cell-alan-name'),
    );
});

it('renders the empty slot and its label for a table with no rows', async () => {
    const out = await collectResult(
        render(
            html`<hmi-table
                label="People"
                empty-label="Nobody yet"
                .columns=${[{ key: 'name', label: 'Name' }]}
                .rows=${[]}
            ></hmi-table>`,
        ),
    );
    expect(out).toContain('aria-label="People"');
    expect(out).toContain('name="empty"');
    expect(out).toContain('Nobody yet');
});

it('renders the checkbox column, the selected rows and the bar on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-table
                selectable
                row-key="id"
                .selected=${['ada']}
                .columns=${[{ key: 'name', label: 'Name' }]}
                .rows=${[
                    { id: 'ada', name: 'Ada' },
                    { id: 'alan', name: 'Alan' },
                ]}
            ></hmi-table>`,
        ),
    );
    expect(out).toContain('<hmi-checkbox');
    expect(out).toContain('aria-label="Select all rows"');
    expect(out).toContain('aria-label="Select Ada"');
    expect(out).toContain('data-selected');
    expect(out).toContain('1 of 2 selected');
    expect(out).toContain('name="bulk-actions"');
});

it('renders an editable table as a grid on the server', async () => {
    const out = await collectResult(
        render(
            html`<hmi-table
                editable
                label="Recipes"
                .columns=${[
                    { key: 'recipe', label: 'Recipe' },
                    { key: 'temp', label: 'Temp', editable: true, min: 1 },
                ]}
                .rows=${[{ recipe: 'Filling', temp: -5 }]}
            ></hmi-table>`,
        ),
    );
    expect(out).toContain('role="grid"');
    expect(out).toContain('aria-readonly="true"');
    expect(out).toContain('-5');
    // The checks run in the browser, after hydration.
    expect(out).not.toContain('aria-invalid="true"');
});
