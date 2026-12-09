import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { styles } from './multi-input.styles.js';

export type MultiInputType = 'numeric' | 'text';

/** How letters are kept: in capitals, or as they were typed. */
export type MultiInputLetterCase = 'upper' | 'as-typed';

/** Detail of `hmi-input`, `hmi-change` and `hmi-complete`: the code. */
export interface MultiInputValueDetail {
    value: string;
}

const NUMERIC_SOURCE = '[0-9]';
const TEXT_SOURCE = '\\S';

/* An empty cell before the last filled one, in the field's text. */
const GAP = ' ';

/**
 * A code, OTP or PIN, drawn as a row of single-character cells. One text field
 * lies transparent over the cells, so the code is one Tab stop, named and read
 * as one field with its value, and the browser's paste and one-time-code
 * autofill fill it whole. A native form control: `name` plus the code reach
 * `FormData`, `form.reset()` restores the initial value, and Enter submits the
 * form as in a native field.
 *
 * Typing fills the next cell. Clicking a cell, or Left, Right, Home and End,
 * selects its character, which the next one typed replaces; Backspace and
 * Delete empty a cell without moving the others, and Backspace in an empty
 * cell empties the one before. A paste fills from the selected cell, or the
 * whole code when it holds a full one; characters the cell type refuses, such
 * as a space or a hyphen, are dropped. The cells always run left to right, as
 * codes are typed, also on a right-to-left page.
 *
 * `value` is the characters typed, in order, without the empty cells: a code
 * with an empty cell is incomplete. `hmi-input` fires on every edit,
 * `hmi-change` on Enter or when the field loses focus, after a change, and `hmi-complete`
 * when the last empty cell is filled, all with `{ value }`. Letters are kept in
 * capitals by default, in the cells, the value and the form; `letter-case` set
 * to `as-typed` keeps them as typed.
 *
 * Once the user has left an incomplete code, or a submit fails (empty but
 * required, incomplete, or a value set from code with a character the type
 * refuses), the field reads and draws as invalid, as a native field's
 * `:user-invalid`, until it is valid or the form resets. The host matches
 * `:state(user-invalid)` while it draws as invalid.
 *
 * The field is named by `label`, or as a native field is: by `aria-label` or
 * `aria-labelledby` on the host, which win over `label`, or by a `<label for>`
 * naming the host or a `<label>` around it. `aria-describedby` and
 * `aria-description` on the host describe it, after the hint or error.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as a switch's off track does, so it reads against the card.
 *
 * @tag hmi-multi-input
 * @fires {CustomEvent<MultiInputValueDetail>} hmi-input - The value changed (every edit).
 * @fires {CustomEvent<MultiInputValueDetail>} hmi-change - The value was committed (Enter or blur) after a change.
 * @fires {CustomEvent<MultiInputValueDetail>} hmi-complete - The last empty cell was filled.
 * @csspart base - The row of cells, with the field over it.
 * @csspart control - The text field, transparent over the cells.
 * @csspart cell - A drawn cell.
 * @csspart separator - The separator between two groups of cells.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 *
 * @example
 * <hmi-multi-input name="code" label="Verification code" length="6" autocomplete="one-time-code"></hmi-multi-input>
 */
