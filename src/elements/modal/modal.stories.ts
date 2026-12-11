import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../input/input.js';
import './modal.js';
import type { DialogAction, HmiModal, ModalSize } from './modal.js';

type Args = Pick<
    HmiModal,
    | 'size'
    | 'heading'
    | 'description'
    | 'actions'
    | 'label'
    | 'closeLabel'
    | 'hideClose'
>;

const ACTIONS: DialogAction[] = [
    { label: 'Cancel', value: 'cancel', variant: 'secondary' },
    { label: 'Publish', value: 'publish', variant: 'primary' },
];

// A story opens the modal from a button; Escape, the backdrop and the close
// button close it themselves, and an action closes it from `hmi-action`.
// Closed by default, so the autodocs page, which mounts every story at once,
// does not stack scrims.
const open = (event: Event) => {
    const modal = (event.currentTarget as HTMLElement)
        .nextElementSibling as HmiModal;
    modal.open = true;
};
const close = (event: Event) => {
    (event.currentTarget as HmiModal).open = false;
};
const closest = (event: Event) => {
    ((event.target as HTMLElement).closest('hmi-modal') as HmiModal).open =
        false;
};

const meta = {
    title: 'Components/Overlays/Modal',
    component: 'hmi-modal',
    tags: ['autodocs'],
    args: {
        size: 'medium' as ModalSize,
        heading: 'Confirm publish',
        description: 'This will make the post visible to anyone with the link.',
        actions: ACTIONS,
        label: '',
        closeLabel: 'Close',
        hideClose: false,
    },
    argTypes: {
        size: { control: 'inline-radio', options: ['medium', 'large'] },
        heading: { control: 'text' },
        description: { control: 'text' },
        actions: { control: 'object' },
        label: { control: 'text' },
        closeLabel: { control: 'text' },
        hideClose: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-button @click=${open}>Open modal</hmi-button>
            <hmi-modal
                size=${args.size}
                heading=${args.heading}
                description=${args.description}
                label=${args.label}
                close-label=${args.closeLabel}
                ?hide-close=${args.hideClose}
                .actions=${args.actions}
                @hmi-action=${close}
            >
                <p style="margin: 0; color: var(--on-surface-variant)">
                    You can change visibility back to private at any time from
                    the post's settings menu.
                </p>
            </hmi-modal>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Modal } from \'@ninoverse/hmi-components/react/modal\'` — `<Modal open={open} heading="Confirm" onClose={() => setOpen(false)} actions={actions} onAction={(e) => …}>…</Modal>`. Escape, the backdrop and the close button close it after the cancelable `hmi-close`: set `open` to `false` from `onClose` so the prop follows, or call `preventDefault()` to keep it open. Actions only report: close it from `onAction`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Large: Story = {
    args: { size: 'large', heading: 'Terms of service', description: '' },
};

/** The `title`, `description` and `actions` slots replace the plain-text and array defaults. */
export const WithSlots: Story = {
    render: () =>
        html`<hmi-button @click=${open}>Open modal</hmi-button>
            <hmi-modal>
                <span slot="title">Edit <em>profile</em></span>
                <span slot="description">Changes apply as soon as you save.</span>
                <label style="display: grid; gap: 8px">
                    Name
                    <input value="Ada Lovelace" />
                </label>
                <hmi-button slot="actions" variant="ghost" @click=${closest}>Cancel</hmi-button>
                <hmi-button slot="actions" variant="primary">Save</hmi-button>
            </hmi-modal>`,
};

/** With no title, `label` names the dialog for assistive technology. */
export const WithoutTitle: Story = {
    args: { heading: '', description: '', label: 'Image preview' },
};

/** A long body scrolls between the header and the footer, which stay in view. It opens at the top, with focus on the close button. */
export const LongBody: Story = {
    args: {
        size: 'large',
        heading: 'Terms of service',
        description: 'Last updated 1 December 2026.',
    },
    render: (args) =>
        html`<hmi-button @click=${open}>Open modal</hmi-button>
            <hmi-modal
                size=${args.size}
                heading=${args.heading}
                description=${args.description}
                .actions=${args.actions}
                @hmi-action=${close}
            >
                ${Array.from(
                    { length: 24 },
                    (_, i) =>
                        html`<p>
                            Section ${i + 1}. These terms govern your use of the
                            service. Read them before you continue.
                        </p>`,
                )}
            </hmi-modal>`,
};

/** A form in the body submits from a footer button slotted with `type="submit"` and `form`, and Enter in a field submits it too; `autofocus` puts focus on its first field. A page keeps a form with unsaved changes open by cancelling `hmi-close`. */
export const WithAForm: Story = {
    render: () =>
        html`<hmi-button @click=${open}>Open modal</hmi-button>
            <hmi-modal
                heading="Rename the project"
                description="The new name shows everywhere at once."
            >
                <form
                    id="rename"
                    @submit=${(e: SubmitEvent) => {
                        e.preventDefault();
                        closest(e);
                    }}
                >
                    <hmi-input name="name" label="Name" required autofocus></hmi-input>
                </form>
                <hmi-button slot="actions" variant="ghost" @click=${closest}>Cancel</hmi-button>
                <hmi-button slot="actions" type="submit" form="rename">Rename</hmi-button>
            </hmi-modal>`,
};

/** Plain HTML opens and closes it with no script: a native `<button commandfor="id" command="--open">`, and `--close` or `--toggle`. */
export const WithInvokerCommands: Story = {
    render: () =>
        html`<button commandfor="story-modal" command="--open">Open modal</button>
            <hmi-modal id="story-modal" heading="No script" description="Opened by an invoker command.">
                <button slot="actions" commandfor="story-modal" command="--close">Done</button>
            </hmi-modal>`,
};
