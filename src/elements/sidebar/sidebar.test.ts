import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import type { HmiSidebarGroup } from '../sidebar-group/sidebar-group.js';
import { SidebarGroup } from '../sidebar-group/sidebar-group.react.js';
import type { HmiSidebarItem } from '../sidebar-item/sidebar-item.js';
import { SidebarItem } from '../sidebar-item/sidebar-item.react.js';
import './sidebar.js';
import type { HmiSidebar, SidebarItemNavDetail } from './sidebar.js';
import { Sidebar } from './sidebar.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiSidebar> {
    const host = document.createElement('div');
    host.style.width = '320px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-sidebar') as HmiSidebar;
    await settle(el);
    return el;
}

async function settle(el: HmiSidebar) {
    await el.updateComplete;
    for (const child of el.querySelectorAll<HmiSidebarItem | HmiSidebarGroup>(
        'hmi-sidebar-item, hmi-sidebar-group',
    ))
        await child.updateComplete;
}

const items = (el: Element) =>
    Array.from(el.querySelectorAll<HmiSidebarItem>('hmi-sidebar-item'));

const link = (item: HmiSidebarItem) =>
    item.shadowRoot?.querySelector('[part~="link"]') as HTMLElement;

const current = (el: Element) =>
    items(el)
        .filter((i) => link(i).getAttribute('aria-current') === 'page')
        .map((i) => i.key);

/** Click and report whether the browser would have followed the link. */
function click(node: HTMLElement, init: MouseEventInit = {}) {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        ...init,
    });
    node.dispatchEvent(event);
    return !event.defaultPrevented;
}

type AxNode = {
    nodeId: string;
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    childIds?: string[];
};

/** The roles and names Chromium's accessibility tree exposes, in order. */
async function ax(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    const byId = new Map(nodes.map((n) => [n.nodeId, n]));
    const out: string[] = [];
    const walk = (node: AxNode | undefined): void => {
        if (!node) return;
        const role = node.role?.value ?? '';
        if (
            !node.ignored &&
            [
                'navigation',
                'complementary',
                'list',
                'listitem',
                'link',
                'button',
                'StaticText',
            ].includes(role)
        )
            out.push(`${role}${node.name?.value ? ` ${node.name.value}` : ''}`);
        for (const id of node.childIds ?? []) walk(byId.get(id));
    };
    walk(nodes[0]);
    return out.filter((line) => !line.startsWith('StaticText'));
}

