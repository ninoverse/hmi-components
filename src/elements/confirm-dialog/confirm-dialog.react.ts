import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import {
    type ConfirmDialogCancelDetail,
    type ConfirmDialogConfirmDetail,
    HmiConfirmDialog,
} from './confirm-dialog.js';

export type {
    ConfirmDialogCancelDetail,
    ConfirmDialogConfirmDetail,
    ConfirmDialogVariant,
} from './confirm-dialog.js';

/**
 * React wrapper for `<hmi-confirm-dialog>`.
 *
 * Cancel, Escape and the `--close` command close it after `onCancel`, whose
 * `event.detail.reason` says which; set `open` to `false` from it, so the prop
 * follows, or call `event.preventDefault()` to keep it open. A press on the
 * backdrop does nothing. `onConfirm` leaves it open: set `loading` while the
 * work runs, then `open` to `false`. The title is `heading` or a child with
 * `slot="title"`, the message `description` or a child with
 * `slot="description"`, and other children go under the message.
 *
 * @example
 * <ConfirmDialog open={open} heading="Delete?" variant="danger" onCancel={close} onConfirm={remove} />
 */
export const ConfirmDialog = createComponent({
    tagName: 'hmi-confirm-dialog',
    elementClass: HmiConfirmDialog,
    react: React,
    displayName: 'ConfirmDialog',
    events: {
        onCancel: 'hmi-cancel' as EventName<
            CustomEvent<ConfirmDialogCancelDetail>
        >,
        onConfirm: 'hmi-confirm' as EventName<
            CustomEvent<ConfirmDialogConfirmDetail>
        >,
    },
});