@customElement('hmi-multi-input')
export class HmiMultiInput extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'text';

    /** Number of cells. @default 6 */
    @property({ type: Number }) accessor length = 6;

    /** Insert a separator every N cells (`3` → `XXX–XXX`); a narrow row wraps between groups. @default undefined */
    @property({ type: Number, attribute: 'group-size' }) accessor groupSize:
        | number
        | undefined;

    /** Separator shown between groups. @default '–' */
    @property() accessor separator = '–';

    /** The characters typed, without empty cells. The attribute is the initial value. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores; unset, the value at first render. @default undefined */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** Allowed characters and keyboard: digits, or any non-space character. @default 'numeric' */
    @property({ reflect: true }) accessor type: MultiInputType = 'numeric';

    /**
     * Regular expression one character must match, overriding `type`. The
     * attribute is the expression's source; the property also takes a `RegExp`.
     * @default undefined
     */
    @property() accessor pattern: string | RegExp | undefined;

    /** Letters in capitals, in the cells, the value and the form, or as typed. @default 'upper' */
    @property({ attribute: 'letter-case' })
    accessor letterCase: MultiInputLetterCase = 'upper';

    /** Hide the entered characters, as a password field does. @default false */
    @property({ type: Boolean, reflect: true }) accessor mask = false;

    /** The value can be selected and copied but not edited. @default false */
    @property({ type: Boolean, reflect: true }) accessor readonly = false;

    /** Browser autofill hint, such as `one-time-code`. @default 'off' */
    @property() accessor autocomplete = 'off';

    /** What a virtual keyboard's Enter key says, such as `go` or `done`. @default undefined */
    @property() accessor enterkeyhint: string | undefined;

    /** The validation message of a code with an empty cell. @default 'Enter the whole code.' */
    @property({ attribute: 'incomplete-label' }) accessor incompleteLabel =
        'Enter the whole code.';

    @query('input.control') private accessor field!: HTMLInputElement | null;

    /* A native field, never shown, holds the value with `required` and a
       pattern of the accepted characters, for the browser's own messages. */
    @query('input.rules') private accessor rules!: HTMLInputElement | null;

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.field,
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.#validator,
        () => Boolean(this.invalid),
    );

    #initialValue = '';

    /** One character per cell, `''` for an empty one: `value` drops those. */
    #cells: string[] = [];

    /** The value that `#cells` was last read from or written to. */
    #cellsValue: string | undefined;

    /** The cell the next character goes to, while the field has focus. */
    #at = 0;

    #focused = false;

    /** The value when the field last took focus or committed. */
    #committed = '';

    get #count(): number {
        return Math.max(0, Math.floor(this.length));
    }

    /** The field's text: the cells up to the last filled one, a gap for each empty one. */
    get #text(): string {
        const cells = this.#cells;
        let end = cells.length;
        while (end > 0 && cells[end - 1] === '') end--;
        return cells
            .slice(0, end)
            .map((ch) => ch || GAP)
            .join('');
    }

    get #source(): string {
        if (this.pattern instanceof RegExp) return this.pattern.source;
        if (this.pattern) return this.pattern;
        return this.type === 'numeric' ? NUMERIC_SOURCE : TEXT_SOURCE;
    }

    /* Letters are kept in capitals where the cells take letters. */
    get #upper(): boolean {
        return (
            this.letterCase === 'upper' &&
            (this.type === 'text' || this.pattern !== undefined)
        );
    }

    get #incomplete(): boolean {
        return this.value !== '' && this.#cells.some((ch) => ch === '');
    }

    protected get formValue(): string {
        return this.value;
    }

    /** The field, where `reportValidity()` points; the rules are `#validity`'s. */
    protected get control(): HTMLInputElement | null {
        return this.field;
    }

    /* The flags and message the form sees: the rules' (empty but required, a
       refused character), else an incomplete code. */
    get #validity(): { flags: ValidityStateFlags; message: string } | null {
        const rules = this.rules;
        if (rules && !rules.validity.valid && rules.validationMessage) {
            return { flags: rules.validity, message: rules.validationMessage };
        }
        if (this.#incomplete) {
            return { flags: { tooShort: true }, message: this.incompleteLabel };
        }
        return null;
    }

    get #validator(): { validity: ValidityState } | null {
        if (!this.rules) return null;
        const valid = this.#validity === null;
        return { validity: { valid } as ValidityState };
    }

    protected override syncForm(): void {
        this.internals.setFormValue(this.value);
        const field = this.field ?? undefined;
        const failing = this.#validity;
        if (this.hasError) {
            this.internals.setValidity(
                { customError: true },
                this.error,
                field,
            );
        } else if (failing) {
            this.internals.setValidity(failing.flags, failing.message, field);
        } else {
            this.internals.setValidity({});
        }
    }

    protected resetFormValue(): void {
        this.value = this.defaultValue ?? this.#initialValue;
        this.#userInvalid.reset();
    }

    protected override restoreFormValue(
        state: string | File | FormData | null,
    ) {
        if (typeof state === 'string') this.value = state;
    }

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
        }
        if (this.#upper && /\p{Ll}/u.test(this.value)) {
            this.value = this.value.toUpperCase();
        }
        if (!this.hasUpdated) this.#initialValue = this.value;
        /* A value set from code fills the cells from the first, without gaps. */
        if (this.value !== this.#cellsValue || changed.has('length')) {
            const chars = Array.from(this.value);
            this.#cells = Array.from(
                { length: this.#count },
                (_, i) => chars[i] ?? '',
            );
            this.#cellsValue = this.value;
        }
        if (this.rules) this.rules.value = this.value;
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues<this>): void {
        if (this.rules) this.rules.value = this.value;
        super.updated(changed);
    }

    protected override firstUpdated(): void {
        if (this.autofocus) this.field?.focus();
    }

    /** The character as the cell keeps it, or `undefined` if the cell refuses it. */
    #accept(ch: string): string | undefined {
        const kept = this.#upper ? ch.toUpperCase() : ch;
        if (this.pattern instanceof RegExp) {
            return this.pattern.test(kept) ? kept : undefined;
        }
        return new RegExp(`^(?:${this.#source})$`, 'u').test(kept)
            ? kept
            : undefined;
    }

    #accepted(text: string): string[] {
        return Array.from(text)
            .map((ch) => this.#accept(ch))
            .filter((ch): ch is string => ch !== undefined);
    }

    /* The cell the selection starts at, never past the first empty one after
       the text, and the selection over its character, which typing replaces. */
    #select(at: number): void {
        const text = this.#text;
        this.#at = Math.max(
            0,
            Math.min(at, Math.min(text.length, this.#count - 1)),
        );
        const field = this.field;
        if (field && this.#focused) {
            const end = this.#at < text.length ? this.#at + 1 : this.#at;
            field.setSelectionRange(this.#at, end);
        }
        this.requestUpdate();
    }

    /** Stores the cells, writes the field and reports the edit and the completion. */
    #commitCells(cells: string[], at: number): void {
        const before = this.value;
        const wasComplete = this.#cells.every((ch) => ch !== '');
        this.#cells = cells;
        this.value = cells.join('');
        this.#cellsValue = this.value;
        const field = this.field;
        if (field) field.value = this.#text;
        if (this.rules) this.rules.value = this.value;
        this.#select(at);
        if (this.value === before) return;
        emit<MultiInputValueDetail>(this, 'hmi-input', { value: this.value });
        if (!wasComplete && cells.length > 0 && cells.every((ch) => ch)) {
            emit<MultiInputValueDetail>(this, 'hmi-complete', {
                value: this.value,
            });
        }
    }

    /* Each edit is made on the cells, so an empty cell stays where it is. */
    #onBeforeInput(event: InputEvent): void {
        const field = event.target as HTMLInputElement;
        if (this.readonly) return;
        const kind = event.inputType;
        const start = field.selectionStart ?? this.#at;
        const end = field.selectionEnd ?? start;
        const cells = [...this.#cells];
        const count = cells.length;
        const clear = (from: number, to: number) => {
            for (let i = from; i < Math.min(to, count); i++) cells[i] = '';
        };
        if (kind.startsWith('insert') && kind !== 'insertCompositionText') {
            event.preventDefault();
            const text =
                event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
            const chars = this.#accepted(text);
            if (chars.length === 0) return;
            /* A whole code replaces the code, wherever it lands. */
            let pos = chars.length >= count ? 0 : start;
            if (end - start > 1) clear(start, end);
            for (const ch of chars) {
                if (pos >= count) break;
                cells[pos] = ch;
                pos++;
            }
            this.#commitCells(cells, Math.min(pos, count - 1));
        } else if (kind.startsWith('delete')) {
            event.preventDefault();
            if (end - start > 1) {
                clear(start, end);
                this.#commitCells(cells, start);
            } else if (/Backward/.test(kind)) {
                const from = /Word|Line/.test(kind) ? 0 : undefined;
                if (from !== undefined) {
                    clear(0, start + (cells[start] ? 1 : 0));
                    this.#commitCells(cells, 0);
                } else if (cells[start]) {
                    cells[start] = '';
                    this.#commitCells(cells, start);
                } else if (start > 0) {
                    cells[start - 1] = '';
                    this.#commitCells(cells, start - 1);
                }
            } else {
                cells[start] = '';
                this.#commitCells(cells, start);
            }
        } else if (kind === 'historyUndo' || kind === 'historyRedo') {
            /* The field's text is written by the element, so the browser's
               own history no longer matches it. */
            event.preventDefault();
        }
    }

    /* An edit `beforeinput` didn't make, such as an autofill or a composed
       character: the field's text, as a code without gaps. */
    #onInput(event: Event): void {
        const field = event.target as HTMLInputElement;
        if (field.value === this.#text) return;
        const chars = this.#accepted(field.value).slice(0, this.#count);
        const cells = Array.from(
            { length: this.#count },
            (_, i) => chars[i] ?? '',
        );
        this.#commitCells(cells, Math.min(chars.length, this.#count - 1));
    }

    #onKeydown(event: KeyboardEvent): void {
        if (event.isComposing) return;
        if (event.key === 'Enter') {
            this.#commit();
            this.#userInvalid.commit();
            submitOnEnter(this, event);
            return;
        }
        if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const moves: Record<string, number> = {
            ArrowLeft: this.#at - 1,
            ArrowRight: this.#at + 1,
            Home: 0,
            End: this.#count - 1,
        };
        const to = moves[event.key];
        if (to === undefined) return;
        event.preventDefault();
        this.#select(to);
    }

    /* The field's text sits under the cells in no particular place, so a
       click selects the cell under the pointer. */
    #onPointerUp = (event: PointerEvent): void => {
        const cells = [
            ...(this.shadowRoot?.querySelectorAll<HTMLElement>('.cell') ?? []),
        ];
        const index = cells.findIndex((cell) => {
            const box = cell.getBoundingClientRect();
            return event.clientX >= box.left && event.clientX <= box.right;
        });
        const field = this.field;
        if (index < 0 || !field) return;
        /* After the browser has placed its own caret. */
        requestAnimationFrame(() => this.#select(index));
    };

    /* Selecting with the keyboard (Shift and an arrow, or select all) is kept,
       and draws on the cells it spans. */
    #onSelect = (): void => {
        this.requestUpdate();
    };

    #onFocus(): void {
        if (!this.#focused) this.#committed = this.value;
        this.#focused = true;
        requestAnimationFrame(() => {
            const field = this.field;
            if (!field || !this.#focused) return;
            if (
                field.selectionEnd !== null &&
                field.selectionEnd - (field.selectionStart ?? 0) > 1
            )
                return;
            const first = this.#cells.indexOf('');
            this.#select(first < 0 ? this.#count - 1 : first);
        });
    }

    #onBlur(): void {
        this.#focused = false;
        this.requestUpdate();
        this.#commit();
    }

    /** Reports a change since the last commit (focus, Enter or blur), as a native field's `change`. */
    #commit(): void {
        if (this.value === this.#committed) return;
        this.#committed = this.value;
        this.#userInvalid.commit();
        emit<MultiInputValueDetail>(this, 'hmi-change', { value: this.value });
    }

    /* The cells' indexes, in groups of `group-size`: a narrow row wraps
       between groups, never inside one, with the separator ending a line. */
    #groups(count: number): number[][] {
        const size =
            this.groupSize && this.groupSize > 0 ? this.groupSize : count;
        const groups: number[][] = [];
        for (let i = 0; i < count; i += size) {
            groups.push(
                Array.from(
                    { length: Math.min(size, count - i) },
                    (_, k) => i + k,
                ),
            );
        }
        return groups;
    }

    override render() {
        const count = this.#count;
        const cells = this.#cells;
        const field = this.field;
        const ranged =
            this.#focused &&
            field !== null &&
            (field.selectionEnd ?? 0) - (field.selectionStart ?? 0) > 1;
        const from = ranged ? (field?.selectionStart ?? 0) : -1;
        const to = ranged ? (field?.selectionEnd ?? 0) : -1;
        const active =
            this.#focused && !this.readonly && !ranged ? this.#at : -1;
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classMap({
                    base: true,
                    invalid: Boolean(this.invalid),
                    disabled: this.isDisabled,
                    readonly: this.readonly,
                })}
            >
                <input
                    id="control"
                    part="control"
                    class="control"
                    type=${this.mask ? 'password' : 'text'}
                    dir="ltr"
                    .value=${live(this.#text)}
                    inputmode=${this.type === 'numeric' && !this.pattern ? 'numeric' : 'text'}
                    autocomplete=${this.autocomplete}
                    enterkeyhint=${ifDefined(this.enterkeyhint)}
                    autocapitalize=${this.#upper ? 'characters' : 'off'}
                    autocorrect="off"
                    spellcheck="false"
                    ?required=${this.required}
                    ?disabled=${this.isDisabled}
                    ?readonly=${this.readonly}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    @beforeinput=${this.#onBeforeInput}
                    @input=${this.#onInput}
                    @keydown=${this.#onKeydown}
                    @pointerup=${this.#onPointerUp}
                    @select=${this.#onSelect}
                    @focus=${this.#onFocus}
                    @blur=${this.#onBlur}
                />
                <input
                    class="rules"
                    type="text"
                    hidden
                    tabindex="-1"
                    aria-hidden="true"
                    pattern=${`(?:${this.#source})*`}
                    ?required=${this.required}
                    ?readonly=${this.readonly}
                />
                <div class="cells" aria-hidden="true">
                    ${this.#groups(count).map(
                        (group, g, groups) => html`<span class="group"
                            >${group.map((i) => {
                                const ch = cells[i] ?? '';
                                const shown = ch && this.mask ? '•' : ch;
                                return html`<span
                                    part="cell"
                                    class=${classMap({
                                        cell: true,
                                        active: i === active,
                                        selected: i >= from && i < to,
                                    })}
                                    >${!ch && i === active ? html`<span class="caret"></span>` : shown}</span
                                >`;
                            })}${
                                g < groups.length - 1
                                    ? html`<span part="separator" class="separator">${this.separator}</span>`
                                    : nothing
                            }</span
                        >`,
                    )}
                </div>
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-multi-input': HmiMultiInput;
    }
}
