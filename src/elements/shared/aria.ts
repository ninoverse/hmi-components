import { isServer, nothing, type ReactiveController } from 'lit';

/* What assistive technology reads is the native control inside the shadow
   root, not the host the consumer writes ARIA on: an `aria-label` set on
   `<hmi-button>`, or the `aria-expanded` a popover gives its trigger, would
   otherwise name and describe nothing. */

/** The host's ARIA attributes, each copied onto the inner control. */
export const hostAriaAttributes = [
    'aria-label',
    'aria-description',
    'aria-expanded',
    'aria-haspopup',
    'aria-pressed',
    'aria-current',
] as const;

/* The host's ID references. An ID can't point from a shadow root into the
   page, so each resolves in the host's own root and reaches the control as
   an element reference, which may. */
const references = {
    'aria-labelledby': 'ariaLabelledByElements',
    'aria-describedby': 'ariaDescribedByElements',
    'aria-controls': 'ariaControlsElements',
} as const;

type ReferenceProperty = (typeof references)[keyof typeof references];

type Host = HTMLElement & {
    addController(controller: ReactiveController): void;
    requestUpdate(): void;
};

/**
 * Carries a host's ARIA to the control inside it. The template binds each of
 * {@link hostAriaAttributes} through `aria(name)`; the controller renders
 * again when one changes, and after each update gives the control the
 * elements the host's `aria-labelledby`, `aria-describedby` and
 * `aria-controls` name. Those are read when the host updates: an element
 * added later under a named ID is found at the next update.
 */
export class HostAriaController implements ReactiveController {
    readonly #host: Host;
    readonly #control: () => Element | null | undefined;
    #observer: MutationObserver | undefined;

    constructor(host: Host, control: () => Element | null | undefined) {
        this.#host = host;
        this.#control = control;
        host.addController(this);
    }

    /** The host's value of one attribute, or `nothing`, for a template binding. */
    aria(name: (typeof hostAriaAttributes)[number]): string | typeof nothing {
        return this.#host.getAttribute(name) ?? nothing;
    }

    hostConnected(): void {
        if (isServer) return;
        this.#observer = new MutationObserver(() => this.#host.requestUpdate());
        this.#observer.observe(this.#host, {
            attributes: true,
            attributeFilter: [
                ...hostAriaAttributes,
                ...Object.keys(references),
            ],
        });
    }

    hostDisconnected(): void {
        this.#observer?.disconnect();
    }

    hostUpdated(): void {
        const control = this.#control() as
            | (Element & Partial<Record<ReferenceProperty, Element[] | null>>)
            | null
            | undefined;
        if (!control) return;
        const root = this.#host.getRootNode() as Document | ShadowRoot;
        for (const [name, property] of Object.entries(references) as [
            string,
            ReferenceProperty,
        ][]) {
            const ids = this.#host.getAttribute(name)?.trim();
            control[property] = ids
                ? ids
                      .split(/\s+/)
                      .map((id) => root.getElementById(id))
                      .filter((el): el is HTMLElement => el !== null)
                : null;
        }
    }
}
