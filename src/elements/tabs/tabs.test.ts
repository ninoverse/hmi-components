import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../card/card.js';
import type { HmiTab, TabNavDetail } from '../tab/tab.js';
import { Tab } from '../tab/tab.react.js';
import type { HmiTabPanel } from '../tab-panel/tab-panel.js';
import { TabPanel } from '../tab-panel/tab-panel.react.js';
import './tabs.js';
import type { HmiTabs, TabsChangeDetail } from './tabs.js';
import { Tabs } from './tabs.react.js';

const tabs3 = html`<hmi-tab value="inbox" badge="12">Inbox</hmi-tab
    ><hmi-tab value="sent">Sent</hmi-tab
    ><hmi-tab value="archive" badge="3">Archive</hmi-tab>`;

const panels3 = html`<hmi-tab-panel slot="panel" value="inbox"
        ><p>Inbox panel</p></hmi-tab-panel
    ><hmi-tab-panel slot="panel" value="sent"
        ><p>Sent panel</p></hmi-tab-panel
    ><hmi-tab-panel slot="panel" value="archive"
        ><p>Archive panel</p></hmi-tab-panel
    >`;

/** Two frames: the tabs' badges draw, and the observer re-measures. */
const frames = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

async function fixture(template: ReturnType<typeof html>, width = 900) {
    const host = document.createElement('div');
    host.style.width = `${width}px`;
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-tabs') as HmiTabs;
    await el.updateComplete;
    await frames();
    return el;
}

const tabs = (el: HmiTabs) =>
    Array.from(el.querySelectorAll<HmiTab>(':scope > hmi-tab'));

const panels = (el: HmiTabs) =>
    Array.from(el.querySelectorAll<HmiTabPanel>(':scope > hmi-tab-panel'));

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const control = (tab: HmiTab) => part(tab, 'control');

const selected = (el: HmiTabs) =>
    tabs(el).map((t) => control(t).getAttribute('aria-selected'));

/** The panels that show, by value. */
const shown = (el: HmiTabs) =>
    panels(el)
        .filter((p) => part(p, 'base').getBoundingClientRect().height > 0)
        .map((p) => p.value);

/** The element with focus, through shadow roots. */
function focused(): Element | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
}

function onChange(el: HmiTabs) {
    const seen: string[] = [];
    el.addEventListener('hmi-change', (e) =>
        seen.push((e as CustomEvent<TabsChangeDetail>).detail.value),
    );
    return seen;
}

const key = (target: Element, k: string) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: k,
            bubbles: true,
            composed: true,
            cancelable: true,
        }),
    );

async function press(el: HmiTabs, k: string) {
    const from = focused();
    if (from) key(from, k);
    await el.updateComplete;
}

type AxNode = {
    nodeId: string;
    backendDOMNodeId?: number;
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
    childIds?: string[];
    properties?: {
        name: string;
        value: {
            value?: unknown;
            relatedNodes?: { backendDOMNodeId: number }[];
        };
    }[];
};

/** The tab-related roles and names Chromium's accessibility tree exposes, in order. */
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
    const byDom = new Map(nodes.map((n) => [n.backendDOMNodeId, n]));
    const out: string[] = [];
    const walk = (node: AxNode | undefined): void => {
        if (!node) return;
        const role = node.role?.value ?? '';
        if (
            !node.ignored &&
            ['tablist', 'tab', 'tabpanel', 'navigation', 'link'].includes(role)
        ) {
            const props = (node.properties ?? [])
                .map((p) => {
                    if (p.name === 'selected' && p.value.value)
                        return 'selected';
                    if (p.name === 'controls')
                        return `controls ${(p.value.relatedNodes ?? [])
                            .map(
                                (r) =>
                                    byDom.get(r.backendDOMNodeId)?.role?.value,
                            )
                            .join(',')}`;
                    return '';
                })
                .filter(Boolean);
            out.push(
                [role, node.name?.value ? `"${node.name.value}"` : '', ...props]
                    .filter(Boolean)
                    .join(' '),
            );
        }
        for (const id of node.childIds ?? []) walk(byId.get(id));
    };
    walk(nodes[0]);
    return out;
}

