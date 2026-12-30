import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../popover/popover.js';
import './button.js';
import type { HmiButton } from './button.js';
import { Button } from './button.react.js';

async function fixture(
    template: ReturnType<typeof html>,
    container: HTMLElement = document.body,
): Promise<HmiButton> {
    const host = document.createElement('div');
    container.append(host);
    render(template, host);
    const el = host.firstElementChild as HmiButton;
    await el.updateComplete;
    return el;
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve));

/* The host's ARIA reaches the button through a MutationObserver, whose
   callback runs as a microtask, then an update. */
async function settle(el: HmiButton): Promise<void> {
    await Promise.resolve();
    await el.updateComplete;
}

function inner(el: HmiButton): HTMLButtonElement {
    return el.shadowRoot?.querySelector('[part~="base"]') as HTMLButtonElement;
}

/* Colours the theme files would set, so the variants have something to paint. */
const TOKENS =
    '--primary: rgb(160, 60, 30); --on-primary: rgb(255, 255, 255); --error: rgb(180, 30, 30); --on-error: rgb(255, 255, 255); --on-background: rgb(30, 20, 20); --elevation-1: 0 1px 2px rgb(0, 0, 0); --elevation-3: 0 4px 8px rgb(0, 0, 0); --state-disabled-opacity: 0.38';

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

function form(...fields: string[]): HTMLFormElement {
    const el = document.createElement('form');
    for (const name of fields) {
        const input = document.createElement('input');
        input.name = name;
        input.value = name;
        el.append(input);
    }
    document.body.append(el);
    return el;
}

/* The real pointer stays where a test left it: park it away from the next
   test's button. */
afterEach(async () => {
    document.body.replaceChildren();
    const park = document.createElement('div');
    park.style.cssText =
        'position: fixed; right: 0; bottom: 0; width: 40px; height: 40px';
    document.body.append(park);
    await userEvent.hover(park);
    park.remove();
});

