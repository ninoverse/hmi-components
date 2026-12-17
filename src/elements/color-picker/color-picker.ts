import {
    html,
    isServer,
    nothing,
    type PropertyValues,
    type TemplateResult,
} from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { styleMap } from 'lit/directives/style-map.js';
import { HostAriaController } from '../shared/aria.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    colorName,
    type Hsv,
    hsvToRgb,
    hueName,
    luminance,
    parseColor,
    parseHex,
    type Rgba,
    rgbToHsv,
    toHex,
} from '../shared/color.js';
import { activeElementDeep, supportsPopover } from '../shared/dom.js';
import { emit } from '../shared/events.js';
import {
    type FormKind,
    HmiFormField,
    PageLabelController,
    submitOnEnter,
    UserInvalidController,
} from '../shared/form.js';
import { formStyles } from '../shared/form.styles.js';
import { renderLiquidFilter } from '../shared/panel.js';
import { PositionController } from '../shared/positioning.js';
import { styles } from './color-picker.styles.js';

/** Detail of `hmi-input`: the colour the picker holds now, `#rrggbb` (`#rrggbbaa` with `alpha`), or `''` for none. */
export interface ColorPickerInputDetail {
    value: string;
}

/** Detail of `hmi-change`: the colour the user committed, `#rrggbb` (`#rrggbbaa` with `alpha`), or `''` for none. */
export interface ColorPickerChangeDetail {
    value: string;
}

/** Detail of `hmi-open-change`. */
export interface ColorPickerOpenChangeDetail {
    /** Whether the panel is open now. */
    open: boolean;
}

/** A preset swatch: a colour, and the name a screen reader says for it. */
export interface ColorPickerSwatch {
    /** Any colour the picker reads, such as `#e87a5d`. */
    value: string;
    /** Its name. Without one, the swatch is named by a description of its colour, such as `dark orange`. */
    label?: string;
}

const DEFAULT_SWATCHES: readonly ColorPickerSwatch[] = [
    { value: '#e87a5d', label: 'Coral' },
    { value: '#d49a3f', label: 'Ochre' },
    { value: '#5c9a6a', label: 'Sage' },
    { value: '#6b86b3', label: 'Slate blue' },
    { value: '#c0524c', label: 'Brick red' },
    { value: '#7a6f64', label: 'Taupe' },
    { value: '#2b2520', label: 'Espresso' },
    { value: '#ffffff', label: 'White' },
];

// What typing alone takes as it goes: a full hex. A shorter one, a name or a
// function waits for Enter or leaving the field, so `#e87a5d` never passes
// through `#e87`, nor `redwood` through `red`.
const LIVE_HEX = /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i;

type Slider = 'area' | 'hue' | 'alpha';

interface EyeDropperResult {
    sRGBHex: string;
}

type EyeDropperConstructor = new () => { open(): Promise<EyeDropperResult> };

const keepFocus = (event: Event) => event.preventDefault();

const eyedropperIcon = html`<svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
>
    <path d="m2 22 1-1h3l9-9" />
    <path d="M3 21v-3l9-9" />
    <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
</svg>`;

const checkIcon = html`<svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
>
    <path d="M5 12.5 10 17.5 19 7" />
</svg>`;

const clamp = (n: number, min: number, max: number) =>
    Math.min(max, Math.max(min, n));