/** A colour as the browser resolves it, from inside an element's tree. */
function resolve(at: Element, value: string): string {
    const probe = document.createElement('span');
    probe.style.color = value;
    at.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* The theme's tokens: the tabs' padding, corners and colours. */
const theme = document.createElement('style');
theme.textContent = constants + defaultPalette + structure;

beforeAll(async () => {
    document.head.append(theme);
    await page.viewport(1000, 800);
});

afterAll(async () => {
    theme.remove();
    await page.viewport(414, 896);
});

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-tabs', () => {
    it('registers', () => {
        expect(customElements.get('hmi-tabs')).toBeDefined();
    });

    it('renders the strip and the chosen panel', async () => {
        const el = await fixture(
            html`<hmi-tabs value="sent">${tabs3}${panels3}</hmi-tabs>`,
        );
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        expect(part(el, 'list').getBoundingClientRect().height).toBeGreaterThan(
            0,
        );
        expect(shown(el)).toEqual(['sent']);
    });

    it('reflects variant and orientation', async () => {
        const el = await fixture(html`<hmi-tabs>${tabs3}</hmi-tabs>`);
        expect(el.getAttribute('variant')).toBe('pill');
        expect(el.getAttribute('orientation')).toBe('horizontal');
        el.variant = 'underline';
        el.orientation = 'vertical';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('underline');
        expect(el.getAttribute('orientation')).toBe('vertical');
        el.setAttribute('variant', 'pill');
        expect(el.variant).toBe('pill');
    });

    it('boolean attribute presence: full-width', async () => {
        const el = await fixture(
            html`<hmi-tabs full-width>${tabs3}</hmi-tabs>`,
        );
        expect(el.fullWidth).toBe(true);
        el.removeAttribute('full-width');
        expect(el.fullWidth).toBe(false);
        el.fullWidth = true;
        await el.updateComplete;
        expect(el.hasAttribute('full-width')).toBe(true);
    });

    it('dispatches hmi-change with detail', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}</hmi-tabs>`,
        );
        let event: CustomEvent<TabsChangeDetail> | undefined;
        let during: string | undefined;
        const listener = (e: Event) => {
            event = e as CustomEvent<TabsChangeDetail>;
            during = el.value;
        };
        document.addEventListener('hmi-change', listener);
        control(tabs(el)[2] as HmiTab).click();
        document.removeEventListener('hmi-change', listener);
        expect(event?.detail).toEqual({ value: 'archive' });
        expect(event?.bubbles).toBe(true);
        expect(event?.composed).toBe(true);
        expect(event?.cancelable).toBe(true);
        expect(during).toBe('archive');
    });

    it('projects the default and panel slots', async () => {
        const el = await fixture(html`<hmi-tabs>${tabs3}${panels3}</hmi-tabs>`);
        const slot = (name?: string) =>
            el.shadowRoot?.querySelector<HTMLSlotElement>(
                name ? `slot[name="${name}"]` : 'slot:not([name])',
            ) as HTMLSlotElement;
        expect(slot().assignedElements()).toEqual(tabs(el));
        expect(slot('panel').assignedElements()).toEqual(panels(el));
    });

    it('exposes roles: a named tab list, each tab controlling its panel, the shown panel named by its tab', async () => {
        const el = await fixture(
            html`<hmi-tabs label="Folders" value="sent"
                >${tabs3}${panels3}</hmi-tabs
            >`,
        );
        // A hidden panel leaves the accessibility tree, so only the chosen
        // tab's reference shows there; each tab still points at its panel.
        tabs(el).forEach((tab, i) => {
            expect(
                (
                    control(tab) as HTMLElement & {
                        ariaControlsElements: Element[];
                    }
                ).ariaControlsElements,
            ).toEqual([panels(el)[i]]);
        });
        expect(await ax()).toEqual([
            'tablist "Folders"',
            'tab "Inbox 12"',
            'tab "Sent" selected controls tabpanel',
            'tab "Archive 3"',
            'tabpanel "Sent"',
        ]);
    });

    it('says the list is vertical when it is', async () => {
        const el = await fixture(
            html`<hmi-tabs orientation="vertical">${tabs3}</hmi-tabs>`,
        );
        expect(part(el, 'list').getAttribute('aria-orientation')).toBe(
            'vertical',
        );
    });
});

describe('hmi-tabs choosing', () => {
    it('chooses the first tab that is not disabled when there is no value, without an event', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        let fired = 0;
        host.addEventListener('hmi-change', () => fired++);
        render(
            html`<hmi-tabs
                ><hmi-tab value="a" disabled>A</hmi-tab
                ><hmi-tab value="b">B</hmi-tab>${panels3}</hmi-tabs
            >`,
            host,
        );
        const el = host.querySelector('hmi-tabs') as HmiTabs;
        await el.updateComplete;
        expect(el.value).toBe('b');
        expect(selected(el)).toEqual(['false', 'true']);
        expect(fired).toBe(0);
    });

    it('keeps a value that matches no tab yet, with no tab chosen', async () => {
        const el = await fixture(
            html`<hmi-tabs value="later">${tabs3}</hmi-tabs>`,
        );
        expect(el.value).toBe('later');
        expect(selected(el)).toEqual(['false', 'false', 'false']);
        expect(control(tabs(el)[0] as HmiTab).tabIndex).toBe(0);
    });

    it('shows only the chosen panel, and follows value', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}${panels3}</hmi-tabs>`,
        );
        expect(shown(el)).toEqual(['inbox']);
        el.value = 'archive';
        await el.updateComplete;
        expect(shown(el)).toEqual(['archive']);
        expect(selected(el)).toEqual(['false', 'false', 'true']);
    });

    it('is one tab stop, the chosen tab, then the panel', async () => {
        const el = await fixture(
            html`<hmi-tabs value="sent">${tabs3}${panels3}</hmi-tabs>`,
        );
        expect(tabs(el).map((t) => control(t).tabIndex)).toEqual([-1, 0, -1]);
        const bases = panels(el).map((p) => part(p, 'base'));
        expect(bases.map((b) => b.getAttribute('tabindex'))).toEqual([
            null,
            '0',
            null,
        ]);
    });

    it('chooses a clicked tab, and not a disabled one', async () => {
        const el = await fixture(
            html`<hmi-tabs value="a"
                ><hmi-tab value="a">A</hmi-tab><hmi-tab value="b">B</hmi-tab
                ><hmi-tab value="c" disabled>C</hmi-tab></hmi-tabs
            >`,
        );
        const seen = onChange(el);
        control(tabs(el)[2] as HmiTab).click();
        control(tabs(el)[1] as HmiTab).click();
        control(tabs(el)[1] as HmiTab).click();
        await el.updateComplete;
        expect(seen).toEqual(['b']);
        expect(el.value).toBe('b');
    });

    it('fires nothing for a value set from code', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}</hmi-tabs>`,
        );
        const seen = onChange(el);
        el.value = 'sent';
        await el.updateComplete;
        expect(seen).toEqual([]);
    });

    it('keeps the old tab when a listener cancels, or the one a listener sets', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}${panels3}</hmi-tabs>`,
        );
        el.addEventListener('hmi-change', (e) => e.preventDefault(), {
            once: true,
        });
        control(tabs(el)[1] as HmiTab).click();
        await el.updateComplete;
        expect(el.value).toBe('inbox');
        expect(shown(el)).toEqual(['inbox']);
        el.addEventListener(
            'hmi-change',
            () => {
                el.value = 'archive';
            },
            { once: true },
        );
        control(tabs(el)[1] as HmiTab).click();
        await el.updateComplete;
        expect(el.value).toBe('archive');
    });

    it('chooses the tab of a hidden panel that find in page reaches', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}${panels3}</hmi-tabs>`,
        );
        const seen = onChange(el);
        const archive = panels(el)[2] as HmiTabPanel;
        expect(part(archive, 'base').getAttribute('hidden')).toBe(
            'until-found',
        );
        part(archive, 'base').dispatchEvent(new Event('beforematch'));
        await el.updateComplete;
        expect(seen).toEqual(['archive']);
        expect(shown(el)).toEqual(['archive']);
    });

    it('hides the panel again when a listener refuses its reveal', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}${panels3}</hmi-tabs>`,
        );
        el.addEventListener('hmi-change', (e) => e.preventDefault());
        const archive = panels(el)[2] as HmiTabPanel;
        const base = part(archive, 'base');
        // What the browser does before it fires `beforematch`.
        base.removeAttribute('hidden');
        base.dispatchEvent(new Event('beforematch'));
        await el.updateComplete;
        await archive.updateComplete;
        expect(el.value).toBe('inbox');
        expect(base.getAttribute('hidden')).toBe('until-found');
    });
});