/* The theme's tokens: without them the links have no padding or colours. */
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
    ><hmi-sidebar-group label="Workspace"
        ><hmi-sidebar-item href="#settings" value="settings"
            >Settings</hmi-sidebar-item
        ></hmi-sidebar-group
    >`;

describe('hmi-sidebar', () => {
    it('registers, with its group and item', () => {
        expect(customElements.get('hmi-sidebar')).toBeDefined();
        expect(customElements.get('hmi-sidebar-group')).toBeDefined();
        expect(customElements.get('hmi-sidebar-item')).toBeDefined();
    });

    it('is a named, panel-like navigation landmark', async () => {
        const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
        const nav = el.shadowRoot?.querySelector('nav');
        expect(nav?.getAttribute('aria-label')).toBe('Sidebar');
        expect(nav?.getAttribute('part')).toBe('base panel');
        expect(el.shadowRoot?.querySelector('aside')).toBeNull();
        expect(el.shadowRoot?.querySelector('#liquid-glass')).not.toBeNull();
    });

    it('names the landmark from label', async () => {
        const el = await fixture(
            html`<hmi-sidebar label="Mailboxes">${MAIL}</hmi-sidebar>`,
        );
        expect(
            el.shadowRoot?.querySelector('nav')?.getAttribute('aria-label'),
        ).toBe('Mailboxes');
    });

    it('reads as a navigation list, each group a list named by its heading', async () => {
        await fixture(
            html`<hmi-sidebar current="sent"
                >${MAIL}<hmi-sidebar-item value="help">Help</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        expect(await ax()).toEqual([
            'navigation Sidebar',
            'list',
            'listitem',
            'list Mail',
            'listitem',
            'link Inbox',
            'listitem',
            'link Sent',
            'listitem',
            'list Workspace',
            'listitem',
            'link Settings',
            'listitem',
            'button Help',
        ]);
    });

    it('marks the item whose value is current, in a group or not', async () => {
        const el = await fixture(
            html`<hmi-sidebar current="help"
                >${MAIL}<hmi-sidebar-item value="help">Help</hmi-sidebar-item></hmi-sidebar
            >`,
        );
        expect(current(el)).toEqual(['help']);
        el.current = 'sent';
        await settle(el);
        expect(current(el)).toEqual(['sent']);
        el.current = undefined;
        await settle(el);
        expect(current(el)).toEqual([]);
    });

    it('matches an item without value by its text', async () => {
        const el = await fixture(
            html`<hmi-sidebar current="Reports"
                ><hmi-sidebar-item href="#r"> Reports </hmi-sidebar-item></hmi-sidebar
            >`,
        );
        expect(current(el)).toEqual(['Reports']);
    });

    it('marks an item added later, to the sidebar or to a group', async () => {
        const el = await fixture(
            html`<hmi-sidebar current="late">${MAIL}</hmi-sidebar>`,
        );
        const late = document.createElement('hmi-sidebar-item');
        late.value = 'late';
        late.textContent = 'Late';
        el.querySelector('hmi-sidebar-group')?.append(late);
        await settle(el);
        expect(current(el)).toEqual(['late']);
        late.remove();
        el.append(late);
        await settle(el);
        expect(current(el)).toEqual(['late']);
    });

    it('is controlled: it keeps current until the page sets it', async () => {
        const el = await fixture(
            html`<hmi-sidebar current="inbox">${MAIL}</hmi-sidebar>`,
        );
        const seen: SidebarItemNavDetail[] = [];
        el.addEventListener('hmi-nav', (e) => {
            seen.push((e as CustomEvent<SidebarItemNavDetail>).detail);
            e.preventDefault();
        });
        click(link(items(el)[1] as HmiSidebarItem));
        await settle(el);
        expect(seen).toEqual([{ value: 'sent', href: '#sent' }]);
        expect(el.current).toBe('inbox');
        expect(current(el)).toEqual(['inbox']);
    });

    it('fires nothing when current is set from code', async () => {
        const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
        let fired = 0;
        el.addEventListener('hmi-nav', () => fired++);
        el.current = 'sent';
        await settle(el);
        expect(fired).toBe(0);
    });

    it("styles a router's own <a> as a link, current by aria-current", async () => {
        const el = await fixture(
            html`<hmi-sidebar current="inbox"
                ><hmi-sidebar-group label="Mail"
                    ><hmi-sidebar-item href="#inbox" value="inbox">Inbox</hmi-sidebar-item
                    ><a href="#sent" aria-current="page">Sent</a></hmi-sidebar-group
                ><a href="#help">Help</a></hmi-sidebar
            >`,
        );
        const own = link(items(el)[0] as HmiSidebarItem);
        const [inGroup, direct] = Array.from(el.querySelectorAll('a'));
        for (const a of [inGroup, direct] as HTMLAnchorElement[]) {
            const s = getComputedStyle(a);
            expect(s.paddingInlineStart).toBe(
                getComputedStyle(own).paddingInlineStart,
            );
            expect(s.textDecorationLine).toBe('none');
            expect(s.display).toBe('flex');
        }
        const sent = inGroup as HTMLAnchorElement;
        expect(getComputedStyle(sent).backgroundColor).toBe(
            getComputedStyle(own).backgroundColor,
        );
        expect(getComputedStyle(sent, '::before').borderInlineStartStyle).toBe(
            'solid',
        );
        expect(
            getComputedStyle(direct as HTMLAnchorElement).backgroundColor,
        ).not.toBe(getComputedStyle(own).backgroundColor);
    });

    it('focuses a slotted <a> with the shared outline ring', async () => {
        const el = await fixture(
            html`<hmi-sidebar><a href="#help">Help</a></hmi-sidebar>`,
        );
        const a = el.querySelector('a') as HTMLAnchorElement;
        a.focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(a).outlineStyle).toBe('solid');
    });

    it('lets hmi-nav from an item bubble out of the sidebar', async () => {
        const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
        const seen: CustomEvent<SidebarItemNavDetail>[] = [];
        document.addEventListener('hmi-nav', (e) =>
            seen.push(e as CustomEvent<SidebarItemNavDetail>),
        );
        expect(click(link(items(el)[2] as HmiSidebarItem))).toBe(true);
        expect(seen.map((e) => e.detail)).toEqual([
            { value: 'settings', href: '#settings' },
        ]);
        expect(seen[0]?.cancelable).toBe(true);
    });

    describe('variants', () => {
        /* A colour as the page computes it, to compare with what a link draws. */
        const resolve = (value: string, property = 'color') => {
            const probe = document.createElement('div');
            probe.style.setProperty(property, value);
            document.body.append(probe);
            const computed = getComputedStyle(probe).getPropertyValue(property);
            probe.remove();
            return computed;
        };
        const panel = (el: HmiSidebar) =>
            el.shadowRoot?.querySelector('.panel') as HTMLElement;
        const look = async (variant: string) => {
            const el = await fixture(
                html`<hmi-sidebar variant=${variant} current="inbox"
                    >${MAIL}<a href="#help">Help</a></hmi-sidebar
                >`,
            );
            const [current, other] = items(el).map(link) as [
                HTMLElement,
                HTMLElement,
            ];
            const label = el
                .querySelector('hmi-sidebar-group')
                ?.shadowRoot?.querySelector('.label') as HTMLElement;
            return {
                el,
                panel: getComputedStyle(panel(el)),
                current: getComputedStyle(current),
                mark: getComputedStyle(current, '::before'),
                other: getComputedStyle(other),
                label: getComputedStyle(label),
                routerLink: getComputedStyle(
                    el.querySelector('a') as HTMLElement,
                ),
            };
        };

        it('reflects variant, default by default', async () => {
            const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
            expect(el.variant).toBe('default');
            el.variant = 'ink';
            await el.updateComplete;
            expect(el.getAttribute('variant')).toBe('ink');
        });

        it('draws no surface when plain, and links as in the panel', async () => {
            const plain = await look('plain');
            expect(plain.panel.backgroundColor).toBe('rgba(0, 0, 0, 0)');
            expect(plain.panel.borderTopColor).toBe('rgba(0, 0, 0, 0)');
            expect(plain.other.color).toBe(
                resolve('var(--on-surface-variant)'),
            );
            expect(plain.current.backgroundColor).toBe(
                resolve('var(--primary-container)'),
            );
        });

        it('draws the inverse surface when ink, with its links in inverse colours', async () => {
            const ink = await look('ink');
            expect(ink.panel.backgroundColor).toBe(
                resolve('var(--inverse-surface)'),
            );
            const text = resolve(
                'color-mix(in oklab, var(--inverse-on-surface) 90%, var(--inverse-surface))',
            );
            expect(ink.other.color).toBe(text);
            expect(ink.label.color).toBe(text);
            expect(ink.routerLink.color).toBe(text);
            expect(ink.current.color).toBe(
                resolve('var(--inverse-on-surface)'),
            );
            expect(ink.mark.borderInlineStartColor).toBe(
                resolve('var(--inverse-primary)'),
            );
        });

        it('draws the primary tonal fill when accent, the current page solid primary', async () => {
            const accent = await look('accent');
            expect(accent.panel.backgroundColor).toBe(
                resolve('var(--primary-container)'),
            );
            expect(accent.current.backgroundColor).toBe(
                resolve('var(--primary)'),
            );
            expect(accent.current.color).toBe(resolve('var(--on-primary)'));
            expect(accent.mark.borderInlineStartColor).toBe(
                resolve('var(--on-primary)'),
            );
            const text = resolve(
                'color-mix(in oklab, var(--on-primary-container) 92%, var(--primary-container))',
            );
            expect(accent.other.color).toBe(text);
            expect(accent.label.color).toBe(text);
        });

        it('rings a focused link in the inverse primary when ink', async () => {
            const { el } = await look('ink');
            const second = link(items(el)[1] as HmiSidebarItem);
            second.focus({ focusVisible: true } as FocusOptions);
            expect(getComputedStyle(second).outlineColor).toBe(
                resolve('var(--inverse-primary)'),
            );
        });
    });

    it('spaces a group from what comes before it', async () => {
        const el = await fixture(html`<hmi-sidebar>${MAIL}</hmi-sidebar>`);
        const [first, second] = Array.from(
            el.querySelectorAll('hmi-sidebar-group'),
        ) as HmiSidebarGroup[];
        expect(
            getComputedStyle(first as HmiSidebarGroup).marginBlockStart,
        ).toBe('0px');
        expect(
            Number.parseFloat(
                getComputedStyle(second as HmiSidebarGroup).marginBlockStart,
            ),
        ).toBeGreaterThan(0);
    });

    it('mounts through the React wrappers, with its links as children', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: SidebarItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Sidebar,
                    {
                        current: 'inbox',
                        label: 'Mailboxes',
                        onNav: (e) => {
                            e.preventDefault();
                            seen.push(e.detail);
                        },
                    },
                    createElement(
                        SidebarGroup,
                        { label: 'Mail' },
                        createElement(
                            SidebarItem,
                            { value: 'inbox', href: '#inbox' },
                            'Inbox',
                        ),
                        createElement(
                            SidebarItem,
                            { value: 'sent', href: '#sent' },
                            'Sent',
                        ),
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-sidebar') as HmiSidebar;
        await settle(el);
        expect(el.label).toBe('Mailboxes');
        expect(current(el)).toEqual(['inbox']);
        click(link(items(el)[1] as HmiSidebarItem));
        expect(seen).toEqual([{ value: 'sent', href: '#sent' }]);
        await act(async () => root.unmount());
    });
});
