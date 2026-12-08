/// <reference types="vite/client" />
import { html, render, type TemplateResult } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import baseCss from '../../../public/css/base.css?inline';
import '../alert/alert.js';
import '../banner/banner.js';
import '../checkbox/checkbox.js';
import '../kbd/kbd.js';
import '../list/list.js';
import '../radio/radio.js';
import '../spinner/spinner.js';
import '../stat/stat.js';
import '../switch/switch.js';
import { visuallyHidden } from './visually-hidden.styles.js';

/* Every node an element hides from sight only takes the one shared clip: the
   same box, whatever `--hmi-base` is, so none drifts from the others. The base
   is set to 10px, where a copy sized from `--_base` would be 1.25px. */
afterEach(() => {
    document.documentElement.style.removeProperty('--hmi-base');
    document.body.replaceChildren();
});

type Host = HTMLElement & { updateComplete: Promise<unknown> };

async function mount(template: TemplateResult): Promise<Host> {
    const container = document.createElement('div');
    document.body.append(container);
    render(template, container);
    const el = container.firstElementChild as Host;
    await el.updateComplete;
    return el;
}

function expectClipped(node: HTMLElement) {
    const style = getComputedStyle(node);
    expect(style.position).toBe('absolute');
    expect(style.margin).toBe('-1px');
    expect(style.padding).toBe('0px');
    expect(style.borderWidth).toBe('0px');
    expect(style.overflow).toBe('hidden');
    expect(style.clipPath).toBe('inset(50%)');
    expect(style.whiteSpace).toBe('nowrap');
    const { width, height } = node.getBoundingClientRect();
    expect(width).toBe(1);
    expect(height).toBe(1);
}

const sites: [string, TemplateResult, string][] = [
    [
        'alert, its tone',
        html`<hmi-alert variant="error">Upload failed</hmi-alert>`,
        '.tone',
    ],
    [
        'banner, its tone',
        html`<hmi-banner variant="success">Saved</hmi-banner>`,
        '.tone',
    ],
    ['kbd, its name', html`<hmi-kbd label="Command">⌘</hmi-kbd>`, '.name'],
    [
        'stat, its trend',
        html`<hmi-stat trend="up"><span slot="delta">8%</span></hmi-stat>`,
        '.trend',
    ],
    [
        'list, its live region',
        html`<hmi-list reorderable></hmi-list>`,
        '[role="status"]',
    ],
    [
        'checkbox, its input',
        html`<hmi-checkbox label="Accept"></hmi-checkbox>`,
        'input',
    ],
    ['radio, its input', html`<hmi-radio label="One"></hmi-radio>`, 'input'],
    [
        'switch, its input',
        html`<hmi-switch label="Wi-Fi"></hmi-switch>`,
        'input',
    ],
];

describe('the shared hidden-text clip', () => {
    it.each(sites)('hides %s', async (_, template, selector) => {
        document.documentElement.style.setProperty('--hmi-base', '10px');
        const el = await mount(template);
        const node = el.shadowRoot?.querySelector(selector) as HTMLElement;
        expectClipped(node);
    });

    /* The spinner's label sits in its spinning ring, whose rotation skews the
       label's box, so it is read with the animation stopped. */
    it('hides the spinner label', async () => {
        document.documentElement.style.setProperty('--hmi-base', '10px');
        const el = await mount(
            html`<hmi-spinner label="Loading"></hmi-spinner>`,
        );
        for (const animation of el.shadowRoot?.getAnimations() ?? []) {
            animation.cancel();
        }
        expectClipped(el.shadowRoot?.querySelector('.label') as HTMLElement);
    });

    /* A checkable control's input takes focus. Its drawn box shows the ring,
       so the input stays clipped, unlike content in hmi-visually-hidden. */
    it('keeps a checkable input hidden while it has focus', async () => {
        const el = await mount(
            html`<hmi-checkbox label="Accept"></hmi-checkbox>`,
        );
        const input = el.shadowRoot?.querySelector('input') as HTMLInputElement;
        input.focus();
        expect(el.shadowRoot?.activeElement).toBe(input);
        expectClipped(input);
    });

    /* base.css hides hmi-visually-hidden before its module loads with the
       declarations its host takes once defined. */
    it('is the rule base.css gives hmi-visually-hidden before it is defined', () => {
        expect(baseCss).toContain(
            `hmi-visually-hidden:not(:defined) {${visuallyHidden.cssText}}`,
        );
    });
});
