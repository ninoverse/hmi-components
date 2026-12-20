import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { activeElementDeep } from '../shared/dom.js';
import './command-palette.js';
import type {
    CommandPaletteActionDetail,
    CommandPaletteCloseDetail,
    CommandPaletteCommand,
    CommandPaletteInputDetail,
    HmiCommandPalette,
} from './command-palette.js';
import { CommandPalette } from './command-palette.react.js';

const COMMANDS: CommandPaletteCommand[] = [
    {
        value: 'new-doc',
        label: 'New document',
        description: 'Start a blank page',
        group: 'Create',
        keywords: ['create', 'blank'],
    },
    {
        value: 'new-folder',
        label: 'New folder',
        group: 'Create',
        keywords: ['directory'],
    },
    {
        value: 'open-recent',
        label: 'Open recent',
        description: 'Browse the last 20 files',
        group: 'Navigation',
    },
    {
        value: 'go-settings',
        label: 'Go to settings',
        group: 'Navigation',
        shortcut: '⌘,',
    },
    { value: 'export-pdf', label: 'Export as PDF', group: 'Share' },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-command-palette') as HmiCommandPalette;
    await el.updateComplete;
    // Give the slots' `slotchange` a turn, and the render it causes.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

// The attributes are parsed from text, as a page's markup would give them.
async function palette(attrs = '') {
    const host = document.createElement('div');
    host.innerHTML = `<button id="trigger">Open</button>
        <hmi-command-palette ${attrs}></hmi-command-palette>`;
    document.body.append(host);
    const el = host.querySelector('hmi-command-palette') as HmiCommandPalette;
    el.commands = COMMANDS;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

const dialog = (el: HmiCommandPalette) =>
    el.shadowRoot?.querySelector('dialog') as HTMLDialogElement;
const part = (el: HmiCommandPalette, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(`[part~="${name}"]`);
const parts = (el: HmiCommandPalette, name: string) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>(`[part~="${name}"]`) ?? [],
    );
const input = (el: HmiCommandPalette) => part(el, 'input') as HTMLInputElement;
const options = (el: HmiCommandPalette) => parts(el, 'option');
const text = (node: Element | null | undefined) => node?.textContent?.trim();
const labels = (el: HmiCommandPalette) =>
    options(el).map((option) =>
        text(option.querySelector('[part~="option-label"]')),
    );
const highlighted = (el: HmiCommandPalette) =>
    options(el).findIndex((option) => option.classList.contains('active'));
const listen = <T>(el: HmiCommandPalette, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};
/** Every hmi-action, hmi-close and hmi-input, in order, as `type detail`. */
const log = (el: HmiCommandPalette) => {
    const events: string[] = [];
    for (const type of ['hmi-action', 'hmi-close', 'hmi-input']) {
        el.addEventListener(type, (e) =>
            events.push(
                `${type} ${JSON.stringify((e as CustomEvent<object>).detail)}`,
            ),
        );
    }
    return events;
};

/** Opens the palette from code, as a consumer does, and lets it render. */
async function open(el: HmiCommandPalette) {
    el.open = true;
    await el.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
}

beforeEach(async () => {
    await page.viewport(1000, 800);
});

// The real pointer stays where a test left it: park it in a corner.
afterEach(async () => {
    document.body.replaceChildren();
    document.documentElement.style.overflow = '';
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-command-palette', () => {
    it('registers', () => {
        expect(customElements.get('hmi-command-palette')).toBeDefined();
    });

    describe('the dialog', () => {
        it('is closed by default, and opens as a modal dialog from open', async () => {
            const el = await palette();
            expect(dialog(el).open).toBe(false);
            expect(getComputedStyle(dialog(el)).display).toBe('none');
            await open(el);
            expect(dialog(el).open).toBe(true);
            expect(dialog(el).matches(':modal')).toBe(true);
            expect(getComputedStyle(dialog(el)).display).toBe('flex');
            el.open = false;
            await el.updateComplete;
            expect(el.hasAttribute('open')).toBe(false);
            expect(dialog(el).open).toBe(false);
        });

        it('reflects open, from the attribute too', async () => {
            const el = await palette('open');
            expect(el.open).toBe(true);
            expect(dialog(el).open).toBe(true);
        });

        it('exposes the dialog as base and panel, painted from the palette surface token', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    style="--palette-bg: rgb(1, 2, 3); --on-background: rgb(4, 5, 6)"
                ></hmi-command-palette>`,
            );
            expect(part(el, 'base')).toBe(dialog(el));
            expect(part(el, 'panel')).toBe(dialog(el));
            const style = getComputedStyle(dialog(el));
            expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
            expect(style.color).toBe('rgb(4, 5, 6)');
        });

        it('paints the scrim from the scrim token', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    style="--scrim: rgb(7, 8, 9)"
                ></hmi-command-palette>`,
            );
            expect(
                getComputedStyle(dialog(el), '::backdrop').backgroundColor,
            ).toBe('rgb(7, 8, 9)');
        });

        it('sits 12% from the top, centred, 72 base units wide', async () => {
            const el = await palette('open');
            const box = dialog(el).getBoundingClientRect();
            expect(box.width).toBe(576);
            expect(box.top).toBeCloseTo(96, 0);
            expect(box.left).toBeCloseTo((1000 - 576) / 2, 0);
        });

        it('is no wider than 92% of a narrow screen', async () => {
            await page.viewport(400, 800);
            const el = await palette('open');
            expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(
                368,
                0,
            );
        });

        it('is named by label, Command palette by default', async () => {
            const el = await palette('open');
            expect(dialog(el).getAttribute('aria-label')).toBe(
                'Command palette',
            );
            expect(part(el, 'list')?.getAttribute('aria-label')).toBe(
                'Command palette',
            );
            el.label = 'Jump to';
            await el.updateComplete;
            expect(dialog(el).getAttribute('aria-label')).toBe('Jump to');
        });

        it('stops the page scrolling while open, and gives focus back on close', async () => {
            const el = await palette();
            const trigger = document.getElementById(
                'trigger',
            ) as HTMLButtonElement;
            trigger.focus();
            await open(el);
            expect(document.documentElement.style.overflow).toBe('hidden');
            el.open = false;
            await el.updateComplete;
            expect(document.documentElement.style.overflow).toBe('');
            expect(activeElementDeep(document)).toBe(trigger);
        });

        it('gives focus to the search field when it opens', async () => {
            const el = await palette();
            await open(el);
            expect(activeElementDeep(document)).toBe(input(el));
        });
    });

    describe('the commands', () => {
        it('are listed in order, with a description, a shortcut and a group where they have one', async () => {
            const el = await palette('open');
            expect(labels(el)).toEqual([
                'New document',
                'New folder',
                'Open recent',
                'Go to settings',
                'Export as PDF',
            ]);
            expect(
                options(el).map((option) =>
                    text(option.querySelector('[part~="description"]')),
                ),
            ).toEqual([
                'Start a blank page',
                '',
                'Browse the last 20 files',
                '',
                '',
            ]);
            expect(
                options(el).map(
                    (option) =>
                        option.querySelector<HTMLElement>('[part~="shortcut"]')
                            ?.hidden,
                ),
            ).toEqual([true, true, true, false, true]);
            expect(text(parts(el, 'shortcut')[3])).toBe('⌘,');
        });

        it('are grouped under headings, each group a labelled group of the list', async () => {
            const el = await palette('open');
            expect(parts(el, 'group').map(text)).toEqual([
                'Create',
                'Navigation',
                'Share',
            ]);
            const groups = Array.from(
                el.shadowRoot?.querySelectorAll('[role="group"]') ?? [],
            );
            expect(groups).toHaveLength(3);
            for (const group of groups) {
                const heading = el.shadowRoot?.getElementById(
                    group.getAttribute('aria-labelledby') as string,
                );
                expect(heading).toBe(group.firstElementChild);
            }
            expect(groups[0]?.querySelectorAll('[role="option"]')).toHaveLength(
                2,
            );
        });

        it('list each group once, where its first command is, and ungrouped ones together outside any group', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    .commands=${[
                        { value: 'a', label: 'A', group: 'One' },
                        { value: 'b', label: 'B' },
                        { value: 'c', label: 'C', group: 'One' },
                        { value: 'd', label: 'D', group: 'Two' },
                        { value: 'e', label: 'E' },
                    ]}
                ></hmi-command-palette>`,
            );
            expect(parts(el, 'group').map(text)).toEqual(['One', 'Two']);
            expect(labels(el)).toEqual(['A', 'C', 'B', 'E', 'D']);
            const loose = Array.from(
                el.shadowRoot?.querySelectorAll(
                    '[part="list"] > [role="option"]',
                ) ?? [],
            ).map((option) =>
                text(option.querySelector('[part~="option-label"]')),
            );
            expect(loose).toEqual(['B', 'E']);
            // The keyboard follows the order drawn, and the ids too.
            await userEvent.keyboard('{ArrowDown}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(1);
            expect(options(el).map((option) => option.id)).toEqual([
                'option-0',
                'option-1',
                'option-2',
                'option-3',
                'option-4',
            ]);
        });

        it('are options of a listbox', async () => {
            const el = await palette('open');
            const list = part(el, 'list') as HTMLElement;
            expect(list.getAttribute('role')).toBe('listbox');
            for (const option of options(el)) {
                expect(option.getAttribute('role')).toBe('option');
            }
        });

        it('take label, description, icon and shortcut slots named for their value', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    .commands=${[
                        { value: 'one', label: 'One' },
                        { value: 'two', label: 'Two', description: 'Plain' },
                    ]}
                >
                    <svg slot="icon-one" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" /></svg>
                    <b slot="label-one">Rich one</b>
                    <i slot="description-one">Second line</i>
                    <kbd slot="shortcut-one">⌘1</kbd>
                </hmi-command-palette>`,
            );
            const [one, two] = options(el) as [HTMLElement, HTMLElement];
            const slotted = (option: HTMLElement, name: string) =>
                option
                    .querySelector<HTMLSlotElement>(`slot[name="${name}"]`)
                    ?.assignedElements()
                    .map((node) => node.tagName);
            expect(slotted(one, 'icon-one')).toEqual(['svg']);
            expect(slotted(one, 'label-one')).toEqual(['B']);
            expect(slotted(one, 'description-one')).toEqual(['I']);
            expect(slotted(one, 'shortcut-one')).toEqual(['KBD']);
            expect(
                one.querySelector<HTMLElement>('[part~="icon"]')?.hidden,
            ).toBe(false);
            expect(
                one.querySelector<HTMLElement>('[part~="description"]')?.hidden,
            ).toBe(false);
            expect(
                one.querySelector<HTMLElement>('[part~="shortcut"]')?.hidden,
            ).toBe(false);
            // Without slotted content the icon box is hidden, and the strings stay.
            expect(
                two.querySelector<HTMLElement>('[part~="icon"]')?.hidden,
            ).toBe(true);
            expect(text(two.querySelector('[part~="option-label"]'))).toBe(
                'Two',
            );
            expect(text(two.querySelector('[part~="description"]'))).toBe(
                'Plain',
            );
        });

        it('are none when the list is empty, and the no-match message shows', async () => {
            const el = await fixture(
                html`<hmi-command-palette open></hmi-command-palette>`,
            );
            expect(options(el)).toHaveLength(0);
            expect(text(part(el, 'empty'))).toBe('No matches');
        });
    });

    describe('the group headings', () => {
        const MIXED = [
            { value: 'a', label: 'A', group: 'One' },
            { value: 'b', label: 'B' },
            { value: 'c', label: 'C', group: 'One' },
            { value: 'd', label: 'D', group: 'Two' },
        ];
        const boxes = (el: HmiCommandPalette) =>
            Array.from(
                el.shadowRoot?.querySelectorAll<HTMLElement>(
                    '[role="group"]',
                ) ?? [],
            );
        // Which of each group's dividers show: above it, and below it.
        const dividers = (el: HmiCommandPalette) =>
            boxes(el).map((box) =>
                (['::before', '::after'] as const).map((at) => {
                    const style = getComputedStyle(box, at);
                    return style.content !== 'none' && style.display !== 'none';
                }),
            );
        const line = (heading: HTMLElement | undefined) =>
            getComputedStyle(heading as HTMLElement, '::after');

        it('are set in 11px bold capitals in the primary colour, as the menu group’s', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    style="--primary: rgb(1, 2, 3)"
                    .commands=${MIXED}
                ></hmi-command-palette>`,
            );
            const style = getComputedStyle(part(el, 'group') as HTMLElement);
            expect(style.fontSize).toBe('11px');
            expect(style.fontWeight).toBe('700');
            expect(style.textTransform).toBe('uppercase');
            expect(style.color).toBe('rgb(1, 2, 3)');
        });

        it('set each group off with a divider above when anything comes before it, and below when ungrouped commands follow', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    style="--outline-variant: rgb(4, 5, 6)"
                    .commands=${MIXED}
                ></hmi-command-palette>`,
            );
            // One, then B, then Two.
            expect(dividers(el)).toEqual([
                [false, true],
                [true, false],
            ]);
            const two = boxes(el)[1] as HTMLElement;
            const above = getComputedStyle(two, '::before');
            expect(above.height).toBe('1px');
            expect(above.backgroundColor).toBe('rgb(4, 5, 6)');
            // The menu's line, out to the panel's edges past the list's padding.
            const list = part(el, 'list') as HTMLElement;
            expect(Number.parseFloat(above.width)).toBeCloseTo(
                list.clientWidth,
                0,
            );
            expect(
                getComputedStyle(part(el, 'group') as HTMLElement, '::after')
                    .content,
            ).toBe('none');
        });

        it('draw a line after each heading instead of the divider above with heading-line', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    heading-line
                    style="--outline-variant: rgb(4, 5, 6); --space-3: 6px; --space-6: 12px"
                    .commands=${MIXED}
                ></hmi-command-palette>`,
            );
            expect(el.headingLine).toBe(true);
            // The divider below One stays, to set B off from it.
            expect(dividers(el)).toEqual([
                [false, true],
                [false, false],
            ]);
            for (const heading of parts(el, 'group')) {
                const after = line(heading);
                expect(after.content).toBe('""');
                expect(after.height).toBe('1px');
                expect(after.backgroundColor).toBe('rgb(4, 5, 6)');
                expect(Number.parseFloat(after.width)).toBeGreaterThan(100);
            }
        });

        it('reflects heading-line', async () => {
            const el = await palette();
            el.headingLine = true;
            await el.updateComplete;
            expect(el.hasAttribute('heading-line')).toBe(true);
        });
    });

    describe('the search field', () => {
        it('is a combobox over the listbox, with the first command as the active descendant', async () => {
            const el = await palette('open');
            const field = input(el);
            expect(field.getAttribute('role')).toBe('combobox');
            expect(field.getAttribute('aria-expanded')).toBe('true');
            expect(field.getAttribute('aria-autocomplete')).toBe('list');
            const list = part(el, 'list') as HTMLElement;
            expect(field.getAttribute('aria-controls')).toBe(list.id);
            expect(field.getAttribute('aria-activedescendant')).toBe(
                (options(el)[0] as HTMLElement).id,
            );
            expect(field.getAttribute('autocomplete')).toBe('off');
            expect(field.getAttribute('spellcheck')).toBe('false');
            expect(field.type).toBe('text');
        });

        it('shows a placeholder, and takes another', async () => {
            const el = await palette('open');
            expect(input(el).placeholder).toBe('Type a command or search…');
            el.placeholder = 'Search commands…';
            await el.updateComplete;
            expect(input(el).placeholder).toBe('Search commands…');
        });

        it('fires hmi-input for each keystroke, with the text, and filters', async () => {
            const el = await palette('open');
            const events = listen<CommandPaletteInputDetail>(el, 'hmi-input');
            await userEvent.keyboard('fol');
            await el.updateComplete;
            expect(events.map((e) => e.detail)).toEqual([
                { value: 'f' },
                { value: 'fo' },
                { value: 'fol' },
            ]);
            expect(events[0]?.bubbles).toBe(true);
            expect(events[0]?.composed).toBe(true);
            expect(el.query).toBe('fol');
            expect(labels(el)).toEqual(['New folder']);
        });

        it('matches the label, the description and the keywords, ignoring case and surrounding space', async () => {
            const el = await palette('open');
            const type = async (value: string) => {
                el.query = value;
                await el.updateComplete;
                return labels(el);
            };
            expect(await type('DOC')).toEqual(['New document']);
            expect(await type('blank')).toEqual(['New document']);
            expect(await type('20 FILES')).toEqual(['Open recent']);
            expect(await type('directory')).toEqual(['New folder']);
            expect(await type('  settings  ')).toEqual(['Go to settings']);
            expect(await type('zzz')).toEqual([]);
            expect(await type('')).toHaveLength(5);
        });

        it('shows the no-match message, from empty-message or the empty slot', async () => {
            const el = await palette('open empty-message="Nothing here"');
            el.query = 'zzz';
            await el.updateComplete;
            expect(text(part(el, 'empty'))).toBe('Nothing here');
            const slotted = await fixture(
                html`<hmi-command-palette open query="zzz" .commands=${COMMANDS}>
                    <b slot="empty">Try again</b>
                </hmi-command-palette>`,
            );
            const slot = part(slotted, 'empty')?.querySelector('slot');
            expect(slot?.assignedElements().map((n) => n.tagName)).toEqual([
                'B',
            ]);
        });

        it('leaves the filtering to the page with filter="none"', async () => {
            const el = await palette('open filter="none"');
            el.query = 'zzz';
            await el.updateComplete;
            expect(options(el)).toHaveLength(5);
        });

        it('takes a function as filter, with the trimmed text', async () => {
            const el = await palette('open');
            const predicate = vi.fn(
                (command: CommandPaletteCommand, query: string) =>
                    command.label.toLowerCase().startsWith(query.toLowerCase()),
            );
            el.filter = predicate;
            el.query = '  go ';
            await el.updateComplete;
            expect(labels(el)).toEqual(['Go to settings']);
            expect(predicate).toHaveBeenCalledWith(COMMANDS[3], 'go');
        });

        it('sets the text from code without firing hmi-input', async () => {
            const el = await palette('open');
            const events = listen(el, 'hmi-input');
            el.query = 'folder';
            await el.updateComplete;
            expect(input(el).value).toBe('folder');
            expect(events).toHaveLength(0);
            expect(labels(el)).toEqual(['New folder']);
        });

        it('starts a new search each time it opens, and highlights the first command', async () => {
            const el = await palette('open');
            await userEvent.keyboard('o');
            await userEvent.keyboard('{ArrowDown}');
            expect(el.query).toBe('o');
            el.open = false;
            await el.updateComplete;
            const events = listen(el, 'hmi-input');
            await open(el);
            expect(el.query).toBe('');
            expect(input(el).value).toBe('');
            expect(options(el)).toHaveLength(5);
            expect(highlighted(el)).toBe(0);
            expect(events).toHaveLength(0);
        });

        it('keeps the text it was given when it is open from the start', async () => {
            const el = await palette('open query="fol"');
            expect(el.query).toBe('fol');
            expect(labels(el)).toEqual(['New folder']);
        });

        it('highlights the first command again when the text changes', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{ArrowDown}{ArrowDown}');
            expect(highlighted(el)).toBe(2);
            await userEvent.keyboard('o');
            await el.updateComplete;
            expect(highlighted(el)).toBe(0);
        });
    });

    describe('the highlight', () => {
        it('marks one command with the active class and aria-selected, and the field points at it', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{ArrowDown}');
            await el.updateComplete;
            const marked = options(el).filter(
                (option) => option.getAttribute('aria-selected') === 'true',
            );
            expect(marked).toHaveLength(1);
            expect(marked[0]).toBe(options(el)[1]);
            expect(marked[0]?.classList.contains('active')).toBe(true);
            expect(input(el).getAttribute('aria-activedescendant')).toBe(
                (options(el)[1] as HTMLElement).id,
            );
        });

        it('moves with the arrow keys, and stops at the first and the last command', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{ArrowUp}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(0);
            await userEvent.keyboard('{ArrowDown}{ArrowDown}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(2);
            await userEvent.keyboard(
                '{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}',
            );
            await el.updateComplete;
            expect(highlighted(el)).toBe(4);
            await userEvent.keyboard('{ArrowUp}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(3);
        });

        it('jumps to the first and the last command with Home and End', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{End}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(4);
            await userEvent.keyboard('{Home}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(0);
        });

        it('follows the pointer', async () => {
            const el = await palette('open');
            await userEvent.hover(options(el)[3] as HTMLElement);
            await el.updateComplete;
            expect(highlighted(el)).toBe(3);
        });

        it('is nothing when no command is listed', async () => {
            const el = await palette('open');
            el.query = 'zzz';
            await el.updateComplete;
            expect(input(el).hasAttribute('aria-activedescendant')).toBe(false);
            await userEvent.keyboard('{ArrowDown}{End}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(-1);
        });

        it('is scrolled into view', async () => {
            const many = Array.from({ length: 40 }, (_, n) => ({
                value: `c${n}`,
                label: `Command ${n}`,
            }));
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    .commands=${many}
                ></hmi-command-palette>`,
            );
            await userEvent.keyboard('{End}');
            await el.updateComplete;
            const list = part(el, 'list') as HTMLElement;
            const row = options(el)[39] as HTMLElement;
            expect(list.scrollTop).toBeGreaterThan(0);
            expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
                list.getBoundingClientRect().bottom + 1,
            );
            await userEvent.keyboard('{Home}');
            await el.updateComplete;
            expect(list.scrollTop).toBe(0);
        });
    });

    describe('choosing a command', () => {
        it('on Enter: hmi-action with the value, then hmi-close with select, and it closes', async () => {
            const el = await palette('open');
            const events = log(el);
            await userEvent.keyboard('{ArrowDown}{Enter}');
            await el.updateComplete;
            expect(events).toEqual([
                'hmi-action {"value":"new-folder"}',
                'hmi-close {"reason":"select"}',
            ]);
            expect(el.open).toBe(false);
            expect(dialog(el).open).toBe(false);
        });

        it('chooses the highlighted command of a filtered list', async () => {
            const el = await palette('open');
            const events = log(el);
            await userEvent.keyboard('settings');
            await userEvent.keyboard('{Enter}');
            expect(events.at(-2)).toBe('hmi-action {"value":"go-settings"}');
        });

        it('on a click, without moving focus off the field', async () => {
            const el = await palette('open');
            el.addEventListener('hmi-close', (e) => e.preventDefault());
            const events = log(el);
            await userEvent.click(options(el)[2] as HTMLElement);
            expect(events).toEqual([
                'hmi-action {"value":"open-recent"}',
                'hmi-close {"reason":"select"}',
            ]);
            expect(activeElementDeep(document)).toBe(input(el));
        });

        it('dispatches events that bubble, cross the shadow root, and are cancelable for hmi-close', async () => {
            const el = await palette('open');
            const action = vi.fn();
            const close = vi.fn();
            document.addEventListener('hmi-action', action);
            document.addEventListener('hmi-close', close);
            await userEvent.keyboard('{Enter}');
            document.removeEventListener('hmi-action', action);
            document.removeEventListener('hmi-close', close);
            const actionEvent = action.mock
                .calls[0]?.[0] as CustomEvent<CommandPaletteActionDetail>;
            const closeEvent = close.mock
                .calls[0]?.[0] as CustomEvent<CommandPaletteCloseDetail>;
            expect(actionEvent.target).toBe(el);
            expect(actionEvent.bubbles).toBe(true);
            expect(actionEvent.composed).toBe(true);
            expect(closeEvent.target).toBe(el);
            expect(closeEvent.cancelable).toBe(true);
        });

        it('does nothing on Enter when no command is listed', async () => {
            const el = await palette('open');
            el.query = 'zzz';
            await el.updateComplete;
            const events = log(el);
            await userEvent.keyboard('{Enter}');
            expect(events).toEqual([]);
        });

        it('does nothing on the Enter that ends an input method’s composition', async () => {
            const el = await palette('open');
            const events = log(el);
            input(el).dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    isComposing: true,
                    bubbles: true,
                    composed: true,
                    cancelable: true,
                }),
            );
            expect(events).toEqual([]);
        });

        it('closes, unlocks the page and gives focus back when the listener sets open to false', async () => {
            const el = await palette();
            const trigger = document.getElementById(
                'trigger',
            ) as HTMLButtonElement;
            trigger.focus();
            await open(el);
            el.addEventListener('hmi-close', () => {
                el.open = false;
            });
            await userEvent.keyboard('{Enter}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(dialog(el).open).toBe(false);
            expect(document.documentElement.style.overflow).toBe('');
            expect(activeElementDeep(document)).toBe(trigger);
        });
    });

    describe('closing', () => {
        it('on Escape, and closes unless hmi-close is cancelled', async () => {
            const el = await palette('open');
            const events = listen<CommandPaletteCloseDetail>(el, 'hmi-close');
            el.addEventListener('hmi-close', (e) => e.preventDefault(), {
                once: true,
            });
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(events.map((e) => e.detail)).toEqual([{ reason: 'escape' }]);
            expect(events[0]?.cancelable).toBe(true);
            expect(el.open).toBe(true);
            await userEvent.keyboard('{Escape}');
            await el.updateComplete;
            expect(el.open).toBe(false);
            expect(dialog(el).open).toBe(false);
        });

        it('on a press outside the panel, through the scrim', async () => {
            const el = await palette('open');
            const events = listen<CommandPaletteCloseDetail>(el, 'hmi-close');
            // The panel is 576 wide, centred in 1000: x = 20 is on the scrim.
            dialog(el).dispatchEvent(
                new MouseEvent('mousedown', {
                    bubbles: true,
                    composed: true,
                    clientX: 20,
                    clientY: 400,
                }),
            );
            expect(events.map((e) => e.detail)).toEqual([
                { reason: 'backdrop' },
            ]);
        });

        it('not on a press inside the panel', async () => {
            const el = await palette('open');
            const events = listen<CommandPaletteCloseDetail>(el, 'hmi-close');
            dialog(el).dispatchEvent(
                new MouseEvent('mousedown', {
                    bubbles: true,
                    composed: true,
                    clientX: 500,
                    clientY: 200,
                }),
            );
            expect(events).toHaveLength(0);
        });
    });

    describe('matching', () => {
        const type = async (el: HmiCommandPalette, value: string) => {
            el.query = value;
            await el.updateComplete;
            return labels(el);
        };

        it('finds letters in order, not side by side, ignoring case and accents, and each word in any order', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    .commands=${[
                        ...COMMANDS,
                        { value: 'cafe', label: 'Café menu' },
                    ]}
                ></hmi-command-palette>`,
            );
            expect(await type(el, 'nwdoc')).toEqual(['New document']);
            expect(await type(el, 'cafe')).toEqual(['Café menu']);
            expect(await type(el, 'CAFÉ')).toEqual(['Café menu']);
            expect(await type(el, 'doc new')).toEqual(['New document']);
            expect(await type(el, 'doc zzz')).toEqual([]);
        });

        it('ranks the commands, best first, and the groups by their best command', async () => {
            const el = await fixture(
                html`<hmi-command-palette
                    open
                    .commands=${[
                        {
                            value: 'reset',
                            label: 'Reset layout',
                            description: 'Settings stay as they are',
                            group: 'View',
                        },
                        {
                            value: 'theme',
                            label: 'Change theme',
                            group: 'Settings',
                        },
                        {
                            value: 'settings',
                            label: 'Settings',
                            group: 'Settings',
                        },
                        {
                            value: 'sync',
                            label: 'Sync settings',
                            group: 'Settings',
                        },
                    ]}
                ></hmi-command-palette>`,
            );
            expect(await type(el, 'settings')).toEqual([
                'Settings',
                'Sync settings',
                'Reset layout',
            ]);
            expect(parts(el, 'group').map(text)).toEqual(['Settings', 'View']);
            expect(highlighted(el)).toBe(0);
            // With no text, the order is the commands' own.
            expect(await type(el, '')).toEqual([
                'Reset layout',
                'Change theme',
                'Settings',
                'Sync settings',
            ]);
        });

        it('marks the letters of the label that matched', async () => {
            const el = await palette('open');
            await type(el, 'nwdoc');
            const label = options(el)[0]?.querySelector(
                '[part~="option-label"]',
            );
            expect(
                Array.from(
                    label?.querySelectorAll('[part~="match"]') ?? [],
                ).map(text),
            ).toEqual(['N', 'w', 'doc']);
            expect(text(label)).toBe('New document');
            // A match in the keywords marks nothing.
            await type(el, 'directory');
            expect(parts(el, 'match')).toHaveLength(0);
        });

        it('takes a function that ranks, higher first, leaving out 0 and false', async () => {
            const el = await palette('open');
            el.filter = (command) =>
                command.value === 'export-pdf'
                    ? 3
                    : command.value === 'new-doc'
                      ? true
                      : 0;
            expect(await type(el, 'x')).toEqual([
                'Export as PDF',
                'New document',
            ]);
        });
    });

    describe('disabled commands', () => {
        const withDisabled = () =>
            fixture(
                html`<hmi-command-palette
                    open
                    .commands=${[
                        { value: 'a', label: 'A', disabled: true },
                        { value: 'b', label: 'B' },
                        { value: 'c', label: 'C', disabled: true },
                        { value: 'd', label: 'D' },
                    ]}
                ></hmi-command-palette>`,
            );

        it('are listed as disabled, and the arrows skip them', async () => {
            const el = await withDisabled();
            expect(
                options(el).map((option) =>
                    option.getAttribute('aria-disabled'),
                ),
            ).toEqual(['true', null, 'true', null]);
            expect(highlighted(el)).toBe(1);
            await userEvent.keyboard('{ArrowDown}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(3);
            await userEvent.keyboard('{Home}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(1);
        });

        it('are not chosen by a click', async () => {
            const el = await withDisabled();
            const events = log(el);
            await userEvent.click(options(el)[0] as HTMLElement, {
                force: true,
            });
            expect(events).toEqual([]);
            expect(el.open).toBe(true);
        });
    });

    describe('the keyboard and the pointer', () => {
        it('move ten with PageUp and PageDown', async () => {
            const many = Array.from({ length: 25 }, (_, n) => ({
                value: `c${n}`,
                label: `Command ${n}`,
            }));
            const el = await fixture(
                html`<hmi-command-palette open .commands=${many}></hmi-command-palette>`,
            );
            await userEvent.keyboard('{PageDown}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(10);
            await userEvent.keyboard('{PageDown}{PageDown}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(24);
            await userEvent.keyboard('{PageUp}');
            await el.updateComplete;
            expect(highlighted(el)).toBe(14);
        });

        it('draws the ring when the keyboard moved the highlight, not the pointer', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{ArrowDown}');
            await el.updateComplete;
            expect(options(el)[1]?.classList.contains('ring')).toBe(true);
            await userEvent.hover(options(el)[3] as HTMLElement);
            await el.updateComplete;
            expect(highlighted(el)).toBe(3);
            expect(options(el)[3]?.classList.contains('ring')).toBe(false);
        });

        it('chooses on a click, not on a press alone, nor a right press', async () => {
            const el = await palette('open');
            const events = log(el);
            const row = options(el)[2] as HTMLElement;
            row.dispatchEvent(
                new MouseEvent('mousedown', { bubbles: true, composed: true }),
            );
            await userEvent.click(row, { button: 'right' });
            expect(events).toEqual([]);
            expect(el.open).toBe(true);
            await userEvent.click(row);
            expect(events).toEqual([
                'hmi-action {"value":"open-recent"}',
                'hmi-close {"reason":"select"}',
            ]);
        });

        it('keeps the highlight on its command while it stays listed when the commands change', async () => {
            const el = await palette('open');
            await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
            await el.updateComplete;
            expect(labels(el)[highlighted(el)]).toBe('Go to settings');
            el.commands = [...COMMANDS].reverse();
            await el.updateComplete;
            expect(labels(el)[highlighted(el)]).toBe('Go to settings');
            el.commands = COMMANDS.filter((c) => c.value !== 'go-settings');
            await el.updateComplete;
            expect(highlighted(el)).toBe(0);
        });
    });

    describe('naming', () => {
        const names = (el: HmiCommandPalette) => {
            const list = part(el, 'list') as HTMLElement;
            return [dialog(el), input(el), list].map((node) =>
                node.getAttribute('aria-label'),
            );
        };

        it('names the dialog, the field and the list by label, even without a placeholder', async () => {
            const el = await palette('open placeholder="" label="Jump to"');
            expect(names(el)).toEqual(['Jump to', 'Jump to', 'Jump to']);
        });

        it('names them by the host’s aria-label before label', async () => {
            const el = await palette('open aria-label="Go anywhere"');
            expect(names(el)).toEqual([
                'Go anywhere',
                'Go anywhere',
                'Go anywhere',
            ]);
        });

        it('names them by the host’s aria-labelledby', async () => {
            const host = document.createElement('div');
            host.innerHTML = `<span id="palette-name">Jump anywhere</span>
                <hmi-command-palette open aria-labelledby="palette-name"></hmi-command-palette>`;
            document.body.append(host);
            const el = host.querySelector(
                'hmi-command-palette',
            ) as HmiCommandPalette;
            el.commands = COMMANDS;
            await el.updateComplete;
            await new Promise((resolve) => setTimeout(resolve, 0));
            await el.updateComplete;
            const name = document.getElementById('palette-name');
            type Labelled = Element & {
                ariaLabelledByElements?: readonly Element[] | null;
            };
            for (const node of [dialog(el), input(el), part(el, 'list')]) {
                expect((node as Labelled).ariaLabelledByElements).toEqual([
                    name,
                ]);
            }
        });

        it('names a command by its label and description, described by its shortcut, read left to right', async () => {
            const el = await fixture(
                html`<div dir="rtl">
                    <hmi-command-palette
                        open
                        .commands=${COMMANDS}
                    ></hmi-command-palette>
                </div>`,
            );
            const [first, , , fourth] = options(el) as HTMLElement[];
            const read = (node: HTMLElement | undefined, name: string) =>
                el.shadowRoot
                    ?.getElementById(node?.getAttribute(name) ?? '')
                    ?.textContent?.replace(/\s+/g, ' ')
                    .trim();
            expect(read(first, 'aria-describedby')).toBe('');
            expect(read(fourth, 'aria-describedby')).toBe('⌘,');
            const shortcut = fourth?.querySelector(
                '[part~="shortcut"]',
            ) as HTMLElement;
            // Out of the name, which the label and description give.
            expect(shortcut.getAttribute('aria-hidden')).toBe('true');
            expect(first?.hasAttribute('aria-labelledby')).toBe(false);
            expect(getComputedStyle(shortcut).direction).toBe('ltr');
        });
    });

    describe('the status', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it('says No matches outside the list, which is hidden', async () => {
            const el = await palette('open');
            el.query = 'zzz';
            await el.updateComplete;
            const status = part(el, 'empty') as HTMLElement;
            const list = part(el, 'list') as HTMLElement;
            expect(status.getAttribute('role')).toBe('status');
            expect(list.contains(status)).toBe(false);
            expect(list.hidden).toBe(true);
            expect(text(status)).toBe('No matches');
        });

        it('says how many commands are listed once typing pauses', async () => {
            const el = await palette('open results-message="{count} found"');
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const status = part(el, 'empty') as HTMLElement;
            el.query = 'n';
            await el.updateComplete;
            el.query = 'ne';
            await el.updateComplete;
            vi.advanceTimersByTime(400);
            await el.updateComplete;
            expect(text(status)).toBe('');
            vi.advanceTimersByTime(200);
            await el.updateComplete;
            expect(text(status)).toBe(`${labels(el).length} found`);
            // Clearing the text says nothing.
            el.query = '';
            await el.updateComplete;
            vi.advanceTimersByTime(1000);
            await el.updateComplete;
            expect(text(status)).toBe('');
        });

        it('says Searching… while loading, from loading-message or the loading slot, and the list is busy', async () => {
            const el = await palette('open filter="none" loading');
            expect(text(part(el, 'empty'))).toBe('Searching…');
            expect(part(el, 'list')?.getAttribute('aria-busy')).toBe('true');
            el.loadingMessage = 'Asking the server…';
            await el.updateComplete;
            expect(text(part(el, 'empty'))).toBe('Asking the server…');
            const slotted = await fixture(
                html`<hmi-command-palette open loading>
                    <b slot="loading">Wait</b>
                </hmi-command-palette>`,
            );
            const slot = part(slotted, 'empty')?.querySelector('slot');
            expect(slot?.assignedElements().map((n) => n.tagName)).toEqual([
                'B',
            ]);
            el.loading = false;
            await el.updateComplete;
            expect(part(el, 'list')?.hasAttribute('aria-busy')).toBe(false);
            expect(text(part(el, 'empty'))).toBe('');
        });
    });

    describe('the hotkey', () => {
        const press = (
            init: KeyboardEventInit,
            target: EventTarget = document,
        ) => {
            const event = new KeyboardEvent('keydown', {
                bubbles: true,
                composed: true,
                cancelable: true,
                ...init,
            });
            target.dispatchEvent(event);
            return event;
        };

        it('opens the palette after a cancelable hmi-open, and closes it with hmi-close', async () => {
            const el = await palette('hotkey="ctrl+k"');
            const opened = listen(el, 'hmi-open');
            const closed = listen<CommandPaletteCloseDetail>(el, 'hmi-close');
            const event = press({ key: 'k', code: 'KeyK', ctrlKey: true });
            await el.updateComplete;
            expect(event.defaultPrevented).toBe(true);
            expect(opened.map((e) => e.detail)).toEqual([{ reason: 'hotkey' }]);
            expect(opened[0]?.cancelable).toBe(true);
            expect(opened[0]?.composed).toBe(true);
            expect(el.open).toBe(true);
            press({ key: 'k', code: 'KeyK', ctrlKey: true }, input(el));
            await el.updateComplete;
            expect(closed.map((e) => e.detail)).toEqual([{ reason: 'hotkey' }]);
            expect(el.open).toBe(false);
        });

        it('stays closed when hmi-open is cancelled', async () => {
            const el = await palette('hotkey="ctrl+k"');
            el.addEventListener('hmi-open', (e) => e.preventDefault());
            press({ key: 'k', code: 'KeyK', ctrlKey: true });
            await el.updateComplete;
            expect(el.open).toBe(false);
        });

        it('takes mod as Ctrl off Apple systems, and needs exactly its modifiers', async () => {
            const el = await palette('hotkey="mod+k"');
            const opened = listen(el, 'hmi-open');
            press({ key: 'k', code: 'KeyK', ctrlKey: true, shiftKey: true });
            press({ key: 'k', code: 'KeyK' });
            press({ key: 'k', code: 'KeyK', ctrlKey: true, repeat: true });
            expect(opened).toHaveLength(0);
            const apple = /mac|iphone|ipad|ipod/i.test(navigator.platform);
            press({
                key: 'k',
                code: 'KeyK',
                [apple ? 'metaKey' : 'ctrlKey']: true,
            });
            expect(opened).toHaveLength(1);
        });

        it('does nothing without hotkey, or once the page handled the key', async () => {
            const el = await palette();
            const opened = listen(el, 'hmi-open');
            press({ key: 'k', code: 'KeyK', ctrlKey: true });
            el.hotkey = 'ctrl+k';
            const handled = new KeyboardEvent('keydown', {
                key: 'k',
                code: 'KeyK',
                ctrlKey: true,
                bubbles: true,
                cancelable: true,
            });
            handled.preventDefault();
            document.dispatchEvent(handled);
            expect(opened).toHaveLength(0);
            expect(el.open).toBe(false);
        });

        it('opens without error when removed before it rendered, and shows once back', async () => {
            const el = await palette('hotkey="ctrl+k"');
            const parent = el.parentElement as HTMLElement;
            press({ key: 'k', code: 'KeyK', ctrlKey: true });
            el.remove();
            await el.updateComplete;
            expect(dialog(el).open).toBe(false);
            parent.append(el);
            await el.updateComplete;
            expect(dialog(el).matches(':modal')).toBe(true);
        });

        it('stops listening once removed', async () => {
            const el = await palette('hotkey="ctrl+k"');
            const opened = listen(el, 'hmi-open');
            el.remove();
            press({ key: 'k', code: 'KeyK', ctrlKey: true });
            expect(opened).toHaveLength(0);
        });
    });
});

describe('CommandPalette (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onAction = vi.fn();
        const onClose = vi.fn();
        const onInput = vi.fn();
        await act(async () => {
            root.render(
                createElement(CommandPalette, {
                    open: true,
                    commands: COMMANDS,
                    placeholder: 'Search…',
                    onAction,
                    onClose,
                    onInput,
                }),
            );
        });
        const el = host.querySelector(
            'hmi-command-palette',
        ) as HmiCommandPalette;
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(el.commands).toBe(COMMANDS);
        expect(input(el).placeholder).toBe('Search…');
        await userEvent.keyboard('fol');
        await el.updateComplete;
        expect(onInput).toHaveBeenCalledTimes(3);
        expect(onInput.mock.calls[2]?.[0].detail).toEqual({ value: 'fol' });
        await userEvent.keyboard('{Enter}');
        expect(onAction).toHaveBeenCalledOnce();
        expect(onAction.mock.calls[0]?.[0].detail).toEqual({
            value: 'new-folder',
        });
        expect(onClose).toHaveBeenCalledOnce();
        expect(onClose.mock.calls[0]?.[0].detail).toEqual({ reason: 'select' });
        await act(async () => root.unmount());
    });

    it('fires onOpen for the hotkey', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const onOpen = vi.fn();
        await act(async () => {
            root.render(
                createElement(CommandPalette, {
                    hotkey: 'ctrl+k',
                    commands: COMMANDS,
                    onOpen,
                }),
            );
        });
        document.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'k',
                code: 'KeyK',
                ctrlKey: true,
                bubbles: true,
                cancelable: true,
            }),
        );
        expect(onOpen).toHaveBeenCalledOnce();
        expect(onOpen.mock.calls[0]?.[0].detail).toEqual({ reason: 'hotkey' });
        const el = host.querySelector(
            'hmi-command-palette',
        ) as HmiCommandPalette;
        await el.updateComplete;
        expect(el.open).toBe(true);
        await act(async () => root.unmount());
    });
});
