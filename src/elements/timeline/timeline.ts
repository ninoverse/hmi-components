import { html, isServer, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../timeline-item/timeline-item.js';
import { baseStyles } from '../shared/base.styles.js';
import { styles } from './timeline.styles.js';

export type { TimelineItemVariant } from '../timeline-item/timeline-item.js';

/**
 * A vertical timeline of events: a list of `hmi-timeline-item` children, each a marker on a rail that joins it to the next, a heading, an
 * optional time and a description. `divider` adds a hairline between events.
 *
 * The list's order is its reading order: put the events oldest first for a
 * history, or newest first for a log that grows at the top. Each event is the
 * page's own markup, so a framework adds, removes and reorders them by key, and
 * a page rendered on the server shows them before any script runs.
 *
 * For a live event log, whose new events a screen reader should announce, put
 * the timeline in a container with `role="log"` and a name, such as
 * `<div role="log" aria-label="Event log">`: what is added to it is read out.
 *
 * @tag hmi-timeline
 * @slot - The events: `hmi-timeline-item` elements.
 * @csspart base - The list of events.
 *
 * @example
 * <hmi-timeline divider>
 *   <hmi-timeline-item heading="Deployed" time="09:24" variant="success">Version 2.4 is live.</hmi-timeline-item>
 *   <hmi-timeline-item heading="Awaiting review" time="13:30"></hmi-timeline-item>
 * </hmi-timeline>
 */
@customElement('hmi-timeline')
export class HmiTimeline extends LitElement {
    static override styles = [baseStyles, styles];

    /** Draw a hairline between events. @default false */
    @property({ type: Boolean, reflect: true }) accessor divider = false;

    readonly #internals = isServer ? undefined : this.attachInternals();

    /* The host is the list and each item a list item, through their
       ElementInternals: an <ol> in the shadow root would hold a <slot>, not
       <li>s. */
    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer || !this.#internals) return;
        this.#internals.role = 'list';
    }

    override render() {
        return html`<div part="base" class="base"><slot></slot></div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-timeline': HmiTimeline;
    }
}