describe('hmi-tabs keyboard', () => {
    async function keyed(template: ReturnType<typeof html>, from: number) {
        const el = await fixture(template);
        control(tabs(el)[from] as HmiTab).focus();
        return el;
    }

    it('moves focus and chooses with the arrow keys, wrapping at the ends', async () => {
        const el = await keyed(
            html`<hmi-tabs value="sent">${tabs3}</hmi-tabs>`,
            1,
        );
        const seen = onChange(el);
        await press(el, 'ArrowRight');
        await press(el, 'ArrowRight');
        await press(el, 'ArrowLeft');
        expect(seen).toEqual(['archive', 'inbox', 'archive']);
        expect(focused()).toBe(control(tabs(el)[2] as HmiTab));
    });

    it('jumps to the first and last tab with Home and End, and ignores other keys', async () => {
        const el = await keyed(
            html`<hmi-tabs value="sent">${tabs3}</hmi-tabs>`,
            1,
        );
        await press(el, 'End');
        expect(el.value).toBe('archive');
        await press(el, 'Home');
        expect(el.value).toBe('inbox');
        await press(el, 'ArrowDown');
        await press(el, 'a');
        expect(el.value).toBe('inbox');
    });

    it('follows the text direction: in right to left, Arrow Left is the next tab', async () => {
        const el = await keyed(
            html`<div dir="rtl"><hmi-tabs value="inbox">${tabs3}</hmi-tabs></div>`,
            0,
        );
        await press(el, 'ArrowLeft');
        expect(el.value).toBe('sent');
        await press(el, 'ArrowRight');
        expect(el.value).toBe('inbox');
    });

    it('uses Up and Down when vertical', async () => {
        const el = await keyed(
            html`<hmi-tabs orientation="vertical" value="inbox"
                >${tabs3}</hmi-tabs
            >`,
            0,
        );
        await press(el, 'ArrowDown');
        expect(el.value).toBe('sent');
        await press(el, 'ArrowRight');
        expect(el.value).toBe('sent');
        await press(el, 'ArrowUp');
        expect(el.value).toBe('inbox');
    });

    it('skips a disabled tab', async () => {
        const el = await keyed(
            html`<hmi-tabs value="a"
                ><hmi-tab value="a">A</hmi-tab
                ><hmi-tab value="b" disabled>B</hmi-tab
                ><hmi-tab value="c">C</hmi-tab></hmi-tabs
            >`,
            0,
        );
        await press(el, 'ArrowRight');
        expect(el.value).toBe('c');
    });

    it('keeps the focus on its tab when a tab is added before it', async () => {
        const el = await keyed(
            html`<hmi-tabs value="inbox">${tabs3}</hmi-tabs>`,
            0,
        );
        const inbox = tabs(el)[0] as HmiTab;
        const added = document.createElement('hmi-tab');
        added.value = 'new';
        added.textContent = 'New';
        el.prepend(added);
        await el.updateComplete;
        await frames();
        expect(focused()).toBe(control(inbox));
    });
});

