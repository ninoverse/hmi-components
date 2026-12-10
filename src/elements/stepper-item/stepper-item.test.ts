import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../stepper/stepper.js';
import './stepper-item.js';
import type { HmiStepperItem, StepperItemNavDetail } from './stepper-item.js';
import { StepperItem } from './stepper-item.react.js';

const settle = () =>
    new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    host.style.width = '900px';
    document.body.append(host);
    render(template, host);
    await host.querySelector('hmi-stepper')?.updateComplete;
    await settle();
    const items = Array.from(host.querySelectorAll('hmi-stepper-item'));
    for (const item of items) await item.updateComplete;
    return items;
}

const part = (el: Element, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

const rules = (el: Element) =>
    (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
        Array.from(s.cssRules),
    );

const media = (el: Element, condition: string) =>
    rules(el)
        .filter(
            (r): r is CSSMediaRule =>
                r instanceof CSSMediaRule &&
                r.conditionText.includes(condition),
        )
        .flatMap((r) => Array.from(r.cssRules) as CSSStyleRule[]);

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
            ['list', 'listitem', 'link', 'button'].includes(role)
        )
            out.push(`${role}${node.name?.value ? ` ${node.name.value}` : ''}`);
        for (const id of node.childIds ?? []) walk(byId.get(id));
    };
    walk(nodes[0]);
    return out;
}

const three = html`<hmi-stepper current="address"
    ><hmi-stepper-item value="cart"
        >Cart<span slot="description">3 items</span></hmi-stepper-item
    ><hmi-stepper-item value="address">Address</hmi-stepper-item
    ><hmi-stepper-item value="pay">Payment</hmi-stepper-item></hmi-stepper
>`;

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