/**
 * Colour picker: a field that holds a colour, typed as text, with a swatch
 * button at its start that opens a panel to choose one: a colour area for
 * saturation and brightness, a hue slider, an opacity slider with `alpha`, an
 * eyedropper where the browser has one, preset swatches and Clear.
 *
 * The field reads any colour the browser parses: hex with or without `#`
 * (`e87a5d`, `#abc`), a name (`teal`), `rgb()`, `hsl()` or `oklch()`. What the
 * picker holds and reports is `#rrggbb` in lower case, clipped to sRGB, or
 * `#rrggbbaa` with `alpha` when the colour isn't opaque; a `value` set from
 * code is read the same way and written back in that form. `''` is no colour,
 * the default: the field is empty and its swatch is crossed out. While typing
 * only a full hex is taken; anything else is taken on Enter or when the field
 * is left. Text that is no colour stays in the field as invalid (`badInput`)
 * until it is fixed, and is put back when the field is left.
 *
 * A native form control: it submits `name=value`, nothing for no colour, and
 * `form.reset()` restores `default-value`. `required` reports `valueMissing`
 * while it holds none; a non-empty `error` makes it invalid with that message.
 * After a failed submit or a committed value that breaks a rule, it matches
 * `:state(user-invalid)`.
 *
 * The element owns `value`. Like a native input it fires two events, both with
 * `{ value }`: `hmi-input` for each change as it happens (a swatch, a full hex
 * typed, each move on the area or a slider) and `hmi-change` when a colour is
 * committed (a swatch, Enter or leaving the field, a slider let go or moved by
 * a key, the eyedropper, Clear), only when it differs from the last one
 * committed. To veto a choice, set `value` back from a listener. It owns
 * `open` too, which follows the user; setting it from code opens or closes the
 * panel and fires nothing.
 *
 * The panel is a modal dialog: opening it moves focus to the colour area (to
 * the chosen swatch with `swatches-only`), Tab and Shift+Tab go round it, and
 * Escape, a press outside or the field scrolling out of view close it, giving
 * focus back to the swatch button. The colour area is a 2D slider: Left and
 * Right move saturation, Up and Down brightness, Shift or PageUp and PageDown
 * by ten, Home and End to the ends; the sliders take the arrows, PageUp,
 * PageDown, Home and End; each reads its colour out, such as "dark orange,
 * saturation 60%, brightness 40%". The swatches are a `radiogroup` whose
 * arrows follow the grid: Left and Right one swatch, Up and Down a row. In
 * right to left the area and sliders mirror, and the arrows with them.
 *
 * The field is named by `label`, or as a native field is: by `aria-label` or
 * `aria-labelledby` on the host, which win over `label`, or by a `<label for>`
 * or a `<label>` around it. A press on the label focuses the field.
 *
 * Inside an ink or accent card its edge takes the card's `--on-panel-outline`,
 * as the other fields do.
 *
 * @tag hmi-color-picker
 * @csspart base - The bordered field.
 * @csspart trigger - The swatch button that opens the panel.
 * @csspart preview - The colour in the swatch button.
 * @csspart control - The text field.
 * @csspart panel - The floating panel.
 * @csspart area - The colour area: saturation across, brightness up.
 * @csspart hue - The hue slider.
 * @csspart alpha - The opacity slider, with `alpha`.
 * @csspart thumb - The handle of the area and of each slider.
 * @csspart swatches - The group of preset swatches.
 * @csspart swatch - One preset swatch. `aria-checked` marks the chosen one.
 * @csspart footer - The row of the eyedropper and Clear.
 * @csspart eyedropper - The eyedropper button, where the browser has one.
 * @csspart action - The Clear button.
 * @csspart label - The label.
 * @csspart hint - The hint text.
 * @csspart error - The error message.
 * @fires {CustomEvent<ColorPickerInputDetail>} hmi-input - The colour changed as the user chose it.
 * @fires {CustomEvent<ColorPickerChangeDetail>} hmi-change - The user committed a colour that differs from the last committed one.
 * @fires {CustomEvent<ColorPickerOpenChangeDetail>} hmi-open-change - The user opened or closed the panel. Not cancelable, and not fired when `open` is set from code.
 *
 * @example
 * <hmi-color-picker name="brand" label="Brand colour" value="#5c9a6a"></hmi-color-picker>
 */
@customElement('hmi-color-picker')
export class HmiColorPicker extends HmiFormField {
    static override styles = [baseStyles, formStyles, styles];

    protected static override readonly textField = true;

    protected readonly formKind: FormKind = 'text';

    /** The colour: any colour the browser parses, held as `#rrggbb` (`#rrggbbaa` with `alpha`); `''` for none. @default '' */
    @property() accessor value = '';

    /** Initial value, and what `form.reset()` restores. Applies when `value` is left empty. */
    @property({ attribute: 'default-value' }) accessor defaultValue:
        | string
        | undefined;

    /** The preset swatches, in order: colours, or `{ value, label }` to name one. Set it as a property. */
    @property({ type: Array, attribute: false })
    accessor swatches: readonly (string | ColorPickerSwatch)[] =
        DEFAULT_SWATCHES;

    /** Leaves only the swatches in the panel: no colour area, sliders or eyedropper. @default false */
    @property({ type: Boolean, attribute: 'swatches-only' })
    accessor swatchesOnly = false;

    /** Takes transparency: an opacity slider, and `#rrggbbaa` when the colour isn't opaque. @default false */
    @property({ type: Boolean }) accessor alpha = false;

    /** Whether the panel is open. @default false */
    @property({ type: Boolean, reflect: true }) accessor open = false;

    /** Text of the error a `required` picker reports while it holds no colour. @default 'Please pick a color.' */
    @property({ attribute: 'required-message' }) accessor requiredMessage =
        'Please pick a color.';

