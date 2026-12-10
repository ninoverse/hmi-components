import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../tabs/tabs.js';
import './tab.js';
import type { HmiTab, TabNavDetail } from './tab.js';
import { Tab } from './tab.react.js';

const settle = () =>
    new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    host.style.width = '900px';
    document.body.append(host);
    render(template, host);
    await host.querySelector('hmi-tabs')?.updateComplete;
    await settle();
    const tabs = Array.from(host.querySelectorAll('hmi-tab'));
    for (const tab of tabs) await tab.updateComplete;
    return tabs;
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const shows = (el: HTMLElement) => el.getBoundingClientRect().width > 0;

/* The theme's tokens, so sizes and colours resolve. */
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

describe('hmi-tab', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tab')).toBeDefined();
    });

    it('renders a tab button with its label', async () => {
        const [tab] = (await fixture(
            html`<hmi-tab value="inbox">Inbox</hmi-tab>`,
        )) as [HmiTab];
        const control = part(tab, 'control');
        expect(control.localName).toBe('button');
        expect(control.getAttribute('role')).toBe('tab');
        expect(control.getAttribute('type')).toBe('button');
        expect(tab.textContent).toBe('Inbox');
    });

    it('reports its value, or its text, as its key', async () => {
        const tabs = (await fixture(
            html`<hmi-tabs
                ><hmi-tab value="a">One</hmi-tab
                ><hmi-tab> Two </hmi-tab></hmi-tabs
            >`,
        )) as HmiTab[];
        expect(tabs.map((t) => t.key)).toEqual(['a', 'Two']);
    });

    it('draws a badge only when it has one, primary on the chosen tab', async () => {
        const [inbox, sent, drafts] = (await fixture(
            html`<hmi-tabs value="inbox"
                ><hmi-tab value="inbox" badge="12">Inbox</hmi-tab
                ><hmi-tab value="sent">Sent</hmi-tab
                ><hmi-tab value="drafts"
                    >Drafts<b slot="badge">new</b></hmi-tab
                ></hmi-tabs
            >`,
        )) as [HmiTab, HmiTab, HmiTab];
        expect(shows(part(inbox, 'badge'))).toBe(true);
        expect(part(inbox, 'badge').getAttribute('variant')).toBe('primary');
        expect(shows(part(sent, 'badge'))).toBe(false);
        expect(shows(part(drafts, 'badge'))).toBe(true);
        expect(part(drafts, 'badge').getAttribute('variant')).toBe('default');
        drafts.badgeVariant = 'danger';
        await drafts.updateComplete;
        expect(part(drafts, 'badge').getAttribute('variant')).toBe('danger');
    });

    it('shows the icon slot only when an icon fills it', async () => {
        const [plain, iconic] = (await fixture(
            html`<hmi-tabs
                ><hmi-tab value="a">A</hmi-tab
                ><hmi-tab value="b"
                    ><svg slot="icon" viewBox="0 0 1 1"></svg>B</hmi-tab
                ></hmi-tabs
            >`,
        )) as [HmiTab, HmiTab];
        expect(shows(part(plain, 'icon'))).toBe(false);
        expect(shows(part(iconic, 'icon'))).toBe(true);
    });

    it('marks the chosen tab as a custom state', async () => {
        const [a, b] = (await fixture(
            html`<hmi-tabs value="b"
                ><hmi-tab value="a">A</hmi-tab
                ><hmi-tab value="b">B</hmi-tab></hmi-tabs
            >`,
        )) as [HmiTab, HmiTab];
        expect(a.matches(':state(selected)')).toBe(false);
        expect(b.matches(':state(selected)')).toBe(true);
    });

    it('reflects disabled, and disables its button', async () => {
        const [tab] = (await fixture(
            html`<hmi-tab value="a" disabled>A</hmi-tab>`,
        )) as [HmiTab];
        expect(tab.hasAttribute('disabled')).toBe(true);
        expect((part(tab, 'control') as HTMLButtonElement).disabled).toBe(true);
    });

    it('moves the focus to its control', async () => {
        const [, b] = (await fixture(
            html`<hmi-tabs value="b"
                ><hmi-tab value="a">A</hmi-tab
                ><hmi-tab value="b">B</hmi-tab></hmi-tabs
            >`,
        )) as [HmiTab, HmiTab];
        b.focus();
        expect(b.shadowRoot?.activeElement).toBe(part(b, 'control'));
    });

    it('is a link firing hmi-nav when it has an href, the chosen one the current page', async () => {
        const [inbox, sent] = (await fixture(
            html`<hmi-tabs value="sent"
                ><hmi-tab value="inbox" href="#inbox">Inbox</hmi-tab
                ><hmi-tab value="sent" href="#sent">Sent</hmi-tab></hmi-tabs
            >`,
        )) as [HmiTab, HmiTab];
        expect(part(inbox, 'control').localName).toBe('a');
        expect(part(inbox, 'control').hasAttribute('role')).toBe(false);
        expect(part(sent, 'control').getAttribute('aria-current')).toBe('page');
        let detail: TabNavDetail | undefined;
        document.addEventListener(
            'hmi-nav',
            (e) => {
                detail = (e as CustomEvent<TabNavDetail>).detail;
                e.preventDefault();
            },
            { once: true },
        );
        part(inbox, 'control').click();
        expect(detail).toEqual({ value: 'inbox', href: '#inbox' });
    });

    it('fires nothing and follows nothing from a disabled link', async () => {
        const [tab] = (await fixture(
            html`<hmi-tab value="a" href="#a" disabled>A</hmi-tab>`,
        )) as [HmiTab];
        let fired = false;
        tab.addEventListener('hmi-nav', () => {
            fired = true;
        });
        const control = part(tab, 'control');
        expect(control.hasAttribute('href')).toBe(false);
        expect(control.getAttribute('aria-disabled')).toBe('true');
        const click = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
        });
        control.dispatchEvent(click);
        expect(fired).toBe(false);
        expect(click.defaultPrevented).toBe(true);
    });
});

describe('Tab (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const navs: TabNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    'hmi-tabs',
                    null,
                    createElement(
                        Tab,
                        {
                            value: 'a',
                            href: '#a',
                            badge: '2',
                            onNav: (e) => {
                                e.preventDefault();
                                navs.push(e.detail);
                            },
                        },
                        'A',
                    ),
                ),
            );
        });
        await settle();
        const tab = host.querySelector('hmi-tab') as HmiTab;
        await tab.updateComplete;
        expect(tab.value).toBe('a');
        expect(tab.badge).toBe('2');
        part(tab, 'control').click();
        expect(navs).toEqual([{ value: 'a', href: '#a' }]);
        await act(async () => root.unmount());
    });
});