describe('hmi-stepper-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-stepper-item')).toBeDefined();
    });

    it('renders', async () => {
        const [item] = (await fixture(three)) as HmiStepperItem[];
        const box = part(
            item as HmiStepperItem,
            'base',
        ).getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        const indicator = part(
            item as HmiStepperItem,
            'indicator',
        ).getBoundingClientRect();
        expect(indicator.width).toBe(32);
        expect(indicator.height).toBe(32);
    });

    it('reads as a list of items, each choosable step a button named by its title and status', async () => {
        await fixture(three);
        expect(await ax()).toEqual([
            'list Progress steps',
            'listitem',
            'button Cart , Completed',
            'listitem',
            'listitem',
        ]);
    });

    it('names its button by the title and status alone, and describes it by the description', async () => {
        const [cart] = (await fixture(three)) as HmiStepperItem[];
        const button = part(cart as HmiStepperItem, 'control');
        expect(button.localName).toBe('button');
        expect(button.textContent?.replace(/\s+/g, ' ').trim()).toBe(
            ', Completed',
        );
        expect(
            button.contains(part(cart as HmiStepperItem, 'description')),
        ).toBe(false);
        expect(button.getAttribute('aria-describedby')).toBe('description');
        expect(part(cart as HmiStepperItem, 'description').id).toBe(
            'description',
        );
    });

    it('hides the description when there is none', async () => {
        const [, address] = (await fixture(three)) as HmiStepperItem[];
        expect(part(address as HmiStepperItem, 'description').hidden).toBe(
            true,
        );
        expect(
            part(address as HmiStepperItem, 'control').hasAttribute(
                'aria-describedby',
            ),
        ).toBe(false);
    });

    it('marks its status as a custom state', async () => {
        const items = await fixture(three);
        expect(
            items.map((i) =>
                ['completed', 'active', 'upcoming'].find((s) =>
                    i.matches(`:state(${s})`),
                ),
            ),
        ).toEqual(['completed', 'active', 'upcoming']);
    });

    it('draws the active step by its fill alone, not a ring like focus', async () => {
        const [, address] = (await fixture(three)) as HmiStepperItem[];
        const indicator = getComputedStyle(
            part(address as HmiStepperItem, 'indicator'),
        );
        expect(indicator.boxShadow).toBe('none');
        expect(indicator.outlineStyle).toBe('none');
    });

    it('focuses with the shared outline ring, which forced colours keep', async () => {
        const [cart] = (await fixture(three)) as HmiStepperItem[];
        expect(
            rules(cart as HmiStepperItem).some(
                (r) =>
                    r instanceof CSSStyleRule &&
                    r.selectorText.includes('focus') &&
                    r.style.boxShadow !== '',
            ),
        ).toBe(false);
        const button = part(cart as HmiStepperItem, 'control');
        button.focus({ focusVisible: true } as FocusOptions);
        expect(getComputedStyle(button).outlineStyle).toBe('solid');
    });

    it('draws its line as a border, and the active step in system colours, under forced colours', async () => {
        const [cart] = (await fixture(three)) as HmiStepperItem[];
        const line = getComputedStyle(
            part(cart as HmiStepperItem, 'connector'),
        );
        expect(line.borderTopStyle).toBe('solid');
        expect(line.borderTopWidth).toBe('1px');
        const forced = media(cart as HmiStepperItem, 'forced-colors');
        const active = forced.find(
            (r) =>
                r.selectorText.includes("'active'") ||
                r.selectorText.includes('"active"'),
        );
        expect(active?.style.backgroundColor).toBe('highlight');
        expect(active?.style.color).toBe('highlighttext');
        expect(
            forced.find((r) => r.selectorText.includes('.empty'))?.style
                .borderStyle,
        ).toBe('dashed');
    });

    it('stops its transitions under reduced motion', async () => {
        const [cart] = (await fixture(three)) as HmiStepperItem[];
        const still = media(cart as HmiStepperItem, 'prefers-reduced-motion');
        expect(
            still.some(
                (r) =>
                    r.selectorText.includes('.indicator') &&
                    r.selectorText.includes('.connector') &&
                    r.style.transition.startsWith('none'),
            ),
        ).toBe(true);
    });

    it('reports its value, or its text, as its key', async () => {
        const items = await fixture(
            html`<hmi-stepper
                ><hmi-stepper-item value="a">One</hmi-stepper-item
                ><hmi-stepper-item> Two </hmi-stepper-item></hmi-stepper
            >`,
        );
        expect(items.map((i) => i.key)).toEqual(['a', 'Two']);
    });

    it('fires hmi-nav from a link, bubbling out of the stepper', async () => {
        const [cart] = (await fixture(
            html`<hmi-stepper current="pay"
                ><hmi-stepper-item value="cart" href="#cart">Cart</hmi-stepper-item
                ><hmi-stepper-item value="pay">Pay</hmi-stepper-item></hmi-stepper
            >`,
        )) as HmiStepperItem[];
        let detail: StepperItemNavDetail | undefined;
        document.addEventListener(
            'hmi-nav',
            (e) => {
                detail = (e as CustomEvent<StepperItemNavDetail>).detail;
                e.preventDefault();
            },
            { once: true },
        );
        part(cart as HmiStepperItem, 'control').click();
        expect(detail).toEqual({ value: 'cart', href: '#cart' });
    });

    it('is plain text outside a stepper', async () => {
        const [item] = await fixture(
            html`<hmi-stepper-item href="#a">Alone</hmi-stepper-item>`,
        );
        expect(part(item as HmiStepperItem, 'control').localName).toBe('span');
        expect(part(item as HmiStepperItem, 'connector')).toBeNull();
    });
});

describe('StepperItem (React wrapper)', () => {
    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const navs: StepperItemNavDetail[] = [];
        await act(async () => {
            root.render(
                createElement(
                    'hmi-stepper',
                    { current: 'b' },
                    createElement(
                        StepperItem,
                        {
                            value: 'a',
                            href: '#a',
                            onNav: (e) => {
                                e.preventDefault();
                                navs.push(e.detail);
                            },
                        },
                        'A',
                    ),
                    createElement(StepperItem, { value: 'b' }, 'B'),
                ),
            );
        });
        await settle();
        const item = host.querySelector('hmi-stepper-item') as HmiStepperItem;
        await item.updateComplete;
        expect(item.value).toBe('a');
        expect(item.href).toBe('#a');
        part(item, 'control').click();
        expect(navs).toEqual([{ value: 'a', href: '#a' }]);
        await act(async () => root.unmount());
    });
});
