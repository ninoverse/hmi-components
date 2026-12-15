// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import '../context-menu/context-menu.js';
import type { HmiContextMenu } from '../context-menu/context-menu.js';
import '../menu/menu.js';
import '../menu-item/menu-item.js';
import '../popover/popover.js';
import type { HmiPopover } from '../popover/popover.js';
import './menu-separator.js';
import type { HmiMenuSeparator } from './menu-separator.js';
import { MenuSeparator } from './menu-separator.react.js';

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiMenuSeparator;
    await el.updateComplete;
    return el;
}

const base = (el: HmiMenuSeparator) =>
    el.shadowRoot?.querySelector('[part="base"]') as HTMLElement;

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-menu-separator', () => {
    it('registers', () => {
        expect(customElements.get('hmi-menu-separator')).toBeDefined();
    });

    it('is a block with a separator line in its base part', async () => {
        const el = await fixture(
            html`<hmi-menu-separator></hmi-menu-separator>`,
        );
        expect(getComputedStyle(el).display).toBe('block');
        expect(base(el).getAttribute('role')).toBe('separator');
    });

    it('draws a 1px line in the outline-variant colour', async () => {
        const el = await fixture(
            html`<hmi-menu-separator
                style="--outline-variant: rgb(4, 5, 6)"
            ></hmi-menu-separator>`,
        );
        const box = base(el).getBoundingClientRect();
        expect(box.height).toBe(1);
        expect(getComputedStyle(base(el)).backgroundColor).toBe('rgb(4, 5, 6)');
    });

    it("meets the border of a popover's and a context menu's surface on both sides", async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-popover
                    width="240"
                    style="--space-2: 4px; --space-4: 8px"
                    ><button slot="trigger">Open</button
                    ><hmi-menu label="Actions"
                        ><hmi-menu-item>Cut</hmi-menu-item
                        ><hmi-menu-separator></hmi-menu-separator
                        ><hmi-menu-item>Delete</hmi-menu-item></hmi-menu
                    ></hmi-popover
                ><hmi-context-menu style="--space-2: 3px; --space-4: 8px"
                    ><div slot="trigger">Area</div
                    ><hmi-menu slot="menu" label="Edit"
                        ><hmi-menu-item>Copy</hmi-menu-item
                        ><hmi-menu-separator></hmi-menu-separator
                        ><hmi-menu-item>Delete</hmi-menu-item></hmi-menu
                    ></hmi-context-menu
                >`,
            host,
        );
        const popover = host.querySelector('hmi-popover') as HmiPopover;
        const context = host.querySelector(
            'hmi-context-menu',
        ) as HmiContextMenu;
        for (const surface of [popover, context]) {
            surface.open = true;
            await surface.updateComplete;
            await new Promise((r) => requestAnimationFrame(r));
            const panel = surface.shadowRoot?.querySelector(
                '.panel',
            ) as HTMLElement;
            const box = panel.getBoundingClientRect();
            const border = Number.parseFloat(
                getComputedStyle(panel).borderLeftWidth || '0',
            );
            const line = base(
                surface.querySelector('hmi-menu-separator') as HmiMenuSeparator,
            ).getBoundingClientRect();
            expect(line.left).toBeCloseTo(box.left + border, 1);
            expect(line.right).toBeCloseTo(box.right - border, 1);
            surface.open = false;
            await surface.updateComplete;
        }
    });

    it('is flush with a menu on its own, spaced by --space-2', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-menu label="Actions" style="width: 200px; --space-2: 6px"
                ><hmi-menu-item>Cut</hmi-menu-item
                ><hmi-menu-separator></hmi-menu-separator
                ><hmi-menu-item>Delete</hmi-menu-item></hmi-menu
            >`,
            host,
        );
        const el = host.querySelector('hmi-menu-separator') as HmiMenuSeparator;
        await el.updateComplete;
        const menu = (
            host.querySelector('hmi-menu') as HTMLElement
        ).getBoundingClientRect();
        const line = base(el).getBoundingClientRect();
        expect(line.left).toBeCloseTo(menu.left, 1);
        expect(line.right).toBeCloseTo(menu.right, 1);
        expect(getComputedStyle(base(el)).marginTop).toBe('6px');
        expect(getComputedStyle(base(el)).marginBottom).toBe('6px');
    });

    it('draws the line in GrayText in forced colours', async () => {
        const el = await fixture(
            html`<hmi-menu-separator
                style="--outline-variant: rgb(4, 5, 6)"
            ></hmi-menu-separator>`,
        );
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            const probe = document.createElement('span');
            probe.style.cssText = 'forced-color-adjust: none; color: GrayText';
            document.body.append(probe);
            const grayText = getComputedStyle(probe).color;
            probe.remove();
            const style = getComputedStyle(base(el));
            expect(style.forcedColorAdjust).toBe('none');
            expect(style.backgroundColor).toBe(grayText);
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });
});

describe('MenuSeparator (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(createElement(MenuSeparator));
        });
        const el = host.querySelector('hmi-menu-separator') as HmiMenuSeparator;
        await el.updateComplete;
        expect(base(el)).not.toBeNull();
        await act(async () => root.unmount());
    });
});
