import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import './file-upload.js';
import type { HmiFileUpload } from './file-upload.js';

type Args = Pick<
    HmiFileUpload,
    | 'label'
    | 'prompt'
    | 'hint'
    | 'error'
    | 'accept'
    | 'multiple'
    | 'required'
    | 'disabled'
>;

const space = (n: number) => `calc(var(--hmi-base, 8px) * ${n})`;
const column = `display: grid; gap: ${space(2)}; width: ${space(50)}; max-width: 100%`;

/** Files to show a selection with: the stories can't pick from a disk. */
const sample = () => [
    new File(['x'.repeat(248_000)], 'report.pdf', { type: 'application/pdf' }),
    new File(['x'.repeat(1_500_000)], 'photo.png', { type: 'image/png' }),
];

const meta = {
    title: 'Components/Forms/FileUpload',
    component: 'hmi-file-upload',
    tags: ['autodocs'],
    args: {
        label: 'Attachments',
        multiple: false,
        required: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        prompt: { control: 'text' },
        hint: { control: 'text' },
        error: { control: 'text' },
        accept: { control: 'text' },
        multiple: { control: 'boolean' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
    },
    render: (args) =>
        html`<hmi-file-upload
            style="max-width: ${space(60)}"
            label=${ifDefined(args.label)}
            prompt=${ifDefined(args.prompt)}
            hint=${ifDefined(args.hint)}
            error=${ifDefined(args.error)}
            accept=${ifDefined(args.accept)}
            ?multiple=${args.multiple}
            ?required=${args.required}
            ?disabled=${args.disabled}
        ></hmi-file-upload>`,
    parameters: {
        docs: {
            description: {
                component:
                    "React: `import { FileUpload } from '@ninoverse/hmi-components/react/file-upload'` — `<FileUpload label=\"Attachments\" multiple onChange={(e) => setFiles(e.detail.value)} />`. `label` is the field's label above the zone, and `prompt` and `hint` the text inside it; `error` shows below it. Named by `label`, or by `aria-label`, `aria-labelledby` or a `<label>` on the page. `hmi-change` carries descriptors; the real files are the element's `files` property, and a form submits them. A file can be dropped anywhere on the field. `accept` filters picked and dropped files alike; a file left out fires `hmi-reject` and the field says so under the zone, unless a listener calls `preventDefault()` to show its own message.",
            },
        },
    },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

/** Click the zone or drop a file on the field. */
export const Default: Story = {};

export const Multiple: Story = {
    args: { multiple: true, hint: 'PNG, JPG or PDF up to 10 MB each' },
};

/** A selection set from code, through the `files` property. */
export const WithFiles: Story = {
    render: () =>
        html`<hmi-file-upload
            style="max-width: ${space(60)}"
            label="Attachments"
            multiple
            .files=${sample()}
        ></hmi-file-upload>`,
};

/** Pick or drop a file that isn't an image: the field leaves it out and says so. */
export const ImagesOnly: Story = {
    args: { accept: 'image/*', hint: 'Images only', multiple: true },
};

/**
 * The page's own message for a file left out: `preventDefault()` on
 * `hmi-reject` keeps the field's, and the page sets `error` instead.
 */
export const OwnRejectMessage: Story = {
    render: () =>
        html`<hmi-file-upload
            style="max-width: ${space(60)}"
            label="Scans"
            accept=".pdf"
            hint="PDF only"
            @hmi-reject=${(e: CustomEvent) => {
                e.preventDefault();
                const el = e.target as HmiFileUpload;
                el.error = 'Scans must be PDF files.';
            }}
            @hmi-change=${(e: CustomEvent) => {
                (e.target as HmiFileUpload).error = '';
            }}
        ></hmi-file-upload>`,
};

export const WithError: Story = {
    args: { required: true, error: 'A file is required.' },
};

export const Disabled: Story = { args: { disabled: true } };

/** Named by `aria-label`, or by a `<label>` on the page, with no `label`. */
export const NamedByThePage: Story = {
    render: () =>
        html`<div style=${column}>
            <hmi-file-upload aria-label="Attachments" multiple></hmi-file-upload>
            <label for="story-photo">Photo</label>
            <hmi-file-upload id="story-photo" accept="image/*"></hmi-file-upload>
        </div>`,
};

/**
 * In a form: the files reach FormData. An empty required field draws invalid
 * once a submit fails, or once the user removes its only file; reset clears it.
 */
export const InAForm: Story = {
    render: () =>
        html`<form
            style=${column}
            @submit=${(e: SubmitEvent) => {
                e.preventDefault();
                console.log(
                    new FormData(e.target as HTMLFormElement).getAll('resume'),
                );
            }}
        >
            <hmi-file-upload name="resume" label="Resume" accept=".pdf" hint="PDF only" required></hmi-file-upload>
            <div style="display: flex; gap: ${space(1)}">
                <button type="submit">Send</button>
                <button type="reset">Reset</button>
            </div>
        </form>`,
};

/** Right to left: the label, the prompt and the list follow the page. */
export const RightToLeft: Story = {
    render: () =>
        html`<div dir="rtl" lang="ar" style=${column}>
            <hmi-file-upload
                label="المرفقات"
                prompt="اختر ملفات أو أسقطها هنا"
                hint="PDF فقط"
                multiple
                .files=${sample()}
            ></hmi-file-upload>
        </div>`,
};