    /** Text of the error while the field holds text that is no colour. @default 'Please enter a color, such as #e87a5d.' */
    @property({ attribute: 'invalid-message' }) accessor invalidMessage =
        'Please enter a color, such as #e87a5d.';

    /** Accessible name of the swatch button that opens the panel, and of the panel without a label. @default 'Choose color' */
    @property({ attribute: 'picker-label' }) accessor pickerLabel =
        'Choose color';

    /** Accessible name of the colour area. @default 'Saturation and brightness' */
    @property({ attribute: 'area-label' }) accessor areaLabel =
        'Saturation and brightness';

    /** Accessible name of the hue slider. @default 'Hue' */
    @property({ attribute: 'hue-label' }) accessor hueLabel = 'Hue';

    /** Accessible name of the opacity slider. @default 'Opacity' */
    @property({ attribute: 'alpha-label' }) accessor alphaLabel = 'Opacity';

    /** Accessible name of the group of swatches. @default 'Swatches' */
    @property({ attribute: 'swatches-label' }) accessor swatchesLabel =
        'Swatches';

    /** Accessible name of the eyedropper button. @default 'Pick a color from the screen' */
    @property({ attribute: 'eyedropper-label' }) accessor eyedropperLabel =
        'Pick a color from the screen';

    /** Text of the button that clears the colour. @default 'Clear' */
    @property({ attribute: 'clear-label' }) accessor clearLabel = 'Clear';

    // The text in the field: what the user typed until it is committed.
    @state() private accessor draft = '';
    // The colour the panel works on, as HSV, so a grey keeps its hue.
    @state() private accessor hsv: Hsv = { h: 0, s: 0, v: 0 };
    @state() private accessor opacity = 1;
    // Whether the browser has an eyedropper, known once connected.
    @state() private accessor hasEyeDropper = false;

    @query('.base') private accessor field!: HTMLElement;
    @query('.trigger') private accessor trigger!: HTMLButtonElement;
    @query('.control') private accessor input!: HTMLInputElement;
    @query('.panel') private accessor panel!: HTMLElement;

