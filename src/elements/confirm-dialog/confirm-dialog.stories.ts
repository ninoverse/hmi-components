import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../input/input.js';
import './confirm-dialog.js';
import type {
    ConfirmDialogVariant,
    HmiConfirmDialog,
} from './confirm-dialog.js';

type Args = Pick<
    HmiConfirmDialog,
    | 'heading'
    | 'description'
    | 'confirmLabel'
    | 'cancelLabel'
    | 'variant'
    | 'loading'
    | 'confirmDisabled'
>;

// A story opens the dialog from a button; Cancel and Escape close it after
// `hmi-cancel`, and `hmi-confirm` closes it here. Closed by default, so the
// autodocs page, which mounts every story at once, does not stack scrims.
const open = (event: Event) => {
    const dialog = (event.currentTarget as HTMLElement)
        .nextElementSibling as HmiConfirmDialog;
    dialog.open = true;
};
const close = (event: Event) => {
    (event.currentTarget as HmiConfirmDialog).open = false;
};
// The work a confirm starts: loading for a moment, then closed.
const work = (event: Event) => {
    const dialog = event.currentTarget as HmiConfirmDialog;
    dialog.loading = true;
    setTimeout(() => {
        dialog.loading = false;
        dialog.open = false;
    }, 1500);
};

const meta = {
    title: 'Components/Overlays/ConfirmDialog',
    component: 'hmi-confirm-dialog',
    tags: ['autodocs'],
    args: {
        heading: 'Delete this project?',
        description: 'This action cannot be undone.',
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        variant: 'danger' as ConfirmDialogVariant,
        loading: false,
        confirmDisabled: false,
    },
    argTypes: {
        heading: { control: 'text' },
        description: { control: 'text' },
        confirmLabel: { control: 'text' },
        cancelLabel: { control: 'text' },
        variant: { control: 'inline-radio', options: ['default', 'danger'] },
        loading: { control: 'boolean' },
        confirmDisabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-button variant=${args.variant === 'danger' ? 'danger' : 'primary'} @click=${open}>Open dialog</hmi-button>
            <hmi-confirm-dialog
                heading=${args.heading}
                description=${args.description}
                confirm-label=${args.confirmLabel}
                cancel-label=${args.cancelLabel}
                variant=${args.variant}
                ?loading=${args.loading}
                ?confirm-disabled=${args.confirmDisabled}
                @hmi-confirm=${close}
            ></hmi-confirm-dialog>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { ConfirmDialog } from \'@ninoverse/hmi-components/react/confirm-dialog\'` — `<ConfirmDialog open={open} heading="Delete?" variant="danger" onCancel={close} onConfirm={remove} />`. Focus starts on Cancel for `danger` and on Confirm otherwise. Cancel and Escape close it after the cancelable `hmi-cancel`; a press on the backdrop does nothing. `hmi-confirm` only reports: set `loading` while the work runs, then `open` to `false`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Danger: Story = {};

export const Default: Story = {
    args: {
        heading: 'Publish this post?',
        description: 'It will be visible to anyone with the link.',
        confirmLabel: 'Publish',
        variant: 'default',
    },
};

/** Confirm starts the work: `loading` disables both buttons, shows a spinner and keeps the dialog open until the work closes it. */
export const Loading: Story = {
    render: (args) =>
        html`<hmi-button variant="danger" @click=${open}>Open dialog</hmi-button>
            <hmi-confirm-dialog
                variant="danger"
                heading=${args.heading}
                description=${args.description}
                confirm-label=${args.confirmLabel}
                loading-label="Deleting"
                @hmi-confirm=${work}
            ></hmi-confirm-dialog>`,
};

/** The default slot goes under the message: here, a field to type the name in, which keeps Confirm disabled until it matches. Enter in it confirms. */
export const TypeToConfirm: Story = {
    render: () => {
        const match = (event: Event) => {
            const input = event.target as HTMLInputElement;
            const dialog = input.closest(
                'hmi-confirm-dialog',
            ) as HmiConfirmDialog;
            dialog.confirmDisabled = input.value !== 'acme-site';
        };
        return html`<hmi-button variant="danger" @click=${open}>Delete the project</hmi-button>
            <hmi-confirm-dialog
                variant="danger"
                heading="Delete acme-site?"
                description="This removes the project, its 1,284 files and its automations. Type its name to confirm."
                confirm-label="Delete project"
                confirm-disabled
                @hmi-confirm=${close}
            >
                <hmi-input label="Project name" placeholder="acme-site" @hmi-input=${match}></hmi-input>
            </hmi-confirm-dialog>`;
    },
};

/** A long message scrolls between the title and the buttons, which stay in view. */
export const LongMessage: Story = {
    args: {
        description:
            'This permanently removes the project, its 1,284 files, its 37 automations and its 14 pending invitations, and every member loses access at once. '.repeat(
                12,
            ),
    },
};

/** With no script: a native button opens it through the invoker command `--open`. */
export const Command: Story = {
    render: () =>
        html`<button commandfor="confirm-command" command="--open">Sign out everywhere</button>
            <hmi-confirm-dialog
                id="confirm-command"
                heading="Sign out of every device?"
                confirm-label="Sign out"
                @hmi-confirm=${close}
            ></hmi-confirm-dialog>`,
};

/** The `title`, `confirm-label` and `cancel-label` slots take rich content. */
export const WithSlots: Story = {
    render: () =>
        html`<hmi-button @click=${open}>Open dialog</hmi-button>
            <hmi-confirm-dialog @hmi-confirm=${close}>
                <span slot="title">Discard <em>unsaved</em> changes?</span>
                <span slot="description">Your edits will be lost.</span>
                <span slot="confirm-label">Discard</span>
                <span slot="cancel-label">Keep editing</span>
            </hmi-confirm-dialog>`,
};