describe('hmi-button', () => {
    it('registers', () => {
        expect(customElements.get('hmi-button')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-button>Save</hmi-button>`);
        const { width, height } = inner(el).getBoundingClientRect();
        expect(width).toBeGreaterThan(0);
        expect(height).toBeGreaterThan(0);
    });

    it('reflects variant', async () => {
        const el = await fixture(
            html`<hmi-button variant="danger">Delete</hmi-button>`,
        );
        expect(el.variant).toBe('danger');
        el.variant = 'ghost';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('ghost');
    });

    it('reflects size', async () => {
        const el = await fixture(
            html`<hmi-button size="large">Go</hmi-button>`,
        );
        expect(el.size).toBe('large');
        el.size = 'small';
        await el.updateComplete;
        expect(el.getAttribute('size')).toBe('small');
    });

    it('reflects as-icon', async () => {
        const el = await fixture(html`<hmi-button as-icon>+</hmi-button>`);
        expect(el.asIcon).toBe(true);
        el.asIcon = false;
        await el.updateComplete;
        expect(el.hasAttribute('as-icon')).toBe(false);
    });

    it('reflects name', async () => {
        const el = await fixture(
            html`<hmi-button name="intent">Go</hmi-button>`,
        );
        expect(el.name).toBe('intent');
        el.name = 'action';
        await el.updateComplete;
        expect(el.getAttribute('name')).toBe('action');
    });

    it('boolean attribute presence', async () => {
        const el = await fixture(html`<hmi-button disabled>Save</hmi-button>`);
        expect(el.disabled).toBe(true);
        expect(inner(el).disabled).toBe(true);
        el.removeAttribute('disabled');
        await el.updateComplete;
        expect(el.disabled).toBe(false);
        expect(inner(el).disabled).toBe(false);
    });

    it('defaults to a plain button', async () => {
        const el = await fixture(html`<hmi-button>Save</hmi-button>`);
        expect(el.type).toBe('button');
        expect(el.variant).toBe('primary');
        expect(el.size).toBe('medium');
        expect(inner(el).type).toBe('button');
    });

    it('projects the default slot', async () => {
        const el = await fixture(html`<hmi-button><b>Save</b></hmi-button>`);
        const slot =
            el.shadowRoot?.querySelector<HTMLSlotElement>('slot:not([name])');
        expect(slot?.assignedElements()).toHaveLength(1);
    });

    it('projects left-icon slot', async () => {
        const el = await fixture(
            html`<hmi-button><svg slot="left-icon"></svg>Save</hmi-button>`,
        );
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>(
            'slot[name="left-icon"]',
        );
        expect(slot?.assignedElements()).toHaveLength(1);
    });

    it('projects right-icon slot', async () => {
        const el = await fixture(
            html`<hmi-button>Next<svg slot="right-icon"></svg></hmi-button>`,
        );
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>(
            'slot[name="right-icon"]',
        );
        expect(slot?.assignedElements()).toHaveLength(1);
    });

    it('forwards label to aria-label', async () => {
        const el = await fixture(
            html`<hmi-button as-icon label="Favourite">+</hmi-button>`,
        );
        expect(inner(el).getAttribute('aria-label')).toBe('Favourite');
        el.label = 'Star';
        await el.updateComplete;
        expect(inner(el).getAttribute('aria-label')).toBe('Star');
        el.label = undefined;
        await el.updateComplete;
        expect(inner(el).hasAttribute('aria-label')).toBe(false);
    });

    /* BT1 */
    it("names the button from the host's aria-label, after label", async () => {
        const el = await fixture(
            html`<hmi-button as-icon aria-label="Close">×</hmi-button>`,
        );
        expect(inner(el).getAttribute('aria-label')).toBe('Close');
        el.setAttribute('aria-label', 'Dismiss');
        await settle(el);
        expect(inner(el).getAttribute('aria-label')).toBe('Dismiss');
        el.label = 'Shut';
        await el.updateComplete;
        expect(inner(el).getAttribute('aria-label')).toBe('Shut');
    });

    it("carries the host's ARIA states to the button", async () => {
        const el = await fixture(
            html`<hmi-button
                aria-pressed="true"
                aria-expanded="false"
                aria-haspopup="menu"
                aria-current="page"
                aria-disabled="true"
                aria-description="Makes the text bold"
                >Bold</hmi-button
            >`,
        );
        const button = inner(el);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(button.getAttribute('aria-current')).toBe('page');
        // Still focusable and clickable: only announced as unavailable.
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.disabled).toBe(false);
        expect(button.getAttribute('aria-description')).toBe(
            'Makes the text bold',
        );
        el.setAttribute('aria-pressed', 'false');
        el.removeAttribute('aria-current');
        await settle(el);
        expect(button.getAttribute('aria-pressed')).toBe('false');
        expect(button.hasAttribute('aria-current')).toBe(false);
    });

    it("resolves the host's ID references for the button", async () => {
        const hint = document.createElement('span');
        hint.id = 'hint';
        hint.textContent = 'Deletes for good';
        const panel = document.createElement('div');
        panel.id = 'panel';
        document.body.append(hint, panel);
        const el = await fixture(
            html`<hmi-button aria-describedby="hint" aria-controls="panel"
                >Delete</hmi-button
            >`,
        );
        await el.updateComplete;
        expect(inner(el).ariaDescribedByElements).toEqual([hint]);
        expect(inner(el).ariaControlsElements).toEqual([panel]);
        el.removeAttribute('aria-describedby');
        await settle(el);
        expect(inner(el).ariaDescribedByElements).toBeNull();
    });

    it('is announced expanded as an open popover trigger', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-popover
                ><hmi-button slot="trigger" aria-haspopup="dialog"
                    >Open</hmi-button
                >
                <p>Panel</p></hmi-popover
            >`,
            host,
        );
        const el = host.querySelector('hmi-button') as HmiButton;
        const popover = host.querySelector('hmi-popover') as HTMLElement & {
            open: boolean;
            updateComplete: Promise<unknown>;
        };
        await popover.updateComplete;
        await settle(el);
        expect(inner(el).getAttribute('aria-expanded')).toBe('false');
        expect(inner(el).getAttribute('aria-haspopup')).toBe('dialog');
        popover.open = true;
        await popover.updateComplete;
        await settle(el);
        expect(inner(el).getAttribute('aria-expanded')).toBe('true');
    });

    /* BT2 */
    it('shows the outline focus ring on every variant, keeping its corners', async () => {
        for (const variant of [
            'primary',
            'secondary',
            'ghost',
            'soft',
            'danger',
            'link',
        ] as const) {
            const el = await fixture(
                html`<hmi-button
                    variant=${variant}
                    style="--corner-tl: 12px; --corner-tr: 4px; --corner-br: 4px; --corner-bl: 4px; --corner-extra-small: 2px; --focus-ring: rgb(0, 0, 255)"
                    >Go</hmi-button
                >`,
            );
            const button = inner(el);
            button.focus();
            expect(button.matches(':focus-visible')).toBe(true);
            const style = getComputedStyle(button);
            expect(style.outlineStyle, variant).toBe('solid');
            expect(style.borderStartStartRadius, variant).toBe('12px');
            el.parentElement?.remove();
        }
    });

    /* BT3 */
    it("takes the panel's text colours for ghost and link", async () => {
        const host = document.createElement('div');
        host.style.cssText =
            '--on-panel: rgb(250, 240, 230); --on-panel-link: rgb(255, 180, 160)';
        document.body.append(host);
        const ghost = await fixture(
            html`<hmi-button variant="ghost">Ghost</hmi-button>`,
            host,
        );
        const link = await fixture(
            html`<hmi-button variant="link">Link</hmi-button>`,
            host,
        );
        expect(getComputedStyle(inner(ghost)).color).toBe('rgb(250, 240, 230)');
        expect(getComputedStyle(inner(link)).color).toBe('rgb(255, 180, 160)');
    });

    /* BT4 */
    it('submits its name and value with the form, for that submission only', async () => {
        const f = form('a');
        const data: string[] = [];
        f.addEventListener('submit', (event) => {
            event.preventDefault();
            data.push(new URLSearchParams(new FormData(f) as never).toString());
        });
        const el = await fixture(
            html`<hmi-button type="submit" name="intent" value="publish"
                >Publish</hmi-button
            >`,
            f,
        );
        expect(el.form).toBe(f);
        inner(el).click();
        await tick();
        expect(data).toEqual(['a=a&intent=publish']);
        expect([...new FormData(f).keys()]).toEqual(['a']);
    });

    /* BT5 */
    it('acts on el.click() as on a click', async () => {
        const f = form();
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const el = await fixture(
            html`<hmi-button type="submit">Send</hmi-button>`,
            f,
        );
        el.click();
        await tick();
        expect(submit).toHaveBeenCalledOnce();
    });

    it('submits on Enter in a field, as the default button', async () => {
        for (const fields of [['a', 'b'], ['a']]) {
            const f = form(...fields);
            const submit = vi.fn((event: Event) => event.preventDefault());
            f.addEventListener('submit', submit);
            await fixture(html`<hmi-button type="submit">Send</hmi-button>`, f);
            await tick();
            (f.querySelector('input') as HTMLInputElement).focus();
            await userEvent.keyboard('{Enter}');
            await tick();
            expect(submit, `${fields.length} fields`).toHaveBeenCalledOnce();
            f.remove();
        }
    });

    it('leaves Enter to a native submit button before it', async () => {
        const f = form('a', 'b');
        const native = document.createElement('button');
        native.type = 'submit';
        f.append(native);
        const submitters: (HTMLElement | null)[] = [];
        f.addEventListener('submit', (event) => {
            event.preventDefault();
            submitters.push(event.submitter);
        });
        await fixture(html`<hmi-button type="submit">Send</hmi-button>`, f);
        await tick();
        (f.querySelector('input') as HTMLInputElement).focus();
        await userEvent.keyboard('{Enter}');
        await tick();
        expect(submitters).toEqual([native]);
    });

    it('type="submit" submits the host form', async () => {
        const f = form();
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const el = await fixture(
            html`<hmi-button type="submit">Send</hmi-button>`,
            f,
        );
        inner(el).click();
        await tick();
        expect(submit).toHaveBeenCalledOnce();
    });

    /* BT6 */
    it('submits during the click, as a native button does', async () => {
        const f = form();
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const el = await fixture(
            html`<hmi-button type="submit">Send</hmi-button>`,
            f,
        );
        inner(el).click();
        expect(submit).toHaveBeenCalledOnce();
    });

    it('preventDefault in a click handler cancels submit and reset', async () => {
        const f = form();
        const input = document.createElement('input');
        input.defaultValue = 'a';
        f.append(input);
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const send = await fixture(
            html`<hmi-button type="submit">Send</hmi-button>`,
            f,
        );
        const reset = await fixture(
            html`<hmi-button type="reset">Reset</hmi-button>`,
            f,
        );
        send.addEventListener('click', (event) => event.preventDefault());
        document.addEventListener(
            'click',
            (event) =>
                event.composedPath().includes(reset) && event.preventDefault(),
        );
        input.value = 'b';
        inner(send).click();
        inner(reset).click();
        await tick();
        expect(submit).not.toHaveBeenCalled();
        expect(input.value).toBe('b');
    });

    it('still submits a click whose propagation a handler stopped', async () => {
        const f = form();
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const el = await fixture(
            html`<hmi-button type="submit">Send</hmi-button>`,
            f,
        );
        el.addEventListener('click', (event) => event.stopPropagation());
        inner(el).click();
        await tick();
        expect(submit).toHaveBeenCalledOnce();
    });

    it('type="reset" resets the host form', async () => {
        const f = form();
        const input = document.createElement('input');
        input.defaultValue = 'a';
        f.append(input);
        const el = await fixture(
            html`<hmi-button type="reset">Reset</hmi-button>`,
            f,
        );
        input.value = 'b';
        inner(el).click();
        await tick();
        expect(input.value).toBe('a');
    });

    it('type="button" does not submit', async () => {
        const f = form();
        const submit = vi.fn((event: Event) => event.preventDefault());
        f.addEventListener('submit', submit);
        const el = await fixture(html`<hmi-button>Plain</hmi-button>`, f);
        inner(el).click();
        await tick();
        expect(submit).not.toHaveBeenCalled();
    });

    it('a disabled fieldset disables it without clearing disabled', async () => {
        const fieldset = document.createElement('fieldset');
        document.body.append(fieldset);
        const el = await fixture(html`<hmi-button>Save</hmi-button>`, fieldset);
        fieldset.disabled = true;
        await el.updateComplete;
        expect(inner(el).disabled).toBe(true);
        expect(el.disabled).toBe(false);
        fieldset.disabled = false;
        await el.updateComplete;
        expect(inner(el).disabled).toBe(false);

        el.disabled = true;
        fieldset.disabled = true;
        fieldset.disabled = false;
        await el.updateComplete;
        expect(el.disabled).toBe(true);
        expect(inner(el).disabled).toBe(true);
    });

    /* BT7 */
    it('fills its host', async () => {
        const el = await fixture(
            html`<hmi-button style="width: 300px">OK</hmi-button>`,
        );
        expect(inner(el).getBoundingClientRect().width).toBe(300);
    });

    /* BT8 */
    it('wraps a label too long for its container', async () => {
        const box = document.createElement('div');
        box.style.width = '160px';
        document.body.append(box);
        const el = await fixture(
            html`<hmi-button>Save all the changes to this document now</hmi-button>`,
            box,
        );
        const button = inner(el);
        const lines = document.createRange();
        lines.selectNodeContents(el);
        const { bottom } = button.getBoundingClientRect();
        const rects = [...lines.getClientRects()];
        expect(button.getBoundingClientRect().width).toBeLessThanOrEqual(160);
        expect(rects.length).toBeGreaterThan(1);
        for (const rect of rects)
            expect(rect.bottom).toBeLessThanOrEqual(bottom);
    });

    /* BT9 */
    it('draws a link button without a size box, underlined in its colour', async () => {
        for (const size of ['small', 'medium', 'large'] as const) {
            const el = await fixture(
                html`<hmi-button variant="link" size=${size}>Link</hmi-button>`,
            );
            const style = getComputedStyle(inner(el));
            expect(style.paddingInlineStart, size).toBe('0px');
            expect(style.borderTopWidth, size).toBe('0px');
            expect(inner(el).getBoundingClientRect().height, size).toBeLessThan(
                24,
            );
            expect(style.textDecorationLine).toBe('underline');
            expect(style.textDecorationColor).toBe(style.color);
        }
    });

    /* BT10 */
    it('draws an unknown or removed variant as primary', async () => {
        const host = document.createElement('div');
        host.style.cssText = TOKENS;
        document.body.append(host);
        const primary = await fixture(html`<hmi-button>A</hmi-button>`, host);
        const unknown = await fixture(
            html`<hmi-button variant="tertiary">B</hmi-button>`,
            host,
        );
        const removed = await fixture(
            html`<hmi-button variant="ghost">C</hmi-button>`,
            host,
        );
        removed.removeAttribute('variant');
        await removed.updateComplete;
        const fill = (el: HmiButton) =>
            getComputedStyle(inner(el)).backgroundColor;
        expect(fill(primary)).toBe('rgb(160, 60, 30)');
        expect(fill(unknown)).toBe(fill(primary));
        expect(fill(removed)).toBe(fill(primary));
    });

    it('fills with the secondary container while aria-pressed is "true", but as a link', async () => {
        const host = document.createElement('div');
        host.style.cssText = `${TOKENS}; --secondary-container: rgb(240, 210, 220); --on-secondary-container: rgb(50, 20, 30)`;
        document.body.append(host);
        const ghost = await fixture(
            html`<hmi-button variant="ghost" aria-pressed="false">B</hmi-button>`,
            host,
        );
        const link = await fixture(
            html`<hmi-button variant="link" aria-pressed="true">L</hmi-button>`,
            host,
        );
        const fill = (el: HmiButton) =>
            getComputedStyle(inner(el)).backgroundColor;
        expect(fill(ghost)).toBe('rgba(0, 0, 0, 0)');
        ghost.setAttribute('aria-pressed', 'true');
        await settle(ghost);
        expect(fill(ghost)).toBe('rgb(240, 210, 220)');
        expect(getComputedStyle(inner(ghost)).color).toBe('rgb(50, 20, 30)');
        expect(fill(link)).toBe('rgba(0, 0, 0, 0)');
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            expect(getComputedStyle(inner(ghost)).forcedColorAdjust).toBe(
                'none',
            );
        });
    });

    /* BT11, BT13 */
    it('hovers as a state layer of its own text colour, and not when disabled', async () => {
        const host = document.createElement('div');
        host.style.cssText = `${TOKENS}; --duration-short-3: 0s; --duration-short-1: 0s`;
        document.body.append(host);
        const el = await fixture(html`<hmi-button>Go</hmi-button>`, host);
        const off = await fixture(
            html`<hmi-button disabled>Off</hmi-button>`,
            host,
        );
        const probe = document.createElement('span');
        probe.style.color =
            'color-mix(in oklab, rgb(160, 60, 30), rgb(255, 255, 255) 8%)';
        host.append(probe);
        const rest = getComputedStyle(inner(off)).boxShadow;

        await userEvent.hover(inner(el));
        expect(getComputedStyle(inner(el)).backgroundColor).toBe(
            getComputedStyle(probe).color,
        );
        await userEvent.hover(inner(off), { force: true });
        expect(getComputedStyle(inner(off)).backgroundColor).toBe(
            'rgb(160, 60, 30)',
        );
        expect(getComputedStyle(inner(off)).boxShadow).toBe(rest);
    });

    /* BT12 */
    it('stops its transitions and press nudge under reduced motion', async () => {
        const el = await fixture(html`<hmi-button>Go</hmi-button>`);
        await withMedia(
            [{ name: 'prefers-reduced-motion', value: 'reduce' }],
            () => {
                expect(getComputedStyle(inner(el)).transitionProperty).toBe(
                    'none',
                );
            },
        );
    });

    it('delegates focus to the inner button', async () => {
        const el = await fixture(html`<hmi-button>Save</hmi-button>`);
        el.focus();
        expect(el.shadowRoot?.activeElement).toBe(inner(el));
    });

    it('exposes roles', async () => {
        const el = await fixture(html`<hmi-button>Save</hmi-button>`);
        expect(inner(el).tagName).toBe('BUTTON');
        expect(inner(el).getAttribute('role')).toBeNull();
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        const onClick = vi.fn();
        await act(async () => {
            createRoot(mount).render(
                createElement(
                    Button,
                    {
                        variant: 'danger',
                        size: 'large',
                        onClick,
                        'aria-label': 'Delete the draft',
                    },
                    'Delete',
                ),
            );
        });
        const el = mount.querySelector('hmi-button') as HmiButton;
        await settle(el);
        expect(el.variant).toBe('danger');
        expect(el.size).toBe('large');
        expect(inner(el).getAttribute('aria-label')).toBe('Delete the draft');
        inner(el).click();
        expect(onClick).toHaveBeenCalledOnce();
    });
});