describe('hmi-tabs links', () => {
    const links = html`<hmi-tab value="code" href="#code">Code</hmi-tab
        ><hmi-tab value="issues" href="#issues">Issues</hmi-tab>`;

    it('renders a named navigation list of links, the chosen one the current page', async () => {
        const el = await fixture(
            html`<hmi-tabs label="Project" value="issues">${links}</hmi-tabs>`,
        );
        expect(part(el, 'list').getAttribute('role')).toBeNull();
        expect(await ax()).toEqual([
            'navigation "Project"',
            'link "Code"',
            'link "Issues"',
        ]);
        expect(
            control(tabs(el)[1] as HmiTab).getAttribute('aria-current'),
        ).toBe('page');
        expect(control(tabs(el)[0] as HmiTab).getAttribute('href')).toBe(
            '#code',
        );
    });

    it('fires hmi-nav and leaves value to the page', async () => {
        const el = await fixture(
            html`<hmi-tabs label="Project" value="issues">${links}</hmi-tabs>`,
        );
        const navs: TabNavDetail[] = [];
        const changes = onChange(el);
        el.addEventListener('hmi-nav', (e) => {
            navs.push((e as CustomEvent<TabNavDetail>).detail);
            e.preventDefault();
        });
        control(tabs(el)[0] as HmiTab).click();
        await el.updateComplete;
        expect(navs).toEqual([{ value: 'code', href: '#code' }]);
        expect(changes).toEqual([]);
        expect(el.value).toBe('issues');
    });

    it('does not choose a tab for a missing value', async () => {
        const el = await fixture(html`<hmi-tabs>${links}</hmi-tabs>`);
        expect(el.value).toBeUndefined();
    });
});

