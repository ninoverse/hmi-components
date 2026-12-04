import {
    html,
    nothing,
    type ReactiveController,
    type ReactiveControllerHost,
    type TemplateResult,
} from 'lit';
import { classMap } from 'lit/directives/class-map.js';

/** How long typing pauses before a field near its limit says what is left. */
export const counterPause = 1000;

/** What a text field gives its counter, each read when it renders. */
export interface CounterOptions {
    /** Whether the page asked for a counter. */
    shown: () => boolean;
    /** The field's text. */
    value: () => string;
    /** The field's `maxlength`. */
    max: () => number | undefined;
    /** The words read for the count; `{remaining}` and `{max}` are replaced. */
    label: () => string;
    /** The words read past the limit; `{over}` and `{max}` are replaced. */
    overLabel: () => string;
}

const fill = (template: string, values: Record<string, number>): string =>
    template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in values ? String(values[key]) : match,
    );

/**
 * A text field's character counter, "12 / 280", at the end of its message row.
 * It counts what `maxlength` counts, UTF-16 code units, a line break as one,
 * so it reads "280 / 280" exactly when the browser stops the typing.
 *
 * The visible count is hidden from assistive technology; in its place the
 * field is described by the words of `label`, "268 of 280 characters left",
 * read when focus reaches it. A polite live region says the same once typing
 * pauses for {@link counterPause} within the last tenth of the limit, never on
 * each keystroke, and only when the words changed: so a paste the limit cut
 * is heard as "0 of 280 characters left". A value set from code says nothing.
 * Past the limit, which only a value set from code reaches, the count draws in
 * the error colour and reads `overLabel`.
 */
export class CharacterCounter implements ReactiveController {
    readonly #host: ReactiveControllerHost;
    readonly #options: CounterOptions;
    #timer: ReturnType<typeof setTimeout> | undefined;
    #announcement = '';

    constructor(host: ReactiveControllerHost, options: CounterOptions) {
        this.#host = host;
        this.#options = options;
        host.addController(this);
    }

    /** The limit, when the field shows a counter: a whole number, 0 or more. */
    get #max(): number | undefined {
        const max = this.#options.max();
        return this.#options.shown() &&
            typeof max === 'number' &&
            Number.isInteger(max) &&
            max >= 0
            ? max
            : undefined;
    }

    #words(max: number): string {
        const remaining = max - this.#options.value().length;
        return remaining < 0
            ? fill(this.#options.overLabel(), { over: -remaining, max })
            : fill(this.#options.label(), { remaining, max });
    }

    /** The user changed the text: once typing pauses near the limit, say what is left. */
    input(): void {
        clearTimeout(this.#timer);
        if (this.#max === undefined) return;
        this.#timer = setTimeout(() => this.#announce(), counterPause);
    }

    #announce(): void {
        const max = this.#max;
        if (max === undefined) return;
        const remaining = max - this.#options.value().length;
        const words = remaining <= Math.ceil(max / 10) ? this.#words(max) : '';
        if (words === this.#announcement) return;
        this.#announcement = words;
        this.#host.requestUpdate();
    }

    hostDisconnected(): void {
        clearTimeout(this.#timer);
    }

    /** The count, `id="counter"`, and the live region, or nothing without a limit. */
    render(): TemplateResult | typeof nothing {
        const max = this.#max;
        if (max === undefined) return nothing;
        const count = this.#options.value().length;
        return html`<div
                id="counter"
                part="counter"
                class=${classMap({ message: true, counter: true, over: count > max })}
            >
                <span aria-hidden="true">${count} / ${max}</span
                ><span class="visually-hidden">${this.#words(max)}</span>
            </div>
            <div class="visually-hidden" role="status">${this.#announcement}</div>`;
    }
}
