// The Playwright provider's types give `cdp()` its `send`.
import type {} from '@vitest/browser-playwright';
import { html, nothing, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import '../button/button.js';
import { activeElementDeep } from '../shared/dom.js';
import './drawer.js';
import type {
    DrawerActionDetail,
    DrawerCloseDetail,
    DrawerSide,
    HmiDrawer,
} from './drawer.js';
import { Drawer } from './drawer.react.js';

const ACTIONS = [
    { label: 'Cancel', value: 'cancel' },
    { label: 'Apply', value: 'apply', variant: 'primary' as const },
];

async function fixture(template: ReturnType<typeof html>) {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-drawer') as HmiDrawer;
    await el.updateComplete;
    // Give the slots' `slotchange` a turn, and the render it causes.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
    return el;
}

const dialog = (el: HmiDrawer) =>
    el.shadowRoot?.querySelector('dialog') as HTMLDialogElement;

const part = (el: HmiDrawer, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement | null;

const listen = <T>(el: HmiDrawer, type: string) => {
    const events: CustomEvent<T>[] = [];
    el.addEventListener(type, (e) => events.push(e as CustomEvent<T>));
    return events;
};

/* Runs `check` with media features emulated, then clears them. */
async function withMedia(
    features: { name: string; value: string }[],
    check: () => void | Promise<void>,
) {
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', { features });
    try {
        await check();
    } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
}

// The spacing tokens the theme's structure defines, for a test that measures.
const SPACES =
    '--space-4: 8px; --space-6: 12px; --space-10: 20px; --space-11: 24px';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

beforeEach(async () => {
    await page.viewport(1000, 800);
});

afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.style.overflow = '';
});