describe('hmi-tabs indicator', () => {
    const marker = (el: HmiTabs) => part(el, 'indicator');
    const box = (n: Element) => n.getBoundingClientRect();

    it('sits on the chosen tab, and follows value', async () => {
        const el = await fixture(
            html`<hmi-tabs value="sent">${tabs3}</hmi-tabs>`,
        );
        const sent = tabs(el)[1] as HmiTab;
        expect(marker(el).style.opacity).toBe('1');
        expect(box(marker(el)).left).toBeCloseTo(box(sent).left, 0);
        expect(box(marker(el)).width).toBeCloseTo(box(sent).width, 0);
        el.value = 'archive';
        await el.updateComplete;
        await new Promise((r) => setTimeout(r, 600));
        expect(box(marker(el)).left).toBeCloseTo(
            box(tabs(el)[2] as HmiTab).left,
            0,
        );
    });

    it('is placed in layout pixels, so a transformed ancestor or a zoom does not move it', async () => {
        const el = await fixture(
            html`<div style="transform: scale(0.5); transform-origin: 0 0">
                <hmi-tabs value="archive">${tabs3}</hmi-tabs>
            </div>`,
        );
        const scaled = el.parentElement as HTMLElement;
        const archive = tabs(el)[2] as HmiTab;
        expect(box(marker(el)).left).toBeCloseTo(box(archive).left, 0);
        expect(box(marker(el)).width).toBeCloseTo(box(archive).width, 0);
        scaled.style.transform = 'none';
        await frames();
        expect(box(marker(el)).left).toBeCloseTo(box(archive).left, 0);
        expect(box(marker(el)).width).toBeCloseTo(box(archive).width, 0);
        scaled.style.transform = '';
        scaled.style.zoom = '2';
        el.value = 'sent';
        await el.updateComplete;
        await new Promise((r) => setTimeout(r, 600));
        const sent = tabs(el)[1] as HmiTab;
        expect(box(marker(el)).left).toBeCloseTo(box(sent).left, 0);
    });

    it('moves when a tab resizes and the strip does not', async () => {
        const el = await fixture(
            html`<hmi-tabs full-width variant="underline" value="sent"
                ><hmi-tab value="a"
                    ><span style="display: inline-block; width: 40px"></span
                ></hmi-tab
                ><hmi-tab value="sent">Sent</hmi-tab
                ><hmi-tab value="c">C</hmi-tab></hmi-tabs
            >`,
        );
        const list = box(part(el, 'list')).width;
        (el.querySelector('span') as HTMLElement).style.width = '300px';
        await frames();
        await new Promise((r) => setTimeout(r, 600));
        expect(box(part(el, 'list')).width).toBe(list);
        const sent = tabs(el)[1] as HmiTab;
        expect(box(marker(el)).left).toBeCloseTo(box(sent).left, 0);
        expect(box(marker(el)).width).toBeCloseTo(box(sent).width, 0);
    });

    it('is placed without a transition the first time, then slides', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(html`<hmi-tabs value="archive">${tabs3}</hmi-tabs>`, host);
        const el = host.querySelector('hmi-tabs') as HmiTabs;
        await el.updateComplete;
        expect(marker(el).dataset.ready).toBeUndefined();
        expect(getComputedStyle(marker(el)).transitionDuration).toBe('0s');
        expect(box(marker(el)).left).toBeCloseTo(
            box(tabs(el)[2] as HmiTab).left,
            0,
        );
        await frames();
        expect(marker(el).dataset.ready).toBe('');
    });

    it("takes the strip's corners, a padding in, on the first and last tab, and the small radius between", async () => {
        const el = await fixture(
            html`<hmi-tabs
                style="--corner-tl: 20px; --corner-tr: 12px; --corner-br: 10px; --corner-bl: 8px; --corner-extra-small: 3px; --space-2: 4px"
                value="inbox"
                >${tabs3}</hmi-tabs
            >`,
        );
        const radii = () => {
            const style = getComputedStyle(marker(el));
            return [
                style.borderTopLeftRadius,
                style.borderTopRightRadius,
                style.borderBottomRightRadius,
                style.borderBottomLeftRadius,
            ];
        };
        const later = () => new Promise((r) => setTimeout(r, 300));
        await later();
        expect(radii()).toEqual(['16px', '3px', '3px', '4px']);
        el.value = 'sent';
        await el.updateComplete;
        await later();
        expect(radii()).toEqual(['3px', '3px', '3px', '3px']);
        el.value = 'archive';
        await el.updateComplete;
        await later();
        expect(radii()).toEqual(['3px', '8px', '6px', '3px']);
    });

    it("gives each tab the indicator's corners, so the focus ring stays inside the pill", async () => {
        const el = await fixture(
            html`<hmi-tabs
                style="--corner-tl: 20px; --corner-tr: 12px; --corner-br: 10px; --corner-bl: 8px; --corner-extra-small: 3px; --space-2: 4px"
                value="inbox"
                >${tabs3}</hmi-tabs
            >`,
        );
        const radii = (tab: HmiTab) => {
            const style = getComputedStyle(control(tab));
            return [
                style.borderTopLeftRadius,
                style.borderTopRightRadius,
                style.borderBottomRightRadius,
                style.borderBottomLeftRadius,
            ];
        };
        const [first, middle, last] = tabs(el) as HmiTab[];
        expect(radii(first as HmiTab)).toEqual(['16px', '3px', '3px', '4px']);
        expect(radii(middle as HmiTab)).toEqual(['3px', '3px', '3px', '3px']);
        expect(radii(last as HmiTab)).toEqual(['3px', '8px', '6px', '3px']);
        // Focused, the base ring's small radius doesn't replace them.
        control(first as HmiTab).focus();
        await frames();
        expect(control(first as HmiTab).matches(':focus-visible')).toBe(true);
        expect(radii(first as HmiTab)).toEqual(['16px', '3px', '3px', '4px']);
    });

    it('keeps the underline indicator square, on the baseline', async () => {
        const el = await fixture(
            html`<hmi-tabs
                variant="underline"
                style="--corner-tl: 20px; --corner-bl: 8px"
                value="inbox"
                >${tabs3}</hmi-tabs
            >`,
        );
        expect(getComputedStyle(marker(el)).borderTopLeftRadius).toBe('0px');
        expect(box(marker(el)).bottom).toBeCloseTo(
            box(part(el, 'list')).bottom - 1,
            0,
        );
    });

    it('is hidden when no tab is chosen', async () => {
        const el = await fixture(
            html`<hmi-tabs value="none">${tabs3}</hmi-tabs>`,
        );
        expect(getComputedStyle(marker(el)).opacity).toBe('0');
    });
});

