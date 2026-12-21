import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import '../modal/modal.js';
import './toast.js';
import type { HmiToast, ToastDismissDetail, ToastPlacement } from './toast.js';
import { toast } from './toast.js';

type Args = Pick<
    HmiToast,
    'dismissLabel' | 'label' | 'placement' | 'max' | 'hotkey'
>;

const placements: ToastPlacement[] = [
    'bottom-end',
    'bottom-start',
    'bottom-center',
    'top-end',
    'top-start',
    'top-center',
];

/* Toast has no rendered subject: the `toast` object pushes onto a module-level
   queue and <hmi-toast> shows it. Every story mounts the stack and drives it from
   buttons. The queue is module-global, so toasts raised here outlive a move to
   another story: durations are kept short for that reason. */
const meta = {
    title: 'Components/Feedback/Toast',
    component: 'hmi-toast',
    tags: ['autodocs'],
    args: {
        dismissLabel: 'Dismiss',
        label: 'Notifications',
        placement: 'bottom-end',
        max: 3,
        hotkey: 'F8',
    },
    argTypes: {
        dismissLabel: { control: 'text' },
        label: { control: 'text' },
        placement: { control: 'select', options: placements },
        max: { control: { type: 'number', min: 0 } },
        hotkey: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-toast
                dismiss-label=${ifDefined(args.dismissLabel)}
                label=${ifDefined(args.label)}
                placement=${ifDefined(args.placement)}
                max=${ifDefined(args.max)}
                hotkey=${ifDefined(args.hotkey)}
            ></hmi-toast>
            <div style="display: flex; gap: 16px; flex-wrap: wrap">
                <hmi-button
                    variant="soft"
                    @click=${() =>
                        toast.info(
                            'New version available',
                            'Reload to pick up the latest build.',
                        )}
                    >Info</hmi-button
                >
                <hmi-button
                    variant="primary"
                    @click=${() =>
                        toast.success('Saved', 'Changes synced to the cloud.')}
                    >Success</hmi-button
                >
                <hmi-button
                    variant="secondary"
                    @click=${() =>
                        toast.warning(
                            'Low storage',
                            '1.2 GB free on this device.',
                        )}
                    >Warning</hmi-button
                >
                <hmi-button
                    variant="danger"
                    @click=${() =>
                        toast.danger(
                            'Upload failed',
                            'Could not reach the server.',
                        )}
                    >Danger</hmi-button
                >
            </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { ToastHost, toast } from '@ninoverse/hmi-components/react/toast'` — mount `<ToastHost />` once, then `toast.success('Saved', 'Changes are live.')` from anywhere. Plain HTML: `import { toast } from '@ninoverse/hmi-components/wc/toast'`, or `HmiElements.toast` in the drop-in bundle. Press F8 here to move to the newest toast, and Escape to go back. While a modal dialog is open, it shows the toasts inside itself.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Variants: Story = {};

/** `duration: 0` disables auto-dismiss: the toast's own close button clears it. */
export const Sticky: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-button
                variant="ghost"
                @click=${() =>
                    toast.info('Sticky toast', 'Stays until dismissed.', {
                        duration: 0,
                    })}
                >Show sticky toast</hmi-button
            >`,
};

/** `duration` is in milliseconds and defaults to 4000. The clock stops while the pointer is over a toast or focus is inside it. */
export const ShortDuration: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-button
                variant="primary"
                @click=${() =>
                    toast.success('Gone in a flash', undefined, {
                        duration: 1500,
                    })}
                >Show 1.5s toast</hmi-button
            >`,
};

/** A `title` or a `body` can be a DOM node the caller built, for richer content. */
export const RichContent: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-button
                @click=${() => {
                    const link = document.createElement('a');
                    link.href = '#undo';
                    link.textContent = 'Undo';
                    toast.info('Message archived', link, { duration: 8000 });
                }}
                >Show a toast with a link</hmi-button
            >`,
};

/** The close button asks with a cancelable `hmi-dismiss`: this toast cannot be closed by hand. */
export const DismissVeto: Story = {
    render: () =>
        html`<hmi-toast
                @hmi-dismiss=${(event: CustomEvent<ToastDismissDetail>) =>
                    event.preventDefault()}
            ></hmi-toast>
            <hmi-button
                variant="danger"
                @click=${() =>
                    toast.danger('Session expired', 'Sign in again to go on.', {
                        duration: 6000,
                    })}
                >Show a toast that stays</hmi-button
            >`,
};

/** `action` adds a button, such as Undo, that runs `onAction` and dismisses the toast. Make the action reachable elsewhere too: the toast goes away. */
export const Action: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-button
                @click=${() =>
                    toast.info('Message archived', undefined, {
                        duration: 8000,
                        action: {
                            label: 'Undo',
                            onAction: () =>
                                toast.success('Message restored', undefined, {
                                    duration: 3000,
                                }),
                        },
                    })}
                >Archive a message</hmi-button
            >`,
};

/** `placement` puts the stack at the bottom or the top, at the start, centre or end; start and end follow the text direction. Below 480px wide it spans the screen. */
export const Placement: Story = {
    render: () =>
        html`<hmi-toast id="placed" placement="top-center"></hmi-toast>
            <div style="display: flex; gap: 8px; flex-wrap: wrap">
                ${placements.map(
                    (placement) =>
                        html`<hmi-button
                            variant="secondary"
                            @click=${() => {
                                const stack = document.getElementById(
                                    'placed',
                                ) as HmiToast;
                                stack.placement = placement;
                                toast.info(placement, undefined, {
                                    duration: 2500,
                                });
                            }}
                            >${placement}</hmi-button
                        >`,
                )}
            </div>`,
};

/** `max` toasts show at a time, 3 by default; the others wait their turn, their clocks not started. */
export const Many: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-button
                @click=${() => {
                    for (let n = 1; n <= 6; n++)
                        toast.info(`Upload ${n} of 6 done`, undefined, {
                            duration: 2000,
                        });
                }}
                >Raise six toasts</hmi-button
            >`,
};

/** In right to left the stack sits at the bottom left, and toasts slide in from the left. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl">
            <hmi-toast></hmi-toast>
            <hmi-button
                @click=${() =>
                    toast.success('تم الحفظ', 'تمت مزامنة التغييرات.', {
                        duration: 4000,
                    })}
                >Show a toast</hmi-button
            >
        </div>`,
};

/** A modal dialog makes the page behind it inert, so while it is open it shows the toasts inside itself, above its scrim, where they can be clicked and are announced. */
export const UnderAModal: Story = {
    render: () =>
        html`<hmi-toast></hmi-toast>
            <hmi-modal id="toast-modal" heading="Edit profile"
                ><p>Save to raise a toast while the dialog is open.</p>
                <hmi-button
                    slot="actions"
                    @click=${() =>
                        toast.success('Saved', 'Your profile is up to date.', {
                            duration: 4000,
                        })}
                    >Save</hmi-button
                ></hmi-modal
            >
            <hmi-button
                @click=${() => {
                    (
                        document.getElementById(
                            'toast-modal',
                        ) as HTMLElement & {
                            open: boolean;
                        }
                    ).open = true;
                }}
                >Open the dialog</hmi-button
            >`,
};
