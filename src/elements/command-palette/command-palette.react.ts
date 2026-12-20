import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type CommandPaletteActionDetail,
    type CommandPaletteCloseDetail,
    type CommandPaletteInputDetail,
    type CommandPaletteOpenDetail,
    HmiCommandPalette,
} from './command-palette.js';

export type {
    CommandPaletteActionDetail,
    CommandPaletteCloseDetail,
    CommandPaletteCloseReason,
    CommandPaletteCommand,
    CommandPaletteFilter,
    CommandPaletteFilterFn,
    CommandPaletteInputDetail,
    CommandPaletteOpenDetail,
} from './command-palette.js';

/**
 * React wrapper for `<hmi-command-palette>`.
 *
 * The palette closes itself on Escape, a press outside it, a chosen command and
 * its `hotkey`, after `onClose` (`event.detail.reason` is `escape`, `backdrop`,
 * `select`, `hotkey` or `command`): set `open` to `false` from it, as
 * `onOpenChange={setOpen}` did, so the prop follows, or call
 * `event.preventDefault()` to keep it open. With `hotkey`, such as `mod+k`, it
 * opens itself after `onOpen`: set `open` to `true` from it. `onAction` replaces
 * the palette's `onAction` and each command's `onSelect`: read
 * `event.detail.value`, the command's `value` (v5's `id`). `commands` is a
 * property, an icon is a child with `slot="icon-<value>"`, and `emptyMessage` has
 * an `empty` slot.
 *
 * @example
 * <CommandPalette
 *   open={open}
 *   hotkey="mod+k"
 *   commands={commands}
 *   onOpen={() => setOpen(true)}
 *   onAction={(e) => run(e.detail.value)}
 *   onClose={() => setOpen(false)}
 * />
 */
export const CommandPalette = createComponent({
    tagName: 'hmi-command-palette',
    elementClass: HmiCommandPalette,
    react: React,
    displayName: 'CommandPalette',
    events: {
        onOpen: 'hmi-open' as EventName<CustomEvent<CommandPaletteOpenDetail>>,
        onClose: 'hmi-close' as EventName<
            CustomEvent<CommandPaletteCloseDetail>
        >,
        onAction: 'hmi-action' as EventName<
            CustomEvent<CommandPaletteActionDetail>
        >,
        onInput: 'hmi-input' as EventName<
            CustomEvent<CommandPaletteInputDetail>
        >,
    },
});
