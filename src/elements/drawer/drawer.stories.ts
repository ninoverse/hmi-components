import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../input/input.js';
import type { DialogAction } from '../shared/dialog-actions.js';
import './drawer.js';
import type { DrawerSide, HmiDrawer } from './drawer.js';

type Args = Pick<
    HmiDrawer,
    'side' | 'size' | 'heading' | 'description' | 'actions' | 'label'
>;

const ACTIONS: DialogAction[] = [
    { label: 'Cancel', value: 'cancel', variant: 'secondary' },
    { label: 'Apply', value: 'apply', variant: 'primary' },
];

// A story opens the drawer from a button; it closes itself on Escape, the scrim
// and its close button, and from `hmi-action` here. Closed by default, so the autodocs page, which
// mounts every story at once, does not stack scrims.
const open = (event: Event) => {
    const drawer = (event.currentTarget as HTMLElement)
        .nextElementSibling as HmiDrawer;
    drawer.open = true;
};
const close = (event: Event) => {
    (event.currentTarget as HmiDrawer).open = false;
};

const meta = {
    title: 'Components/Overlays/Drawer',
    component: 'hmi-drawer',
    tags: ['autodocs'],
    args: {
        side: 'right' as DrawerSide,
        size: undefined,
        heading: 'Filters',
        description: 'Tune the result set on the fly.',
        actions: ACTIONS,
        label: '',
    },
    argTypes: {
        side: {
            control: 'inline-radio',
            options: ['left', 'right', 'start', 'end', 'top', 'bottom'],
        },
        size: { control: 'text' },
        heading: { control: 'text' },
        description: { control: 'text' },
        actions: { control: 'object' },
        label: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-button @click=${open}>Open drawer</hmi-button>
            <hmi-drawer
                side=${args.side}
                .size=${args.size}
                heading=${args.heading}
                description=${args.description}
                label=${args.label}
                .actions=${args.actions}
                @hmi-close=${close}
                @hmi-action=${close}
            >
                <p style="margin: 0; color: var(--on-surface-variant)">
                    Escape or a press on the scrim closes it.
                </p>
            </hmi-drawer>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Drawer } from \'@ninoverse/hmi-components/react/drawer\'` — `<Drawer open={open} side="right" heading="Filters" onClose={() => setOpen(false)}>…</Drawer>`. Escape, the scrim and the close button close it after the cancelable `hmi-close`: set `open` to `false` from `onClose` so the prop follows, or call `preventDefault()` to keep it open.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Right: Story = {};

export const Left: Story = {
    args: {
        side: 'left',
        heading: 'Workspace',
        description: 'Sample left drawer for navigation context.',
        actions: [],
    },
};

export const Top: Story = {
    args: { side: 'top', heading: 'Announcements', actions: [] },
};

/** `start` and `end` follow the text direction: in right-to-left text a `start` drawer comes from the right. */
export const Start: Story = {
    args: {
        side: 'start',
        heading: 'Workspace',
        description: 'On the left here, on the right in right-to-left text.',
        actions: [],
    },
};

/** Bottom-anchored: common on mobile. A top or bottom drawer fits its content, up to 90% of the screen. */
export const Bottom: Story = {
    args: {
        side: 'bottom',
        heading: 'Quick actions',
        description: '',
        actions: [],
    },
};

/** `size` is the width of a side drawer, and the height of a top or bottom one: a number of px, or any CSS length. */
export const CustomSize: Story = {
    args: { size: 480 },
};

/** A long body scrolls on its own: the title and the buttons stay in view. */
export const LongBody: Story = {
    render: (args) =>
        html`<hmi-button @click=${open}>Open drawer</hmi-button>
            <hmi-drawer
                side=${args.side}
                heading=${args.heading}
                description=${args.description}
                .actions=${args.actions}
                @hmi-action=${close}
            >
                ${Array.from(
                    { length: 30 },
                    (_, i) =>
                        html`<p style="margin: 0 0 12px">
                            Category ${i + 1}: messages from the team that
                            looks after it.
                        </p>`,
                )}
            </hmi-drawer>`,
};

/**
 * A form in a drawer: its submit button is slotted into the footer and names
 * the form with `form`, and `autofocus` starts on the first field. The footer
 * keeps one row: wider than a phone the drawer grows to keep each label on one
 * line.
 */
export const Form: Story = {
    render: () =>
        html`<hmi-button @click=${open}>Edit profile</hmi-button>
            <hmi-drawer
                heading="Edit profile"
                description="Changes apply as soon as you save."
                @hmi-close=${close}
            >
                <form
                    id="drawer-profile"
                    style="display: grid; gap: 12px"
                    @submit=${(event: SubmitEvent) => {
                        event.preventDefault();
                        const form = event.currentTarget as HTMLFormElement;
                        (form.closest('hmi-drawer') as HmiDrawer).open = false;
                    }}
                >
                    <hmi-input label="Name" name="name" value="Ada Lovelace" autofocus></hmi-input>
                    <hmi-input label="Email" name="email" value="ada@example.com"></hmi-input>
                </form>
                <hmi-button slot="actions" variant="danger">Delete account</hmi-button>
                <hmi-button
                    slot="actions"
                    variant="ghost"
                    @click=${(event: Event) => {
                        (
                            (event.currentTarget as HTMLElement).closest(
                                'hmi-drawer',
                            ) as HmiDrawer
                        ).open = false;
                    }}
                    >Cancel</hmi-button
                >
                <hmi-button slot="actions" variant="primary" type="submit" form="drawer-profile"
                    >Save changes</hmi-button
                >
            </hmi-drawer>`,
};