describe('hmi-drawer', () => {
    it('registers', () => {
        expect(customElements.get('hmi-drawer')).toBeDefined();
    });

    it('is closed by default, and opens as a modal dialog from open', async () => {
        const el = await fixture(html`<hmi-drawer></hmi-drawer>`);
        expect(dialog(el).open).toBe(false);
        el.open = true;
        await el.updateComplete;
        expect(dialog(el).open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
        el.open = false;
        await el.updateComplete;
        expect(el.hasAttribute('open')).toBe(false);
        expect(dialog(el).open).toBe(false);
    });

    it('stays out of the layout while closed', async () => {
        const el = await fixture(
            html`<hmi-drawer heading="Filters"></hmi-drawer>`,
        );
        // The panel is a column only while open: a closed dialog is display: none.
        expect(getComputedStyle(dialog(el)).display).toBe('none');
        el.open = true;
        await el.updateComplete;
        expect(getComputedStyle(dialog(el)).display).toBe('flex');
    });

    it('comes from the right by default, and reflects side', async () => {
        const el = await fixture(html`<hmi-drawer open></hmi-drawer>`);
        expect(el.side).toBe('right');
        expect(el.getAttribute('side')).toBe('right');
    });

    for (const [side, check] of [
        ['right', (b: DOMRect) => [b.right, b.width, b.height, b.top]],
        ['left', (b: DOMRect) => [b.left, b.width, b.height, b.top]],
        ['top', (b: DOMRect) => [b.top, b.height, b.width, b.left]],
        ['bottom', (b: DOMRect) => [b.bottom, b.height, b.width, b.left]],
    ] as [DrawerSide, (b: DOMRect) => number[]][]) {
        it(`pins a ${side} drawer to its edge, at the default size`, async () => {
            const el = await fixture(
                html`<hmi-drawer open side=${side} heading="Filters"></hmi-drawer>`,
            );
            await frame();
            const [edge, along, across, start] = check(
                dialog(el).getBoundingClientRect(),
            ) as [number, number, number, number];
            const horizontal = side === 'left' || side === 'right';
            // 40 base units wide, the full height; or the full width, and only as
            // high as its content.
            if (horizontal) expect(along).toBeCloseTo(320, 1);
            else expect(along).toBeLessThan(150);
            expect(across).toBeCloseTo(horizontal ? 800 : 1000, 1);
            expect(start).toBeCloseTo(0, 1);
            const far = side === 'right' ? 1000 : side === 'bottom' ? 800 : 0;
            expect(edge).toBeCloseTo(far, 1);
        });
    }

    it('fits a top or bottom drawer to its content, scrolling the body past 90% of the screen', async () => {
        const el = await fixture(
            html`<hmi-drawer open side="bottom" heading="Quick actions"
                ><div style="height: 100px"></div
            ></hmi-drawer>`,
        );
        await frame();
        const body = part(el, 'body') as HTMLElement;
        const short = dialog(el).getBoundingClientRect().height;
        expect(short).toBeGreaterThan(100);
        expect(short).toBeLessThan(288);
        expect(body.scrollHeight).toBe(body.clientHeight);
        (el.firstElementChild as HTMLElement).style.height = '2000px';
        await frame();
        expect(dialog(el).getBoundingClientRect().height).toBeCloseTo(720, 1);
        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    });

    for (const [dir, side, edge] of [
        ['ltr', 'start', 'left'],
        ['ltr', 'end', 'right'],
        ['rtl', 'start', 'right'],
        ['rtl', 'end', 'left'],
    ] as const) {
        it(`puts the ${side} drawer on the ${edge} in ${dir} text, its inner corners round`, async () => {
            const el = await fixture(
                html`<hmi-drawer
                    open
                    dir=${dir}
                    side=${side}
                    style="--corner-tl: 10px; --corner-tr: 11px; --corner-br: 12px; --corner-bl: 13px"
                ></hmi-drawer>`,
            );
            await frame();
            const box = dialog(el).getBoundingClientRect();
            if (edge === 'left') expect(box.left).toBeCloseTo(0, 1);
            else expect(box.right).toBeCloseTo(1000, 1);
            expect(box.width).toBeCloseTo(320, 1);
            const style = getComputedStyle(dialog(el));
            // The inner corners: those at the end of the line take tr and br.
            const inner =
                edge === 'left'
                    ? [
                          style.borderTopRightRadius,
                          style.borderBottomRightRadius,
                      ]
                    : [style.borderTopLeftRadius, style.borderBottomLeftRadius];
            const outer =
                edge === 'left'
                    ? [style.borderTopLeftRadius, style.borderBottomLeftRadius]
                    : [
                          style.borderTopRightRadius,
                          style.borderBottomRightRadius,
                      ];
            expect(inner).toEqual(
                side === 'start' ? ['11px', '12px'] : ['10px', '13px'],
            );
            expect(outer).toEqual(['0px', '0px']);
        });
    }

    it('takes size as px from a number, a plain digit string or an attribute, and as a CSS length otherwise', async () => {
        const el = await fixture(html`<hmi-drawer open></hmi-drawer>`);
        el.size = 480;
        await el.updateComplete;
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(480, 1);
        el.size = '400';
        await el.updateComplete;
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(400, 1);
        el.size = '30em';
        await el.updateComplete;
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(480, 1);
        const attr = await fixture(
            html`<hmi-drawer open size="360"></hmi-drawer>`,
        );
        expect(dialog(attr).getBoundingClientRect().width).toBeCloseTo(360, 1);
    });

    it('sizes the height of a top or bottom drawer from size', async () => {
        const el = await fixture(
            html`<hmi-drawer open side="bottom" size="200"></hmi-drawer>`,
        );
        expect(dialog(el).getBoundingClientRect().height).toBeCloseTo(200, 1);
    });

    it('goes back to the default size when size is cleared', async () => {
        const el = await fixture(
            html`<hmi-drawer open size="500"></hmi-drawer>`,
        );
        el.size = undefined;
        await el.updateComplete;
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(320, 1);
        expect(el.style.getPropertyValue('--_size')).toBe('');
    });

    it('never grows past 90% of the screen', async () => {
        const el = await fixture(
            html`<hmi-drawer open size="5000"></hmi-drawer>`,
        );
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(900, 1);
        const bottom = await fixture(
            html`<hmi-drawer open side="bottom" size="5000"></hmi-drawer>`,
        );
        expect(dialog(bottom).getBoundingClientRect().height).toBeCloseTo(
            720,
            1,
        );
    });

    it('rounds only the corners facing the screen', async () => {
        const el = await fixture(
            html`<hmi-drawer
                open
                style="--corner-tl: 10px; --corner-tr: 11px; --corner-br: 12px; --corner-bl: 13px"
            ></hmi-drawer>`,
        );
        const style = getComputedStyle(dialog(el));
        // A right drawer: the top-left and bottom-left corners, from the tokens.
        expect(style.borderTopLeftRadius).toBe('10px');
        expect(style.borderBottomLeftRadius).toBe('13px');
        expect(style.borderTopRightRadius).toBe('0px');
        expect(style.borderBottomRightRadius).toBe('0px');
        el.side = 'bottom';
        await el.updateComplete;
        expect(style.borderTopLeftRadius).toBe('10px');
        expect(style.borderTopRightRadius).toBe('11px');
        expect(style.borderBottomLeftRadius).toBe('0px');
    });

    it('exposes the dialog as base and panel, painted from the drawer surface token', async () => {
        const el = await fixture(
            html`<hmi-drawer
                open
                style="--drawer-bg: rgb(1, 2, 3); --on-surface: rgb(4, 5, 6)"
            ></hmi-drawer>`,
        );
        expect(part(el, 'base')).toBe(dialog(el));
        expect(part(el, 'panel')).toBe(dialog(el));
        const style = getComputedStyle(dialog(el));
        expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
        expect(style.color).toBe('rgb(4, 5, 6)');
    });

    it('paints the scrim from the scrim token', async () => {
        const el = await fixture(
            html`<hmi-drawer open style="--scrim: rgb(7, 8, 9)"></hmi-drawer>`,
        );
        expect(getComputedStyle(dialog(el), '::backdrop').backgroundColor).toBe(
            'rgb(7, 8, 9)',
        );
    });

    it('slides in from its own side and back out to it when it closes', async () => {
        const tokens =
            '--duration-medium-2: 300ms; --duration-medium-3: 300ms; --easing-standard: ease; --easing-emphasized-accelerate: ease-in; --easing-emphasized-decelerate: ease-out';
        for (const [side, from] of [
            ['left', 'translateX(-100%)'],
            ['right', 'translateX(100%)'],
            ['top', 'translateY(-100%)'],
            ['bottom', 'translateY(100%)'],
        ]) {
            const el = await fixture(
                html`<hmi-drawer side=${side} style=${tokens}></hmi-drawer>`,
            );
            expect(
                getComputedStyle(dialog(el)).getPropertyValue('--_from'),
            ).toBe(from);
            el.open = true;
            await el.updateComplete;
            await frame();
            const opening = dialog(el)
                .getAnimations()
                .map((a) => (a as CSSTransition).transitionProperty);
            expect(opening).toContain('transform');
            for (const a of dialog(el).getAnimations()) a.finish();
            el.open = false;
            await el.updateComplete;
            await frame();
            // Still drawn while it slides out, then gone.
            const closing = dialog(el).getAnimations();
            expect(
                closing.map((a) => (a as CSSTransition).transitionProperty),
            ).toContain('transform');
            expect(getComputedStyle(dialog(el)).display).not.toBe('none');
            for (const a of closing) a.finish();
            await frame();
            expect(getComputedStyle(dialog(el)).display).toBe('none');
        }
    });

    it('does not slide or fade under reduced motion', async () => {
        const el = await fixture(
            html`<hmi-drawer
                style="--duration-medium-2: 300ms; --duration-medium-3: 300ms; --easing-standard: ease; --easing-emphasized-accelerate: ease-in; --easing-emphasized-decelerate: ease-out"
            ></hmi-drawer>`,
        );
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            async () => {
                const moving = () =>
                    [
                        ...dialog(el).getAnimations(),
                        ...(el.shadowRoot?.getAnimations() ?? []),
                    ].filter(
                        (a) =>
                            Number(a.effect?.getComputedTiming().duration) > 0,
                    );
                el.open = true;
                await el.updateComplete;
                await frame();
                expect(moving()).toEqual([]);
                el.open = false;
                await el.updateComplete;
                await frame();
                expect(moving()).toEqual([]);
                expect(getComputedStyle(dialog(el)).display).toBe('none');
            },
        );
    });

    for (const [side, edge] of [
        ['right', 'Left'],
        ['left', 'Right'],
        ['top', 'Bottom'],
        ['bottom', 'Top'],
    ] as const) {
        it(`draws the ${side} drawer's edge facing the page, alone, from the panel border token`, async () => {
            const el = await fixture(
                html`<hmi-drawer
                    open
                    side=${side}
                    style="--panel-border: rgb(1, 2, 3)"
                ></hmi-drawer>`,
            );
            const style = getComputedStyle(dialog(el)) as unknown as Record<
                string,
                string
            >;
            for (const each of ['Top', 'Right', 'Bottom', 'Left']) {
                expect(style[`border${each}Width`]).toBe(
                    each === edge ? '1px' : '0px',
                );
            }
            expect(style[`border${edge}Color`]).toBe('rgb(1, 2, 3)');
            expect(style[`border${edge}Style`]).toBe('solid');
        });
    }

    it('keeps its edge in forced colours', async () => {
        const el = await fixture(
            html`<hmi-drawer open style="--panel-border: rgb(1, 2, 3)"></hmi-drawer>`,
        );
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            const style = getComputedStyle(dialog(el));
            expect(style.borderLeftStyle).toBe('solid');
            expect(style.borderLeftWidth).toBe('1px');
        });
    });

    it('scrolls only the body: the header and the footer stay in view', async () => {
        const long = Array.from(
            { length: 60 },
            (_, i) => html`<p>Paragraph ${i}</p>`,
        );
        const el = await fixture(
            html`<hmi-drawer open heading="Filters" .actions=${ACTIONS}
                >${long}</hmi-drawer
            >`,
        );
        await frame();
        const box = dialog(el).getBoundingClientRect();
        const body = part(el, 'body') as HTMLElement;
        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
        body.scrollTop = body.scrollHeight;
        const footer = (
            part(el, 'footer') as HTMLElement
        ).getBoundingClientRect();
        for (const name of ['header', 'footer']) {
            const r = (part(el, name) as HTMLElement).getBoundingClientRect();
            expect(r.top).toBeGreaterThanOrEqual(box.top);
            expect(r.bottom).toBeLessThanOrEqual(box.bottom);
        }
        // Nothing of the body is drawn under the footer.
        expect(body.getBoundingClientRect().bottom).toBeLessThanOrEqual(
            footer.top,
        );
        expect(dialog(el).scrollTop).toBe(0);
        expect(getComputedStyle(body).overflowY).toBe('auto');
        await expect.poll(() => body.getAttribute('tabindex')).toBe('0');
    });

    it('scrolls the body, not the panel, to focused content placed absolutely', async () => {
        const long = Array.from(
            { length: 60 },
            (_, i) => html`<p>Paragraph ${i}</p>`,
        );
        const el = await fixture(
            html`<hmi-drawer open heading="Filters" .actions=${ACTIONS}
                >${long}<button style="position: absolute">Last</button></hmi-drawer
            >`,
        );
        await frame();
        el.querySelector('button')?.focus();
        const body = part(el, 'body') as HTMLElement;
        expect(dialog(el).scrollHeight).toBe(dialog(el).clientHeight);
        expect(dialog(el).scrollTop).toBe(0);
        expect(body.scrollTop).toBeGreaterThan(0);
    });

    it('shows heading and description as the defaults of their slots', async () => {
        const el = await fixture(
            html`<hmi-drawer
                open
                heading="Filters"
                description="Tune the result set."
            ></hmi-drawer>`,
        );
        expect(part(el, 'title')?.textContent?.trim()).toBe('Filters');
        expect(part(el, 'title')?.tagName).toBe('H2');
        expect(part(el, 'description')?.textContent?.trim()).toBe(
            'Tune the result set.',
        );
        expect(dialog(el).ariaLabelledByElements).toEqual([part(el, 'title')]);
        expect(dialog(el).ariaDescribedByElements).toEqual([
            part(el, 'description'),
        ]);
    });

    it('takes a slotted title and description in place of the strings', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Plain">
                <span slot="title">Rich title</span>
                <span slot="description">Rich description</span>
            </hmi-drawer>`,
        );
        expect(part(el, 'title')?.textContent).not.toContain('Plain');
        expect(part(el, 'description')?.hidden).toBe(false);
    });

    it('hides the title, the description and the footer when there is nothing for them', async () => {
        const el = await fixture(html`<hmi-drawer open>body</hmi-drawer>`);
        expect(part(el, 'title')?.hidden).toBe(true);
        expect(part(el, 'description')?.hidden).toBe(true);
        expect(part(el, 'footer')?.hidden).toBe(true);
        expect(dialog(el).ariaLabelledByElements).toBeNull();
    });

    it('names a drawer with no title from label', async () => {
        const el = await fixture(
            html`<hmi-drawer open label="Navigation"></hmi-drawer>`,
        );
        expect(dialog(el).getAttribute('aria-label')).toBe('Navigation');
    });

    it('puts the default slot in a growing body between the description and the footer', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters" .actions=${ACTIONS}>
                <p id="body">Body</p>
            </hmi-drawer>`,
        );
        const body = part(el, 'body') as HTMLElement;
        expect(body.querySelector('slot:not([name])')).not.toBeNull();
        expect(getComputedStyle(body).flexGrow).toBe('1');
        const order = Array.from(dialog(el).children)
            .map((c) => c.getAttribute('part'))
            .filter(Boolean);
        expect(order).toEqual(['header', 'body', 'footer']);
    });

    it('renders the actions array as buttons, and fires hmi-action with the value, staying open', async () => {
        const el = await fixture(
            html`<hmi-drawer open .actions=${ACTIONS}></hmi-drawer>`,
        );
        const buttons = Array.from(
            el.shadowRoot?.querySelectorAll('hmi-button[part="action"]') ?? [],
        );
        expect(buttons.map((b) => b.getAttribute('variant'))).toEqual([
            'secondary',
            'primary',
        ]);
        const events = listen<DrawerActionDetail>(el, 'hmi-action');
        (buttons[1] as HTMLElement).click();
        expect(events.map((e) => e.detail)).toEqual([{ value: 'apply' }]);
        expect(el.open).toBe(true);
    });

    it('draws a rule above the footer, as wide as the content', async () => {
        const el = await fixture(
            html`<hmi-drawer
                open
                heading="Filters"
                .actions=${ACTIONS}
                style="--outline-variant: rgb(1, 2, 3); ${SPACES}"
            ></hmi-drawer>`,
        );
        const rule = getComputedStyle(
            part(el, 'footer') as Element,
            '::before',
        );
        expect(rule.borderTopStyle).toBe('solid');
        expect(rule.borderTopColor).toBe('rgb(1, 2, 3)');
        const footer = (
            part(el, 'footer') as HTMLElement
        ).getBoundingClientRect();
        const title = (
            part(el, 'title') as HTMLElement
        ).getBoundingClientRect();
        expect(parseFloat(rule.width)).toBeCloseTo(footer.width - 2 * 20, 0);
        expect(title.left - footer.left).toBeCloseTo(20, 0);
    });

    describe('the footer row', () => {
        const LABELS = [
            'Delete the account',
            'Cancel',
            'Export it as a PDF file',
            'Save all the changes',
        ];
        const footer = (count: number, body: unknown = nothing) =>
            fixture(
                html`<hmi-drawer open heading="Edit" style=${SPACES}>
                    ${body}
                    ${LABELS.slice(0, count).map(
                        (label) =>
                            html`<hmi-button slot="actions">${label}</hmi-button>`,
                    )}
                </hmi-drawer>`,
            );
        const buttons = (el: HmiDrawer) =>
            Array.from(el.querySelectorAll('hmi-button')).map((b) =>
                b.getBoundingClientRect(),
            );
        const rows = (el: HmiDrawer) =>
            new Set(buttons(el).map((b) => Math.round(b.top))).size;
        // How many lines a button's label takes.
        const lines = (button: Element) => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return new Set(
                Array.from(range.getClientRects()).map((r) =>
                    Math.round(r.top),
                ),
            ).size;
        };

        it('keeps one row on a phone, wrapping labels inside the buttons', async () => {
            await page.viewport(390, 800);
            const el = await footer(3);
            await frame();
            expect(rows(el)).toBe(1);
            const labels = Array.from(el.querySelectorAll('hmi-button'), lines);
            expect(Math.max(...labels)).toBeGreaterThan(1);
            const panel = dialog(el).getBoundingClientRect();
            expect(panel.width).toBeCloseTo(320, 1);
            expect(buttons(el).at(-1)?.right).toBeLessThanOrEqual(panel.right);
        });

        it('keeps every label on one line wider than a phone, growing the drawer to fit', async () => {
            const el = await footer(3);
            await frame();
            expect(rows(el)).toBe(1);
            for (const b of el.querySelectorAll('hmi-button')) {
                expect(lines(b)).toBe(1);
            }
            const panel = dialog(el).getBoundingClientRect().width;
            expect(panel).toBeGreaterThan(320);
            expect(panel).toBeLessThanOrEqual(900);
        });

        it('breaks the row only on a phone, once wrapped labels are not enough', async () => {
            const many = () =>
                fixture(
                    html`<hmi-drawer open heading="Edit" style=${SPACES}>
                        ${[...LABELS, ...LABELS].map(
                            (label) =>
                                html`<hmi-button slot="actions">${label}</hmi-button>`,
                        )}
                    </hmi-drawer>`,
                );
            await page.viewport(390, 800);
            const phone = await many();
            await frame();
            expect(rows(phone)).toBeGreaterThan(1);
            phone.parentElement?.remove();
            await page.viewport(1000, 800);
            const wide = await many();
            await frame();
            expect(rows(wide)).toBe(1);
            expect(
                dialog(wide).getBoundingClientRect().width,
            ).toBeLessThanOrEqual(900);
        });

        it('is not widened by the body, only by the footer', async () => {
            const el = await footer(
                2,
                html`<p>https://example.com/a/very/long/address/that/has/nowhere/to/break/at/all</p>`,
            );
            await frame();
            expect(dialog(el).getBoundingClientRect().width).toBe(320);
        });
    });

    it('closes on Escape after a cancelable hmi-close', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters"></hmi-drawer>`,
        );
        const events = listen<DrawerCloseDetail>(el, 'hmi-close');
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'escape' }]);
        expect(events[0]?.cancelable).toBe(true);
        expect(el.open).toBe(false);
        expect(dialog(el).open).toBe(false);
    });

    it('stays open when hmi-close is cancelled', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters"></hmi-drawer>`,
        );
        el.addEventListener('hmi-close', (e) => e.preventDefault());
        await userEvent.keyboard('{Escape}');
        await el.updateComplete;
        expect(el.open).toBe(true);
        expect(dialog(el).matches(':modal')).toBe(true);
    });

    it('closes from its close button, named by close-label, which hide-close drops', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters" close-label="Close filters"></hmi-drawer>`,
        );
        const events = listen<DrawerCloseDetail>(el, 'hmi-close');
        const close = part(el, 'close') as HTMLButtonElement;
        expect(close.getAttribute('aria-label')).toBe('Close filters');
        close.click();
        await el.updateComplete;
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'button' }]);
        expect(el.open).toBe(false);
        el.hideClose = true;
        await el.updateComplete;
        expect(part(el, 'close')).toBeNull();
    });

    it('asks to close on a press outside the panel, through the scrim', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters"></hmi-drawer>`,
        );
        const events = listen<DrawerCloseDetail>(el, 'hmi-close');
        // A right drawer is 320 wide: x = 100 is on the scrim.
        dialog(el).dispatchEvent(
            new MouseEvent('mousedown', {
                bubbles: true,
                composed: true,
                clientX: 100,
                clientY: 100,
            }),
        );
        expect(events.map((e) => e.detail)).toEqual([{ reason: 'backdrop' }]);
    });

    it('does not ask to close on a press inside the panel', async () => {
        const el = await fixture(
            html`<hmi-drawer open heading="Filters"></hmi-drawer>`,
        );
        const events = listen<DrawerCloseDetail>(el, 'hmi-close');
        dialog(el).dispatchEvent(
            new MouseEvent('mousedown', {
                bubbles: true,
                composed: true,
                clientX: 900,
                clientY: 100,
            }),
        );
        expect(events).toHaveLength(0);
    });

    it('stops the page scrolling while open, and gives focus back on close', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button id="trigger">Open</button>
                <hmi-drawer heading="Filters"></hmi-drawer>`,
            host,
        );
        const el = host.querySelector('hmi-drawer') as HmiDrawer;
        await el.updateComplete;
        const trigger = host.querySelector('#trigger') as HTMLButtonElement;
        trigger.focus();
        el.open = true;
        await el.updateComplete;
        expect(document.documentElement.style.overflow).toBe('hidden');
        el.open = false;
        await el.updateComplete;
        expect(document.documentElement.style.overflow).toBe('');
        expect(activeElementDeep(document)).toBe(trigger);
    });
});

describe('Drawer (React wrapper)', () => {
    it('mounts through the React wrapper, with its properties and events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const closes: DrawerCloseDetail[] = [];
        const actions: string[] = [];
        await act(async () => {
            root.render(
                createElement(
                    Drawer,
                    {
                        open: true,
                        side: 'left',
                        size: 400,
                        heading: 'Workspace',
                        actions: ACTIONS,
                        onClose: (e) => closes.push(e.detail),
                        onAction: (e) => actions.push(e.detail.value),
                    },
                    createElement('p', null, 'Body'),
                ),
            );
        });
        const el = host.querySelector('hmi-drawer') as HmiDrawer;
        await el.updateComplete;
        expect(el.side).toBe('left');
        expect(el.size).toBe(400);
        expect(dialog(el).getBoundingClientRect().width).toBeCloseTo(400, 1);
        await userEvent.keyboard('{Escape}');
        expect(closes).toEqual([{ reason: 'escape' }]);
        (
            el.shadowRoot?.querySelectorAll('hmi-button')[0] as HTMLElement
        ).click();
        expect(actions).toEqual(['cancel']);
        await act(async () => root.unmount());
    });
});
