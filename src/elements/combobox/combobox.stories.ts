import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../button/button.js';
import './combobox.js';
import type {
    ComboboxChangeDetail,
    ComboboxInputDetail,
    ComboboxOption,
    HmiCombobox,
} from './combobox.js';

type Args = Pick<
    HmiCombobox,
    | 'label'
    | 'hint'
    | 'error'
    | 'value'
    | 'options'
    | 'placeholder'
    | 'filter'
    | 'emptyMessage'
    | 'loading'
    | 'loadingMessage'
    | 'autoSelect'
    | 'open'
    | 'required'
    | 'requiredMessage'
    | 'disabled'
    | 'multiple'
    | 'creatable'
    | 'createLabel'
    | 'chipPosition'
    | 'maxChips'
>;

const CITIES: ComboboxOption[] = [
    { value: 'amsterdam', label: 'Amsterdam', description: 'Netherlands' },
    { value: 'berlin', label: 'Berlin', description: 'Germany' },
    { value: 'lisbon', label: 'Lisbon', description: 'Portugal' },
    { value: 'london', label: 'London', description: 'United Kingdom' },
    { value: 'madrid', label: 'Madrid', description: 'Spain' },
    { value: 'milan', label: 'Milan', description: 'Italy' },
    { value: 'paris', label: 'Paris', description: 'France' },
    { value: 'rome', label: 'Rome', description: 'Italy' },
    { value: 'vienna', label: 'Vienna', description: 'Austria' },
    { value: 'warsaw', label: 'Warsaw', description: 'Poland' },
];

