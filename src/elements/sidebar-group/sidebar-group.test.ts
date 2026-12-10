import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import type { HmiSidebar } from '../sidebar/sidebar.js';
import '../sidebar/sidebar.js';
import type { HmiSidebarItem } from '../sidebar-item/sidebar-item.js';
import { SidebarItem } from '../sidebar-item/sidebar-item.react.js';
import { HmiSidebarGroup } from './sidebar-group.js';
import { SidebarGroup } from './sidebar-group.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiSidebar> {
    const host = document.createElement('div');
    host.style.width = '320px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-sidebar') as HmiSidebar;
    await el.updateComplete;
    for (const child of el.querySelectorAll<HmiSidebarItem | HmiSidebarGroup>(
        'hmi-sidebar-item, hmi-sidebar-group',
    ))
        await child.updateComplete;
    return el;
}

/* The theme's tokens: without them the heading has no size or spacing. */
const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;
beforeAll(() => {
    document.head.append(theme);
});
afterAll(() => {
    theme.remove();
});

afterEach(() => {
    document.body.replaceChildren();
});

const MAIL = html`<hmi-sidebar-group label="Mail"
    ><hmi-sidebar-item href="#inbox" value="inbox">Inbox</hmi-sidebar-item
    ><hmi-sidebar-item href="#sent" value="sent">Sent</hmi-sidebar-item></hmi-sidebar-group
>`;

describe('hmi-sidebar-group', () => {
    const group = (el: HmiSidebar) =>
        el.querySelector('hmi-sidebar-group') as HmiSidebarGroup;
    const part = (g: HmiSidebarGroup, name: string) =>
        g.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

    it('registers', () => {
        expect(customElements.get('hmi-sidebar-group')).toBe(HmiSidebarGroup);
    });

    it('draws its label as a heading, hidden from the tree, naming its list', async () => {
        const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
        const g = group(el);
        expect(part(g, 'label').textContent?.trim()).toBe('Mail');
        expect(part(g, 'label').hidden).toBe(false);
        expect(part(g, 'label').getAttribute('aria-hidden')).toBe('true');
        expect(part(g, 'list').getAttribute('role')).toBe('list');
        expect(part(g, 'list').getAttribute('aria-label')).toBe('Mail');
    });

    it('takes a rich heading slotted as label', async () => {
        const el = await fixture(
            html`<hmi-sidebar
                ><hmi-sidebar-group
                    ><span slot="label">Mail <em>beta</em></span
                    ><hmi-sidebar-item href="#i">Inbox</hmi-sidebar-item></hmi-sidebar-group
                ></hmi-sidebar
            >`,
        );
        const g = group(el);
        expect(part(g, 'label').hidden).toBe(false);
        expect(part(g, 'list').getAttribute('aria-labelledby')).toBe('label');
        expect(part(g, 'list').hasAttribute('aria-label')).toBe(false);
    });

    it('draws no heading and names nothing without a label', async () => {
        const el = await fixture(
            html`<hmi-sidebar
                ><hmi-sidebar-group
                    ><hmi-sidebar-item href="#i">Inbox</hmi-sidebar-item></hmi-sidebar-group
                ></hmi-sidebar
            >`,
        );
        const g = group(el);
        expect(part(g, 'label').hidden).toBe(true);
        expect(part(g, 'list').hasAttribute('aria-label')).toBe(false);
        expect(part(g, 'list').hasAttribute('aria-labelledby')).toBe(false);
    });

    it('wraps a long heading', async () => {
        const el = await fixture(
            html`<hmi-sidebar style="width: 160px"
                ><hmi-sidebar-group label="Productionandmaintenanceoverview"
                    ><hmi-sidebar-item href="#i">Inbox</hmi-sidebar-item></hmi-sidebar-group
                ></hmi-sidebar
            >`,
        );
        const label = part(group(el), 'label');
        expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () =>
            root.render(
                createElement(
                    SidebarGroup,
                    { label: 'Mail' },
                    createElement(SidebarItem, { href: '#i' }, 'Inbox'),
                ),
            ),
        );
        const g = host.querySelector('hmi-sidebar-group') as HmiSidebarGroup;
        expect(g).toBeInstanceOf(HmiSidebarGroup);
        expect(g.label).toBe('Mail');
        expect(g.querySelector('hmi-sidebar-item')?.textContent).toBe('Inbox');
        await act(async () => root.unmount());
    });
});
