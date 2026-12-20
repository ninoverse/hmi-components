import { html, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import { toggleEmpty } from './dom.js';

/* The list of options that hmi-select, hmi-combobox and hmi-command-palette
   open: a `listbox` of `option` rows the element renders itself, while focus
   stays on its field, whose `aria-activedescendant` is the highlighted row.
   The rows are drawn as hmi-menu-item's, from `listboxStyles`. */

/** What a row needs of an option. */
export interface ListboxRowOption {
    value: string;
    label: string;
    description?: string;
    disabled?: boolean;
}

/** How a row is drawn, and what it tells the element. */
export interface ListboxRow {
    /** The option's position in the rendered list: the row's id is `option-<index>`. */
    index: number;
    /** It is the option the element holds: a check mark, and `aria-selected`. */
    chosen: boolean;
    /** It is highlighted. */
    active: boolean;
    /** The keyboard moved the highlight there: it draws the ring. */
    ring: boolean;
    /** Whether the row has a description line, from `description` or a `description-<value>` slot. */
    described: boolean;
    /** The pointer moved over the row, which isn't disabled. */
    onHover: (index: number) => void;
    /** The row was clicked. */
    onPick: (index: number) => void;
    /** Whether the row keeps the leading column for a check mark: a list where nothing is chosen, such as the command palette's, leaves it out. @default true */
    check?: boolean;
    /** The label as drawn, such as with the matched letters marked: the fallback of the `label-<value>` slot. @default the option's `label` */
    labelContent?: unknown;
    /** A trailing hint such as a keyboard shortcut, drawn left to right: the fallback of the `shortcut-<value>` slot. It describes the row, as hmi-menu-item's does, out of its name: the label and the description. Without it, the row has no shortcut slot. */
    shortcut?: string | undefined;
}

/** How many options PageUp and PageDown move by. */
export const PAGE = 10;

const checkMark = html`<svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <path d="M3 8.5l3 3 7-7" />
</svg>`;

/** The positions of the options that can be chosen. */
export function enabledIndexes(options: readonly ListboxRowOption[]): number[] {
    return options.flatMap((option, index) => (option.disabled ? [] : [index]));
}

/**
 * Where a key moves the highlight in an open list, over the `enabled`
 * positions, from the highlighted `active` one, without wrapping: the arrows
 * by one, PageUp and PageDown by {@link PAGE}, Home and End to the ends.
 * `undefined` for any other key, or a list with nothing to choose.
 */
export function moveHighlight(
    key: string,
    enabled: readonly number[],
    active: number,
): number | undefined {
    if (enabled.length === 0) return undefined;
    const at = enabled.indexOf(active);
    const last = enabled.length - 1;
    const to = (i: number) => enabled[Math.max(0, Math.min(i, last))];
    switch (key) {
        case 'ArrowDown':
            return to(at + 1);
        case 'ArrowUp':
            return to(at < 0 ? 0 : at - 1);
        case 'PageDown':
            return to(at + PAGE);
        case 'PageUp':
            return to(at - PAGE);
        case 'Home':
            return enabled[0];
        case 'End':
            return enabled[last];
        default:
            return undefined;
    }
}

/**
 * Scrolls row `option-<index>` of `root` into view inside its list: to the
 * list's middle as it opens, else only as far as it takes. `container` keeps
 * the page where it is, where the browser has it.
 */
export function revealOption(
    root: ParentNode,
    index: number,
    block: 'center' | 'nearest',
): void {
    root.querySelector<HTMLElement>(`#option-${index}`)?.scrollIntoView({
        block,
        inline: 'nearest',
        container: 'nearest',
    } as ScrollIntoViewOptions);
}

/**
 * One row: a leading column with the chosen option's check mark, an
 * `icon-<value>` slot, the label (`label-<value>`) and, when `described`,
 * a description line (`description-<value>`), and, when the row has a
 * `shortcut`, a trailing hint (`shortcut-<value>`). The pointer highlights it
 * as it moves, so a row that scrolls under a still pointer doesn't take the
 * highlight, and a touch doesn't either.
 */
export function renderListboxOption(
    option: ListboxRowOption,
    row: ListboxRow,
): TemplateResult {
    const classes = ['option'];
    if (row.active) classes.push(row.ring ? 'active ring' : 'active');
    const id = `option-${row.index}`;
    const shortcut = row.shortcut !== undefined;
    return html`<div
        id=${id}
        part="option"
        class=${classes.join(' ')}
        role="option"
        aria-selected=${row.chosen ? 'true' : 'false'}
        aria-disabled=${ifDefined(option.disabled ? 'true' : undefined)}
        aria-describedby=${ifDefined(shortcut ? `${id}-shortcut` : undefined)}
        @pointermove=${(event: PointerEvent) => {
            if (event.pointerType === 'touch' || option.disabled) return;
            if (!row.active) row.onHover(row.index);
        }}
        @click=${() => {
            if (!option.disabled) row.onPick(row.index);
        }}
        >${
            row.check === false
                ? nothing
                : html`<span part="check" class="check" aria-hidden="true"
                      >${row.chosen ? checkMark : nothing}</span
                  >`
        }<span part="icon" class="icon" hidden
            ><slot
                name=${`icon-${option.value}`}
                @slotchange=${(e: Event) => toggleEmpty(e, false)}
            ></slot></span
        ><span class="text"
            ><span part="option-label" class="option-label"
                ><slot name=${`label-${option.value}`}
                    >${row.labelContent ?? option.label}</slot
                ></span
            >${
                row.described
                    ? html`<span
                          part="description"
                          class="description"
                          ?hidden=${option.description == null}
                          ><slot
                              name=${`description-${option.value}`}
                              @slotchange=${(e: Event) =>
                                  toggleEmpty(e, option.description != null)}
                              >${option.description}</slot
                          ></span
                      >`
                    : nothing
            }</span
        >${
            !shortcut
                ? nothing
                : html`<span
                      id=${`${id}-shortcut`}
                      part="shortcut"
                      class="shortcut"
                      aria-hidden="true"
                      ?hidden=${!row.shortcut}
                      ><slot
                          name=${`shortcut-${option.value}`}
                          @slotchange=${(e: Event) =>
                              toggleEmpty(e, !!row.shortcut)}
                          >${row.shortcut}</slot
                      ></span
                  >`
        }</div
    >`;
}
