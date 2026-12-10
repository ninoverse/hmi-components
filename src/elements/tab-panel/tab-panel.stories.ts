import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../tab/tab.js';
import '../tabs/tabs.js';
import './tab-panel.js';
import type { HmiTabPanel } from './tab-panel.js';

type Args = Pick<HmiTabPanel, 'value'>;

const meta = {
    title: 'Components/Navigation/TabPanel',
    component: 'hmi-tab-panel',
    tags: ['autodocs'],
    args: { value: 'details' },
    argTypes: { value: { control: 'text' } },
    render: (args) =>
        html`<hmi-tabs value="details" label="Order">
            <hmi-tab value="details">Details</hmi-tab>
            <hmi-tab value="history">History</hmi-tab>
            <hmi-tab-panel slot="panel" value=${args.value}
                ><p>Order 1042, placed on 3 December.</p></hmi-tab-panel
            >
            <hmi-tab-panel slot="panel" value="history"
                ><p>
                    Shipped on 4 December. Find in page reaches this text, and
                    shows its tab.
                </p></hmi-tab-panel
            >
        </hmi-tabs>`,
    parameters: {
        docs: {
            description: {
                component:
                    'One panel of `hmi-tabs`, in its `panel` slot, shown while the tab with the same `value` is chosen. React: `import { TabPanel } from \'@ninoverse/hmi-components/react/tab-panel\'` — `<TabPanel slot="panel" value="details">…</TabPanel>`.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};
