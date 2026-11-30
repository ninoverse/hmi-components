import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../card/card.js';
import '../heading/heading.js';
import './text.js';
import type { HmiText, TextSize } from './text.js';
import { Text } from './text.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiText> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-text') as HmiText;
    await el.updateComplete;
    return el;
}

const box = (el: Element) => el.getBoundingClientRect();

/* The colour a token paints, read from a probe span in the same place. */
function colourOf(token: string, where: Element): string {
    const probe = document.createElement('span');
    probe.style.color = `var(${token})`;
    where.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
}

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-text', () => {
    it('registers', () => {
        expect(customElements.get('hmi-text')).toBeDefined();
    });

    /* The host is the text: no base part, and no inner element. */
    it('renders', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        const style = getComputedStyle(el);
        expect(box(el).width).toBeGreaterThan(0);
        expect(box(el).height).toBe(21);
        expect(style.display).toBe('block');
        expect(style.fontSize).toBe('14px');
        expect(style.fontWeight).toBe('400');
        expect(style.lineHeight).toBe('21px');
        expect(el.shadowRoot?.querySelectorAll('p, span, div')).toHaveLength(0);
        expect(el.textContent).toBe('Copy');
    });

    /* Unset, so an inline run can tell what it was given (TX3); a block
       still renders medium, regular and default. */
    it('leaves size, weight and tone unset, and writes no attribute for them', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        expect(el.size).toBeUndefined();
        expect(el.weight).toBeUndefined();
        expect(el.tone).toBeUndefined();
        expect(el.align).toBeUndefined();
        expect(el.truncate).toBe(false);
        expect(el.inline).toBe(false);
        for (const name of ['size', 'weight', 'tone', 'align']) {
            expect(el.hasAttribute(name)).toBe(false);
        }
    });

    for (const [prop, value, other] of [
        ['size', 'large', 'small'],
        ['weight', 'bold', 'medium'],
        ['tone', 'muted', 'error'],
        ['align', 'center', 'end'],
    ] as const) {
        it(`reflects ${prop}`, async () => {
            const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
            (el as unknown as Record<string, string>)[prop] = value;
            await el.updateComplete;
            expect(el.getAttribute(prop)).toBe(value);
            el.setAttribute(prop, other);
            await el.updateComplete;
            expect(el[prop]).toBe(other);
        });
    }

    it('boolean attribute presence', async () => {
        const el = await fixture(
            html`<hmi-text truncate inline>Copy</hmi-text>`,
        );
        expect(el.truncate).toBe(true);
        expect(el.inline).toBe(true);
        el.removeAttribute('truncate');
        el.removeAttribute('inline');
        await el.updateComplete;
        expect(el.truncate).toBe(false);
        expect(el.inline).toBe(false);
        el.truncate = true;
        el.inline = true;
        await el.updateComplete;
        expect(el.getAttribute('truncate')).toBe('');
        expect(el.getAttribute('inline')).toBe('');
    });

    it('projects default slot', async () => {
        const el = await fixture(html`<hmi-text><b>Bold</b> copy</hmi-text>`);
        const slot = el.shadowRoot?.querySelector(
            'slot:not([name])',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toEqual([el.querySelector('b')]);
    });

    it('exposes roles', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        expect(el.hasAttribute('role')).toBe(false);
        expect(
            el.getAttributeNames().filter((n) => n.startsWith('aria-')),
        ).toEqual([]);
    });

    it('maps the size scale to base units', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        const sizes: Record<TextSize, string> = {
            xsmall: '11px',
            small: '12px',
            medium: '14px',
            large: '16px',
            xlarge: '20px',
        };
        for (const [size, px] of Object.entries(sizes)) {
            el.size = size as TextSize;
            await el.updateComplete;
            expect(getComputedStyle(el).fontSize).toBe(px);
        }
    });

    it('maps the weights', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        for (const [weight, value] of [
            ['medium', '500'],
            ['semibold', '600'],
            ['bold', '700'],
            ['regular', '400'],
        ] as const) {
            el.weight = weight;
            await el.updateComplete;
            expect(getComputedStyle(el).fontWeight).toBe(value);
        }
    });

    it('maps the tones to the text roles', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        el.style.cssText =
            '--on-surface: rgb(1, 1, 1); --on-surface-variant: rgb(2, 2, 2); --primary: rgb(3, 3, 3); --error: rgb(4, 4, 4)';
        (el.parentElement as HTMLElement).style.color = 'rgb(5, 5, 5)';
        expect(getComputedStyle(el).color).toBe('rgb(1, 1, 1)');
        for (const [tone, color] of [
            ['muted', 'rgb(2, 2, 2)'],
            ['primary', 'rgb(3, 3, 3)'],
            ['error', 'rgb(4, 4, 4)'],
            ['inherit', 'rgb(5, 5, 5)'],
            ['default', 'rgb(1, 1, 1)'],
        ] as const) {
            el.tone = tone;
            await el.updateComplete;
            expect(getComputedStyle(el).color).toBe(color);
        }
    });

    /* TX1: on the ink card's dark surface, --primary and --error are dark
       too; the card sets a light link and error colour for its own text. */
    it('takes the panel’s link and error colours in an ink card', async () => {
        const el = await fixture(
            html`<hmi-card variant="ink"
                ><hmi-text tone="primary">Primary</hmi-text
                ><hmi-text tone="error">Error</hmi-text></hmi-card
            >`,
        );
        const card = el.parentElement as HTMLElement;
        await (card as HTMLElement & { updateComplete: Promise<unknown> })
            .updateComplete;
        card.style.cssText =
            '--primary: rgb(3, 3, 3); --error: rgb(4, 4, 4); --inverse-primary: rgb(200, 220, 255); --inverse-on-surface: rgb(250, 250, 250); --inverse-surface: rgb(20, 20, 20)';
        const [primary, error] = [...card.querySelectorAll('hmi-text')];
        expect(getComputedStyle(primary as Element).color).toBe(
            colourOf('--on-panel-link', card),
        );
        expect(getComputedStyle(error as Element).color).toBe(
            colourOf('--on-panel-error', card),
        );
        expect(colourOf('--on-panel-link', card)).not.toBe('rgb(0, 0, 0)');
        expect(getComputedStyle(primary as Element).color).not.toBe(
            'rgb(3, 3, 3)',
        );
        expect(getComputedStyle(error as Element).color).not.toBe(
            'rgb(4, 4, 4)',
        );
    });

    it('falls back to the defaults for an unknown size, weight or tone', async () => {
        const el = await fixture(
            html`<hmi-text size="huge" weight="heavy" tone="brand">Copy</hmi-text>`,
        );
        el.style.setProperty('--on-surface', 'rgb(1, 1, 1)');
        const style = getComputedStyle(el);
        expect(style.fontSize).toBe('14px');
        expect(style.fontWeight).toBe('400');
        expect(style.color).toBe('rgb(1, 1, 1)');
    });

    it('aligns the text', async () => {
        const el = await fixture(html`<hmi-text>Copy</hmi-text>`);
        for (const align of ['start', 'center', 'end'] as const) {
            el.align = align;
            await el.updateComplete;
            expect(getComputedStyle(el).textAlign).toBe(align);
        }
    });

    /* TX2: a word too long for its box breaks rather than overflowing. */
    it('breaks a word too long for its box', async () => {
        const el = await fixture(
            html`<hmi-text style="width: 200px"
                >See https://example.com/a/very/long/path/that/never/breaks/on/its/own</hmi-text
            >`,
        );
        expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
        expect(box(el).height).toBeGreaterThan(21 * 2);
    });

    it('truncates to one clipped line with an ellipsis', async () => {
        const el = await fixture(
            html`<hmi-text truncate style="width: 100px"
                >A line far too long to fit in a hundred pixels</hmi-text
            >`,
        );
        expect(box(el).height).toBe(21);
        expect(box(el).width).toBe(100);
        expect(el.scrollWidth).toBeGreaterThan(el.clientWidth);
        expect(getComputedStyle(el).textOverflow).toBe('ellipsis');
    });

    it('truncates in a flex row beside another item', async () => {
        const el = await fixture(
            html`<div style="display: flex; width: 200px">
                <hmi-text truncate>A line far too long to fit beside the button</hmi-text
                ><button style="flex: none; width: 60px">Open</button>
            </div>`,
        );
        expect(box(el).width).toBeLessThanOrEqual(140);
        expect(box(el).height).toBe(21);
    });

    it('sits inside a sentence when inline', async () => {
        const host = document.createElement('p');
        host.innerHTML = 'Before <hmi-text inline>middle</hmi-text> after';
        document.body.append(host);
        const el = host.querySelector('hmi-text') as HmiText;
        await el.updateComplete;
        expect(getComputedStyle(el).display).toBe('inline');
        expect(host.getClientRects()).toHaveLength(1);
        expect(box(host).height).toBeLessThan(40);
    });

    /* TX3: an inline run takes its sentence's type and changes only what it
       sets. */
    it('takes the sentence’s type when inline, but for what it sets', async () => {
        const p = document.createElement('p');
        p.style.cssText = 'font: 700 18px / 1.8 monospace; color: rgb(5, 5, 5)';
        p.innerHTML =
            'Before <hmi-text inline id="plain">plain</hmi-text> <hmi-text inline id="set" size="small" weight="regular" tone="muted">set</hmi-text> after';
        document.body.append(p);
        const plain = p.querySelector('#plain') as HmiText;
        const set = p.querySelector('#set') as HmiText;
        await Promise.all([plain.updateComplete, set.updateComplete]);
        set.style.setProperty('--on-surface-variant', 'rgb(2, 2, 2)');
        const a = getComputedStyle(plain);
        expect(a.fontSize).toBe('18px');
        expect(a.fontWeight).toBe('700');
        expect(a.lineHeight).toBe(getComputedStyle(p).lineHeight);
        expect(a.fontFamily).toBe(getComputedStyle(p).fontFamily);
        expect(a.color).toBe('rgb(5, 5, 5)');
        const b = getComputedStyle(set);
        expect(b.fontSize).toBe('12px');
        expect(b.fontWeight).toBe('400');
        expect(b.color).toBe('rgb(2, 2, 2)');
        expect(b.fontFamily).toBe(getComputedStyle(p).fontFamily);
    });

    it('keeps a heading’s type when inline inside it', async () => {
        const el = await fixture(
            html`<hmi-heading level="3"
                >Line 3 <hmi-text inline tone="muted">(paused)</hmi-text></hmi-heading
            >`,
        );
        const heading = el.parentElement as HTMLElement;
        expect(getComputedStyle(el).fontSize).toBe(
            getComputedStyle(heading).fontSize,
        );
        expect(getComputedStyle(el).fontWeight).toBe(
            getComputedStyle(heading).fontWeight,
        );
    });

    /* TX4: an inline run that truncates stays within its line. */
    it('truncates an inline run to its line', async () => {
        const p = document.createElement('p');
        p.style.width = '200px';
        p.innerHTML =
            'File <hmi-text inline truncate>quarterly-report-final-v3-reviewed-by-everyone.pdf</hmi-text> uploaded';
        document.body.append(p);
        const el = p.querySelector('hmi-text') as HmiText;
        await el.updateComplete;
        expect(box(el).width).toBeLessThanOrEqual(200);
        expect(box(el).right).toBeLessThanOrEqual(box(p).right);
        expect(el.scrollWidth).toBeGreaterThan(el.clientWidth);
        expect(p.scrollWidth).toBeLessThanOrEqual(200);
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(
                    Text,
                    {
                        size: 'large',
                        weight: 'bold',
                        tone: 'error',
                        truncate: true,
                        inline: true,
                    },
                    'Copy',
                ),
            );
        });
        const el = mount.querySelector('hmi-text') as HmiText;
        await el.updateComplete;
        expect(el.size).toBe('large');
        expect(el.weight).toBe('bold');
        expect(el.tone).toBe('error');
        expect(el.truncate).toBe(true);
        expect(el.inline).toBe(true);
        expect(el.getAttribute('size')).toBe('large');
    });
});