const meta = {
    title: 'Components/Forms/Combobox',
    component: 'hmi-combobox',
    tags: ['autodocs'],
    args: {
        label: 'City',
        value: '',
        options: CITIES,
        placeholder: 'Search cities…',
        filter: 'includes',
        emptyMessage: 'No matches',
        loading: false,
        loadingMessage: 'Searching…',
        autoSelect: false,
        open: false,
        required: false,
        requiredMessage: 'Please select an option.',
        disabled: false,
        multiple: false,
        creatable: false,
        createLabel: 'Add “{text}”',
        chipPosition: 'inside',
        maxChips: 0,
    },
    argTypes: {
        label: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        value: { control: 'text' },
        options: { control: 'object' },
        placeholder: { control: 'text' },
        filter: {
            control: 'inline-radio',
            options: ['includes', 'startsWith', 'none'],
        },
        emptyMessage: { control: 'text' },
        loading: { control: 'boolean' },
        loadingMessage: { control: 'text' },
        autoSelect: { control: 'boolean' },
        open: { control: 'boolean' },
        required: { control: 'boolean' },
        requiredMessage: { control: 'text' },
        disabled: { control: 'boolean' },
        multiple: { control: 'boolean' },
        creatable: { control: 'boolean' },
        createLabel: { control: 'text' },
        chipPosition: {
            control: 'inline-radio',
            options: ['inside', 'outside'],
        },
        maxChips: { control: { type: 'number', min: 0 } },
    },
    render: (args) =>
        html`<div style="width: 360px; padding-bottom: 320px">
            <hmi-combobox
                name="city"
                label=${ifDefined(args.label)}
                hint=${ifDefined(args.hint)}
                error=${ifDefined(args.error)}
                .value=${args.value ?? ''}
                placeholder=${ifDefined(args.placeholder)}
                filter=${ifDefined(
                    typeof args.filter === 'string' ? args.filter : undefined,
                )}
                empty-message=${ifDefined(args.emptyMessage)}
                loading-message=${ifDefined(args.loadingMessage)}
                required-message=${ifDefined(args.requiredMessage)}
                .options=${args.options}
                ?loading=${args.loading}
                ?auto-select=${args.autoSelect}
                ?open=${args.open}
                ?required=${args.required}
                ?disabled=${args.disabled}
                ?multiple=${args.multiple}
                ?creatable=${args.creatable}
                create-label=${ifDefined(args.createLabel)}
                chip-position=${ifDefined(args.chipPosition)}
                max-chips=${ifDefined(args.maxChips)}
            ></hmi-combobox>
        </div>`,
    parameters: {
        docs: {
            description: {
                component:
                    'React: `import { Combobox } from \'@ninoverse/hmi-components/react/combobox\'` — `<Combobox options={cities} label="City" onChange={(e) => setCity(e.detail.value)} />`. The combobox owns its value (`\'\'` for none, where v5 passed `null`): set `value` back from `onChange` to veto a choice. `onInput` receives the text on every keystroke, for searching a server, and `loading` marks the search busy. The list opens on typing, the arrow keys or a click, not on focus. Leaving the field chooses the option whose label is typed exactly; `autoSelect` makes Tab choose the highlighted option too. An option\'s rich label, description or icon is a child with `slot="label-<value>"`, `slot="description-<value>"` or `slot="icon-<value>"`. With `multiple`, `value` is a list and each choice a chip, and `creatable` lets typed text become a value: `<Combobox multiple options={people} value={to} onChange={(e) => setTo(e.detail.value)} onCommit={(e) => save(e.detail.value)} />`. `onCommit` fires once the user is done, with the list closed or focus gone, and only for a changed value.',
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

export const WithValue: Story = { args: { value: 'paris' } };

/** The list is open from the start, as set from code. */
export const Open: Story = { args: { open: true } };

/** A long list is capped in height and scrolls inside; it opens with the chosen option in its middle. */
export const LongList: Story = {
    args: {
        value: 'city-30',
        options: Array.from({ length: 60 }, (_, i) => ({
            value: `city-${i + 1}`,
            label: `City ${i + 1}`,
        })),
    },
};

/** With `auto-select`, Tab chooses the highlighted option: type "par" and press Tab. Without it, Tab chooses only a label typed in full. */
export const AutoSelect: Story = { args: { autoSelect: true } };

/** Named without a visible label: the host's `aria-label` (or `aria-labelledby`, or a `<label>` on the page). The placeholder never names it. */
export const AriaLabel: Story = {
    render: (args) =>
        html`<div style="width: 360px; padding-bottom: 320px">
            <hmi-combobox
                aria-label="City"
                placeholder="Search cities…"
                .options=${args.options}
            ></hmi-combobox>
        </div>`,
};

export const WithHint: Story = {
    args: { hint: 'Start typing to filter the list.' },
};

export const WithError: Story = {
    args: { required: true, error: 'Choose a city.' },
};

export const Disabled: Story = { args: { disabled: true, value: 'paris' } };

/** `filter="startsWith"` matches the start of a label. A function, set as a property, decides for itself. */
export const StartsWith: Story = { args: { filter: 'startsWith' } };

/** The message shown when nothing matches is `empty-message`, or the `empty` slot for richer content. */
export const EmptyMessage: Story = {
    args: { emptyMessage: 'No city by that name' },
    render: (args) =>
        html`<div style="width: 360px; padding-bottom: 160px">
            <hmi-combobox
                label="City"
                empty-message=${ifDefined(args.emptyMessage)}
                .options=${args.options}
                .query=${'zzz'}
                open
            ></hmi-combobox>
        </div>`,
};

/** A rich label or description is an element slotted as `label-<value>` or `description-<value>`; the field shows the label text. */
export const RichOptions: Story = {
    args: { open: true },
    render: (args) =>
        html`<div style="width: 360px; padding-bottom: 320px">
            <hmi-combobox label="City" .options=${args.options} ?open=${args.open}>
                <b slot="label-paris">Paris <small>(capital)</small></b>
                <em slot="description-paris">City of light</em>
            </hmi-combobox>
        </div>`,
};

/** `hmi-input` reports the text, so a consumer can search a server: it sets `loading` and then `options` in response, and `filter="none"` stops the element filtering them again. While `loading` is set the list is busy and the status reads `loading-message`. */
export const ServerSearch: Story = {
    render: (args) =>
        html`<div style="width: 360px; padding-bottom: 320px">
            <hmi-combobox
                label="City (a server, simulated)"
                filter="none"
                placeholder="Type to search…"
                .options=${[]}
                @hmi-input=${(e: CustomEvent<ComboboxInputDetail>) => {
                    const combobox = e.currentTarget as HmiCombobox;
                    const text = e.detail.value.toLowerCase();
                    combobox.loading = true;
                    window.setTimeout(() => {
                        combobox.loading = false;
                        combobox.options = text
                            ? (args.options ?? []).filter((option) =>
                                  option.label.toLowerCase().includes(text),
                              )
                            : [];
                    }, 600);
                }}
            ></hmi-combobox>
        </div>`,
};

/** A form field: it submits `name=value`, and `form.reset()` restores `default-value`. */
export const InAForm: Story = {
    render: (args) =>
        html`<form
            style="width: 360px; padding-bottom: 320px; display: flex; flex-direction: column; gap: 16px"
            @submit=${(e: SubmitEvent) => {
                e.preventDefault();
                console.log(
                    'submitted',
                    Object.fromEntries(
                        new FormData(e.currentTarget as HTMLFormElement),
                    ),
                );
            }}
        >
            <hmi-combobox
                name="city"
                label="City"
                required
                default-value="paris"
                .options=${args.options}
            ></hmi-combobox>
            <div style="display: flex; gap: 8px">
                <hmi-button type="submit">Submit</hmi-button>
                <hmi-button type="reset" variant="secondary">Reset</hmi-button>
            </div>
        </form>`,
};

const PEOPLE: ComboboxOption[] = [
    { value: 'ada', label: 'Ada Lovelace' },
    { value: 'grace', label: 'Grace Hopper' },
    { value: 'alan', label: 'Alan Turing' },
    { value: 'margaret', label: 'Margaret Hamilton' },
    { value: 'marvin', label: 'Marvin Minsky' },
    { value: 'mary', label: 'Mary Somerville' },
    { value: 'katherine', label: 'Katherine Johnson' },
];

/** With `multiple`, each choice becomes a chip, and the list stays open: choosing an option again removes it. Backspace in an empty field removes the last chip, and the left arrow at the start of the text moves into the chips, where Delete removes one. The form gets one entry per value. */
export const Multiple: Story = {
    args: {
        label: 'Recipients',
        multiple: true,
        value: ['ada', 'grace', 'alan'],
        options: PEOPLE,
        placeholder: 'Add people…',
    },
};

/** With `multiple` and `creatable`, text that is no option's label can be added: the list ends with an "Add" row (`create-label`), and Enter on it adds the text as a chip. Type a name that isn't listed. `hmi-commit` fires once the user is done, here logged to the console. */
export const Creatable: Story = {
    render: () =>
        html`<div style="width: 360px; padding-bottom: 320px">
            <hmi-combobox
                name="tags"
                label="Tags"
                hint="Pick a tag, or type a new one."
                multiple
                creatable
                placeholder="Add tags…"
                .value=${['ui', 'forms']}
                .options=${[
                    { value: 'ui', label: 'ui' },
                    { value: 'forms', label: 'forms' },
                    { value: 'charts', label: 'charts' },
                    { value: 'a11y', label: 'a11y' },
                    { value: 'theming', label: 'theming' },
                ]}
                @hmi-change=${(e: CustomEvent<ComboboxChangeDetail>) =>
                    console.log('hmi-change', e.detail.value)}
                @hmi-commit=${(e: CustomEvent<ComboboxChangeDetail>) =>
                    console.log('hmi-commit', e.detail.value)}
            ></hmi-combobox>
        </div>`,
};

/** `chip-position="outside"` puts the chips in a row under the field, which stays one line and keeps its placeholder: the form below moves as chips wrap, but the search box never does. */
export const ChipsOutside: Story = {
    args: {
        label: 'Recipients',
        multiple: true,
        chipPosition: 'outside',
        value: ['ada', 'grace', 'alan', 'margaret'],
        options: PEOPLE,
        placeholder: 'Add people…',
    },
};

/** `max-chips` shows that many chips, the first chosen, and a "Show all" button (`show-all-label`) for the rest, which then folds them back (`show-fewer-label`). `0` shows every chip. It works inside the field and outside it. */
export const MaxChips: Story = {
    args: {
        label: 'Recipients',
        multiple: true,
        maxChips: 2,
        value: ['ada', 'grace', 'alan', 'margaret'],
        options: PEOPLE,
        placeholder: 'Add people…',
    },
};
