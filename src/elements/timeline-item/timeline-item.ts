import { html, isServer, LitElement, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import { type StatusVariant, statusGlyph } from '../shared/status-icon.js';
import { visuallyHiddenStyles } from '../shared/visually-hidden.styles.js';
import { styles } from './timeline-item.styles.js';

/** How an event went: the marker's colour, glyph and the word read first. */
export type TimelineItemVariant =
    | 'default'
    | 'primary'
    | 'info'
    | 'success'
    | 'warning'
    | 'danger';

/** The tone screen readers hear before the heading, by variant, unless `variant-label` is set. */
const VARIANT_LABELS: Partial<Record<TimelineItemVariant, string>> = {
    info: 'Info:',
    success: 'Success:',
    warning: 'Warning:',
    danger: 'Error:',
};

const STATUSES: readonly string[] = ['info', 'success', 'warning', 'danger'];

/* Whether a slot holds anything a reader would see: an element, or text that
   isn't only white space. */
const hasContent = (slot: HTMLSlotElement | null): boolean =>
    !!slot
        ?.assignedNodes({ flatten: true })
        .some(
            (node) =>
                node.nodeType === Node.ELEMENT_NODE ||
                (node.textContent ?? '').trim() !== '',
        );

/**
 * One event of an `hmi-timeline`: a marker on the timeline's rail, then a
 * heading, an optional time beside it, and the event's description, which is
 * the item's own content.
 *
 * The heading is the `heading` attribute, or the `heading` slot for inline
 * markup; the time is the `time` attribute, or the `time` slot. With
 * `datetime`, the time is a `<time>` element whose `datetime` holds the
 * machine-readable moment, such as `2026-12-09T10:02`.
 *
 * `variant` colours the marker. The status variants, `info`, `success`,
 * `warning` and `danger`, also draw a glyph in it, a triangle for `warning`,
 * and screen readers hear the tone before the heading, such as "Error:", since
 * the colour and the glyph only show it; `variant-label` rewords it. `default`
 * and `primary` are plain markers with no word. An element slotted as `icon`
 * replaces the glyph. An unknown variant draws as `default`.
 *
 * The item is a list item of its timeline. Inside an `hmi-timeline` it is
 * joined to the next event by the rail, and the timeline's `divider` draws a
 * hairline under it.
 *
 * @tag hmi-timeline-item
 * @slot - The event's description: text, or any markup, such as a paragraph or a link.
 * @slot heading - The heading's text and inline markup. Defaults to `heading`.
 * @slot time - The time's text and inline markup. Defaults to `time`.
 * @slot icon - An icon in the marker, in place of the status glyph.
 * @csspart base - The event: its rail and its body.
 * @csspart marker - The marker on the rail.
 * @csspart icon - The marker's glyph or slotted icon.
 * @csspart body - The heading row and the description.
 * @csspart title - The heading.
 * @csspart time - The time.
 * @csspart description - The description, around the default slot.
 *
 * @example
 * <hmi-timeline-item heading="CI pipeline green" time="10:02" datetime="2026-12-09T10:02" variant="success">Lint, build and tests passing.</hmi-timeline-item>
 */
@customElement('hmi-timeline-item')
export class HmiTimelineItem extends LitElement {
    static override styles = [baseStyles, visuallyHiddenStyles, styles];

    /** The heading as plain text: the default of the `heading` slot. @default '' */
    @property() accessor heading = '';

    /** The time as shown, such as "10:02" or "2 minutes ago": the default of the `time` slot. @default '' */
    @property() accessor time = '';

    /** The machine-readable moment of `time`, a valid `datetime` value such as `2026-12-09T10:02`; set, the time is a `<time>` element. @default '' */
    @property() accessor datetime = '';

    /** How the event went: `default`, `primary`, `info`, `success`, `warning` or `danger`. @default 'default' */
    @property({ reflect: true }) accessor variant: TimelineItemVariant =
        'default';

    /** The tone screen readers hear before the heading; empty uses the variant's: "Info:", "Success:", "Warning:" or "Error:", and none for `default` and `primary`. @default '' */
    @property({ attribute: 'variant-label' }) accessor variantLabel = '';

    /* What the slots hold, read in the browser: until then, the time and the
       description show, so a page rendered on the server keeps them. */
    @state() private accessor slotted = {
        time: true,
        description: true,
    };

    readonly #internals = isServer ? undefined : this.attachInternals();

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'listitem';
    }

    #read = (): void => {
        const root = this.renderRoot as ShadowRoot;
        this.slotted = {
            time: hasContent(root.querySelector('slot[name="time"]')),
            description: hasContent(root.querySelector('slot:not([name])')),
        };
    };

    /* A hydrated root fires no slotchange for the content the server sent,
       and an empty slot fires none at all. */
    protected override firstUpdated(): void {
        this.#read();
    }

    override render() {
        const status = STATUSES.includes(this.variant)
            ? (this.variant as StatusVariant)
            : undefined;
        const tone =
            this.variantLabel || (status ? VARIANT_LABELS[status] : '') || '';
        const time = html`<slot name="time" @slotchange=${this.#read}
            >${this.time}</slot
        >`;
        return html`<div part="base" class="base">
            <div part="marker" class="marker">
                <span part="icon" class="icon" aria-hidden="true"
                    ><slot name="icon">${status ? statusGlyph(status) : nothing}</slot></span
                >
            </div>
            <div part="body" class="body">
                <div class="head">
                    <span part="title" class="title"
                        >${tone ? html`<span class="visually-hidden">${tone} </span>` : nothing}<slot
                            name="heading"
                            >${this.heading}</slot
                        ></span
                    >
                    <span
                        part="time"
                        class="time"
                        ?hidden=${!this.time && !this.slotted.time}
                        >${
                            this.datetime
                                ? html`<time datetime=${this.datetime}>${time}</time>`
                                : time
                        }</span
                    >
                </div>
                <div
                    part="description"
                    class="description"
                    ?hidden=${!this.slotted.description}
                >
                    <slot @slotchange=${this.#read}></slot>
                </div>
            </div>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-timeline-item': HmiTimelineItem;
    }
}
