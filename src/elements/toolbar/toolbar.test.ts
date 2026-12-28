import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../button/button.js';
import '../divider/divider.js';
import '../popover/popover.js';
import '../segmented-control/segmented-control.js';
import '../toggle-group/toggle-group.js';
import '../tooltip/tooltip.js';
import type { HmiButton } from '../button/button.js';
import { Button } from '../button/button.react.js';
import type { HmiSegmentedControl } from '../segmented-control/segmented-control.js';
import { activeElementDeep } from '../shared/dom.js';
import type { HmiToggleGroup } from '../toggle-group/toggle-group.js';
import './toolbar.js';
import type { HmiToolbar } from './toolbar.js';
import { Toolbar } from './toolbar.react.js';

const tick = () => new Promise<void>((resolve) => setTimeout(resolve));

async function settle(el: HmiToolbar) {
    await el.updateComplete;
    const inner = [
        ...el.querySelectorAll<
            HTMLElement & { updateComplete?: Promise<unknown> }
        >('*'),
    ];
    await Promise.all(inner.map((node) => node.updateComplete));
    await tick();
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-toolbar') as HmiToolbar;
    await settle(el);
    return el;
}

/* The mockup's bar: bold, italic and underline, a separator, the three
   alignments, a separator, a link and a menu button. */
const formatting = (orientation = 'horizontal') => html`
    <button id="before">Before</button>
    <hmi-toolbar label="Formatting" orientation=${orientation}>
        <hmi-toggle-group label="Text style" multiple .value=${['bold']}>
            <hmi-button id="bold" value="bold" label="Bold">B</hmi-button>
            <hmi-button id="italic" value="italic" label="Italic">I</hmi-button>
            <hmi-button id="underline" value="underline" label="Underline">U</hmi-button>
        </hmi-toggle-group>
        <hmi-divider orientation="vertical"></hmi-divider>
        <hmi-toggle-group label="Alignment" value="left">
            <hmi-button id="left" value="left" label="Align left">L</hmi-button>
            <hmi-button id="center" value="center" label="Align centre">C</hmi-button>
            <hmi-button id="right" value="right" label="Align right">R</hmi-button>
        </hmi-toggle-group>
        <hmi-divider orientation="vertical"></hmi-divider>
        <hmi-tooltip label="Insert link">
            <hmi-button slot="trigger" id="link">K</hmi-button>
        </hmi-tooltip>
        <hmi-popover>
            <hmi-button slot="trigger" id="more" label="More">⋮</hmi-button>
            <button>Inside the menu</button>
        </hmi-popover>
    </hmi-toolbar>
    <button id="after">After</button>
`;

/* The tool that holds focus: its host, for a button inside a shadow root. */
const focused = (): string | undefined => {
    const active = activeElementDeep(document);
    const root = active?.getRootNode();
    const host = root instanceof ShadowRoot ? root.host : active;
    return host?.id;
};

/* The tools the keyboard can Tab to: an hmi-button by its inner button. */
const reachable = (tool: HTMLElement) =>
    tool.localName === 'hmi-button'
        ? tool.shadowRoot?.querySelector('button')?.tabIndex === 0
        : tool.tabIndex === 0;

