import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import defaultPalette from '../../../public/css/themes/color/default.css?inline';
import constants from '../../../public/css/themes/constants.css?inline';
import structure from '../../../public/css/themes/structure/default.css?inline';
import '../card/card.js';
import '../timeline/timeline.js';
import './timeline-item.js';
import type { HmiTimelineItem } from './timeline-item.js';
import { TimelineItem } from './timeline-item.react.js';

async function fixture(
    template: ReturnType<typeof html>,
): Promise<HmiTimelineItem> {
    const host = document.createElement('div');
    host.style.width = '320px';
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-timeline-item') as HmiTimelineItem;
    await el.updateComplete;
    return el;
}

const part = (el: HmiTimelineItem, name: string) =>
    el.shadowRoot?.querySelector(`[part~="${name}"]`) as HTMLElement;

/* What a screen reader hears of the item: its shadow text and its slotted
   text, in the order the flat tree has them, hidden nodes skipped. */
const spoken = (el: HmiTimelineItem): string => {
    const out: string[] = [];
    const walk = (node: Node): void => {
        if (node instanceof HTMLElement && node.hidden) return;
        if (node instanceof SVGElement) return;
        if (node.nodeType === Node.TEXT_NODE) {
            out.push(node.textContent ?? '');
            return;
        }
        if (node instanceof HTMLSlotElement) {
            const assigned = node.assignedNodes();
            for (const n of assigned.length ? assigned : node.childNodes)
                walk(n);
            return;
        }
        const children =
            node instanceof Element && node.shadowRoot
                ? node.shadowRoot.childNodes
                : node.childNodes;
        for (const n of children) walk(n);
    };
    walk(el);
    return out.join('').replace(/\s+/g, ' ').trim();
};

type AxNode = {
    ignored?: boolean;
    role?: { value: string };
    name?: { value: string };
};

/** The roles Chromium's accessibility tree exposes, in order. */
async function axRoles(): Promise<string[]> {
    const { frameTree } = (await cdp().send('Page.getFrameTree')) as {
        frameTree: { childFrames: { frame: { id: string } }[] };
    };
    const [frame] = frameTree.childFrames;
    const { nodes } = (await cdp().send(
        'Accessibility.getFullAXTree',
        frame ? { frameId: frame.frame.id } : {},
    )) as { nodes: AxNode[] };
    return nodes
        .filter((n) => !n.ignored)
        .map((n) => n.role?.value ?? '')
        .filter((r) => r === 'list' || r === 'listitem');
}

const sheetRules = (el: HmiTimelineItem): CSSRule[] =>
    (el.shadowRoot?.adoptedStyleSheets ?? []).flatMap((s) =>
        Array.from(s.cssRules),
    );

/* The theme's tokens: without them the rail's colours and spacing are
   undefined, and so are the borders that draw them. */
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

