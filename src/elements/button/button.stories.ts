import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './button.js';
import type { HmiButton } from './button.js';

type Args = Pick<
    HmiButton,
    'variant' | 'size' | 'asIcon' | 'disabled' | 'type' | 'label'
>;

const variants = [
    'primary',
    'secondary',
    'ghost',
    'soft',
    'danger',
    'link',
] as const;
const sizes = ['small', 'medium', 'large'] as const;

/* Slotted directly, so the button sizes it. */
const starIn = (slot?: string) => html`<svg
    slot=${ifDefined(slot)}
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    aria-hidden="true"
>
    <path d="M10 2l2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z" />
</svg>`;
const star = starIn();

const meta = {
    title: 'Components/Forms/Button',
    component: 'hmi-button',
    tags: ['autodocs'],
    args: {
        variant: 'primary',
        size: 'medium',
        asIcon: false,
        disabled: false,
        type: 'button',
    },
    argTypes: {
        variant: { control: 'select', options: variants },
        size: { control: 'inline-radio', options: sizes },
        type: {
            control: 'inline-radio',
            options: ['button', 'submit', 'reset'],
        },
    },
    render: (args) =>
        html`<hmi-button
            variant=${args.variant}
            size=${args.size}
            type=${args.type}
            label=${ifDefined(args.label)}
            ?as-icon=${args.asIcon}
            ?disabled=${args.disabled}
            >Launch</hmi-button
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Button } from \'@ninoverse/hmi-components/react/button\'` — `<Button variant="primary"><Icon slot="left-icon" />Save</Button>`. `leftIcon` and `rightIcon` are the `left-icon` and `right-icon` slots. ARIA on the host, such as `aria-label`, `aria-pressed` or `aria-expanded`, reaches the inner button. `type="submit"` and `"reset"` act during the click, once every handler has seen it, so a handler\'s `preventDefault()` cancels them as on a native button; a submit adds `name=value` to the form data, and Enter in a field submits through the form\'s first submit button. The button fills its host, and a long label wraps.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const Variants: Story = {
    render: () => html`
        <div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); flex-wrap: wrap">
            ${variants.map(
                (variant) =>
                    html`<hmi-button variant=${variant}>${variant}</hmi-button>`,
            )}
        </div>
    `,
};

export const Sizes: Story = {
    render: () => html`
        <div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); align-items: center">
            ${sizes.map(
                (size) => html`<hmi-button size=${size}>${size}</hmi-button>`,
            )}
        </div>
    `,
};

export const Icons: Story = {
    render: () => html`
        <div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); align-items: center">
            <hmi-button>
                ${starIn('left-icon')}Save
            </hmi-button>
            <hmi-button variant="secondary">
                Next${starIn('right-icon')}
            </hmi-button>
        </div>
    `,
};

/** A square button has no visible text, so `label`, or `aria-label` on the
    host, names it. */
export const IconOnly: Story = {
    render: () => html`
        <div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); align-items: center">
            ${sizes.map(
                (size) =>
                    html`<hmi-button as-icon size=${size} label="Favourite">
                        ${star}
                    </hmi-button>`,
            )}
        </div>
    `,
};

export const Disabled: Story = {
    render: () => html`
        <div style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); flex-wrap: wrap">
            ${variants.map(
                (variant) =>
                    html`<hmi-button variant=${variant} disabled>${variant}</hmi-button>`,
            )}
        </div>
    `,
};

/** `aria-pressed` on the host makes a toggle button. */
export const Toggle: Story = {
    render: () => html`
        <hmi-button
            variant="secondary"
            aria-pressed="false"
            @click=${(event: Event) => {
                const el = event.currentTarget as HmiButton;
                el.setAttribute(
                    'aria-pressed',
                    String(el.getAttribute('aria-pressed') !== 'true'),
                );
            }}
            >Bold</hmi-button
        >
    `,
};

/** The button fills its host: a width on the host, a grid cell or a
    stretching flex parent sizes it, and a long label wraps. */
export const FullWidth: Story = {
    render: () => html`
        <div
            style="display: grid; gap: calc(var(--hmi-base, 8px) * 2); width: calc(var(--hmi-base, 8px) * 30)"
        >
            <hmi-button style="width: 100%">Continue</hmi-button>
            <hmi-button variant="secondary"
                >Download the full quarterly report as a PDF</hmi-button
            >
        </div>
    `,
};

/** Each submit button adds its `name=value` to the form data, and Enter in
    the field submits through the first. A click handler's `preventDefault()`
    cancels the reset, as on a native button. */
export const Form: Story = {
    render: () => html`
        <form
            style="display: flex; gap: calc(var(--hmi-base, 8px) * 3); align-items: center; flex-wrap: wrap"
            @submit=${(event: SubmitEvent) => {
                event.preventDefault();
                const data = new FormData(event.target as HTMLFormElement);
                const out = (event.target as HTMLElement).querySelector(
                    'output',
                );
                if (out)
                    out.value = new URLSearchParams([...data] as [
                        string,
                        string,
                    ][]).toString();
            }}
        >
            <input name="title" value="Draft" aria-label="Title" />
            <input name="tag" value="news" aria-label="Tag" />
            <hmi-button type="submit" name="intent" value="save">Save</hmi-button>
            <hmi-button type="submit" variant="secondary" name="intent" value="publish"
                >Publish</hmi-button
            >
            <hmi-button
                type="reset"
                variant="ghost"
                @click=${(event: Event) => event.preventDefault()}
                >Reset (cancelled)</hmi-button
            >
            <output></output>
        </form>
    `,
};
