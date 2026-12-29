/* The controls hmi-toolbar and hmi-toggle-group reach among their children.
   A child is its own control, unless it wraps one as its trigger, as an
   hmi-tooltip or hmi-popover around an icon button does: then the control is
   that trigger, followed through any wrapper around it. */

/** The control a child of a toolbar or toggle group stands for. */
export function toolOf(child: Element): HTMLElement | null {
    let node: Element = child;
    for (;;) {
        const trigger = node.querySelector(':scope > [slot="trigger"]');
        if (!trigger) return node instanceof HTMLElement ? node : null;
        node = trigger;
    }
}

/** A separator between tools, which the keyboard passes over. */
export const isSeparator = (el: Element): boolean =>
    el.localName === 'hmi-divider' ||
    el.localName === 'hr' ||
    el.getAttribute('role') === 'separator';

type Rendering = HTMLElement & {
    hasUpdated?: boolean;
    updateComplete?: Promise<unknown>;
};

/**
 * Whether every Lit element among `tools` has rendered once; if not, calls
 * `then` when they have. An element hydrating from server output adopts the
 * server's DOM on its first update without writing what it renders, so an
 * attribute or property a toolbar or toggle group gave it before then, such
 * as `aria-pressed`, would never reach its shadow root.
 */
export function whenRendered(
    tools: readonly HTMLElement[],
    then: () => void,
): boolean {
    const pending = (tools as Rendering[]).filter(
        (tool) => tool.hasUpdated === false && tool.updateComplete,
    );
    if (pending.length === 0) return true;
    void Promise.all(pending.map((tool) => tool.updateComplete)).then(then);
    return false;
}

/** A corner of a tool, by the theme's logical names: `tl` is the start-start
    corner, `br` the end-end one. */
export type ToolCorner = 'tl' | 'tr' | 'br' | 'bl';
