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
    'aria-disabled',
] as const;

/* The host's ID references. An ID can't point from a shadow root into the
   page, so each resolves in the host's own root and reaches the control as
   an element reference, which may. References set on the host as elements,
   such as the `aria-details` a hover card gives its trigger, reach it the
   same way: setting them leaves the attribute empty. */
const references = {
    'aria-labelledby': 'ariaLabelledByElements',
    'aria-describedby': 'ariaDescribedByElements',
    'aria-controls': 'ariaControlsElements',
    'aria-details': 'ariaDetailsElements',
} as const;

type ReferenceProperty = (typeof references)[keyof typeof references];

type ReferenceAttribute = keyof typeof references;

/** Elements of the host's own that go before the host's references. */
export type OwnReferences = () => Partial<
    Record<ReferenceAttribute, readonly Element[]>
>;

type Host = HTMLElement & {
    addController(controller: ReactiveController): void;
    requestUpdate(): void;
};

/**
 * Carries a host's ARIA to the control inside it. The template binds each of
 * {@link hostAriaAttributes} through `aria(name)`; the controller renders
 * again when one changes, and after each update gives the control the
 * elements the host's `aria-labelledby`, `aria-describedby` and
 * `aria-controls` name, after the element's own, from `own`, such as its
 * hint. Those are read when the host updates, and again once the page has
 * been parsed: an element added later under a named ID is found at the next
 * update. Elements set on the host's own `ariaDescribedByElements` and the
 * like, which leave the attribute empty, reach the control too.
 */
export class HostAriaController implements ReactiveController {
    readonly #host: Host;
    readonly #control: () => Element | null | undefined;
    readonly #own: OwnReferences | undefined;
    #observer: MutationObserver | undefined;
    #abort: AbortController | undefined;

    constructor(
        host: Host,
        control: () => Element | null | undefined,
        own?: OwnReferences,
    ) {
        this.#host = host;
        this.#control = control;
        this.#own = own;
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
        /* An element the page names after the host, such as a hint below
           it, may not be parsed yet when the host first updates. */
        if (document.readyState === 'loading') {
            this.#abort = new AbortController();
            document.addEventListener(
                'DOMContentLoaded',
                () => this.#host.requestUpdate(),
                { once: true, signal: this.#abort.signal },
            );
        }
    }

    hostDisconnected(): void {
        this.#observer?.disconnect();
        this.#abort?.abort();
    }

    hostUpdated(): void {
        const control = this.#control() as
            | (Element & Partial<Record<ReferenceProperty, Element[] | null>>)
            | null
            | undefined;
        if (!control) return;
        const root = this.#host.getRootNode() as Document | ShadowRoot;
        const own = this.#own?.() ?? {};
        for (const [name, property] of Object.entries(references) as [
            ReferenceAttribute,
            ReferenceProperty,
        ][]) {
            const ids = this.#host.getAttribute(name)?.trim();
            const set = (
                this.#host as Partial<
                    Record<ReferenceProperty, readonly Element[] | null>
                >
            )[property];
            const elements = [
                ...(own[name] ?? []),
                ...(ids
                    ? ids
                          .split(/\s+/)
                          .map((id) => root.getElementById(id))
                          .filter((el): el is HTMLElement => el !== null)
                    : (set ?? [])),
            ];
            control[property] = elements.length ? elements : null;
        }
    }
}
