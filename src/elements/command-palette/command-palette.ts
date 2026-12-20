import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { type DialogCloseReason, HmiDialogBase } from '../shared/dialog.js';
import { emit } from '../shared/events.js';
import { fuzzyMatch, type MatchRange } from '../shared/fuzzy.js';
import {
    enabledIndexes,
    moveHighlight,
    renderListboxOption,
    revealOption,
} from '../shared/listbox.js';
import { listboxStyles } from '../shared/listbox.styles.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './command-palette.styles.js';

/** One command of the palette. */
export interface CommandPaletteCommand {
    /** The command's id: what `hmi-action` reports when it is chosen, and the key of its slots. */
    value: string;
    /** The command's text, shown and matched while searching, and its accessible name. Plain text, or the fallback of the `label-<value>` slot. */
    label: string;
    /** A second line, also matched while searching, for less. Plain text, or the fallback of the `description-<value>` slot. */
    description?: string;
    /** A trailing hint such as a keyboard shortcut, read left to right. Plain text, or the fallback of the `shortcut-<value>` slot. */
    shortcut?: string;
    /** The heading the command is listed under. Each group is listed once, where its first command is. */
    group?: string;
    /** Extra terms matched while searching, for less than the label and more than the description. */
    keywords?: readonly string[];
    /** Listed, but skipped by the arrows and not chosen. */
    disabled?: boolean;
}

/**
 * Says how well a command matches what was typed: a number, higher first, or
 * `true`; `0`, `false` or less leaves it out.
 */
export type CommandPaletteFilterFn = (
    command: CommandPaletteCommand,
    query: string,
) => number | boolean;

/** How the typed text filters the commands. */
export type CommandPaletteFilter = 'fuzzy' | 'none' | CommandPaletteFilterFn;

/** Why the palette is closing: the user pressed Escape, pressed outside it, chose a command, pressed a button with `command="--close"`, or pressed the `hotkey`. */
export type CommandPaletteCloseReason = DialogCloseReason | 'select' | 'hotkey';

/** Detail of `hmi-close`. */
export interface CommandPaletteCloseDetail {
    reason: CommandPaletteCloseReason;
}

/** Detail of `hmi-open`: what opened it. */
export interface CommandPaletteOpenDetail {
    reason: 'hotkey';
}

/** Detail of `hmi-action`: the `value` of the command that was chosen. */
export interface CommandPaletteActionDetail {
    value: string;
}

/** Detail of `hmi-input`: the text now in the search field. */
export interface CommandPaletteInputDetail {
    value: string;
}

