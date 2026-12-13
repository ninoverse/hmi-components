import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../heading/heading.js';
import '../text/text.js';
import './kbd.js';
import type { HmiKbd } from './kbd.js';
import { Kbd } from './kbd.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiKbd> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-kbd') as HmiKbd;
    await el.updateComplete;
    return el;
}

const base = (el: HmiKbd) =>
    el.shadowRoot?.querySelector('[part~="base"]') as HTMLElement;

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe('hmi-kbd', () => {
    it('registers', () => {
        expect(customElements.get('hmi-kbd')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(html`<hmi-kbd>⌘</hmi-kbd>`);
        const box = base(el).getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
    });

    it('renders a <kbd> as the base node', async () => {
        const el = await fixture(html`<hmi-kbd>⌘</hmi-kbd>`);
        expect(base(el).localName).toBe('kbd');
    });

    it('reflects size', async () => {
        const el = await fixture(html`<hmi-kbd size="small">Ctrl</hmi-kbd>`);
        expect(el.size).toBe('small');
        el.size = 'medium';
        await el.updateComplete;
        expect(el.getAttribute('size')).toBe('medium');
    });

    it('defaults to medium', async () => {
        const el = await fixture(html`<hmi-kbd>Ctrl</hmi-kbd>`);
        expect(el.size).toBe('medium');
    });

    it('projects the default slot', async () => {
        const el = await fixture(html`<hmi-kbd><b>Ctrl</b></hmi-kbd>`);
        const slot = el.shadowRoot?.querySelector<HTMLSlotElement>('slot');
        expect(slot?.assignedElements()).toHaveLength(1);
    });

    it('exposes roles', async () => {
        const el = await fixture(html`<hmi-kbd>⌘</hmi-kbd>`);
        expect(base(el).getAttribute('role')).toBeNull();
        expect(el.shadowRoot?.querySelector('[aria-hidden]')).toBeNull();
    });

    /* A symbol is read as its glyph; the host has no role, so aria-label on
       it is ignored. The label is read in place of the glyph. */
    it('reads a label in place of the slotted glyph', async () => {
        const el = await fixture(html`<hmi-kbd label="Command">⌘</hmi-kbd>`);
        const keys = el.shadowRoot?.querySelector('.keys');
        expect(keys?.getAttribute('aria-hidden')).toBe('true');
        expect(keys?.querySelector('slot')).not.toBeNull();
        const name = el.shadowRoot?.querySelector('.name') as HTMLElement;
        expect(name.textContent).toBe('Command');
        expect(name.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    });

    it('draws the label as the text when the slot is empty', async () => {
        const el = await fixture(html`<hmi-kbd label="Escape"></hmi-kbd>`);
        expect(base(el).hidden).toBe(false);
        expect(
            el.shadowRoot?.querySelector('.keys')?.hasAttribute('aria-hidden'),
        ).toBe(true);
        const text = el.shadowRoot?.querySelector('.text') as HTMLElement;
        expect(text.textContent).toBe('Escape');
        expect(text.getBoundingClientRect().width).toBeGreaterThan(1);
    });

    it('draws nothing without a label or slotted content', async () => {
        const el = await fixture(html`<hmi-kbd> </hmi-kbd>`);
        expect(base(el).hidden).toBe(true);
        expect(base(el).getBoundingClientRect().width).toBe(0);
        el.textContent = 'K';
        await new Promise((r) => setTimeout(r));
        await el.updateComplete;
        expect(base(el).hidden).toBe(false);
    });

    it('draws its edge in --outline', async () => {
        const el = await fixture(
            html`<div style="--outline: rgb(1, 2, 3); --outline-variant: rgb(9, 9, 9)">
                <hmi-kbd>K</hmi-kbd>
            </div>`,
        );
        const style = getComputedStyle(base(el));
        expect(style.borderTopColor).toBe('rgb(1, 2, 3)');
        expect(style.borderBottomColor).toBe('rgb(1, 2, 3)');
        expect(style.boxShadow).toContain('rgb(1, 2, 3)');
    });

    it('takes its font from --kbd-font, else --font-display, after the key symbols', async () => {
        const plain = await fixture(
            html`<div style="--font-display: serif"><hmi-kbd>K</hmi-kbd></div>`,
        );
        expect(getComputedStyle(base(plain)).fontFamily).toBe(
            'hmi-key-symbols, serif',
        );
        document.body.replaceChildren();
        const hooked = await fixture(
            html`<div style="--font-display: serif; --kbd-font: monospace">
                <hmi-kbd>K</hmi-kbd>
            </div>`,
        );
        expect(getComputedStyle(base(hooked)).fontFamily).toBe(
            'hmi-key-symbols, monospace',
        );
    });

    it('keeps its size in body text and follows larger text', async () => {
        const sizes = async (font: string) => {
            const medium = await fixture(
                html`<div style="font-size: ${font}">
                    <hmi-kbd>K</hmi-kbd><hmi-kbd size="small">K</hmi-kbd>
                </div>`,
            );
            const small = medium.nextElementSibling as HmiKbd;
            await small.updateComplete;
            const out = [medium, small].map(
                (k) => getComputedStyle(base(k)).fontSize,
            );
            document.body.replaceChildren();
            return out;
        };
        expect(await sizes('16px')).toEqual(['12px', '10px']);
        expect(await sizes('14px')).toEqual(['12px', '10px']);
        expect(await sizes('40px')).toEqual(['30px', '25px']);
    });

    /* Below body text (14px at an 8px base), the label and the padding shrink
       with the text, so a key never makes a line taller than its line height. */
    it('shrinks with text smaller than body text', async () => {
        const sizes = async (font: string) => {
            const medium = await fixture(
                html`<div style="font-size: ${font}">
                    <hmi-kbd>K</hmi-kbd><hmi-kbd size="small">K</hmi-kbd>
                </div>`,
            );
            const small = medium.nextElementSibling as HmiKbd;
            await small.updateComplete;
            const out = [medium, small].map((k) =>
                Number.parseFloat(getComputedStyle(base(k)).fontSize).toFixed(
                    2,
                ),
            );
            document.body.replaceChildren();
            return out;
        };
        expect(await sizes('12px')).toEqual(['10.29', '8.57']);
        expect(await sizes('11px')).toEqual(['9.43', '7.86']);
    });

    it('keeps the line it sits in at its line height', async () => {
        const tokens =
            '--_base: 8px; --space-1: 2px; --space-2: 4px; --space-3: 6px; --outline: black; --font-display: sans-serif';
        const contexts = [
            '11px/1.5 sans-serif',
            '12px/1.5 sans-serif',
            '14px/1.5 sans-serif',
            '16px/1.5 sans-serif',
            'bold 36px/1.2 sans-serif',
        ];
        for (const font of contexts) {
            for (const size of ['medium', 'small']) {
                const host = document.createElement('div');
                host.style.cssText = `${tokens}; font: ${font}`;
                document.body.append(host);
                render(
                    html`Press <hmi-kbd size=${size}>Ctrl</hmi-kbd> +
                        <hmi-kbd size=${size}>⌘</hmi-kbd> now`,
                    host,
                );
                for (const el of host.querySelectorAll('hmi-kbd')) {
                    await (el as HmiKbd).updateComplete;
                }
                const lineHeight = Number.parseFloat(
                    getComputedStyle(host).lineHeight,
                );
                expect(
                    host.getBoundingClientRect().height,
                    `${size} keys in ${font}`,
                ).toBeCloseTo(lineHeight, 1);
                document.body.replaceChildren();
            }
        }
    });

    it('centres its cap on the capitals around it', async () => {
        /* How far the cap's middle sits below the middle of the capitals of
           the text it is in: the text's baseline from an empty inline-block
           beside the cap, its cap height from a canvas in the text's font. */
        const offset = (el: HmiKbd) => {
            const mark = document.createElement('span');
            mark.style.cssText =
                'display: inline-block; width: 0; height: 0; vertical-align: baseline';
            el.before(mark);
            const baseline = mark.getBoundingClientRect().top;
            const { fontWeight, fontSize, fontFamily } = getComputedStyle(mark);
            mark.remove();
            const canvas = document.createElement('canvas').getContext('2d');
            if (!canvas) throw new Error('no 2d canvas');
            canvas.font = `${fontWeight} ${fontSize} ${fontFamily}`;
            const cap = canvas.measureText('H').actualBoundingBoxAscent;
            const box = base(el).getBoundingClientRect();
            return (box.top + box.bottom) / 2 - (baseline - cap / 2);
        };
        const tokens =
            '--_base: 8px; --space-1: 2px; --space-2: 4px; --space-3: 6px; --font-display: monospace';
        const contexts: [tag: string, style: string][] = [
            ['p', '16px/1.5 serif'],
            ['p', '11px/1.2 sans-serif'],
            ['h1', 'bold 40px/1.1 sans-serif'],
            ['hmi-text', '--font-default: serif'],
            ['hmi-heading', '--font-display: serif; --hmi-base: 10px'],
        ];
        for (const [tag, font] of contexts) {
            const host = document.createElement('div');
            host.style.cssText = tokens;
            document.body.append(host);
            const style = tag.startsWith('hmi-') ? font : `font: ${font}`;
            host.innerHTML = `<${tag} style="${style}">Press
                <hmi-kbd>Ctrl</hmi-kbd> + <hmi-kbd size="small">K</hmi-kbd>
                and <hmi-kbd>⌘</hmi-kbd> Hold</${tag}>`;
            await (host.firstElementChild as HmiKbd).updateComplete;
            for (const el of host.querySelectorAll('hmi-kbd')) {
                await el.updateComplete;
                expect(
                    Math.abs(offset(el)),
                    `${el.textContent} in ${tag}, ${font}`,
                ).toBeLessThanOrEqual(1);
            }
            document.body.replaceChildren();
        }
    });

    it('warns about an unknown size and draws it as medium', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const el = await fixture(
            html`<div style="font-size: 16px"><hmi-kbd size="large">K</hmi-kbd></div>`,
        );
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("'large'"));
        expect(getComputedStyle(base(el)).fontSize).toBe('12px');
        warn.mockClear();
        el.size = 'small';
        await el.updateComplete;
        expect(warn).not.toHaveBeenCalled();
    });

    it('mounts through the React wrapper', async () => {
        const mount = document.createElement('div');
        document.body.append(mount);
        await act(async () => {
            createRoot(mount).render(
                createElement(Kbd, { size: 'small', label: 'Control' }, 'Ctrl'),
            );
        });
        const el = mount.querySelector('hmi-kbd') as HmiKbd;
        await el.updateComplete;
        expect(el.size).toBe('small');
        expect(el.label).toBe('Control');
        expect(el.textContent).toBe('Ctrl');
    });
});
