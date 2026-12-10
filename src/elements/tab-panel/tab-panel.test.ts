import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../tab/tab.js';
import type { HmiTab } from '../tab/tab.js';
import '../tabs/tabs.js';
import type { HmiTabs } from '../tabs/tabs.js';
import './tab-panel.js';
import type { HmiTabPanel } from './tab-panel.js';
import { TabPanel } from './tab-panel.react.js';

const settle = () =>
    new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    await host.querySelector('hmi-tabs')?.updateComplete;
    await settle();
    const panels = Array.from(host.querySelectorAll('hmi-tab-panel'));
    for (const panel of panels) await panel.updateComplete;
    return panels;
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const two = html`<hmi-tabs value="b"
    ><hmi-tab value="a">A</hmi-tab><hmi-tab value="b">B</hmi-tab
    ><hmi-tab-panel slot="panel" value="a">Panel A</hmi-tab-panel
    ><hmi-tab-panel slot="panel" value="b">Panel B</hmi-tab-panel></hmi-tabs
>`;

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-tab-panel', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tab-panel')).toBeDefined();
    });

    it('is hidden until found on its own', async () => {
        const [panel] = (await fixture(
            html`<hmi-tab-panel value="a">Alone</hmi-tab-panel>`,
        )) as [HmiTabPanel];
        expect(part(panel, 'base').getAttribute('hidden')).toBe('until-found');
        expect(panel.key).toBe('a');
    });

    it('shows when its tab is chosen, as a focusable tabpanel named by the tab', async () => {
        const [a, b] = (await fixture(two)) as [HmiTabPanel, HmiTabPanel];
        expect(part(a, 'base').getAttribute('hidden')).toBe('until-found');
        expect(part(a, 'base').hasAttribute('tabindex')).toBe(false);
        expect(a.matches(':state(active)')).toBe(false);
        expect(part(b, 'base').hasAttribute('hidden')).toBe(false);
        expect(part(b, 'base').getAttribute('tabindex')).toBe('0');
        expect(b.matches(':state(active)')).toBe(true);
        expect(b.tab).toBe(document.querySelector('hmi-tab[value="b"]'));
    });

    it('follows the chosen tab', async () => {
        const [a, b] = (await fixture(two)) as [HmiTabPanel, HmiTabPanel];
        const tabs = document.querySelector('hmi-tabs') as HmiTabs;
        (
            part(
                document.querySelector('hmi-tab') as HmiTab,
                'control',
            ) as HTMLElement
        ).click();
        await tabs.updateComplete;
        await a.updateComplete;
        expect(tabs.value).toBe('a');
        expect(part(a, 'base').hasAttribute('hidden')).toBe(false);
        expect(part(b, 'base').getAttribute('hidden')).toBe('until-found');
    });
});

describe('TabPanel (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(TabPanel, { slot: 'panel', value: 'a' }, 'A'),
            );
        });
        await settle();
        const panel = host.querySelector('hmi-tab-panel') as HmiTabPanel;
        await panel.updateComplete;
        expect(panel.value).toBe('a');
        expect(panel.slot).toBe('panel');
        await act(async () => root.unmount());
    });
});