const searchIcon = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    aria-hidden="true"
>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L13.5 13.5" />
</svg>`;

const keepFocus = (event: Event) => event.preventDefault();

/** How long typing pauses before the status says how many commands are listed. */
const ANNOUNCE_DELAY = 500;

interface Listed {
    command: CommandPaletteCommand;
    marks: readonly MatchRange[];
}

interface Group {
    name: string | undefined;
    items: { listed: Listed; index: number }[];
}

/* Whether a key press is the hotkey, such as `mod+k`: `mod` is ⌘ on Apple
   systems and Ctrl elsewhere. The key is compared by what it types, and by
   the physical key for a letter or a digit, which Alt or Option changes. */
function matchesHotkey(hotkey: string, event: KeyboardEvent): boolean {
    const parts = hotkey
        .toLowerCase()
        .split('+')
        .map((part) => part.trim());
    const key = parts.pop();
    if (!key) return false;
    const apple = /mac|iphone|ipad|ipod/i.test(navigator.platform);
    const want = { ctrl: false, meta: false, alt: false, shift: false };
    for (const part of parts) {
        if (part === 'mod') want[apple ? 'meta' : 'ctrl'] = true;
        else if (part === 'ctrl' || part === 'control') want.ctrl = true;
        else if (part === 'meta' || part === 'cmd' || part === 'command')
            want.meta = true;
        else if (part === 'alt' || part === 'option') want.alt = true;
        else if (part === 'shift') want.shift = true;
        else return false;
    }
    if (
        event.ctrlKey !== want.ctrl ||
        event.metaKey !== want.meta ||
        event.altKey !== want.alt ||
        event.shiftKey !== want.shift
    )
        return false;
    const name = key === 'space' ? ' ' : key;
    if (event.key.toLowerCase() === name) return true;
    if (/^[a-z]$/.test(name)) return event.code === `Key${name.toUpperCase()}`;
    if (/^[0-9]$/.test(name)) return event.code === `Digit${name}`;
    return false;
}

/* The label as drawn, with the ranges the text matched marked. */
function markLabel(
    label: string,
    marks: readonly MatchRange[],
): TemplateResult | string {
    if (marks.length === 0) return label;
    const parts: (TemplateResult | string)[] = [];
    let at = 0;
    for (const [start, end] of marks) {
        if (start > at) parts.push(label.slice(at, start));
        parts.push(
            html`<mark part="match" class="match"
                >${label.slice(start, end)}</mark
            >`,
        );
        at = end;
    }
    if (at < label.length) parts.push(label.slice(at));
    return html`${parts}`;
}

/**
 * Command palette: a search field over a list of commands, in a modal dialog. It
 * is a native `<dialog>` opened with `showModal()`, so the page behind it is inert
 * and focus is trapped inside; the page also stops scrolling while it is open, and
 * focus goes back to what had it when it closes.
 *
 * The palette owns its closing, as modal and drawer do. Escape, a press outside
 * it, choosing a command, the `hotkey` and the invoker command `--close` fire the
 * cancelable `hmi-close` with the `reason` (`escape`, `backdrop`, `select`,
 * `hotkey` or `command`), then close it; `preventDefault()` keeps it open.
 * Choosing a command fires `hmi-action` with its `value`, and then `hmi-close`. A
 * `<button commandfor="id" command="--open">` opens it with no script.
 *
 * `hotkey` opens it from anywhere on the page, and closes it, such as
 * `hotkey="mod+k"`, where `mod` is ⌘ on Apple systems and Ctrl elsewhere. Opening
 * that way fires the cancelable `hmi-open` with `reason: 'hotkey'` first, so a page
 * that holds `open` in its own state can follow it, or keep it closed with
 * `preventDefault()`. Without `hotkey`, the page listens for its own keys.
 *
 * `commands` is a property: `{ value, label, description?, shortcut?, group?,
 * keywords?, disabled? }`. Their text is plain; for richer content slot an element
 * named `label-<value>`, `description-<value>`, `shortcut-<value>` or, for a
 * leading icon, `icon-<value>`. Each group is listed once, under its heading,
 * where its first command is, and is a `group` of the list named by it; commands
 * without a group are listed together where the first of them is. Groups are
 * set off by dividers, as a menu's are; `heading-line` draws a line after each
 * heading instead, as `hmi-menu-group`'s does. A disabled command is listed,
 * but the arrows skip it and it can't be chosen.
 *
 * Opening clears the search text and highlights the first command, and focus goes
 * to the field. The field is a combobox: typing filters the commands, the arrows
 * move the highlight (it stops at the first and the last), PageUp and PageDown
 * move it ten, Home and End jump to the ends, Enter chooses the highlighted one
 * (not while an input method is composing), and the pointer highlights what it
 * moves over and chooses on a click. The highlighted command is the active
 * descendant, scrolled into view, and keeps the highlight while it stays listed
 * when `commands` changes. A command is named by its label and description; its
 * shortcut describes it.
 *
 * `filter` is `fuzzy` by default: each word of the text must appear in a command's
 * label, keywords or description, letter by letter in order, ignoring case and
 * accents, so `nwdoc` finds "New document". With text, the commands are ranked,
 * best first: by where the letters fall in the label (its start, the start of a
 * word, side by side), then the keywords, then the description, and the groups
 * follow their best command; the letters that matched in the label are marked, as
 * the `match` part. `none` leaves the commands as they are, for a page that
 * searches them itself and sets `commands` in response to `hmi-input`, with
 * `loading` while it waits. As a property, `filter` may be a function of the
 * command and the trimmed text that returns a rank: higher first, `0` or `false`
 * leaves the command out.
 *
 * A polite status says "No matches" (`empty-message`) or, while `loading`,
 * "Searching…" (`loading-message`), and once typing pauses, how many commands are
 * listed (`results-message`). `query` is the text in the field: it fires
 * `hmi-input` per keystroke, and setting it from code sets the text without
 * firing. The dialog, the field and the list are named by the host's
 * `aria-labelledby`, else its `aria-label`, else `label`.
 *
 * @tag hmi-command-palette
 * @slot empty - Shown when no command matches. Defaults to `empty-message`.
 * @slot loading - Shown while `loading`. Defaults to `loading-message`.
 * @slot label-<value> - Rich label for the command with that value.
 * @slot description-<value> - Rich second line for the command with that value.
 * @slot icon-<value> - Leading icon for the command with that value.
 * @slot shortcut-<value> - Trailing hint for the command with that value.
 * @fires {CustomEvent<CommandPaletteOpenDetail>} hmi-open - The `hotkey` was pressed while the palette is closed, before it opens. Cancelable: `preventDefault()` keeps it closed.
 * @fires {CustomEvent<CommandPaletteCloseDetail>} hmi-close - Escape, a press outside the palette, a chosen command, the `hotkey` or the `--close` command, before the palette closes. Cancelable: `preventDefault()` keeps it open.
 * @fires {CustomEvent<CommandPaletteActionDetail>} hmi-action - A command was chosen: the pointer clicked it, or Enter chose the highlighted one.
 * @fires {CustomEvent<CommandPaletteInputDetail>} hmi-input - The user changed the text in the search field.
 * @csspart base - The `<dialog>`.
 * @csspart panel - The `<dialog>`, under its panel-group name.
 * @csspart searchbox - The row of the search icon and the field.
 * @csspart search-icon - The magnifier.
 * @csspart input - The search field.
 * @csspart list - The scrolling list of commands.
 * @csspart group - A group's heading.
 * @csspart option - One command's row. The highlighted one has the `active` class.
 * @csspart icon - A command's leading icon.
 * @csspart option-label - A command's label.
 * @csspart match - The letters of a label that matched the text.
 * @csspart description - A command's second line.
 * @csspart shortcut - A command's trailing hint.
 * @csspart empty - The status: the message shown when no command matches, or while loading.
 *
 * @example
 * <hmi-command-palette hotkey="mod+k"></hmi-command-palette>
 * const palette = document.querySelector('hmi-command-palette');
 * palette.commands = [{ value: 'new-doc', label: 'New document', group: 'Create' }];
 * palette.addEventListener('hmi-open', () => (palette.open = true));
 * palette.addEventListener('hmi-close', () => (palette.open = false));
 * palette.addEventListener('hmi-action', (e) => run(e.detail.value));
 */
@customElement('hmi-command-palette')
export class HmiCommandPalette extends HmiDialogBase {
    static override styles = [
        baseStyles,
        listboxStyles,
        visuallyHiddenStyles,
        styles,
    ];

    /** The commands, in order. Set it as a property. @default [] */
    @property({ type: Array, attribute: false })
    accessor commands: readonly CommandPaletteCommand[] = [];

    /** The text in the search field. It is cleared each time the palette opens. @default '' */
    @property() accessor query = '';

    /** How the text filters the commands: `fuzzy`, `none` or, as a property, a function of the command and the text that returns a rank. @default 'fuzzy' */
    @property() accessor filter: CommandPaletteFilter = 'fuzzy';

    /** The keys that open and close the palette from anywhere on the page, such as `mod+k` (⌘K on Apple systems, Ctrl+K elsewhere). @default '' */
    @property() accessor hotkey = '';

    /** Draws a line after each group's heading instead of the divider above the group. @default false */
    @property({ type: Boolean, reflect: true, attribute: 'heading-line' })
    accessor headingLine = false;

    /** The commands are on their way, such as from a server: the list is busy and the status shows `loading-message`. @default false */
    @property({ type: Boolean }) accessor loading = false;

    /** Search field placeholder. @default 'Type a command or search…' */
    @property() accessor placeholder = 'Type a command or search…';

    /** Text shown when no command matches, or the `empty` slot. @default 'No matches' */
    @property({ attribute: 'empty-message' }) accessor emptyMessage =
        'No matches';

    /** Text shown while `loading`, or the `loading` slot. @default 'Searching…' */
    @property({ attribute: 'loading-message' }) accessor loadingMessage =
        'Searching…';

    /** What the status says once typing pauses; `{count}` is the number of commands listed. @default 'Commands: {count}' */
    @property({ attribute: 'results-message' }) accessor resultsMessage =
        'Commands: {count}';

    /** The accessible name of the dialog, its field and its list, unless the host's `aria-labelledby` or `aria-label` names it. @default 'Command palette' */
    @property() accessor label = 'Command palette';

    // The value of the highlighted command, or undefined for the first one.
    @state() private accessor highlighted: string | undefined;
    // Whether the keyboard moved the highlight last, which draws the ring.
    @state() private accessor byKeyboard = false;
    // What the status says of the count, once typing pauses.
    @state() private accessor announcement = '';

    @query('dialog') private accessor dialogNode!: HTMLDialogElement | null;
    @query('.input') private accessor input!: HTMLInputElement | null;
    @query('.listbox') private accessor listbox!: HTMLElement | null;

    readonly #aria = new HostAriaController(this, () => this.dialogNode);

    #listeners: AbortController | undefined;
    #announceTimer: ReturnType<typeof setTimeout> | undefined;
    // Whether the highlight is scrolled into view after the next update.
    #reveal = false;

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.#listeners = new AbortController();
        document.addEventListener('keydown', (event) => this.#onHotkey(event), {
            signal: this.#listeners.signal,
        });
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
        clearTimeout(this.#announceTimer);
    }

    override willUpdate(changed: PropertyValues): void {
        // Opening starts a new search; a palette that is open from the start keeps
        // the text it was given.
        if (this.hasUpdated && changed.has('open') && this.open) {
            this.query = '';
            this.highlighted = undefined;
            this.byKeyboard = false;
            this.#reveal = true;
        } else if (changed.has('query')) {
            this.highlighted = undefined;
            this.#reveal = true;
        }
        if (changed.has('open') && !this.open) {
            clearTimeout(this.#announceTimer);
            this.announcement = '';
        }
        super.willUpdate(changed);
    }

    protected override updated(changed: PropertyValues): void {
        super.updated(changed);
        if (isServer) return;
        // The field and the list are named as the dialog is, by the host's
        // `aria-labelledby` too, which reaches the dialog as elements.
        const dialog = this.dialogNode as
            | (HTMLDialogElement & {
                  ariaLabelledByElements?: readonly Element[] | null;
              })
            | null;
        for (const node of [this.input, this.listbox]) {
            if (node && dialog)
                (
                    node as HTMLElement & {
                        ariaLabelledByElements?: readonly Element[] | null;
                    }
                ).ariaLabelledByElements =
                    dialog.ariaLabelledByElements ?? null;
        }
        if (
            this.open &&
            (changed.has('query') ||
                changed.has('commands') ||
                changed.has('loading'))
        )
            this.#scheduleAnnouncement();
        if (this.#reveal && this.open) {
            this.#reveal = false;
            const active = this.#active(this.#listed());
            if (active >= 0) revealOption(this.renderRoot, active, 'nearest');
        }
    }

    // Once typing pauses, the status says how many commands are listed.
    #scheduleAnnouncement(): void {
        clearTimeout(this.#announceTimer);
        this.announcement = '';
        if (!this.query.trim() || this.loading) return;
        this.#announceTimer = setTimeout(() => {
            const count = this.#listed().length;
            if (this.open && count > 0 && !this.loading)
                this.announcement = this.resultsMessage.replace(
                    '{count}',
                    String(count),
                );
        }, ANNOUNCE_DELAY);
    }

    #onHotkey(event: KeyboardEvent): void {
        if (!this.hotkey || event.repeat || event.defaultPrevented) return;
        if (!matchesHotkey(this.hotkey, event)) return;
        event.preventDefault();
        if (this.open) {
            this.requestClose('hotkey');
            return;
        }
        const proceed = emit<CommandPaletteOpenDetail>(
            this,
            'hmi-open',
            { reason: 'hotkey' },
            { cancelable: true },
        );
        if (proceed) this.open = true;
    }

    #cache:
        | {
              commands: readonly CommandPaletteCommand[];
              query: string;
              filter: CommandPaletteFilter;
              listed: Listed[];
          }
        | undefined;

    // The commands the text leaves, ranked, in the order they are drawn: each
    // group once, where its first or best command is. Kept until the
    // commands, the text or the filter change.
    #listed(): Listed[] {
        const { commands, query, filter } = this;
        const cache = this.#cache;
        if (
            cache?.commands === commands &&
            cache.query === query &&
            cache.filter === filter
        )
            return cache.listed;
        const listed = this.#rank();
        this.#cache = { commands, query, filter, listed };
        return listed;
    }

    #rank(): Listed[] {
        const filter = this.filter;
        const text = this.query.trim();
        let ranked: (Listed & { score: number })[];
        if (!text || filter === 'none') {
            ranked = this.commands.map((command) => ({
                command,
                marks: [],
                score: 0,
            }));
        } else if (typeof filter === 'function') {
            ranked = this.commands.flatMap((command) => {
                const rank = Number(filter(command, text));
                return rank > 0 ? [{ command, marks: [], score: rank }] : [];
            });
        } else {
            ranked = this.commands.flatMap((command) => {
                const match = fuzzyMatch(text, command.label, [
                    ...(command.keywords ?? []).map((keyword) => ({
                        text: keyword,
                        weight: 0.85,
                    })),
                    ...(command.description
                        ? [{ text: command.description, weight: 0.7 }]
                        : []),
                ]);
                return match
                    ? [{ command, marks: match.marks, score: match.score }]
                    : [];
            });
        }
        // A stable sort keeps the commands' own order between equal ranks.
        if (text && filter !== 'none') ranked.sort((a, b) => b.score - a.score);
        const groups = new Map<string | undefined, Listed[]>();
        for (const item of ranked) {
            const name = item.command.group || undefined;
            const group = groups.get(name);
            const listed = { command: item.command, marks: item.marks };
            if (group) group.push(listed);
            else groups.set(name, [listed]);
        }
        return [...groups.values()].flat();
    }

    #groups(listed: readonly Listed[]): Group[] {
        const groups: Group[] = [];
        listed.forEach((item, index) => {
            const name = item.command.group || undefined;
            const last = groups.at(-1);
            if (last && last.name === name)
                last.items.push({ listed: item, index });
            else groups.push({ name, items: [{ listed: item, index }] });
        });
        return groups;
    }

    // The highlighted position: the highlighted command while it is listed and
    // can be chosen, else the first one that can; -1 when none can.
    #active(listed: readonly Listed[]): number {
        const enabled = enabledIndexes(listed.map(({ command }) => command));
        if (enabled.length === 0) return -1;
        const at = listed.findIndex(
            ({ command }) =>
                command.value === this.highlighted && !command.disabled,
        );
        return at >= 0 ? at : (enabled[0] as number);
    }

    // The command is told to the consumer, and then the palette closes.
    #commit(command: CommandPaletteCommand): void {
        emit<CommandPaletteActionDetail>(this, 'hmi-action', {
            value: command.value,
        });
        this.requestClose('select');
    }

    #onInput(event: Event): void {
        this.query = (event.target as HTMLInputElement).value;
        emit<CommandPaletteInputDetail>(this, 'hmi-input', {
            value: this.query,
        });
    }

    #onKeydown(event: KeyboardEvent): void {
        const listed = this.#listed();
        const active = this.#active(listed);
        if (event.key === 'Enter') {
            const item = listed[active];
            // Enter that ends an input method's composition is not a choice.
            if (!item || event.isComposing) return;
            event.preventDefault();
            this.#commit(item.command);
            return;
        }
        const next = moveHighlight(
            event.key,
            enabledIndexes(listed.map(({ command }) => command)),
            active,
        );
        if (next === undefined) return;
        event.preventDefault();
        this.highlighted = listed[next]?.command.value;
        this.byKeyboard = true;
        this.#reveal = true;
    }

    #onHover = (index: number): void => {
        this.highlighted = this.#listed()[index]?.command.value;
        this.byKeyboard = false;
    };

    #onPick = (index: number): void => {
        const item = this.#listed()[index];
        if (item) this.#commit(item.command);
    };

    #renderOption(item: Listed, index: number, active: number) {
        const { command, marks } = item;
        return renderListboxOption(command, {
            index,
            // The highlight is the selection, as the field's active descendant.
            chosen: index === active,
            active: index === active,
            ring: this.byKeyboard,
            described: true,
            check: false,
            labelContent: markLabel(command.label, marks),
            shortcut: command.shortcut ?? '',
            onHover: this.#onHover,
            onPick: this.#onPick,
        });
    }

    #renderStatus(listed: readonly Listed[]): TemplateResult {
        const message = this.loading
            ? html`<slot name="loading">${this.loadingMessage}</slot>`
            : listed.length === 0
              ? html`<slot name="empty">${this.emptyMessage}</slot>`
              : nothing;
        return html`<div
            part="empty"
            class=${message === nothing ? 'empty idle' : 'empty'}
            role="status"
        >
            ${message}<span class="visually-hidden">${this.announcement}</span>
        </div>`;
    }

    override render() {
        const listed = this.#listed();
        const active = this.#active(listed);
        const hostLabel = this.#aria.aria('aria-label');
        const name =
            (hostLabel === nothing ? undefined : hostLabel) ||
            this.label ||
            undefined;
        return this.renderDialog(
            html`<div part="searchbox" class="searchbox">
                    <span part="search-icon" class="search-icon"
                        >${searchIcon}</span
                    >
                    <input
                        part="input"
                        class="input"
                        type="text"
                        role="combobox"
                        aria-label=${ifDefined(name)}
                        aria-expanded="true"
                        aria-autocomplete="list"
                        aria-controls="list"
                        aria-activedescendant=${ifDefined(
                            active >= 0 ? `option-${active}` : undefined,
                        )}
                        placeholder=${this.placeholder}
                        autocomplete="off"
                        spellcheck="false"
                        autofocus
                        value=${this.query}
                        .value=${live(this.query)}
                        @input=${this.#onInput}
                        @keydown=${this.#onKeydown}
                    />
                </div>
                <div
                    id="list"
                    part="list"
                    class="list listbox"
                    role="listbox"
                    aria-label=${ifDefined(name)}
                    aria-busy=${ifDefined(this.loading ? 'true' : undefined)}
                    ?hidden=${listed.length === 0}
                    @mousedown=${keepFocus}
                >
                    ${this.#groups(listed).map((group, n) =>
                        group.name === undefined
                            ? group.items.map(({ listed: item, index }) =>
                                  this.#renderOption(item, index, active),
                              )
                            : html`<div
                                  role="group"
                                  class="group-box"
                                  aria-labelledby=${`group-${n}`}
                              >
                                  <div
                                      id=${`group-${n}`}
                                      part="group"
                                      class="group"
                                  >
                                      ${group.name}
                                  </div>
                                  ${group.items.map(({ listed: item, index }) =>
                                      this.#renderOption(item, index, active),
                                  )}
                              </div>`,
                    )}
                </div>
                ${this.#renderStatus(listed)}`,
            { label: name },
        );
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-command-palette': HmiCommandPalette;
    }
}