describe('hmi-tabs layout', () => {
    it('scrolls tabs that do not fit inside the strip, with the chosen one in view and the hidden side faded', async () => {
        const el = await fixture(
            html`<hmi-tabs value="f"
                >${['a', 'b', 'c', 'd', 'e', 'f'].map(
                    (v) => html`<hmi-tab value=${v}>Section ${v}</hmi-tab>`,
                )}</hmi-tabs
            >`,
            240,
        );
        const host = el.parentElement as HTMLElement;
        const list = part(el, 'list');
        expect(box(el).right).toBeLessThanOrEqual(box(host).right + 1);
        expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
        const f = tabs(el)[5] as HmiTab;
        expect(box(f).right).toBeLessThanOrEqual(box(list).right + 1);
        expect(box(f).height).toBe(box(tabs(el)[0] as HmiTab).height);
        expect(list.dataset.fade).toBe('start');
        list.scrollLeft = 0;
        list.dispatchEvent(new Event('scroll'));
        expect(list.dataset.fade).toBe('end');
    });

    it('shares the width among the tabs with full-width', async () => {
        const el = await fixture(
            html`<hmi-tabs full-width value="inbox">${tabs3}</hmi-tabs>`,
            600,
        );
        const widths = tabs(el).map((t) => Math.round(box(t).width));
        expect(new Set(widths).size).toBe(1);
        expect(box(part(el, 'list')).width).toBe(600);
    });

    it('keeps each label whole with full-width in a narrow strip', async () => {
        const el = await fixture(
            html`<hmi-tabs full-width value="inbox">${tabs3}</hmi-tabs>`,
            200,
        );
        for (const tab of tabs(el)) {
            const control = part(tab, 'control');
            expect(control.scrollWidth).toBeLessThanOrEqual(
                control.clientWidth,
            );
        }
        const list = part(el, 'list');
        expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
    });

    it("draws the underline's baseline across the host, in --outline", async () => {
        const el = await fixture(
            html`<hmi-tabs variant="underline" value="inbox">${tabs3}</hmi-tabs>`,
            700,
        );
        const list = part(el, 'list');
        expect(box(list).width).toBe(700);
        expect(getComputedStyle(list).borderBottomColor).toBe(
            resolve(el, 'var(--outline)'),
        );
    });

    it('edges the chosen pill in --outline', async () => {
        const el = await fixture(
            html`<hmi-tabs value="inbox">${tabs3}</hmi-tabs>`,
        );
        expect(getComputedStyle(part(el, 'indicator')).borderTopColor).toBe(
            resolve(el, 'var(--outline)'),
        );
    });

    it('sets a vertical strip beside the panels', async () => {
        const el = await fixture(
            html`<hmi-tabs orientation="vertical" value="sent"
                >${tabs3}${panels3}</hmi-tabs
            >`,
        );
        const [a, b] = tabs(el) as [HmiTab, HmiTab];
        expect(box(b).top).toBeGreaterThan(box(a).bottom - 1);
        const panel = panels(el)[1] as HmiTabPanel;
        expect(box(panel).left).toBeGreaterThan(box(part(el, 'list')).right);
        expect(box(marker(el)).top).toBeCloseTo(box(b).top, 0);
    });

    it('reads the panel tokens in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-tabs variant="underline" value="sent"
                    >${tabs3}</hmi-tabs
                ></hmi-card
            >`,
        );
        const card = el.closest('hmi-card') as HTMLElement;
        const surface = part(card, 'panel');
        const token = (name: string) =>
            resolve(card, getComputedStyle(surface).getPropertyValue(name));
        const [inbox, sent] = tabs(el) as [HmiTab, HmiTab];
        expect(getComputedStyle(control(sent)).color).toBe(token('--on-panel'));
        expect(getComputedStyle(control(inbox)).color).toBe(
            token('--on-panel-variant'),
        );
        expect(getComputedStyle(part(el, 'list')).borderBottomColor).toBe(
            token('--on-panel-outline'),
        );
        el.variant = 'pill';
        await el.updateComplete;
        await Promise.all(
            control(sent)
                .getAnimations()
                .map((animation) => animation.finished),
        );
        expect(getComputedStyle(part(el, 'list')).backgroundColor).toBe(
            token('--on-panel-track'),
        );
        expect(getComputedStyle(part(el, 'indicator')).backgroundColor).toBe(
            token('--on-panel-fill'),
        );
        expect(getComputedStyle(control(sent)).color).toBe(
            token('--on-panel-on-fill'),
        );
    });

    it('keeps the chosen tab, the baseline and the focus ring in forced colours', async () => {
        const el = await fixture(
            html`<hmi-tabs value="sent">${tabs3}</hmi-tabs>`,
        );
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
            expect(getComputedStyle(part(el, 'indicator')).borderTopColor).toBe(
                resolve(el, 'Highlight'),
            );
            const sent = control(tabs(el)[1] as HmiTab);
            key(sent, 'Shift');
            sent.focus();
            const style = getComputedStyle(sent);
            expect(style.outlineStyle).toBe('solid');
            expect(style.boxShadow).toBe('none');
            el.variant = 'underline';
            await el.updateComplete;
            expect(
                getComputedStyle(part(el, 'indicator')).borderBottomColor,
            ).toBe(resolve(el, 'Highlight'));
            expect(getComputedStyle(part(el, 'list')).borderBottomColor).toBe(
                resolve(el, 'CanvasText'),
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    it('stops the colour and indicator transitions under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-tabs value="sent">${tabs3}</hmi-tabs>`,
        );
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        });
        try {
            const durations = (n: Element) =>
                getComputedStyle(n)
                    .transitionDuration.split(',')
                    .map((d) => d.trim());
            expect(durations(part(el, 'indicator'))).toEqual(
                expect.not.arrayContaining([expect.not.stringMatching(/^0s$/)]),
            );
            expect(durations(control(tabs(el)[0] as HmiTab))).toEqual(
                expect.not.arrayContaining([expect.not.stringMatching(/^0s$/)]),
            );
        } finally {
            await session.send('Emulation.setEmulatedMedia', { features: [] });
        }
    });

    const marker = (el: HmiTabs) => part(el, 'indicator');
    const box = (n: Element) => n.getBoundingClientRect();
});