const tabStops = (el: HmiToolbar) =>
    [...el.querySelectorAll<HTMLElement>('[id]')]
        .filter(reachable)
        .map((n) => n.id);

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-toolbar', () => {
    it('registers', () => {
        expect(customElements.get('hmi-toolbar')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(formatting());
        const base = el.shadowRoot?.querySelector('[part~="base"]');
        expect(base).not.toBeNull();
        const box = base?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('reflects orientation', async () => {
        const el = await fixture(
            html`<hmi-toolbar orientation="vertical"></hmi-toolbar>`,
        );
        expect(el.orientation).toBe('vertical');
        el.orientation = 'horizontal';
        await el.updateComplete;
        expect(el.getAttribute('orientation')).toBe('horizontal');
    });

    it('projects the default slot', async () => {
        const el = await fixture(formatting());
        const slot = el.shadowRoot?.querySelector('slot');
        expect(slot?.assignedElements()).toHaveLength(6);
    });

    it('exposes roles', async () => {
        const el = await fixture(formatting('vertical'));
        const base = el.shadowRoot?.querySelector('[part~="base"]');
        expect(base?.getAttribute('role')).toBe('toolbar');
        expect(base?.getAttribute('aria-label')).toBe('Formatting');
        expect(base?.getAttribute('aria-orientation')).toBe('vertical');
        el.orientation = 'horizontal';
        await el.updateComplete;
        expect(base?.hasAttribute('aria-orientation')).toBe(false);
    });

    it('is one Tab stop, on the first tool', async () => {
        const el = await fixture(formatting());
        expect(tabStops(el)).toEqual(['bold']);
        (document.getElementById('before') as HTMLElement).focus();
        await userEvent.tab();
        expect(focused()).toBe('bold');
        await userEvent.tab();
        expect(focused()).toBe('after');
        await userEvent.tab({ shift: true });
        expect(focused()).toBe('bold');
    });

    it('moves with Right and Left across groups, passing separators, and wraps', async () => {
        const el = await fixture(formatting());
        (el.querySelector('#bold') as HmiButton).focus();
        const order: (string | undefined)[] = [];
        for (let i = 0; i < 8; i++) {
            await userEvent.keyboard('{ArrowRight}');
            order.push(focused());
        }
        expect(order).toEqual([
            'italic',
            'underline',
            'left',
            'center',
            'right',
            'link',
            'more',
            'bold',
        ]);
        await userEvent.keyboard('{ArrowLeft}');
        expect(focused()).toBe('more');
        expect(tabStops(el)).toEqual(['more']);
    });

    it('goes to the first and last tool with Home and End', async () => {
        const el = await fixture(formatting());
        (el.querySelector('#center') as HmiButton).focus();
        await userEvent.keyboard('{End}');
        expect(focused()).toBe('more');
        await userEvent.keyboard('{Home}');
        expect(focused()).toBe('bold');
    });

    it('comes back to the tool used last', async () => {
        const el = await fixture(formatting());
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
        expect(focused()).toBe('left');
        await userEvent.tab();
        expect(focused()).toBe('after');
        await userEvent.tab({ shift: true });
        expect(focused()).toBe('left');
    });

    it('makes a tool clicked the Tab stop', async () => {
        const el = await fixture(formatting());
        await userEvent.click(el.querySelector('#right') as HmiButton);
        expect(tabStops(el)).toEqual(['right']);
    });

    it('passes over disabled tools, and moves the Tab stop off one disabled', async () => {
        const el = await fixture(formatting());
        const italic = el.querySelector('#italic') as HmiButton;
        italic.disabled = true;
        await settle(el);
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe('underline');
        const underline = el.querySelector('#underline') as HmiButton;
        underline.disabled = true;
        await settle(el);
        expect(tabStops(el)).toEqual(['bold']);
    });

    it('passes over a toggle group that is disabled', async () => {
        const el = await fixture(formatting());
        const styles = el.querySelector('hmi-toggle-group') as HmiToggleGroup;
        styles.disabled = true;
        await settle(el);
        expect(tabStops(el)).toEqual(['left']);
        (el.querySelector('#more') as HmiButton).focus();
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe('left');
    });

    it('presses toggles with Enter and Space as buttons do', async () => {
        const el = await fixture(formatting());
        const styles = el.querySelector('hmi-toggle-group') as HmiToggleGroup;
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{ArrowRight}');
        await userEvent.keyboard(' ');
        await settle(el);
        expect(styles.value).toEqual(['bold', 'italic']);
        await userEvent.keyboard('{Enter}');
        await settle(el);
        expect(styles.value).toEqual(['bold']);
    });

    it('uses Down and Up when vertical, and leaves Left and Right', async () => {
        const el = await fixture(formatting('vertical'));
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{ArrowDown}');
        expect(focused()).toBe('italic');
        await userEvent.keyboard('{ArrowUp}');
        expect(focused()).toBe('bold');
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe('bold');
    });

    it('stacks its tools, and a toggle group in it, when vertical', async () => {
        const el = await fixture(formatting('vertical'));
        const box = (id: string) =>
            (el.querySelector(`#${id}`) as HTMLElement).getBoundingClientRect();
        expect(box('italic').top).toBeGreaterThanOrEqual(box('bold').bottom);
        expect(box('left').top).toBeGreaterThan(box('underline').bottom);
    });

    it('swaps Left and Right in right-to-left text', async () => {
        const el = await fixture(formatting());
        el.dir = 'rtl';
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{ArrowLeft}');
        expect(focused()).toBe('italic');
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe('bold');
    });

    it('leaves Alt, Ctrl and Meta with an arrow to the browser', async () => {
        const el = await fixture(formatting());
        (el.querySelector('#bold') as HmiButton).focus();
        await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
        expect(focused()).toBe('bold');
    });

    it('leaves the arrow keys to a control that uses them', async () => {
        const el = await fixture(html`
            <hmi-toolbar label="View">
                <hmi-button id="a">A</hmi-button>
                <input id="find" aria-label="Find" value="abc" />
                <hmi-segmented-control id="view" label="View" value="list"></hmi-segmented-control>
            </hmi-toolbar>
        `);
        const view = el.querySelector('#view') as HmiSegmentedControl;
        view.options = [
            { value: 'list', label: 'List' },
            { value: 'board', label: 'Board' },
        ];
        await settle(el);
        const find = el.querySelector('#find') as HTMLInputElement;
        find.focus();
        find.setSelectionRange(0, 0);
        await userEvent.keyboard('{ArrowRight}');
        expect(focused()).toBe('find');
        expect(find.selectionStart).toBe(1);
        view.focus();
        await userEvent.keyboard('{ArrowRight}');
        expect(view.value).toBe('board');
        expect(focused()).toBe('view');
    });

    it('nests the corners of the first and last tools that meet the bar’s edge, and evens the rest', async () => {
        const el = await fixture(html`
            <div
                style="--corner-tl: 16px; --corner-tr: 4px; --corner-br: 12px; --corner-bl: 2px; --space-1: 2px"
            >
                <hmi-toolbar label="T">
                    <hmi-toggle-group label="G">
                        <hmi-button id="g" value="g">G</hmi-button>
                    </hmi-toggle-group>
                    <hmi-divider orientation="vertical"></hmi-divider>
                    <hmi-button id="m">M</hmi-button>
                    <hmi-tooltip label="Tip">
                        <hmi-button slot="trigger" id="t">T</hmi-button>
                    </hmi-tooltip>
                </hmi-toolbar>
            </div>
        `);
        const radii = (id: string) => {
            const button = (
                el.querySelector(`#${id}`) as HmiButton
            ).shadowRoot?.querySelector('button') as HTMLButtonElement;
            const s = getComputedStyle(button);
            return [
                s.borderTopLeftRadius,
                s.borderTopRightRadius,
                s.borderBottomRightRadius,
                s.borderBottomLeftRadius,
            ];
        };
        // At the bar's edge, 2px of padding and a 1px edge less, never under
        // 0; elsewhere the smallest corner, 2px.
        expect(radii('g')).toEqual(['13px', '2px', '2px', '0px']);
        expect(radii('m')).toEqual(['2px', '2px', '2px', '2px']);
        expect(radii('t')).toEqual(['2px', '1px', '9px', '2px']);

        el.orientation = 'vertical';
        await settle(el);
        expect(radii('g')).toEqual(['13px', '1px', '2px', '2px']);
        expect(radii('m')).toEqual(['2px', '2px', '2px', '2px']);
        expect(radii('t')).toEqual(['2px', '2px', '9px', '0px']);

        // A lone tool nests all four; a tool taken out gets its own back.
        const lone = el.querySelector('#m') as HmiButton;
        el.replaceChildren(lone);
        await settle(el);
        expect(radii('m')).toEqual(['13px', '1px', '9px', '0px']);
        el.parentElement?.append(lone);
        await settle(el);
        await lone.updateComplete;
        const own = getComputedStyle(
            lone.shadowRoot?.querySelector('button') as Element,
        );
        expect(own.borderTopLeftRadius).toBe('16px');
        expect(own.borderBottomLeftRadius).toBe('2px');
    });

    it('takes tools added later', async () => {
        const el = await fixture(html`<hmi-toolbar label="T"></hmi-toolbar>`);
        const one = document.createElement('hmi-button');
        one.id = 'one';
        const two = document.createElement('hmi-button');
        two.id = 'two';
        el.append(one, two);
        await settle(el);
        expect(tabStops(el)).toEqual(['one']);
        expect(two.tabStop).toBe(false);
    });

    it('sets the Tab stop on an hmi-button’s inner button, so the host takes no tabindex', async () => {
        const el = await fixture(formatting());
        expect(el.querySelectorAll('hmi-button[tabindex]')).toHaveLength(0);
        const italic = el.querySelector('#italic') as HmiButton;
        expect(italic.shadowRoot?.querySelector('button')?.tabIndex).toBe(-1);
    });

    it('gives a tool taken out its own tab order back', async () => {
        const el = await fixture(html`
            <hmi-toolbar label="T">
                <hmi-button id="one">One</hmi-button>
                <hmi-button id="two">Two</hmi-button>
                <button id="three">Three</button>
            </hmi-toolbar>
        `);
        const two = el.querySelector('#two') as HmiButton;
        const three = el.querySelector('#three') as HTMLButtonElement;
        expect(three.getAttribute('tabindex')).toBe('-1');
        document.body.append(two, three);
        await settle(el);
        expect(two.tabStop).toBeUndefined();
        expect(three.hasAttribute('tabindex')).toBe(false);
    });
});

describe('Toolbar (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    Toolbar,
                    { label: 'Formatting', orientation: 'vertical' },
                    createElement(Button, { id: 'r1' }, 'One'),
                    createElement(Button, { id: 'r2' }, 'Two'),
                ),
            );
        });
        const el = host.querySelector('hmi-toolbar') as HmiToolbar;
        await settle(el);
        expect(el.label).toBe('Formatting');
        expect(el.orientation).toBe('vertical');
        expect(tabStops(el)).toEqual(['r1']);
        await act(async () => root.unmount());
    });
});