describe('hmi-timeline-item', () => {
    it('registers', () => {
        expect(customElements.get('hmi-timeline-item')).toBeDefined();
    });

    it('renders', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="Deployed"></hmi-timeline-item>`,
        );
        const box = part(el, 'base').getBoundingClientRect();
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        const marker = part(el, 'marker').getBoundingClientRect();
        expect(marker.width).toBeGreaterThan(0);
        expect(marker.height).toBeGreaterThan(0);
    });

    it('reflects variant', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="A"></hmi-timeline-item>`,
        );
        expect(el.getAttribute('variant')).toBe('default');
        el.variant = 'danger';
        await el.updateComplete;
        expect(el.getAttribute('variant')).toBe('danger');
        el.setAttribute('variant', 'success');
        await el.updateComplete;
        expect(el.variant).toBe('success');
    });

    it('projects the default, heading, time and icon slots', async () => {
        const el = await fixture(
            html`<hmi-timeline-item
                ><b slot="heading">Rich</b><i slot="time">just now</i
                ><svg slot="icon" viewBox="0 0 16 16"></svg
                ><p>Body</p></hmi-timeline-item
            >`,
        );
        await new Promise((r) => setTimeout(r, 0));
        const slot = (name?: string) =>
            el.shadowRoot?.querySelector(
                name ? `slot[name="${name}"]` : 'slot:not([name])',
            ) as HTMLSlotElement;
        for (const name of ['heading', 'time', 'icon', undefined]) {
            expect(slot(name).assignedElements()).toHaveLength(1);
        }
        expect(part(el, 'time').hidden).toBe(false);
        expect(part(el, 'description').hidden).toBe(false);
    });

    it('exposes roles: a list item, inside its timeline’s list', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-timeline
                ><hmi-timeline-item heading="A"></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
            host,
        );
        await new Promise((r) => setTimeout(r, 30));
        expect(await axRoles()).toEqual(['list', 'listitem', 'listitem']);
    });

    it('draws the heading and time from their attributes, the time as a <time> with datetime', async () => {
        const el = await fixture(
            html`<hmi-timeline-item
                heading="CI green"
                time="10:02"
                datetime="2026-12-09T10:02"
            ></hmi-timeline-item>`,
        );
        expect(part(el, 'title').textContent?.trim()).toBe('CI green');
        const time = el.shadowRoot?.querySelector('time') as HTMLTimeElement;
        expect(time.dateTime).toBe('2026-12-09T10:02');
        expect(time.textContent?.trim()).toBe('10:02');
        el.datetime = '';
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector('time')).toBeNull();
        expect(part(el, 'time').textContent?.trim()).toBe('10:02');
    });

    it('hides an empty time and description, white space included', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="A">   </hmi-timeline-item>`,
        );
        expect(part(el, 'time').hidden).toBe(true);
        expect(part(el, 'description').hidden).toBe(true);
        el.append('Now with a body');
        el.time = '09:00';
        await new Promise((r) => setTimeout(r, 0));
        await el.updateComplete;
        expect(part(el, 'time').hidden).toBe(false);
        expect(part(el, 'description').hidden).toBe(false);
    });

    it('reads the tone before the heading for each status, and none for default and primary', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="Deploy rolled back"></hmi-timeline-item>`,
        );
        const words: Record<string, string> = {
            default: 'Deploy rolled back',
            primary: 'Deploy rolled back',
            info: 'Info: Deploy rolled back',
            success: 'Success: Deploy rolled back',
            warning: 'Warning: Deploy rolled back',
            danger: 'Error: Deploy rolled back',
            error: 'Deploy rolled back',
        };
        for (const [variant, text] of Object.entries(words)) {
            el.setAttribute('variant', variant);
            await el.updateComplete;
            expect(spoken(el)).toBe(text);
        }
        el.variantLabel = 'Alarm:';
        await el.updateComplete;
        expect(spoken(el)).toBe('Alarm: Deploy rolled back');
    });

    it('draws a glyph for each status, a triangle for warning, and a slotted icon in its place', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="A"></hmi-timeline-item>`,
        );
        const glyph = () => part(el, 'icon').querySelector('svg');
        expect(glyph()).toBeNull();
        for (const variant of [
            'info',
            'success',
            'warning',
            'danger',
        ] as const) {
            el.variant = variant;
            await el.updateComplete;
            expect(glyph()?.getAttribute('aria-hidden')).toBe('true');
            expect(getComputedStyle(part(el, 'marker')).clipPath).toMatch(
                variant === 'warning' ? /^polygon/ : /^none$/,
            );
        }
        el.variant = 'primary';
        await el.updateComplete;
        expect(glyph()).toBeNull();
        expect(getComputedStyle(part(el, 'marker')).clipPath).toBe('none');
        const icon = document.createElementNS(
            'http://www.w3.org/2000/svg',
            'svg',
        );
        icon.setAttribute('slot', 'icon');
        el.variant = 'danger';
        el.append(icon);
        await el.updateComplete;
        const slot = el.shadowRoot?.querySelector(
            'slot[name="icon"]',
        ) as HTMLSlotElement;
        expect(slot.assignedElements()).toEqual([icon]);
    });

    it('draws the rail’s line to the next event, but not after the last one', async () => {
        const host = document.createElement('div');
        host.style.width = '320px';
        document.body.append(host);
        render(
            html`<hmi-timeline
                ><hmi-timeline-item heading="A">Body</hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
            host,
        );
        const [first, last] = Array.from(
            host.querySelectorAll('hmi-timeline-item'),
        );
        await first?.updateComplete;
        await last?.updateComplete;
        const line = (el: HmiTimelineItem) =>
            getComputedStyle(part(el, 'base'), '::before');
        const a = line(first as HmiTimelineItem);
        expect(parseFloat(a.height)).toBeGreaterThan(20);
        expect(parseFloat(a.borderInlineStartWidth)).toBeGreaterThan(0);
        // The line reaches to just above the next marker.
        const firstMarker = part(first as HmiTimelineItem, 'marker');
        const nextMarker = part(last as HmiTimelineItem, 'marker');
        const base = part(first as HmiTimelineItem, 'base');
        const bottom =
            base.getBoundingClientRect().bottom - parseFloat(a.bottom);
        expect(bottom).toBeLessThanOrEqual(
            nextMarker.getBoundingClientRect().top,
        );
        expect(bottom).toBeGreaterThan(
            firstMarker.getBoundingClientRect().bottom,
        );
        expect(line(last as HmiTimelineItem).content).toBe('none');
    });

    it('centres the marker on the heading’s capitals, whatever the font and the page’s line height', async () => {
        // A local font made to sit high in its line, as some display faces
        // do: a line's middle is then well below its capitals.
        const tall = document.createElement('style');
        tall.textContent = `@font-face {
            font-family: hmi-test-tall;
            src: local('DejaVu Sans'), local('Liberation Sans'), local('FreeSans'), local('Arial');
            ascent-override: 150%;
            descent-override: 0%;
        }`;
        document.head.append(tall);
        expect(await document.fonts.load('15px hmi-test-tall')).not.toEqual([]);
        const fonts = ['sans-serif', 'serif', 'monospace', 'hmi-test-tall'];
        const lineHeights = ['normal', '1', '1.5', '2', '40px'];
        for (const font of fonts) {
            for (const lineHeight of lineHeights) {
                const el = await fixture(
                    html`<hmi-timeline-item
                        style=${`--font-default: ${font}; line-height: ${lineHeight}`}
                        heading="Heading long enough to wrap onto a second line here"
                    ></hmi-timeline-item>`,
                );
                const title = part(el, 'title');
                const text = Array.from(
                    title.querySelector('slot')?.childNodes ?? [],
                ).find((node) => node.nodeType === Node.TEXT_NODE) as Text;
                const range = document.createRange();
                range.setStart(text, 0);
                range.setEnd(text, 1);
                // The first glyph's box is the font's content area: its
                // ascent above the baseline and its descent below.
                const glyph = range.getBoundingClientRect();
                const style = getComputedStyle(title);
                const context = document
                    .createElement('canvas')
                    .getContext('2d') as CanvasRenderingContext2D;
                context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                const metrics = context.measureText('H');
                const baseline = glyph.top + metrics.fontBoundingBoxAscent;
                const capMiddle =
                    baseline - metrics.actualBoundingBoxAscent / 2;
                const marker = part(el, 'marker').getBoundingClientRect();
                // Chromium rounds the text's position to whole pixels.
                expect(
                    Math.abs(marker.top + marker.height / 2 - capMiddle),
                    `${font}, line-height ${lineHeight}`,
                ).toBeLessThanOrEqual(1);
                // The marker stays inside the item.
                expect(marker.top).toBeGreaterThanOrEqual(
                    el.getBoundingClientRect().top - 0.01,
                );
                el.parentElement?.remove();
            }
        }
        tall.remove();
    });

    it('places the line and the hairline at the inline start in right-to-left text', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.width = '320px';
        document.body.append(host);
        render(
            html`<hmi-timeline divider
                ><hmi-timeline-item heading="A">Body</hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
            host,
        );
        const el = host.querySelector('hmi-timeline-item') as HmiTimelineItem;
        await el.updateComplete;
        const base = part(el, 'base').getBoundingClientRect();
        const marker = part(el, 'marker').getBoundingClientRect();
        const body = part(el, 'body').getBoundingClientRect();
        expect(marker.left).toBeGreaterThan(body.right);
        const after = getComputedStyle(part(el, 'base'), '::after');
        // The hairline ends before the marker column.
        expect(base.right - parseFloat(after.right)).toBeLessThanOrEqual(
            body.right + 1,
        );
    });

    it('wraps a long word in the heading and a URL in the description', async () => {
        const el = await fixture(
            html`<div style="width: 160px"
                ><hmi-timeline-item heading="Supercalifragilisticexpialidocious-configuration"
                    >https://example.com/a/very/long/path/that/never/breaks</hmi-timeline-item
                ></div
            >`,
        );
        const width = el.getBoundingClientRect().right;
        for (const name of ['title', 'description']) {
            expect(
                part(el, name).getBoundingClientRect().right,
            ).toBeLessThanOrEqual(width + 0.5);
        }
    });

    it('sets the time in the body font with tabular numbers', async () => {
        const el = await fixture(
            html`<hmi-timeline-item heading="A" time="09:24"></hmi-timeline-item>`,
        );
        document.documentElement.style.setProperty('--font-display', 'cursive');
        document.documentElement.style.setProperty('--font-default', 'serif');
        try {
            const time = getComputedStyle(part(el, 'time'));
            expect(time.fontFamily).toBe('serif');
            expect(time.fontVariantNumeric).toBe('tabular-nums');
        } finally {
            document.documentElement.style.removeProperty('--font-display');
            document.documentElement.style.removeProperty('--font-default');
        }
    });

    it('keeps the marker in forced colours, drawn in CanvasText', async () => {
        const el = await fixture(
            html`<hmi-timeline divider
                ><hmi-timeline-item heading="A"></hmi-timeline-item
                ><hmi-timeline-item heading="B"></hmi-timeline-item
            ></hmi-timeline>`,
        );
        const forced = sheetRules(el).filter(
            (r): r is CSSMediaRule =>
                r instanceof CSSMediaRule &&
                r.conditionText.includes('forced-colors: active'),
        );
        const text = forced.map((r) => r.cssText).join('\n');
        expect(text).toMatch(/\.marker\s*\{[^}]*forced-color-adjust: none/);
        expect(text).toMatch(/background: canvastext/i);
        // The line and the hairline are borders, which forced colours keep.
        expect(
            getComputedStyle(part(el, 'base'), '::after').borderTopStyle,
        ).toBe('solid');
        expect(
            getComputedStyle(part(el, 'base'), '::before')
                .borderInlineStartStyle,
        ).toBe('solid');
    });

    /* An ink card sets the panel tokens for its own surface; the timeline
       painted --on-background and --on-surface-variant, dark text on the dark
       card, and the status colours, which fall under 3:1 on it. */
    it('reads the panel tokens in an ink card', async () => {
        const root = document.documentElement.style;
        root.setProperty('--on-surface', 'rgb(20, 20, 20)');
        root.setProperty('--on-surface-variant', 'rgb(80, 80, 80)');
        root.setProperty('--inverse-surface', 'rgb(30, 30, 30)');
        root.setProperty('--inverse-on-surface', 'rgb(250, 250, 250)');
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-card variant="ink"
                ><hmi-timeline-item heading="Title" time="09:00" variant="success"
                    >Body</hmi-timeline-item
                ><span class="p1" style="color: var(--on-panel)"></span
                ><span class="p2" style="color: var(--on-panel-variant)"></span
                ><span class="p3" style="color: var(--on-panel-success)"></span
            ></hmi-card>`,
            host,
        );
        const card = host.querySelector('hmi-card') as HTMLElement & {
            updateComplete: Promise<unknown>;
        };
        const el = host.querySelector('hmi-timeline-item') as HmiTimelineItem;
        await card.updateComplete;
        await el.updateComplete;
        const color = (sel: string) =>
            getComputedStyle(host.querySelector(sel) as HTMLElement).color;
        try {
            expect(getComputedStyle(part(el, 'title')).color).toBe(
                color('.p1'),
            );
            expect(getComputedStyle(part(el, 'time')).color).toBe(color('.p2'));
            expect(getComputedStyle(part(el, 'description')).color).toBe(
                color('.p2'),
            );
            expect(getComputedStyle(part(el, 'marker')).backgroundColor).toBe(
                color('.p3'),
            );
            expect(color('.p1')).not.toBe('rgb(20, 20, 20)');
        } finally {
            for (const name of [
                '--on-surface',
                '--on-surface-variant',
                '--inverse-surface',
                '--inverse-on-surface',
            ]) {
                root.removeProperty(name);
            }
        }
    });

    it('mounts through the React wrapper', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(
                    TimelineItem,
                    {
                        heading: 'Deployed',
                        time: '09:24',
                        datetime: '2026-12-09T09:24',
                        variant: 'success',
                    },
                    'Version 2.4 is live.',
                ),
            );
        });
        const el = host.querySelector('hmi-timeline-item') as HmiTimelineItem;
        await el.updateComplete;
        expect(el.heading).toBe('Deployed');
        expect(el.getAttribute('variant')).toBe('success');
        expect(el.shadowRoot?.querySelector('time')?.dateTime).toBe(
            '2026-12-09T09:24',
        );
        expect(el.textContent).toBe('Version 2.4 is live.');
        await act(async () => root.unmount());
    });
});