    readonly #position = new PositionController(this, {
        anchor: () => this.field,
        panel: () => this.panel,
        offset: 6,
        matchWidth: true,
        onAnchorHidden: (hidden) => {
            if (hidden) this.#setOpen(false);
        },
    });

    readonly #pageLabel = new PageLabelController(this, () => this.pageLabels);

    readonly #aria = new HostAriaController(
        this,
        () => this.input,
        () => ({
            'aria-describedby': this.describedByElements,
            'aria-labelledby': this.#pageLabel.references,
        }),
    );

    readonly #userInvalid = new UserInvalidController(
        this,
        this.internals,
        () => this.internals,
        () => Boolean(this.invalid),
    );

    #initialValue = '';
    // The value the element last wrote itself, to tell a change from outside,
    // and the colour last committed, which `hmi-change` is measured against.
    #written: string | undefined;
    #committed = '';
    // The slider a pointer is dragging.
    #drag: Slider | undefined;
    #listeners: AbortController | undefined;
    // Focus in the panel when it closes goes back to the swatch button; an open
    // panel takes focus once it has rendered.
    #restoreFocus = false;
    #focusPanel = false;
    #drawnInvalid: 'true' | undefined;

    protected override get invalid(): 'true' | undefined {
        return this.hasError || this.#userInvalid.failing ? 'true' : undefined;
    }

    protected get formValue(): string | null {
        return this.#color() || null;
    }

    /* The field is not a native control that validates: `syncForm` reports validity itself. */
    protected get control(): null {
        return null;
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

    // The first broken rule, with its flag and message, or none.
    #failure(): [ValidityStateFlags, string] | undefined {
        if (this.hasError) return [{ customError: true }, this.error];
        if (this.draft.trim() && !parseColor(this.draft)) {
            return [{ badInput: true }, this.invalidMessage];
        }
        if (this.required && !this.#color()) {
            return [{ valueMissing: true }, this.requiredMessage];
        }
        return undefined;
    }

    /** Reports the colour, and text that is no colour, a missing one or an error, anchored on the field. */
    protected override syncForm(): void {
        this.internals.setFormValue(this.formValue);
        const failure = this.#failure();
        if (failure) {
            this.internals.setValidity(
                failure[0],
                failure[1],
                this.input ?? undefined,
            );
        } else {
            this.internals.setValidity({});
        }
    }

    /** A fieldset that disables the picker closes the panel too. */
    override formDisabledCallback(disabled: boolean): void {
        super.formDisabledCallback(disabled);
        if (disabled) this.open = false;
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        this.hasEyeDropper = 'EyeDropper' in window;
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#listeners?.abort();
        this.#listeners = undefined;
        this.#position.stop();
    }

    override willUpdate(changed: PropertyValues<this>): void {
        if (!this.hasUpdated) {
            if (this.defaultValue !== undefined && this.value === '') {
                this.value = this.defaultValue;
            }
            this.#initialValue = this.value;
        }
        // A colour set from outside: written back in the picker's form, and the
        // field, the panel and `hmi-change` follow it. Text that is no colour
        // stays as it is, shown in the field as invalid.
        if (
            !this.hasUpdated ||
            changed.has('alpha') ||
            (changed.has('value') && this.value !== this.#written)
        ) {
            const color = parseColor(this.value);
            if (color) {
                this.value = toHex(color, this.alpha);
                this.#readColor(color);
            }
            this.#written = this.value;
            this.#committed = this.#color();
            this.draft = this.value;
        }
        // A disabled picker is closed, and cannot be opened from code. Only
        // `disabled` itself is read here: `isDisabled` still says disabled for one
        // update after it is set to false.
        if (this.disabled && this.open) this.open = false;
        if (changed.has('open') && !isServer && !this.open) {
            // Read before the panel goes: focus in it goes back to the button.
            this.#restoreFocus = this.#focusInPanel();
            this.#drag = undefined;
        }
        super.willUpdate(changed);
    }

    override updated(changed: PropertyValues<this>): void {
        super.updated(changed);
        if (changed.has('open') && !isServer) this.#sync();
        // A value that fixes a broken rule draws the field valid again.
        if (this.invalid !== this.#drawnInvalid) this.requestUpdate();
        if (this.#focusPanel && this.open) {
            this.#focusPanel = false;
            this.#firstStop()?.focus({ preventScroll: true });
        }
    }

    // Brings the panel in step with `open`.
    #sync(): void {
        const panel = this.panel;
        if (!panel) return;
        const native = supportsPopover();
        if (this.open) {
            if (native && !panel.matches(':popover-open')) panel.showPopover();
            this.#position.start();
            this.#listen();
        } else {
            if (native && panel.matches(':popover-open')) panel.hidePopover();
            this.#position.stop();
            this.#listeners?.abort();
            this.#listeners = undefined;
            if (this.#restoreFocus) {
                this.trigger?.focus({ preventScroll: true });
            }
            this.#restoreFocus = false;
        }
    }

    // An outside press, Escape and focus moving out close the panel.
    #listen(): void {
        this.#listeners?.abort();
        this.#listeners = new AbortController();
        const { signal } = this.#listeners;
        document.addEventListener(
            'pointerdown',
            (event) => {
                if (!event.composedPath().includes(this)) this.#setOpen(false);
            },
            { capture: true, signal },
        );
        document.addEventListener(
            'focusin',
            (event) => {
                const path = event.composedPath();
                if (path.includes(this.panel) || path.includes(this.field)) {
                    return;
                }
                this.#setOpen(false);
            },
            { signal },
        );
        document.addEventListener(
            'keydown',
            (event) => {
                if (event.key !== 'Escape') return;
                // One Escape closes the panel only, not a dialog around it.
                event.preventDefault();
                event.stopPropagation();
                this.#setOpen(false);
            },
            { capture: true, signal },
        );
    }

    #focusInPanel(): boolean {
        const active = activeElementDeep(document);
        return !!active && !!this.panel?.contains(active);
    }

    // A change the user made: it is told to the consumer, and focus follows it.
    // Nothing is told for a change the consumer made through `open`.
    #setOpen(open: boolean): void {
        if (this.open === open) return;
        this.open = open;
        emit<ColorPickerOpenChangeDetail>(this, 'hmi-open-change', { open });
        if (open) this.#focusPanel = true;
    }

    // The colour held, in the picker's form, or `''` for none.
    #color(): string {
        const color = parseColor(this.value);
        return color ? toHex(color, this.alpha) : '';
    }

    // The panel follows a colour: a grey keeps the hue it had.
    #readColor(color: Rgba): void {
        this.hsv = rgbToHsv(color, this.hsv.h);
        this.opacity = this.alpha ? color.a : 1;
    }

    // The panel's colour, as sRGB.
    #panelColor(): Rgba {
        return hsvToRgb(this.hsv, this.alpha ? this.opacity : 1);
    }

    // A colour the user chose, or none: `hmi-input` when it is new, and
    // `hmi-change` too when it is committed and differs from the last committed
    // one. The panel keeps `hsv` when it chose the colour itself.
    #apply(color: Rgba | null, commit: boolean, hsv?: Hsv): void {
        const next = color ? toHex(color, this.alpha) : '';
        if (hsv) this.hsv = hsv;
        else if (color) this.#readColor(color);
        if (color && hsv) this.opacity = this.alpha ? color.a : 1;
        this.draft = next;
        if (next !== this.#color()) {
            this.value = next;
            this.#written = next;
            emit<ColorPickerInputDetail>(this, 'hmi-input', { value: next });
            // A listener that set `value` back vetoed the colour: it is not committed.
            if (this.value !== next) return;
        }
        if (commit) this.#commit();
    }

    // The colour held is committed: `hmi-change` when it differs from the last.
    #commit(): void {
        const color = this.#color();
        if (color !== this.#committed) {
            this.#committed = color;
            emit<ColorPickerChangeDetail>(this, 'hmi-change', { value: color });
        }
        this.#userInvalid.commit();
    }

    /* ---- The field ---- */

    #onInput(event: Event): void {
        const text = (event.target as HTMLInputElement).value;
        this.draft = text;
        const trimmed = text.trim();
        if (LIVE_HEX.test(trimmed)) this.#apply(parseHex(trimmed), false);
    }

    // Enter, or leaving the field: the text is taken if it is a colour, and
    // none if it is empty. Text that is no colour stays, invalid, on Enter, and
    // is put back when the field is left.
    #commitDraft(leaving: boolean): void {
        const text = this.draft.trim();
        if (!text) {
            this.#apply(null, true);
            return;
        }
        const color = parseColor(text);
        if (color) {
            this.#apply(color, true);
        } else if (leaving) {
            this.draft = this.#color();
            this.#userInvalid.commit();
        } else {
            this.#userInvalid.commit();
        }
    }

    #onKeydown(event: KeyboardEvent): void {
        if (event.key === 'ArrowDown' && event.altKey) {
            event.preventDefault();
            this.#setOpen(true);
            return;
        }
        if (event.key !== 'Enter' || event.isComposing) return;
        this.#commitDraft(false);
        // Text that is no colour holds the form back, as a native field does.
        if (this.draft.trim() && !parseColor(this.draft)) return;
        submitOnEnter(this, event);
    }

    #onFieldFocusout(event: FocusEvent): void {
        if (event.target !== this.input) return;
        this.#commitDraft(true);
    }

    #onTriggerClick(): void {
        this.#setOpen(!this.open);
    }

    /* ---- The panel ---- */

    #rtl(): boolean {
        return !isServer && this.matches(':dir(rtl)');
    }

    // The panel's Tab stops, in order.
    #stops(): HTMLElement[] {
        return [
            ...this.renderRoot.querySelectorAll<HTMLElement>(
                '.dialog [tabindex="0"], .dialog button:not(:disabled)',
            ),
        ].filter((el) => el.tabIndex >= 0);
    }

    // What takes focus as the panel opens: the colour area, else the chosen
    // swatch, else the first.
    #firstStop(): HTMLElement | undefined {
        return this.swatchesOnly
            ? (this.renderRoot.querySelector<HTMLElement>(
                  '.swatch[tabindex="0"]',
              ) ?? this.#stops()[0])
            : this.#stops()[0];
    }

    // Tab and Shift+Tab go round the panel, a modal dialog.
    #onDialogKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Tab') return;
        const stops = this.#stops();
        const active = this.shadowRoot?.activeElement;
        const first = stops[0];
        const last = stops[stops.length - 1];
        if (event.shiftKey && active === first) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first?.focus();
        }
    }

    // A slider moved to a point, as a share of its box across and down.
    #moveTo(slider: Slider, x: number, y: number, commit: boolean): void {
        const across = clamp(this.#rtl() ? 1 - x : x, 0, 1);
        const { h, s, v } = this.hsv;
        let hsv = this.hsv;
        let opacity = this.opacity;
        if (slider === 'area') hsv = { h, s: across, v: clamp(1 - y, 0, 1) };
        else if (slider === 'hue') hsv = { h: across * 360, s, v };
        else opacity = Math.round(across * 100) / 100;
        this.#set(hsv, opacity, commit);
    }

    // The panel's colour changed by the user, through a slider or the area.
    #set(hsv: Hsv, opacity: number, commit: boolean): void {
        this.opacity = opacity;
        this.#apply(hsvToRgb(hsv, this.alpha ? opacity : 1), commit, hsv);
    }

    #onPointerDown(event: PointerEvent, slider: Slider): void {
        if (event.button !== 0 || this.isDisabled) return;
        event.preventDefault();
        const box = event.currentTarget as HTMLElement;
        box.setPointerCapture?.(event.pointerId);
        box.querySelector<HTMLElement>('.thumb')?.focus({
            preventScroll: true,
        });
        this.#drag = slider;
        this.#onPointerMove(event, slider);
    }

    #onPointerMove(event: PointerEvent, slider: Slider): void {
        if (this.#drag !== slider) return;
        const rect = (
            event.currentTarget as HTMLElement
        ).getBoundingClientRect();
        this.#moveTo(
            slider,
            (event.clientX - rect.left) / (rect.width || 1),
            (event.clientY - rect.top) / (rect.height || 1),
            false,
        );
    }

    #onPointerUp(slider: Slider): void {
        if (this.#drag !== slider) return;
        this.#drag = undefined;
        this.#commit();
    }

    // The keys of the area and the sliders: each press commits, as a native range's does.
    #onSliderKeydown(event: KeyboardEvent, slider: Slider): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const big = event.shiftKey;
        const rtl = this.#rtl();
        const { h, s, v } = this.hsv;
        // The step of a press, and of a big one, as a share of each scale.
        const unit = slider === 'hue' ? 1 / 360 : 0.01;
        const step = big ? unit * 10 : unit;
        let across =
            slider === 'area' ? s : slider === 'hue' ? h / 360 : this.opacity;
        let down = 1 - v;
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
        const back = rtl ? 'ArrowRight' : 'ArrowLeft';
        switch (event.key) {
            case forward:
                across += step;
                break;
            case back:
                across -= step;
                break;
            case 'ArrowUp':
                if (slider === 'area') down -= step;
                else across += step;
                break;
            case 'ArrowDown':
                if (slider === 'area') down += step;
                else across -= step;
                break;
            case 'PageUp':
                if (slider === 'area') down -= unit * 10;
                else across += unit * 10;
                break;
            case 'PageDown':
                if (slider === 'area') down += unit * 10;
                else across -= unit * 10;
                break;
            case 'Home':
                across = 0;
                break;
            case 'End':
                across = 1;
                break;
            default:
                return;
        }
        event.preventDefault();
        // `#moveTo` reads a share of the box across the screen.
        this.#moveTo(slider, rtl ? 1 - across : across, down, true);
    }

    #pickFromScreen(): void {
        const EyeDropper = (
            window as unknown as { EyeDropper?: EyeDropperConstructor }
        ).EyeDropper;
        if (!EyeDropper) return;
        new EyeDropper()
            .open()
            .then(({ sRGBHex }) => {
                const color = parseColor(sRGBHex);
                if (color) this.#apply({ ...color, a: this.opacity }, true);
            })
            .catch(() => {
                // Cancelled: nothing changes.
            });
    }

    #clear(): void {
        this.#apply(null, true);
        this.#firstStop()?.focus();
    }

    /* ---- The swatches ---- */

    // The swatches as colours in the picker's form, each named, repeats and
    // what is no colour left out.
    #swatchList(): { value: string; label: string; light: boolean }[] {
        const seen = new Set<string>();
        const list: { value: string; label: string; light: boolean }[] = [];
        for (const swatch of this.swatches) {
            const entry =
                typeof swatch === 'string' ? { value: swatch } : swatch;
            const color = parseColor(entry?.value ?? '');
            if (!color) continue;
            const value = toHex(color, this.alpha);
            if (seen.has(value)) continue;
            seen.add(value);
            list.push({
                value,
                label: entry.label || colorName(color),
                light: luminance(color) > 0.4 || color.a < 0.5,
            });
        }
        return list;
    }

    #radios(): HTMLElement[] {
        return [...this.renderRoot.querySelectorAll<HTMLElement>('.swatch')];
    }

    #chooseSwatch(value: string): void {
        this.#apply(parseColor(value), true);
    }

    // The arrows follow the grid: Left and Right one swatch, Up and Down the
    // nearest swatch a row away; Home and End go to the ends. Each one chooses.
    #onSwatchKeydown(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const radios = this.#radios();
        const from = radios.indexOf(event.target as HTMLElement);
        if (from < 0) return;
        const rtl = this.#rtl();
        let to: number;
        switch (event.key) {
            case 'ArrowRight':
                to = from + (rtl ? -1 : 1);
                break;
            case 'ArrowLeft':
                to = from + (rtl ? 1 : -1);
                break;
            case 'ArrowDown':
            case 'ArrowUp':
                to = this.#rowAway(radios, from, event.key === 'ArrowDown');
                break;
            case 'Home':
                to = 0;
                break;
            case 'End':
                to = radios.length - 1;
                break;
            default:
                return;
        }
        event.preventDefault();
        to = (to + radios.length) % radios.length;
        const value = this.#swatchList()[to]?.value;
        if (value === undefined) return;
        this.#chooseSwatch(value);
        void this.updateComplete.then(() => this.#radios()[to]?.focus());
    }

    // The swatch in the next row down or up nearest the one at `from`, wrapping
    // to the first or last row.
    #rowAway(radios: HTMLElement[], from: number, down: boolean): number {
        const boxes = radios.map((radio) => radio.getBoundingClientRect());
        const here = boxes[from] as DOMRect;
        const tops = [...new Set(boxes.map((box) => Math.round(box.top)))].sort(
            (a, b) => a - b,
        );
        const row = tops.indexOf(Math.round(here.top));
        const target =
            tops[(row + (down ? 1 : -1) + tops.length) % tops.length];
        const middle = here.left + here.width / 2;
        let best = from;
        let distance = Number.POSITIVE_INFINITY;
        boxes.forEach((box, i) => {
            if (Math.round(box.top) !== target) return;
            const d = Math.abs(box.left + box.width / 2 - middle);
            if (d < distance) {
                distance = d;
                best = i;
            }
        });
        return best;
    }

    /* ---- Rendering ---- */

    #renderThumb(
        slider: Slider,
        label: string,
        now: number,
        max: number,
        text: string,
        position: Record<string, string>,
    ): TemplateResult {
        return html`<div
            part="thumb"
            class="thumb"
            role="slider"
            tabindex=${this.isDisabled ? -1 : 0}
            aria-label=${label}
            aria-roledescription=${ifDefined(slider === 'area' ? '2D slider' : undefined)}
            aria-valuemin="0"
            aria-valuemax=${max}
            aria-valuenow=${Math.round(now)}
            aria-valuetext=${text}
            style=${styleMap(position)}
            @keydown=${(event: KeyboardEvent) =>
                this.#onSliderKeydown(event, slider)}
        ></div>`;
    }

    #renderSliders(): TemplateResult {
        const rtl = this.#rtl();
        const { h, s, v } = this.hsv;
        const color = this.#panelColor();
        const solid = toHex({ ...color, a: 1 });
        const across = (share: number) => `${(rtl ? 1 - share : share) * 100}%`;
        const pointer = (slider: Slider) => ({
            down: (event: PointerEvent) => this.#onPointerDown(event, slider),
            move: (event: PointerEvent) => this.#onPointerMove(event, slider),
            up: () => this.#onPointerUp(slider),
        });
        const area = pointer('area');
        const hue = pointer('hue');
        const alpha = pointer('alpha');
        const name = colorName({ ...color, a: 1 });
        return html`
            <div
                part="area"
                class="area"
                style=${styleMap({ '--_hue': `hsl(${h} 100% 50%)` })}
                @pointerdown=${area.down}
                @pointermove=${area.move}
                @pointerup=${area.up}
                @pointercancel=${area.up}
            >
                ${this.#renderThumb(
                    'area',
                    this.areaLabel,
                    s * 100,
                    100,
                    `${name}, saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`,
                    {
                        left: across(s),
                        top: `${(1 - v) * 100}%`,
                        background: solid,
                    },
                )}
            </div>
            <div
                part="hue"
                class="slider hue"
                @pointerdown=${hue.down}
                @pointermove=${hue.move}
                @pointerup=${hue.up}
                @pointercancel=${hue.up}
            >
                ${this.#renderThumb(
                    'hue',
                    this.hueLabel,
                    h,
                    360,
                    `${Math.round(h)}°, ${hueName(h)}`,
                    {
                        left: across(h / 360),
                        background: `hsl(${h} 100% 50%)`,
                    },
                )}
            </div>
            ${
                this.alpha
                    ? html`<div
                          part="alpha"
                          class="slider alpha"
                          style=${styleMap({ '--_solid': solid })}
                          @pointerdown=${alpha.down}
                          @pointermove=${alpha.move}
                          @pointerup=${alpha.up}
                          @pointercancel=${alpha.up}
                      >
                          ${this.#renderThumb(
                              'alpha',
                              this.alphaLabel,
                              this.opacity * 100,
                              100,
                              `${Math.round(this.opacity * 100)}%`,
                              {
                                  left: across(this.opacity),
                                  '--_fill': toHex(color, true),
                              },
                          )}
                      </div>`
                    : nothing
            }
        `;
    }

    #renderSwatches(): TemplateResult | typeof nothing {
        const list = this.#swatchList();
        if (!list.length) return nothing;
        const chosen = this.#color();
        // One swatch is in the Tab order: the chosen one, else the first.
        const stop = list.some((swatch) => swatch.value === chosen)
            ? chosen
            : list[0]?.value;
        return html`<div
            part="swatches"
            class="swatches"
            role="radiogroup"
            aria-label=${this.swatchesLabel}
            @keydown=${this.#onSwatchKeydown}
        >
            ${list.map(({ value, label, light }) => {
                const checked = value === chosen;
                return html`<button
                    part="swatch"
                    class=${light ? 'swatch light' : 'swatch'}
                    type="button"
                    role="radio"
                    aria-checked=${checked ? 'true' : 'false'}
                    aria-label=${label}
                    title=${value}
                    tabindex=${value === stop ? 0 : -1}
                    style=${styleMap({ '--_swatch': value })}
                    @click=${() => this.#chooseSwatch(value)}
                >
                    ${checked ? checkIcon : nothing}
                </button>`;
            })}
        </div>`;
    }

    #renderPanel(name: string): TemplateResult {
        const empty = !this.#color();
        return html`<div
            class="dialog"
            role="dialog"
            aria-modal="true"
            aria-label=${name}
            @keydown=${this.#onDialogKeydown}
        >
            ${this.swatchesOnly ? nothing : this.#renderSliders()}
            ${this.#renderSwatches()}
            <div part="footer" class="footer">
                ${
                    this.hasEyeDropper && !this.swatchesOnly
                        ? html`<button
                              part="eyedropper"
                              class="eyedropper"
                              type="button"
                              aria-label=${this.eyedropperLabel}
                              title=${this.eyedropperLabel}
                              @click=${this.#pickFromScreen}
                          >
                              ${eyedropperIcon}
                          </button>`
                        : nothing
                }
                <button
                    part="action"
                    class="action"
                    type="button"
                    ?disabled=${empty}
                    @click=${this.#clear}
                >
                    ${this.clearLabel}
                </button>
            </div>
        </div>`;
    }

    override render() {
        this.#drawnInvalid = this.invalid;
        const showing = this.open && !this.isDisabled;
        const color = this.#color();
        const name =
            this.label ||
            this.#pageLabel.text ||
            this.getAttribute('aria-label') ||
            this.pickerLabel;
        const classes = [
            'base',
            this.invalid ? 'invalid' : '',
            this.isDisabled ? 'disabled' : '',
        ]
            .filter(Boolean)
            .join(' ');
        return html`
            ${this.renderLabel()}
            <div
                part="base"
                class=${classes}
                @focusout=${this.#onFieldFocusout}
            >
                <input
                    id="control"
                    part="control"
                    class="control"
                    type="text"
                    dir="ltr"
                    autocomplete="off"
                    spellcheck="false"
                    autocapitalize="off"
                    autocorrect="off"
                    enterkeyhint="done"
                    value=${this.draft}
                    .value=${live(this.draft)}
                    ?disabled=${this.isDisabled}
                    aria-invalid=${ifDefined(this.invalid)}
                    aria-required=${ifDefined(this.required ? 'true' : undefined)}
                    aria-describedby=${ifDefined(isServer ? this.describedBy : undefined)}
                    aria-label=${this.#pageLabel.text ?? this.#aria.aria('aria-label')}
                    aria-description=${this.#aria.aria('aria-description')}
                    @input=${this.#onInput}
                    @keydown=${this.#onKeydown}
                />
                <button
                    part="trigger"
                    class="trigger"
                    type="button"
                    aria-label=${this.pickerLabel}
                    aria-haspopup="dialog"
                    aria-expanded=${showing ? 'true' : 'false'}
                    ?disabled=${this.isDisabled}
                    @click=${this.#onTriggerClick}
                >
                    <span
                        part="preview"
                        class=${color ? 'preview' : 'preview none'}
                        style=${styleMap({ '--_color': color || undefined })}
                    ></span>
                </button>
            </div>
            <div
                part="panel"
                class="panel"
                popover="manual"
                @mousedown=${keepFocus}
            >
                ${renderLiquidFilter()}
                ${showing ? this.#renderPanel(name) : nothing}
            </div>
            ${this.renderMessage()}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-color-picker': HmiColorPicker;
    }
}
