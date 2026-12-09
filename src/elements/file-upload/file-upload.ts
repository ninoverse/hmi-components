import { html, isServer, nothing, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { applyTemplate } from '../shared/format.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './file-upload.styles.js';

/** A selected file as `hmi-change` reports it: serialisable, unlike a `File`. */
export type FileDescriptor = { name: string; size: number; type: string };

/** Detail of `hmi-change`: the whole selection after the change. */
export interface FileUploadChangeDetail {
    value: FileDescriptor[];
}

/** Why files were left out: not an accepted type, or more than one for a single-file field. */
export type FileUploadRejectReason = 'type' | 'count';

/** Detail of `hmi-reject`: the files left out, and why. */
export interface FileUploadRejectDetail {
    value: FileDescriptor[];
    reason: FileUploadRejectReason;
}

const units = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

/** A size in the page's language, in decimal units as the language writes them: "1,5 MB" in Italian. */
const formatBytes = (bytes: number, lang: string): string => {
    let size = bytes;
    let unit = -1;
    while (size >= 1000 && unit < units.length - 1) {
        size /= 1000;
        unit++;
    }
    return new Intl.NumberFormat(lang, {
        style: 'unit',
        unit: unit < 0 ? 'byte' : units[unit],
        /* The short form of a byte is "byte" in English, whatever the number. */
        unitDisplay: unit < 0 ? 'long' : 'short',
        maximumFractionDigits: 1,
    }).format(size);
};

const fileKey = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;

const toDescriptor = (f: File): FileDescriptor => ({
    name: f.name,
    size: f.size,
    type: f.type,
});

/**
 * A file field: a drop zone that opens the file chooser, and the list of
 * selected files below it, each with a remove button. A native form control:
 * `name` plus the real `File`s reach `FormData`, `form.reset()` clears the
 * selection, and `required` makes an empty selection invalid.
 *
 * `label` is the field's label above the zone, and `prompt` and `hint` the
 * text inside it, the hint describing the zone; `error` shows below it. The
 * zone is named by
 * `label`, or as a native field is: by `aria-label` or `aria-labelledby` on
 * the host, which win over `label`, or by a `<label for>` naming the host or a
 * `<label>` around it; the prompt is read after the name. `aria-describedby`
 * and `aria-description` on the host describe it, after the hint or error.
 * After a failed submit, or once the user empties a required field, it draws
 * and reads as invalid, as a native field's `:user-invalid`, until it is valid
 * or the form resets. The host matches `:state(user-invalid)` meanwhile.
 *
 * A file can be dropped anywhere on the field. `accept` filters what is picked
 * and what is dropped alike, and a field without `multiple` keeps the first
 * file. A file left out fires `hmi-reject`, and the field says so under the
 * zone with `type-rejected-label` or `count-rejected-label`, unless a listener
 * calls `preventDefault()` to show its own message. A screen reader hears
 * each change: the files added, removed, or left out.
 *
 * `hmi-change` fires when the user adds or removes files, with `{ value }`: the
 * selection as serialisable descriptors (name, size, type). The real `File`s
 * are the `files` property, which can also be set to replace the selection.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-file-upload
 * @fires {CustomEvent<FileUploadChangeDetail>} hmi-change - The selection changed.
 * @fires {CustomEvent<FileUploadRejectDetail>} hmi-reject - Files were left out. Cancelable: `preventDefault()` keeps the field's own message from showing.
 * @csspart base - The zone and the list, where files can be dropped.
 * @csspart zone - The drop zone, which opens the chooser wherever it is clicked.
 * @csspart control - The button inside the zone, holding the icon and prompt.
 * @csspart icon - The upload icon.
 * @csspart prompt - The text inside the zone.
 * @csspart list - The list of selected files.
 * @csspart item - One selected file.
 * @csspart file-name - A file's name.
 * @csspart size - A file's size.
 * @csspart remove - A file's remove button.
 * @csspart notice - The message about files left out.
 * @csspart label - The field's label.
 * @csspart hint - The hint inside the zone.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-file-upload name="attachments" label="Attachments" multiple accept="image/*" hint="PNG or JPG"></hmi-file-upload>
 */
@customElement('hmi-file-upload')
export class HmiFileUpload extends HmiFormField {
    static override styles = [
        baseStyles,
        formStyles,
        visuallyHiddenStyles,
        styles,
    ];

    protected readonly formKind: FormKind = 'text';

    /** The selected files. Set it to replace the selection; it does not fire `hmi-change`. @default [] */
    @property({ attribute: false }) accessor files: File[] = [];

    /** File types the chooser offers and the field accepts, such as `image/*` or `.pdf`. */
    @property() accessor accept: string | undefined;

    /** Allow selecting more than one file. @default false */
    @property({ type: Boolean, reflect: true }) accessor multiple = false;

    /** Text inside the zone. @default 'Choose a file or drop it here', or 'Choose files or drop them here' with `multiple` */
    @property() accessor prompt: string | undefined;

    /** Accessible name of each remove button; `{name}` is replaced. @default 'Remove {name}' */
    @property({ attribute: 'remove-label' }) accessor removeLabel =
        'Remove {name}';

    /** What a screen reader hears when files are added; `{files}` is replaced by their names. @default '{files} added' */
    @property({ attribute: 'added-label' }) accessor addedLabel =
        '{files} added';

    /** What a screen reader hears when a file is removed; `{name}` is replaced. @default '{name} removed' */
    @property({ attribute: 'removed-label' }) accessor removedLabel =
        '{name} removed';

    /** The message for files `accept` leaves out; `{files}` is replaced by their names. @default 'Not an accepted file type: {files}.' */
    @property({ attribute: 'type-rejected-label' })
    accessor typeRejectedLabel = 'Not an accepted file type: {files}.';

    /** The message for files past the first on a field without `multiple`; `{files}` is replaced by their names. @default 'Only one file can be added. Left out: {files}.' */
    @property({ attribute: 'count-rejected-label' })
    accessor countRejectedLabel =
        'Only one file can be added. Left out: {files}.';

    @state() private accessor dragOver = false;

    /** The message about files left out, shown until the selection changes again. */
    @state() private accessor notice = '';

    /** What the status says after the last change. */
    @state() private accessor announcement = '';

    @query('input') private accessor picker!: HTMLInputElement | null;
    @query('#control') private accessor trigger!: HTMLButtonElement | null;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.trigger,
        () => ({
            'aria-labelledby': this.#labelledBy,
            'aria-describedby': this.describedByElements,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.picker,
        () => Boolean(this.invalid),
    );

    protected get formValue(): File[] {
        return this.files;
    }

    protected get control(): HTMLInputElement | null {
        return this.picker;
    }

    protected resetFormValue(): void {
        this.files = [];
        this.notice = '';
        this.announcement = '';
        this.#userInvalid.reset();
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    /** The hint inside the zone, the error, then the message about files left out. */
    protected override get describedByElements(): Element[] {
        return ['#hint', '#error', '#notice'].flatMap((selector) => {
            const el = this.renderRoot.querySelector(selector);
            return el ? [el] : [];
        });
    }

    /** Only the error: the hint is inside the zone. */
    protected override renderMessage(): TemplateResult | typeof nothing {
        return this.hasError ? super.renderMessage() : nothing;
    }

    /** Submits each file under `name`, and reports validity against the zone, which can take focus. */
    protected override syncForm(): void {
        if (this.name && this.files.length > 0) {
            const data = new FormData();
            for (const file of this.files) data.append(this.name, file);
            this.internals.setFormValue(data);
        } else {
            this.internals.setFormValue(null);
        }
        const anchor = this.trigger ?? undefined;
        if (this.hasError) {
            this.internals.setValidity(
                { customError: true },
                this.error,
                anchor,
            );
        } else if (this.picker && !this.picker.validity.valid) {
            this.internals.setValidity(
                this.picker.validity,
                this.picker.validationMessage,
                anchor,
            );
        } else {
            this.internals.setValidity({});
        }
    }

    get #prompt(): string {
        return (
            this.prompt ??
            (this.multiple
                ? 'Choose files or drop them here'
                : 'Choose a file or drop it here')
        );
    }

    get #lang(): string {
        const lang = isServer
            ? ''
            : (this.closest('[lang]') as HTMLElement | null)?.lang;
        return lang || globalThis.navigator?.language || 'en';
    }

    #names(files: File[]): string {
        return new Intl.ListFormat(this.#lang, { type: 'conjunction' }).format(
            files.map((f) => f.name),
        );
    }

    /* The zone's name is its label, then the prompt it shows, so a voice
       command can say either; the hint inside it is a description, never part
       of the name. The host's `aria-labelledby` replaces both. */
    get #labelledBy(): Element[] {
        /* An `aria-label` already holds the name and the prompt. */
        if (this.hasAttribute('aria-labelledby') || this.#ariaLabel) {
            return [];
        }
        const prompt = this.renderRoot.querySelector('.prompt');
        const label = this.label
            ? this.renderRoot.querySelector('label.label')
            : null;
        const labels = label ? [label] : this.#pageLabel.references;
        return prompt ? [...labels, prompt] : [];
    }

    /** The zone's `aria-label`, from the host's or a `<label>` around it, then the prompt. */
    get #ariaLabel(): string | undefined {
        if (this.hasAttribute('aria-labelledby')) return undefined;
        const text =
            this.getAttribute('aria-label') ?? this.#pageLabel.text ?? '';
        return text.trim() ? `${text.trim()} ${this.#prompt}` : undefined;
    }

    #accepts(file: File): boolean {
        const tokens = (this.accept ?? '')
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
        if (tokens.length === 0) return true;
        const name = file.name.toLowerCase();
        const type = file.type.toLowerCase();
        return tokens.some((token) =>
            token.startsWith('.')
                ? name.endsWith(token)
                : token.endsWith('/*')
                  ? type.startsWith(token.slice(0, -1))
                  : type === token,
        );
    }

    #setFiles(next: File[]): void {
        this.files = next;
        emit<FileUploadChangeDetail>(this, 'hmi-change', {
            value: next.map(toDescriptor),
        });
        /* The picker's `required` follows the selection once it renders. */
        void this.updateComplete.then(() => this.#userInvalid.commit());
    }

    /** Fires `hmi-reject`, and returns the field's own message unless a listener prevented it. */
    #reject(files: File[], reason: FileUploadRejectReason): string {
        if (files.length === 0) return '';
        const shown = emit<FileUploadRejectDetail>(
            this,
            'hmi-reject',
            { value: files.map(toDescriptor), reason },
            { cancelable: true },
        );
        if (!shown) return '';
        return applyTemplate(
            reason === 'type'
                ? this.typeRejectedLabel
                : this.countRejectedLabel,
            { files: this.#names(files) },
        );
    }

    #add(incoming: File[]): void {
        if (incoming.length === 0) return;
        const accepted = incoming.filter((f) => this.#accepts(f));
        const wrongType = incoming.filter((f) => !this.#accepts(f));
        const known = new Set(this.files.map(fileKey));
        const added = this.multiple
            ? accepted.filter((f) => !known.has(fileKey(f)))
            : accepted.slice(0, 1);
        const tooMany = this.multiple ? [] : accepted.slice(1);
        const notice = [
            this.#reject(wrongType, 'type'),
            this.#reject(tooMany, 'count'),
        ]
            .filter(Boolean)
            .join(' ');
        this.notice = notice;
        this.announcement = [
            added.length
                ? applyTemplate(this.addedLabel, { files: this.#names(added) })
                : '',
            notice,
        ]
            .filter(Boolean)
            .join('. ');
        if (added.length === 0) return;
        this.#setFiles(this.multiple ? [...this.files, ...added] : added);
    }

    async #remove(file: File, event: Event): Promise<void> {
        const index = this.files.indexOf(file);
        const hadFocus = this.shadowRoot?.activeElement === event.currentTarget;
        this.notice = '';
        this.announcement = applyTemplate(this.removedLabel, {
            name: file.name,
        });
        this.#setFiles(this.files.filter((f) => f !== file));
        if (!hadFocus) return;
        await this.updateComplete;
        /* The removed button took focus with it: give it to the next file's,
           else the one before, else the zone. */
        const buttons = [
            ...this.renderRoot.querySelectorAll<HTMLElement>('.remove'),
        ];
        (buttons[index] ?? buttons[index - 1] ?? this.trigger)?.focus();
    }

    #onPick(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.#add(Array.from(input.files ?? []));
        // So that picking the same file again still fires.
        input.value = '';
    }

    /* Only a drag that carries files is a drop for the field: dragged text
       isn't marked, and a disabled field refuses the drop rather than let
       the browser open the file. */
    #carriesFiles(event: DragEvent): boolean {
        return event.dataTransfer?.types.includes('Files') ?? false;
    }

    #onDragEnter(event: DragEvent): void {
        if (!this.#carriesFiles(event)) return;
        event.preventDefault();
        if (!this.isDisabled) this.dragOver = true;
    }

    #onDragOver(event: DragEvent): void {
        if (!this.#carriesFiles(event)) return;
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = this.isDisabled ? 'none' : 'copy';
        }
    }

    #onDragLeave(event: DragEvent): void {
        // Moving over the zone, the list or a child stays inside the field.
        const base = event.currentTarget as HTMLElement;
        if (base.contains(event.relatedTarget as Node | null)) return;
        this.dragOver = false;
    }

    #onDrop(event: DragEvent): void {
        if (!this.#carriesFiles(event)) return;
        event.preventDefault();
        this.dragOver = false;
        if (this.isDisabled) return;
        this.#add(Array.from(event.dataTransfer?.files ?? []));
    }

    #renderItem(file: File): TemplateResult {
        return html`<li part="item" class="item">
            <span class="file-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
                    <path d="M14 3v5h5" />
                </svg>
            </span>
            <span part="file-name" class="file-name">${file.name}</span>
            <span part="size" class="size">${formatBytes(file.size, this.#lang)}</span>
            <button
                part="remove"
                class="remove"
                type="button"
                aria-label=${applyTemplate(this.removeLabel, { name: file.name })}
                ?disabled=${this.isDisabled}
                @click=${(e: Event) => this.#remove(file, e)}
            >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
            </button>
        </li>`;
    }

    override render() {
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classMap({
                    base: true,
                    'drag-over': this.dragOver,
                    invalid: Boolean(this.invalid),
                    disabled: this.isDisabled,
                })}
                @dragenter=${this.#onDragEnter}
                @dragover=${this.#onDragOver}
                @dragleave=${this.#onDragLeave}
                @drop=${this.#onDrop}
            >
                <input
                    hidden
                    type="file"
                    accept=${ifDefined(this.accept)}
                    ?multiple=${this.multiple}
                    ?required=${this.required && this.files.length === 0}
                    ?disabled=${this.isDisabled}
                    @change=${this.#onPick}
                />
                <div part="zone" class="zone">
                    <button
                        id="control"
                        part="control"
                        class="control"
                        type="button"
                        ?disabled=${this.isDisabled}
                        aria-label=${ifDefined(this.#ariaLabel)}
                        aria-description=${this.#aria.aria('aria-description')}
                        aria-invalid=${ifDefined(this.invalid)}
                        @click=${() => this.picker?.click()}
                    >
                        <span part="icon" class="icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 4v12M6 10l6-6 6 6" />
                                <path d="M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2" />
                            </svg>
                        </span>
                        <span part="prompt" class="prompt">${this.#prompt}</span>
                    </button>
                    ${this.hint ? html`<span id="hint" part="hint" class="hint">${this.hint}</span>` : nothing}
                </div>
                ${
                    this.files.length > 0
                        ? html`<ul part="list" class="list">
                              ${repeat(this.files, fileKey, (f) => this.#renderItem(f))}
                          </ul>`
                        : nothing
                }
            </div>
            ${
                this.notice
                    ? html`<div id="notice" part="notice" class="message error">${this.notice}</div>`
                    : nothing
            }
            ${this.renderMessage()}
            <div class="visually-hidden" role="status">${this.announcement}</div>
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-file-upload': HmiFileUpload;
    }
}
