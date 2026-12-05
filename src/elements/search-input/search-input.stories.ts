import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './search-input.js';
import type { HmiSearchInput } from './search-input.js';

type Args = Pick<
    HmiSearchInput,
    | 'label'
    | 'hint'
    | 'error'
    | 'placeholder'
    | 'value'
    | 'disabled'
    | 'readonly'
    | 'clearLabel'
    | 'counter'
    | 'maxlength'
>;

/* Sizes in multiples of --hmi-base, as the elements size themselves. */
const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;

const meta = {
    title: 'Components/Forms/SearchInput',
    component: 'hmi-search-input',
    tags: ['autodocs'],
    args: {
        label: 'Search',
        disabled: false,
        readonly: false,
        clearLabel: 'Clear search',
        counter: false,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        placeholder: { control: 'text' },
        value: { control: 'text' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' },
        clearLabel: { control: 'text' },
        counter: { control: 'boolean' },
        maxlength: { control: 'number' },
    },
    render: (args) =>
        html`<hmi-search-input
            style="width: ${space(44)}; max-width: 100%"
            label=${ifDefined(args.label)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            placeholder=${ifDefined(args.placeholder)}
            value=${ifDefined(args.value)}
            clear-label=${ifDefined(args.clearLabel)}
            maxlength=${ifDefined(args.maxlength)}
            ?counter=${args.counter}
            ?disabled=${args.disabled}
            ?readonly=${args.readonly}
        ></hmi-search-input>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { SearchInput } from \'@ninoverse/hmi-components/react/search-input\'` — `<SearchInput name="q" label="Search" value={q} onInput={(e) => setQ(e.detail.value)} onSearch={(e) => run(e.detail.value)} />`. Extends `hmi-input`: the `type` property is ignored (the field is `search`) and the built-in icon is the fallback of the `left-icon` slot. While the field holds text, a clear button ends it, and Escape clears it too; `hmi-search` fires on Enter and on clearing. `error` is the message text, not a boolean.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** Placeholder defaults to "Search…" and the leading icon is built in. */
export const Default: Story = {};

export const CustomPlaceholder: Story = {
    args: { placeholder: 'Find a component…' },
};

/** With text, the clear button ends the field; Escape clears it too. */
export const WithValue: Story = { args: { value: 'tabs' } };

export const WithError: Story = {
    args: { error: 'No results.', value: 'zzz' },
};

export const Disabled: Story = { args: { disabled: true, value: 'tabs' } };

/** Read-only: the text can be selected and copied, and there is no clear button. */
export const Readonly: Story = { args: { readonly: true, value: 'tabs' } };

/** With `counter` and `maxlength`, the message row ends with "4 / 40". */
export const CharacterCounter: Story = {
    args: { value: 'tabs', counter: true, maxlength: 40 },
};

/** No visible label: named by `aria-label`, inside a `<search>` landmark. */
export const NoVisibleLabel: Story = {
    render: () =>
        html`<search style="display: flex; gap: ${space(1)}; width: ${space(44)}; max-width: 100%">
            <hmi-search-input aria-label="Search the docs" style="flex: 1"></hmi-search-input>
        </search>`,
};

/** A slotted icon replaces the built-in one. */
export const CustomIcon: Story = {
    render: () =>
        html`<hmi-search-input style="width: ${space(44)}; max-width: 100%" label="Search the docs">
            <svg slot="left-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2h7l3 3v9H3z" /><path d="M10 2v3h3" /></svg>
        </hmi-search-input>`,
};
