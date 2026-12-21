import { createComponent, type EventName } from '@lit/react';
import * as React from 'react';
import { HmiToast, type ToastDismissDetail } from './toast.js';

export type {
    ToastAction,
    ToastContent,
    ToastDismissDetail,
    ToastOptions,
    ToastPlacement,
    ToastVariant,
} from './toast.js';
export { toast } from './toast.js';

/**
 * React wrapper for `<hmi-toast>`: the toast stack. Mount one near your app root
 * and raise toasts from anywhere with the `toast` object, which this module
 * re-exports, as v5 did. `title` and `body` are text, or a DOM node you built,
 * where v5 took any `ReactNode`: render into a detached element and pass it.
 * `onDismiss` receives the event when the user presses a toast's close button, and
 * `event.preventDefault()` keeps the toast; v5 had no such callback. `placement`,
 * `max`, `label`, `hotkey` and `variantLabels` are new in v6, and so is a toast's
 * `action`, a button that runs a callback.
 *
 * @example
 * <ToastHost placement="top-center" hotkey="F8" />
 * // elsewhere
 * toast.success('Saved', 'Changes synced to the cloud.');
 * toast.info('Message archived', undefined, {
 *     action: { label: 'Undo', onAction: () => restore(message) },
 * });
 */
export const ToastHost = createComponent({
    tagName: 'hmi-toast',
    elementClass: HmiToast,
    react: React,
    displayName: 'ToastHost',
    events: {
        onDismiss: 'hmi-dismiss' as EventName<CustomEvent<ToastDismissDetail>>,
    },
});
