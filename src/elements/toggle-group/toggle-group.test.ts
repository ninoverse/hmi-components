import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../button/button.js';
import '../tooltip/tooltip.js';
import type { HmiButton } from '../button/button.js';
import { Button } from '../button/button.react.js';
import './toggle-group.js';
import type {
    HmiToggleGroup,
    ToggleGroupChangeDetail,
} from './toggle-group.js';
import { ToggleGroup } from './toggle-group.react.js';

async function settle(el: HmiToggleGroup) {
    await el.updateComplete;
    await Promise.all(
        [...el.querySelectorAll<HmiButton>('hmi-button')].map(
            (b) => b.updateComplete,
        ),
    );
    await el.updateComplete;
}

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-toggle-group') as HmiToggleGroup;
    await settle(el);
    return el;
}

const alignment = (value = 'left') => html`
    <hmi-toggle-group label="Alignment" value=${value}>
        <hmi-button variant="ghost" value="left">Left</hmi-button>
        <hmi-button variant="ghost" value="center">Centre</hmi-button>
        <hmi-button variant="ghost" value="right">Right</hmi-button>
    </hmi-toggle-group>
`;

const toggles = (el: HmiToggleGroup) => [
    ...el.querySelectorAll<HmiButton>('hmi-button'),
];

const pressed = (el: HmiToggleGroup) =>
    toggles(el).map((t) => t.getAttribute('aria-pressed'));

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-toggle-group', () => {
    it('registers', () => {
        expect(customElements.get('hmi-toggle-group')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(alignment());
        const base = el.shadowRoot?.querySelector('[part~="base"]');
        expect(base).not.toBeNull();
        const box = base?.getBoundingClientRect();
        expect(box?.width).toBeGreaterThan(0);
        expect(box?.height).toBeGreaterThan(0);
    });

    it('reflects multiple', async () => {
        const el = await fixture(
            html`<hmi-toggle-group multiple></hmi-toggle-group>`,
        );
        expect(el.multiple).toBe(true);
        el.multiple = false;
        await el.updateComplete;
        expect(el.hasAttribute('multiple')).toBe(false);
    });

    it('reflects disabled', async () => {
        const el = await fixture(
            html`<hmi-toggle-group disabled></hmi-toggle-group>`,
        );
        expect(el.disabled).toBe(true);
        el.disabled = false;
        await el.updateComplete;
        expect(el.hasAttribute('disabled')).toBe(false);
    });

    it('reflects orientation', async () => {
        const el = await fixture(
            html`<hmi-toggle-group orientation="vertical"></hmi-toggle-group>`,
        );
        expect(el.orientation).toBe('vertical');
        el.orientation = 'horizontal';
        await el.updateComplete;
        expect(el.getAttribute('orientation')).toBe('horizontal');
        el.orientation = undefined;
        await el.updateComplete;
        expect(el.hasAttribute('orientation')).toBe(false);
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-toggle-group multiple disabled></hmi-toggle-group>`,
        );
        expect(el.multiple).toBe(true);
        expect(el.disabled).toBe(true);
        el.removeAttribute('multiple');
        el.removeAttribute('disabled');
        await el.updateComplete;
        expect(el.multiple).toBe(false);
        expect(el.disabled).toBe(false);
    });

    it('dispatches hmi-change with detail', async () => {
        const el = await fixture(alignment());
        const seen: CustomEvent<ToggleGroupChangeDetail>[] = [];
        const listener = (e: Event) =>
            seen.push(e as CustomEvent<ToggleGroupChangeDetail>);
        document.addEventListener('hmi-change', listener);
        toggles(el)[1]?.click();
        document.removeEventListener('hmi-change', listener);
        expect(seen).toHaveLength(1);
        expect(seen[0]?.detail).toEqual({ value: 'center' });
        expect(seen[0]?.bubbles).toBe(true);
        expect(seen[0]?.composed).toBe(true);
        expect(seen[0]?.cancelable).toBe(true);
    });

    it('projects the default slot', async () => {
        const el = await fixture(alignment());
        const slot = el.shadowRoot?.querySelector('slot');
        expect(slot?.assignedElements()).toHaveLength(3);
    });

    it('exposes roles', async () => {
        const el = await fixture(alignment());
        const base = el.shadowRoot?.querySelector('[part~="base"]');
        expect(base?.getAttribute('role')).toBe('group');
        expect(base?.getAttribute('aria-label')).toBe('Alignment');
        expect(pressed(el)).toEqual(['true', 'false', 'false']);
    });

    it('presses one toggle at a time, and pressing the pressed one changes nothing', async () => {
        const el = await fixture(alignment());
        let count = 0;
        el.addEventListener('hmi-change', () => count++);
        toggles(el)[2]?.click();
        await settle(el);
        expect(el.value).toBe('right');
        expect(pressed(el)).toEqual(['false', 'false', 'true']);
        toggles(el)[2]?.click();
        await settle(el);
        expect(el.value).toBe('right');
        expect(count).toBe(1);
    });

    it('turns each toggle on and off by itself with multiple, in the toggles’ order', async () => {
        const el = await fixture(html`
            <hmi-toggle-group label="Style" multiple>
                <hmi-button value="bold">B</hmi-button>
                <hmi-button value="italic">I</hmi-button>
                <hmi-button value="underline">U</hmi-button>
            </hmi-toggle-group>
        `);
        const values: unknown[] = [];
        el.addEventListener('hmi-change', (e) =>
            values.push(
                (e as CustomEvent<ToggleGroupChangeDetail>).detail.value,
            ),
        );
        expect(pressed(el)).toEqual(['false', 'false', 'false']);
        toggles(el)[2]?.click();
        toggles(el)[0]?.click();
        await settle(el);
        expect(el.value).toEqual(['bold', 'underline']);
        expect(pressed(el)).toEqual(['true', 'false', 'true']);
        toggles(el)[2]?.click();
        await settle(el);
        expect(el.value).toEqual(['bold']);
        expect(values).toEqual([
            ['underline'],
            ['bold', 'underline'],
            ['bold'],
        ]);
    });

    it('takes a list as value with multiple, and one value as the attribute', async () => {
        const el = await fixture(html`
            <hmi-toggle-group multiple value="italic">
                <hmi-button value="bold">B</hmi-button>
                <hmi-button value="italic">I</hmi-button>
            </hmi-toggle-group>
        `);
        expect(pressed(el)).toEqual(['false', 'true']);
        el.value = ['bold', 'italic'];
        await settle(el);
        expect(pressed(el)).toEqual(['true', 'true']);
        // Without multiple, a list presses its first value only.
        el.multiple = false;
        await settle(el);
        expect(pressed(el)).toEqual(['true', 'false']);
    });

    it('fires nothing for a value set from code', async () => {
        const el = await fixture(alignment());
        let count = 0;
        el.addEventListener('hmi-change', () => count++);
        el.value = 'center';
        await settle(el);
        expect(pressed(el)).toEqual(['false', 'true', 'false']);
        expect(count).toBe(0);
    });

    it('puts the old value back when a listener cancels, or keeps what a listener set', async () => {
        const el = await fixture(alignment());
        el.addEventListener('hmi-change', (e) => e.preventDefault(), {
            once: true,
        });
        toggles(el)[1]?.click();
        await settle(el);
        expect(el.value).toBe('left');
        expect(pressed(el)).toEqual(['true', 'false', 'false']);
        el.addEventListener(
            'hmi-change',
            (e) => {
                e.preventDefault();
                el.value = 'right';
            },
            { once: true },
        );
        toggles(el)[1]?.click();
        await settle(el);
        expect(el.value).toBe('right');
    });

    it('reaches a toggle through a tooltip around it', async () => {
        const el = await fixture(html`
            <hmi-toggle-group label="Alignment" value="left">
                <hmi-tooltip label="Align left">
                    <hmi-button slot="trigger" value="left">L</hmi-button>
                </hmi-tooltip>
                <hmi-tooltip label="Align right">
                    <hmi-button slot="trigger" value="right">R</hmi-button>
                </hmi-tooltip>
            </hmi-toggle-group>
        `);
        expect(pressed(el)).toEqual(['true', 'false']);
        toggles(el)[1]?.click();
        await settle(el);
        expect(el.value).toBe('right');
        expect(pressed(el)).toEqual(['false', 'true']);
    });

    it('marks a toggle added later', async () => {
        const el = await fixture(alignment('justify'));
        const extra = document.createElement('hmi-button');
        extra.value = 'justify';
        el.append(extra);
        await new Promise((resolve) => setTimeout(resolve));
        await settle(el);
        expect(extra.getAttribute('aria-pressed')).toBe('true');
    });

    it('disables every toggle, and gives back only those it disabled', async () => {
        const el = await fixture(html`
            <hmi-toggle-group value="a">
                <hmi-button value="a">A</hmi-button>
                <hmi-button value="b" disabled>B</hmi-button>
            </hmi-toggle-group>
        `);
        const [a, b] = toggles(el);
        el.disabled = true;
        await settle(el);
        expect(a?.disabled).toBe(true);
        expect(b?.disabled).toBe(true);
        el.disabled = false;
        await settle(el);
        expect(a?.disabled).toBe(false);
        expect(b?.disabled).toBe(true);
    });

    it('lays the toggles in a row, or a column', async () => {
        const el = await fixture(alignment());
        const [first, second] = toggles(el);
        const row = (x?: HmiButton) => x?.getBoundingClientRect();
        expect(row(second)?.top).toBe(row(first)?.top);
        el.orientation = 'vertical';
        await settle(el);
        expect(row(second)?.top).toBeGreaterThanOrEqual(
            row(first)?.bottom ?? Number.POSITIVE_INFINITY,
        );
    });
});

describe('ToggleGroup (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: unknown[] = [];
        await act(async () => {
            root.render(
                createElement(
                    ToggleGroup,
                    {
                        label: 'Alignment',
                        value: 'left',
                        onChange: (e) => seen.push(e.detail.value),
                    },
                    createElement(Button, { value: 'left' }, 'Left'),
                    createElement(Button, { value: 'right' }, 'Right'),
                ),
            );
        });
        const el = host.querySelector('hmi-toggle-group') as HmiToggleGroup;
        await settle(el);
        expect(el.label).toBe('Alignment');
        expect(pressed(el)).toEqual(['true', 'false']);
        toggles(el)[1]?.click();
        expect(seen).toEqual(['right']);
        await act(async () => root.unmount());
    });
});