describe('Tabs (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Tabs,
                    {
                        label: 'Folders',
                        value: 'sent',
                        variant: 'underline',
                        onChange: (e) => seen.push(e.detail.value),
                    },
                    createElement(
                        Tab,
                        { value: 'inbox', badge: '12' },
                        'Inbox',
                    ),
                    createElement(Tab, { value: 'sent' }, 'Sent'),
                    createElement(
                        TabPanel,
                        { slot: 'panel', value: 'inbox' },
                        'Inbox panel',
                    ),
                    createElement(
                        TabPanel,
                        { slot: 'panel', value: 'sent' },
                        'Sent panel',
                    ),
                ),
            );
        });
        const el = host.querySelector('hmi-tabs') as HmiTabs;
        await el.updateComplete;
        expect(el.value).toBe('sent');
        expect(el.getAttribute('variant')).toBe('underline');
        expect(shown(el)).toEqual(['sent']);
        control(tabs(el)[0] as HmiTab).click();
        expect(seen).toEqual(['inbox']);
        await act(async () => root.unmount());
    });

    it('refuses a tab when onChange calls preventDefault', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    Tabs,
                    { value: 'sent', onChange: (e) => e.preventDefault() },
                    createElement(Tab, { value: 'inbox' }, 'Inbox'),
                    createElement(Tab, { value: 'sent' }, 'Sent'),
                ),
            );
        });
        const el = host.querySelector('hmi-tabs') as HmiTabs;
        await el.updateComplete;
        control(tabs(el)[0] as HmiTab).click();
        await el.updateComplete;
        expect(el.value).toBe('sent');
        expect(selected(el)).toEqual(['false', 'true']);
        await act(async () => root.unmount());
    });
});
