import { html, isServer, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { baseStyles } from '../shared/base.styles.js';
import {
    isSeparator,
    type ToolCorner,
    toolOf,
    whenRendered,
} from '../shared/tools.js';
import { styles } from './toolbar.styles.js';

export type ToolbarOrientation = 'horizontal' | 'vertical';

/* A control that uses the arrow keys itself, such as a text field or the
   radios of a segmented control, keeps them: the toolbar's arrows leave it
   alone, as the ARIA toolbar pattern advises. */
const keepsArrows = (node: EventTarget | undefined): boolean => {
    if (node instanceof HTMLInputElement)
        return !['button', 'checkbox', 'submit', 'reset', 'image'].includes(
            node.type,
        );
    return (
        node instanceof HTMLTextAreaElement ||
        node instanceof HTMLSelectElement ||
        (node instanceof HTMLElement && node.isContentEditable)
    );
};

/* Makes a tool the Tab stop, or not, or gives it back its own tab order.
   An element that takes a Tab stop of its own, as hmi-button does, puts it
   on its inner control, so its host, which carries ARIA such as
   aria-pressed, never becomes focusable itself; any other tool takes
   `tabindex`. */
const setStop = (tool: HTMLElement, stop: boolean | undefined): void => {
    if ('tabStop' in tool) {
        (tool as HTMLElement & { tabStop: boolean | undefined }).tabStop = stop;
    } else if (stop === undefined) tool.removeAttribute('tabindex');
    else tool.tabIndex = stop ? 0 : -1;
};

/* Tells a tool which of its corners meet the bar's edge, so they nest in
   the bar's corners: the first tool's start corners and the last tool's end
   corners, both of them for a lone tool. Only an element that takes
   `toolCorners`, as hmi-button does, can draw them. */
const setCorners = (
    tool: HTMLElement,
    corners: readonly ToolCorner[] | undefined,
): void => {
    if ('toolCorners' in tool)
        (
            tool as HTMLElement & {
                toolCorners: readonly ToolCorner[] | undefined;
            }
        ).toolCorners = corners;
};

const isDisabled = (tool: HTMLElement): boolean =>
    (tool as HTMLElement & { disabled?: unknown }).disabled === true ||
    tool.getAttribute('aria-disabled') === 'true';

/**
 * A row of tools, as the ARIA toolbar pattern has it: one Tab stop for the
 * whole row, and the arrow keys between its tools.
 *
 * Its tools are its children, each its own tool, or the trigger of a tooltip
 * or popover around it, which covers an icon button with a tooltip and a menu
 * button; the toggles of an `hmi-toggle-group` are each a tool too.
 * `hmi-divider`, `<hr>` and `role="separator"` children are separators, which
 * the keyboard passes over.
 *
 * Tab reaches the toolbar once, on the tool used last, else the first that
 * isn't disabled. Arrow Right and Left (Down and Up when vertical) move to
 * the next and previous tool, wrapping at the ends and following the text's
 * direction, and Home and End to the first and last. Disabled tools are
 * passed over. A tool that uses the arrow keys itself, such as a text field or
 * an `hmi-segmented-control`, keeps them: put it last, as the pattern advises.
 * The toolbar makes the tool it reaches the Tab stop: an `hmi-button` on its
 * inner button, so its host stays out of the tab order, and any other tool
 * by its `tabindex`, `0` on that tool and `-1` on the others. A tool taken
 * out of the toolbar gets its own tab order back.
 *
 * The toolbar is a `role="toolbar"` named by `label`, and lays its tools in a
 * row that wraps, or in a column with `orientation="vertical"`, which a toggle
 * group inside follows unless it has an orientation of its own.
 *
 * @tag hmi-toolbar
 * @slot - The tools: buttons, toggle groups, separators, and tooltips or popovers around a button.
 * @csspart base - The bar, the `role="toolbar"` node.
 *
 * @example
 * <hmi-toolbar label="Formatting">
 *   <hmi-toggle-group label="Text style" multiple>
 *     <hmi-button variant="ghost" as-icon value="bold" label="Bold">…</hmi-button>
 *   </hmi-toggle-group>
 *   <hmi-divider orientation="vertical"></hmi-divider>
 *   <hmi-button variant="ghost" as-icon label="Insert link">…</hmi-button>
 * </hmi-toolbar>
 */
@customElement('hmi-toolbar')
export class HmiToolbar extends LitElement {
    static override styles = [baseStyles, styles];

    /** The toolbar's name, for assistive technology. @default undefined */
    @property() accessor label: string | undefined;

    /** A row, with Left and Right between tools, or a column, with Up and Down. @default 'horizontal' */
    @property({ reflect: true }) accessor orientation: ToolbarOrientation =
        'horizontal';

    /* The tool Tab reaches: the one used last. */
    #stop: HTMLElement | undefined;

    #observer: MutationObserver | undefined;

    /* The tools the toolbar has set a Tab stop on. */
    #managed = new Set<HTMLElement>();

    constructor() {
        super();
        if (isServer) return;
        this.addEventListener('keydown', this.#onKeydown);
        this.addEventListener('focusin', this.#onFocusIn);
    }

    override connectedCallback(): void {
        super.connectedCallback();
        if (isServer) return;
        /* A tool disabled, enabled, added or removed anywhere inside, such
           as a toggle in a group, moves the Tab stop if it must. */
        this.#observer = new MutationObserver(this.#sync);
        this.#observer.observe(this, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['disabled', 'aria-disabled', 'slot'],
        });
    }

    override disconnectedCallback(): void {
        super.disconnectedCallback();
        this.#observer?.disconnect();
    }

    /** Every tool, in order, disabled ones included. */
    get #tools(): HTMLElement[] {
        const slot = this.renderRoot?.querySelector('slot');
        const tools: (HTMLElement | null)[] = [];
        for (const child of slot?.assignedElements() ?? []) {
            if (isSeparator(child)) continue;
            if (child.localName === 'hmi-toggle-group') {
                for (const toggle of child.children)
                    if (!isSeparator(toggle)) tools.push(toolOf(toggle));
            } else tools.push(toolOf(child));
        }
        return tools.filter((tool): tool is HTMLElement => tool !== null);
    }

    #sync = (): void => {
        const tools = this.#tools;
        if (!whenRendered(tools, this.#sync)) return;
        const enabled = tools.filter((tool) => !isDisabled(tool));
        if (!this.#stop || !enabled.includes(this.#stop))
            this.#stop = enabled[0];
        const vertical = this.orientation === 'vertical';
        const start: ToolCorner[] = vertical ? ['tl', 'tr'] : ['tl', 'bl'];
        const end: ToolCorner[] = vertical ? ['bl', 'br'] : ['tr', 'br'];
        tools.forEach((tool, index) => {
            setStop(tool, tool === this.#stop);
            const first = index === 0;
            const last = index === tools.length - 1;
            setCorners(
                tool,
                first && last
                    ? [...start, ...end]
                    : first
                      ? start
                      : last
                        ? end
                        : [],
            );
        });
        // A tool taken out of the toolbar goes back to its own tab order and
        // its own corners.
        for (const tool of this.#managed)
            if (!tools.includes(tool)) {
                setStop(tool, undefined);
                setCorners(tool, undefined);
            }
        this.#managed = new Set(tools);
    };

    #onFocusIn = (event: FocusEvent): void => {
        const path = event.composedPath();
        const tool = this.#tools.find((t) => path.includes(t));
        if (!tool || tool === this.#stop || isDisabled(tool)) return;
        this.#stop = tool;
        this.#sync();
    };

    #onKeydown = (event: KeyboardEvent): void => {
        if (event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const path = event.composedPath();
        if (keepsArrows(path[0])) return;
        const tools = this.#tools.filter((tool) => !isDisabled(tool));
        const index = tools.findIndex((tool) => path.includes(tool));
        if (index < 0) return;
        const vertical = this.orientation === 'vertical';
        const rtl = getComputedStyle(this).direction === 'rtl';
        const [next, previous] = vertical
            ? ['ArrowDown', 'ArrowUp']
            : rtl
              ? ['ArrowLeft', 'ArrowRight']
              : ['ArrowRight', 'ArrowLeft'];
        const count = tools.length;
        let target: number;
        if (event.key === next) target = (index + 1) % count;
        else if (event.key === previous) target = (index - 1 + count) % count;
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = count - 1;
        else return;
        event.preventDefault();
        const tool = tools[target];
        if (!tool) return;
        this.#stop = tool;
        this.#sync();
        tool.focus();
    };

    /* A hydrated root fires no slotchange for the tools the server sent. */
    protected override firstUpdated(): void {
        this.#sync();
    }

    /* The edge corners follow the orientation. */
    protected override updated(changed: PropertyValues<this>): void {
        if (
            changed.has('orientation') &&
            changed.get('orientation') !== undefined
        )
            this.#sync();
    }

    override render() {
        const vertical = this.orientation === 'vertical';
        return html`<div
            part="base"
            class="base"
            role="toolbar"
            aria-label=${this.label ?? nothing}
            aria-orientation=${vertical ? 'vertical' : nothing}
        >
            <slot @slotchange=${this.#sync}></slot>
        </div>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'hmi-toolbar': HmiToolbar;
    }
}
