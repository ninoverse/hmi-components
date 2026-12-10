import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../stepper/stepper.js';
import './stepper-item.js';
import type { HmiStepperItem } from './stepper-item.js';

type Args = Pick<HmiStepperItem, 'href' | 'value'>;

const meta = {
    title: 'Components/Navigation/StepperItem',
    component: 'hmi-stepper-item',
    tags: ['autodocs'],
    args: { href: '', value: 'address' },
    argTypes: {
        href: { control: 'text' },
        value: { control: 'text' },
    },
    render: (args) =>
        html`<hmi-stepper
            current="payment"
            label="Checkout progress"
            @hmi-nav=${(e: CustomEvent) => {
                e.preventDefault();
                console.log('hmi-nav', e.detail);
            }}
            @hmi-change=${(e: CustomEvent) => console.log('hmi-change', e.detail)}
        >
            <hmi-stepper-item value="cart">Cart</hmi-stepper-item>
            <hmi-stepper-item href=${args.href || undefined} value=${args.value}
                >Address<span slot="description">Delivery details</span></hmi-stepper-item
            >
            <hmi-stepper-item value="payment">Payment</hmi-stepper-item>
            <hmi-stepper-item value="review">Review</hmi-stepper-item>
        </hmi-stepper>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One step of `hmi-stepper`, here the second. React: `import { StepperItem } from \'@ninoverse/hmi-components/react/stepper-item\'` — `<StepperItem value="address">Address<span slot="description">Delivery details</span></StepperItem>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** A completed step is a button that moves the stepper's `current`. */
export const Button: Story = {};

/** With `href`, a step the user can choose is a link that fires `hmi-nav`. */
export const Link: Story = { args: { href: '#address' } };
