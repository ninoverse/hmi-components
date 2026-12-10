import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../card/card.js';
import '../stepper-item/stepper-item.js';
import './stepper.js';
import type { HmiStepper } from './stepper.js';

type Args = Pick<
    HmiStepper,
    | 'current'
    | 'reached'
    | 'complete'
    | 'orientation'
    | 'variant'
    | 'spacing'
    | 'readonly'
    | 'label'
    | 'completedLabel'
    | 'upcomingLabel'
>;

const steps = html`<hmi-stepper-item value="cart"
        >Cart<span slot="description">3 items</span></hmi-stepper-item
    ><hmi-stepper-item value="address"
        >Address<span slot="description">Delivery details</span></hmi-stepper-item
    ><hmi-stepper-item value="payment"
        >Payment<span slot="description">Choose method</span></hmi-stepper-item
    ><hmi-stepper-item value="review">Review</hmi-stepper-item>`;

const meta = {
    title: 'Components/Navigation/Stepper',
    component: 'hmi-stepper',
    tags: ['autodocs'],
    args: {
        current: 'payment',
        reached: undefined,
        complete: false,
        orientation: 'horizontal',
        variant: 'filled',
        spacing: undefined,
        readonly: false,
        label: 'Checkout progress',
        completedLabel: 'Completed',
        upcomingLabel: 'Not completed',
    },
    argTypes: {
        current: { control: 'text' },
        reached: { control: 'text' },
        complete: { control: 'boolean' },
        orientation: {
            control: 'inline-radio',
            options: ['horizontal', 'vertical'],
        },
        variant: {
            control: 'inline-radio',
            options: ['filled', 'halo', 'done-filled', 'ring', 'plain'],
        },
        spacing: { control: 'text' },
        readonly: { control: 'boolean' },
        label: { control: 'text' },
        completedLabel: { control: 'text' },
        upcomingLabel: { control: 'text' },
    },
    // The element owns `current`: a click moves it, then fires `hmi-change`.
    render: (args) =>
        html`<hmi-stepper
            current=${args.current ?? ''}
            reached=${args.reached ?? ''}
            ?complete=${args.complete}
            orientation=${args.orientation}
            variant=${args.variant}
            spacing=${args.spacing ?? ''}
            ?readonly=${args.readonly}
            label=${args.label}
            completed-label=${args.completedLabel}
            upcoming-label=${args.upcomingLabel}
            @hmi-change=${(e: CustomEvent) => console.log('hmi-change', e.detail)}
            >${steps}</hmi-stepper
        >`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { Stepper } from '@ninoverse/hmi-components/react/stepper'` and `import { StepperItem } from '@ninoverse/hmi-components/react/stepper-item'` — `<Stepper current={step} onChange={(e) => setStep(e.detail.value)}><StepperItem value=\"cart\">Cart</StepperItem>…</Stepper>`. A step's description is a child with `slot=\"description\"`.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Horizontal: Story = {};

export const Vertical: Story = { args: { orientation: 'vertical' } };

/** `spacing` is a CSS length; `--stepper-item-gap` on the host or an ancestor does the same. */
export const VerticalSpacing: Story = {
    args: { orientation: 'vertical', spacing: '4rem' },
};

/** Back at the first step after reaching Payment: Address keeps its check, and Payment can be chosen again. */
export const Reached: Story = { args: { current: 'cart', reached: 'payment' } };

/** A finished wizard: every step completed, none current. */
export const Complete: Story = { args: { complete: true } };

/** `readonly` makes every step text, for a wizard that cannot go back. */
/** Each way the indicators can mark the steps, `current` at Payment. */
export const Variants: Story = {
    render: (args) =>
        html`<div style="display: grid; gap: 32px">
            ${(['filled', 'halo', 'done-filled', 'ring', 'plain'] as const).map(
                (variant) =>
                    html`<hmi-stepper
                        current=${args.current ?? ''}
                        variant=${variant}
                        label=${`${variant} variant`}
                        >${steps}</hmi-stepper
                    >`,
            )}
        </div>`,
};

export const Readonly: Story = { args: { readonly: true } };

/** Steps with `href` are links that fire `hmi-nav`; the page sets `current` from the route. */
export const Links: Story = {
    render: (args) =>
        html`<hmi-stepper
            current=${args.current ?? ''}
            label=${args.label}
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                console.log('hmi-nav', e.detail);
            }}
        >
            <hmi-stepper-item value="cart" href="#cart">Cart</hmi-stepper-item>
            <hmi-stepper-item value="address" href="#address"
                >Address</hmi-stepper-item
            >
            <hmi-stepper-item value="payment" href="#payment"
                >Payment</hmi-stepper-item
            >
            <hmi-stepper-item value="review" href="#review"
                >Review</hmi-stepper-item
            >
        </hmi-stepper>`,
};

/** Too many steps for the column: the stepper folds to the vertical layout. Widen the canvas and it unfolds. */
export const Fold: Story = {
    args: { current: 's4' },
    render: (args) =>
        html`<div style="max-width: 480px">
            <hmi-stepper current=${args.current ?? ''} label=${args.label}
                >${[
                    'Account details',
                    'Shipping address',
                    'Delivery options',
                    'Payment method',
                    'Gift wrapping',
                    'Order review',
                    'Confirmation',
                ].map(
                    (label, i) =>
                        html`<hmi-stepper-item value=${`s${i + 1}`}
                            >${label}</hmi-stepper-item
                        >`,
                )}</hmi-stepper
            >
        </div>`,
};

/** In an ink card, the stepper reads the card's own text and fill colours. */
export const InkCard: Story = {
    render: (args) =>
        html`<hmi-card variant="ink"
            ><hmi-stepper current=${args.current ?? ''} label=${args.label}
                >${steps}</hmi-stepper
            ></hmi-card
        >`,
};

/** Right to left: the steps run from the right, and the lines follow. */
export const RightToLeft: Story = {
    render: (args) =>
        html`<div dir="rtl">
            <hmi-stepper current=${args.current ?? ''} label=${args.label}
                >${steps}</hmi-stepper
            >
            <br />
            <hmi-stepper
                orientation="vertical"
                current=${args.current ?? ''}
                label=${args.label}
                >${steps}</hmi-stepper
            >
        </div>`,
};
