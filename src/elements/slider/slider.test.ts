import { html, render } from 'lit';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import './slider.js';
import type {
    HmiSlider,
    SliderChangeDetail,
    SliderInputDetail,
    SliderMark,
    SliderRange,
} from './slider.js';
import { Slider } from './slider.react.js';

async function fixture(template: ReturnType<typeof html>): Promise<HmiSlider> {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    const el = host.querySelector('hmi-slider') as HmiSlider;
    await el.updateComplete;
    return el;
}

const part = (el: HmiSlider, name: string) =>
    el.shadowRoot?.querySelector<HTMLElement>(
        `[part~="${name}"]`,
    ) as HTMLElement;
const range = (el: HmiSlider) => part(el, 'control') as HTMLInputElement;

/** Moves the thumb: the native input's `input` event. */
async function move(el: HmiSlider, value: number) {
    range(el).value = String(value);
    range(el).dispatchEvent(
        new Event('input', { bubbles: true, composed: true }),
    );
    await el.updateComplete;
}

const release = (el: HmiSlider) =>
    range(el).dispatchEvent(new Event('change', { bubbles: true }));

const dots = (el: HmiSlider) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="mark"]') ?? [],
    );
const markLabels = (el: HmiSlider) =>
    Array.from(
        el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="mark-label"]') ??
            [],
    );
const centre = (node: Element) => {
    const r = node.getBoundingClientRect();
    return r.left + r.width / 2;
};
/** Where the thumb's centre sits for a share of the range: it travels from
    one radius (9px at the default base) in to one radius short of the end. */
const thumbAt = (el: HmiSlider, share: number, rtl = false) => {
    const r = range(el).getBoundingClientRect();
    const x = 9 + share * (r.width - 18);
    return rtl ? r.right - x : r.left + x;
};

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

/** The rules of the element's shadow sheets, flattened through @media. */
function rules(el: HmiSlider): { media: string; text: string }[] {
    const out: { media: string; text: string }[] = [];
    const walk = (list: CSSRuleList, media: string) => {
        for (const rule of Array.from(list)) {
            if (rule instanceof CSSMediaRule) {
                walk(rule.cssRules, rule.conditionText);
            } else out.push({ media, text: rule.cssText });
        }
    };
    for (const sheet of el.shadowRoot?.adoptedStyleSheets ?? []) {
        walk(sheet.cssRules, '');
    }
    return out;
}

const LEVELS: SliderMark[] = [
    { value: 0, label: 'Empty' },
    { value: 30, label: 'Low' },
    { value: 70, label: 'High' },
    { value: 100, label: 'Full' },
];
const FAN: SliderMark[] = [
    { value: 0, label: 'Off' },
    { value: 10, label: 'Quiet' },
    { value: 25, label: 'Low' },
    { value: 60, label: 'Medium' },
    { value: 100, label: 'Max' },
];

afterEach(() => {
    document.body.replaceChildren();
});

describe('hmi-slider', () => {
    it('registers', () => {
        expect(customElements.get('hmi-slider')).toBeDefined();
    });

    it('renders a 24px row the pointer hits, around an 8px track', async () => {
        const el = await fixture(
            html`<hmi-slider label="Volume"></hmi-slider>`,
        );
        const base = part(el, 'base').getBoundingClientRect();
        expect(base.width).toBeGreaterThan(0);
        expect(range(el).getBoundingClientRect().height).toBe(24);
        expect(
            rules(el).some(
                (r) =>
                    r.text.includes('::-webkit-slider-runnable-track') &&
                    r.text.includes('block-size: var(--_base)'),
            ),
        ).toBe(true);
    });

    it('has defaults: 0 to 100 by 1, at min, no value shown', async () => {
        const el = await fixture(html`<hmi-slider></hmi-slider>`);
        expect(el.min).toBe(0);
        expect(el.max).toBe(100);
        expect(el.step).toBe(1);
        expect(el.value).toBe(0);
        expect(range(el).type).toBe('range');
        expect(range(el).value).toBe('0');
        expect(part(el, 'value')).toBeNull();
    });

    it('starts at min when min is set, and at the value attribute when given', async () => {
        const atMin = await fixture(
            html`<hmi-slider min="10" max="20"></hmi-slider>`,
        );
        expect(atMin.value).toBe(10);
        const withValue = await fixture(
            html`<hmi-slider value="40"></hmi-slider>`,
        );
        expect(withValue.value).toBe(40);
        expect(range(withValue).value).toBe('40');
    });

    it('forwards min, max and step to the range input', async () => {
        const el = await fixture(
            html`<hmi-slider min="0" max="50" step="5" value="25"></hmi-slider>`,
        );
        expect([range(el).min, range(el).max, range(el).step]).toEqual([
            '0',
            '50',
            '5',
        ]);
    });

    it('sets the fill from the value, on the base, up to the thumb’s centre', async () => {
        const el = await fixture(
            html`<hmi-slider min="0" max="200" value="50"></hmi-slider>`,
        );
        expect(part(el, 'base').style.getPropertyValue('--_p')).toBe('0.25');
        el.value = 200;
        await el.updateComplete;
        expect(part(el, 'base').style.getPropertyValue('--_p')).toBe('1');
    });

    it('does not divide by zero when min equals max', async () => {
        const el = await fixture(
            html`<hmi-slider min="5" max="5"></hmi-slider>`,
        );
        expect(part(el, 'base').style.getPropertyValue('--_p')).toBe('0');
    });

    it('runs the fill from the right in right-to-left text', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<hmi-slider value="25"></hmi-slider><div dir="rtl"><hmi-slider value="25"></hmi-slider></div>`,
            host,
        );
        const [ltr, rtl] = Array.from(
            host.querySelectorAll('hmi-slider'),
        ) as HmiSlider[];
        await ltr?.updateComplete;
        await rtl?.updateComplete;
        const dir = (el: HmiSlider) =>
            getComputedStyle(part(el, 'base'))
                .getPropertyValue('--_dir')
                .trim();
        expect(dir(ltr as HmiSlider)).toBe('to right');
        expect(dir(rtl as HmiSlider)).toBe('to left');
    });

    describe('sanitises the value as a native range does', () => {
        it('keeps it within min and max, and reads it back', async () => {
            const over = await fixture(
                html`<hmi-slider value="150"></hmi-slider>`,
            );
            expect(over.value).toBe(100);
            const under = await fixture(
                html`<hmi-slider min="0" value="-20"></hmi-slider>`,
            );
            expect(under.value).toBe(0);
            const inverted = await fixture(
                html`<hmi-slider min="50" max="10" value="30"></hmi-slider>`,
            );
            expect(inverted.value).toBe(50);
            expect(range(inverted).max).toBe('50');
        });

        it('puts it on the step grid from min, with a max off the grid lowered to the last step', async () => {
            const el = await fixture(
                html`<hmi-slider step="10" value="33"></hmi-slider>`,
            );
            expect(el.value).toBe(30);
            expect(range(el).value).toBe('30');
            const offGrid = await fixture(
                html`<hmi-slider min="5" max="100" step="10" value="100"></hmi-slider>`,
            );
            expect(offGrid.value).toBe(95);
            const fine = await fixture(
                html`<hmi-slider min="0" max="1" step="0.1" value="0.33"></hmi-slider>`,
            );
            expect(fine.value).toBe(0.3);
        });

        it('takes step="any"', async () => {
            const el = await fixture(
                html`<hmi-slider step="any" value="33.3"></hmi-slider>`,
            );
            expect(el.step).toBe('any');
            expect(el.value).toBe(33.3);
            expect(range(el).step).toBe('any');
            expect(range(el).value).toBe('33.3');
        });

        it('fires nothing as it sanitises a value set from code', async () => {
            const el = await fixture(html`<hmi-slider></hmi-slider>`);
            let fired = 0;
            el.addEventListener('hmi-input', () => fired++);
            el.addEventListener('hmi-change', () => fired++);
            el.value = 500;
            await el.updateComplete;
            expect(el.value).toBe(100);
            expect(fired).toBe(0);
        });
    });

    it('dispatches hmi-input and hmi-change with detail, bubbling and composed', async () => {
        const el = await fixture(html`<hmi-slider></hmi-slider>`);
        const seen: CustomEvent[] = [];
        const listen = (e: Event) => seen.push(e as CustomEvent);
        document.addEventListener('hmi-input', listen);
        document.addEventListener('hmi-change', listen);
        try {
            await move(el, 30);
            release(el);
        } finally {
            document.removeEventListener('hmi-input', listen);
            document.removeEventListener('hmi-change', listen);
        }
        const [input, change] = seen as [
            CustomEvent<SliderInputDetail>,
            CustomEvent<SliderChangeDetail>,
        ];
        expect(input.type).toBe('hmi-input');
        expect(input.detail).toEqual({ value: 30 });
        expect(change.type).toBe('hmi-change');
        expect(change.detail).toEqual({ value: 30 });
        for (const e of seen) {
            expect(e.bubbles).toBe(true);
            expect(e.composed).toBe(true);
            expect(e.cancelable).toBe(false);
        }
    });

    it('fires hmi-input with the number while moving, and hmi-change on release', async () => {
        const el = await fixture(html`<hmi-slider></hmi-slider>`);
        const events: string[] = [];
        for (const type of ['hmi-input', 'hmi-change'])
            el.addEventListener(type, (e) =>
                events.push(
                    `${type}:${(e as CustomEvent<SliderInputDetail>).detail.value}`,
                ),
            );
        await move(el, 30);
        await move(el, 35);
        expect(events).toEqual(['hmi-input:30', 'hmi-input:35']);
        release(el);
        expect(events).toEqual([
            'hmi-input:30',
            'hmi-input:35',
            'hmi-change:35',
        ]);
        expect(el.value).toBe(35);
    });

    it('lets a listener veto a move by setting value back', async () => {
        const el = await fixture(html`<hmi-slider value="10"></hmi-slider>`);
        el.addEventListener('hmi-input', () => {
            el.value = 10;
        });
        await move(el, 80);
        await el.updateComplete;
        expect(el.value).toBe(10);
        expect(range(el).value).toBe('10');
    });

    it('follows value set from outside, without firing events', async () => {
        const el = await fixture(html`<hmi-slider></hmi-slider>`);
        let fired = 0;
        el.addEventListener('hmi-input', () => fired++);
        el.value = 70;
        await el.updateComplete;
        expect(range(el).value).toBe('70');
        expect(fired).toBe(0);
    });

    describe('value display', () => {
        it('shows the value, or the formatted value from a template', async () => {
            const plain = await fixture(
                html`<hmi-slider value="40" show-value></hmi-slider>`,
            );
            expect(part(plain, 'value').textContent?.trim()).toBe('40');
            expect(part(plain, 'value').getAttribute('aria-hidden')).toBe(
                'true',
            );
            const templated = await fixture(
                html`<hmi-slider value="40" show-value format-value="{value}%"></hmi-slider>`,
            );
            expect(part(templated, 'value').textContent?.trim()).toBe('40%');
            expect(range(templated).getAttribute('aria-valuetext')).toBe('40%');
        });

        it('formats with a function set as a property, and follows the value', async () => {
            const el = await fixture(
                html`<hmi-slider value="40" show-value></hmi-slider>`,
            );
            el.formatValue = (v) => `${v} dB`;
            await el.updateComplete;
            expect(part(el, 'value').textContent?.trim()).toBe('40 dB');
            await move(el, 55);
            expect(part(el, 'value').textContent?.trim()).toBe('55 dB');
            expect(range(el).getAttribute('aria-valuetext')).toBe('55 dB');
        });

        it('ends the label row, so every track spans its row', async () => {
            const host = document.createElement('div');
            host.style.width = '300px';
            document.body.append(host);
            render(
                html`<hmi-slider label="Speed" value="5" show-value></hmi-slider>
                    <hmi-slider label="Force" min="0" max="1000" value="1000" show-value format-value="{value} mm/min"></hmi-slider>
                    <hmi-slider label="Note" value="40" show-value format-value="{value} Prozent der Höchstleistung"></hmi-slider>`,
                host,
            );
            const els = Array.from(
                host.querySelectorAll('hmi-slider'),
            ) as HmiSlider[];
            for (const el of els) await el.updateComplete;
            for (const el of els) {
                const value = part(el, 'value');
                expect(value.parentElement?.contains(part(el, 'label'))).toBe(
                    true,
                );
                expect(range(el).getBoundingClientRect().width).toBe(300);
                expect(value.getBoundingClientRect().right).toBeLessThanOrEqual(
                    host.getBoundingClientRect().right + 0.5,
                );
            }
        });

        it('reads the panel’s text colour, as the label does', async () => {
            const host = document.createElement('div');
            host.style.setProperty('--on-panel', 'rgb(1, 2, 3)');
            document.body.append(host);
            render(
                html`<hmi-slider label="Volume" value="40" show-value></hmi-slider>`,
                host,
            );
            const el = host.querySelector('hmi-slider') as HmiSlider;
            await el.updateComplete;
            expect(getComputedStyle(part(el, 'value')).color).toBe(
                'rgb(1, 2, 3)',
            );
        });

        it('leaves aria-valuetext off without a format', async () => {
            const el = await fixture(
                html`<hmi-slider value="40"></hmi-slider>`,
            );
            expect(range(el).hasAttribute('aria-valuetext')).toBe(false);
        });
    });

    it('names the slider by the label, else the host aria-label, read as it changes', async () => {
        const labelled = await fixture(
            html`<hmi-slider label="Volume"></hmi-slider>`,
        );
        expect(part(labelled, 'label').textContent?.trim()).toBe('Volume');
        expect(range(labelled).hasAttribute('aria-label')).toBe(false);
        expect(
            labelled.shadowRoot?.querySelector('label')?.getAttribute('for'),
        ).toBe('control');
        const named = await fixture(
            html`<hmi-slider aria-label="Contrast"></hmi-slider>`,
        );
        expect(range(named).getAttribute('aria-label')).toBe('Contrast');
        named.setAttribute('aria-label', 'Brightness');
        await new Promise((r) => setTimeout(r));
        await named.updateComplete;
        expect(range(named).getAttribute('aria-label')).toBe('Brightness');
    });

    it('is named and described as a native field: host ARIA, a label for it, a label around it', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="sl-name">Gain</span><span id="sl-desc">Applies to every channel</span>
                <hmi-slider id="by-ref" label="Level" hint="A hint" aria-labelledby="sl-name" aria-describedby="sl-desc" aria-description="Drag it"></hmi-slider>
                <label for="by-for">Balance</label><hmi-slider id="by-for"></hmi-slider>
                <label>Treble <hmi-slider id="around"></hmi-slider></label>`,
            host,
        );
        const get = (id: string) => host.querySelector(`#${id}`) as HmiSlider;
        for (const id of ['by-ref', 'by-for', 'around']) {
            await get(id).updateComplete;
        }
        const byRef = range(get('by-ref'));
        expect(byRef.ariaLabelledByElements).toEqual([
            host.querySelector('#sl-name'),
        ]);
        expect(byRef.ariaDescribedByElements).toEqual([
            part(get('by-ref'), 'hint'),
            host.querySelector('#sl-desc'),
        ]);
        expect(byRef.getAttribute('aria-description')).toBe('Drag it');
        expect(range(get('by-for')).ariaLabelledByElements).toEqual([
            host.querySelector('label[for="by-for"]'),
        ]);
        expect(range(get('around')).getAttribute('aria-label')).toBe('Treble');
    });

    it('draws no required marker: a slider always has a value', async () => {
        const el = await fixture(
            html`<hmi-slider label="Level" required></hmi-slider>`,
        );
        expect(el.shadowRoot?.querySelector('.required')).toBeNull();
        expect(el.checkValidity()).toBe(true);
    });

    it('rings the input with the library’s outline, which forced colours keep', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<button>before</button><hmi-slider label="Volume" style="--focus-ring: rgb(1, 2, 3)"></hmi-slider>`,
            host,
        );
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        (host.querySelector('button') as HTMLButtonElement).focus();
        await userEvent.tab();
        expect(range(el).matches(':focus-visible')).toBe(true);
        const style = getComputedStyle(range(el));
        expect(style.outlineStyle).toBe('solid');
        expect(style.outlineColor).toBe('rgb(1, 2, 3)');
        expect(style.boxShadow).toBe('none');
    });

    it('draws the track’s edge, the fill and the marks in system colours in forced colours', async () => {
        const el = await fixture(
            html`<hmi-slider value="40" .marks=${[20, 80]}></hmi-slider>`,
        );
        const forced = rules(el).filter((r) =>
            r.media.includes('forced-colors'),
        );
        // Chromium drops the `::-moz-*` rules from the sheet, so only its own
        // rule can be read back here.
        expect(
            forced.some(
                (r) =>
                    r.text.includes('::-webkit-slider-runnable-track') &&
                    r.text.toLowerCase().includes('solid canvastext'),
            ),
        ).toBe(true);
        await withMedia([{ name: 'forced-colors', value: 'active' }], () => {
            const base = getComputedStyle(part(el, 'base'));
            expect(base.getPropertyValue('--_fill').trim()).toBe('Highlight');
            const [under, over] = dots(el).map(
                (d) => getComputedStyle(d).backgroundColor,
            );
            expect(under).not.toBe(over);
        });
    });

    it('stops the thumb’s transition under reduced motion, in each browser’s rule', async () => {
        const el = await fixture(html`<hmi-slider></hmi-slider>`);
        const reduced = rules(el).filter((r) =>
            r.media.includes('prefers-reduced-motion'),
        );
        expect(
            reduced.some(
                (r) =>
                    r.text.includes('::-webkit-slider-thumb') &&
                    r.text.includes('transition: none'),
            ),
        ).toBe(true);
        expect(
            rules(el).some(
                (r) =>
                    r.text.includes('.disabled') &&
                    r.text.includes('::-webkit-slider-thumb') &&
                    r.text.includes('transform: none'),
            ),
        ).toBe(true);
    });

    describe('marks', () => {
        it('takes marks as a property only, leaving out those outside the range', async () => {
            const attr = await fixture(
                html`<hmi-slider marks="[20, 40]"></hmi-slider>`,
            );
            expect(dots(attr)).toHaveLength(0);
            const el = await fixture(
                html`<hmi-slider .marks=${[-10, 20, 40, 120]}></hmi-slider>`,
            );
            expect(dots(el)).toHaveLength(2);
        });

        it('puts a dot where the thumb’s centre sits for its value, under the fill once the value reaches it', async () => {
            const el = await fixture(
                html`<hmi-slider style="--primary: rgb(1, 2, 3); --on-primary: rgb(4, 5, 6)" value="50" .marks=${[25, 50, 75]}></hmi-slider>`,
            );
            const [a, b, c] = dots(el) as [
                HTMLElement,
                HTMLElement,
                HTMLElement,
            ];
            expect(Math.abs(centre(a) - thumbAt(el, 0.25))).toBeLessThan(1);
            expect(Math.abs(centre(b) - thumbAt(el, 0.5))).toBeLessThan(1);
            expect(Math.abs(centre(c) - thumbAt(el, 0.75))).toBeLessThan(1);
            expect(dots(el).map((d) => d.classList.contains('on'))).toEqual([
                true,
                true,
                false,
            ]);
            expect(getComputedStyle(a).backgroundColor).not.toBe(
                getComputedStyle(c).backgroundColor,
            );
        });

        it('mirrors the dots in right-to-left text', async () => {
            const host = document.createElement('div');
            host.dir = 'rtl';
            document.body.append(host);
            render(html`<hmi-slider .marks=${[25]}></hmi-slider>`, host);
            const el = host.querySelector('hmi-slider') as HmiSlider;
            await el.updateComplete;
            expect(
                Math.abs(
                    centre(dots(el)[0] as HTMLElement) -
                        thumbAt(el, 0.25, true),
                ),
            ).toBeLessThan(1);
        });

        it('labels marks under the track, inside the row, and reads the label with the value on its mark', async () => {
            const el = await fixture(
                html`<hmi-slider style="width: 320px" value="70" format-value="{value}%" .marks=${LEVELS}></hmi-slider>`,
            );
            await new Promise((r) => requestAnimationFrame(r));
            expect(markLabels(el).map((l) => l.textContent?.trim())).toEqual([
                'Empty',
                'Low',
                'High',
                'Full',
            ]);
            const row = part(el, 'base').getBoundingClientRect();
            for (const label of markLabels(el)) {
                const r = label.getBoundingClientRect();
                expect(r.left).toBeGreaterThanOrEqual(row.left - 0.5);
                expect(r.right).toBeLessThanOrEqual(row.right + 0.5);
                expect(getComputedStyle(label).visibility).toBe('visible');
            }
            expect(part(el, 'mark-labels').getAttribute('aria-hidden')).toBe(
                'true',
            );
            expect(range(el).getAttribute('aria-valuetext')).toBe('70%, High');
            await move(el, 71);
            expect(range(el).getAttribute('aria-valuetext')).toBe('71%');
        });

        it('hides a label that would touch the one before, keeping the last', async () => {
            const el = await fixture(
                html`<hmi-slider style="width: 140px" .marks=${LEVELS}></hmi-slider>`,
            );
            await new Promise((r) => requestAnimationFrame(r));
            const shown = markLabels(el).filter(
                (l) => getComputedStyle(l).visibility === 'visible',
            );
            expect(shown.length).toBeLessThan(4);
            expect(shown[0]?.textContent).toBe('Empty');
            expect(shown.at(-1)?.textContent).toBe('Full');
            const boxes = shown.map((l) => l.getBoundingClientRect());
            for (let i = 1; i < boxes.length; i++) {
                expect(boxes[i]?.left).toBeGreaterThanOrEqual(
                    (boxes[i - 1]?.right ?? 0) + 4,
                );
            }
        });

        it('dots the track’s end with stop-indicator only', async () => {
            const plain = await fixture(html`<hmi-slider></hmi-slider>`);
            expect(dots(plain)).toHaveLength(0);
            const el = await fixture(
                html`<hmi-slider stop-indicator value="20"></hmi-slider>`,
            );
            expect(el.stopIndicator).toBe(true);
            expect(dots(el)).toHaveLength(1);
            expect(
                Math.abs(centre(dots(el)[0] as HTMLElement) - thumbAt(el, 1)),
            ).toBeLessThan(1);
        });
    });

    describe('snap-to-marks', () => {
        async function fan(dir = 'ltr') {
            const host = document.createElement('div');
            host.dir = dir;
            document.body.append(host);
            render(
                html`<form><hmi-slider name="fan" snap-to-marks value="40" format-value="{value}%" .marks=${FAN}></hmi-slider></form>`,
                host,
            );
            const el = host.querySelector('hmi-slider') as HmiSlider;
            await el.updateComplete;
            const events: string[] = [];
            for (const type of ['hmi-input', 'hmi-change'])
                el.addEventListener(type, (e) =>
                    events.push(
                        `${type}:${(e as CustomEvent<SliderInputDetail>).detail.value}`,
                    ),
                );
            const form = host.querySelector('form') as HTMLFormElement;
            return { el, events, form };
        }

        it('snaps the value to the nearest mark, and submits it', async () => {
            const { el, form } = await fan();
            expect(el.snapToMarks).toBe(true);
            expect(el.value).toBe(25);
            expect(new FormData(form).get('fan')).toBe('25');
            expect(range(el).getAttribute('aria-valuetext')).toBe('25%, Low');
        });

        it('moves from mark to mark with the arrow, Page, Home and End keys', async () => {
            const { el, events } = await fan();
            range(el).focus();
            const press = async (key: string) => {
                await userEvent.keyboard(key);
                await el.updateComplete;
                return el.value;
            };
            expect(await press('{ArrowRight}')).toBe(60);
            expect(await press('{ArrowUp}')).toBe(100);
            expect(await press('{End}')).toBe(100);
            expect(await press('{Home}')).toBe(0);
            expect(await press('{PageUp}')).toBe(10);
            expect(await press('{ArrowLeft}')).toBe(0);
            expect(events).toEqual([
                'hmi-input:60',
                'hmi-change:60',
                'hmi-input:100',
                'hmi-change:100',
                'hmi-input:0',
                'hmi-change:0',
                'hmi-input:10',
                'hmi-change:10',
                'hmi-input:0',
                'hmi-change:0',
            ]);
        });

        it('swaps Left and Right in right-to-left text', async () => {
            const { el } = await fan('rtl');
            range(el).focus();
            await userEvent.keyboard('{ArrowRight}');
            await el.updateComplete;
            expect(el.value).toBe(10);
            await userEvent.keyboard('{ArrowLeft}');
            await el.updateComplete;
            expect(el.value).toBe(25);
        });

        it('jumps to the nearest mark while dragging, and to the next one on a nudge', async () => {
            const { el, events } = await fan();
            range(el).dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true }),
            );
            await move(el, 30);
            expect(el.value).toBe(25);
            await move(el, 44);
            expect(el.value).toBe(60);
            window.dispatchEvent(new PointerEvent('pointerup'));
            // A screen reader's swipe moves the native value by a little.
            await move(el, 61);
            expect(el.value).toBe(100);
            await move(el, 99);
            expect(el.value).toBe(60);
            expect(events).toEqual([
                'hmi-input:60',
                'hmi-input:100',
                'hmi-input:60',
            ]);
        });
    });

    it('disables the input, also by an ancestor fieldset', async () => {
        const el = await fixture(html`<hmi-slider disabled></hmi-slider>`);
        expect(range(el).disabled).toBe(true);
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<fieldset><hmi-slider name="n"></hmi-slider></fieldset>`,
            host,
        );
        const inner = host.querySelector('hmi-slider') as HmiSlider;
        await inner.updateComplete;
        (host.querySelector('fieldset') as HTMLFieldSetElement).disabled = true;
        await inner.updateComplete;
        expect(range(inner).disabled).toBe(true);
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}</form>`, host);
            const el = host.querySelector('hmi-slider') as HmiSlider;
            await el.updateComplete;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits the value under its name', async () => {
            const { form, el } = await formFixture(
                html`<hmi-slider name="vol" value="40"></hmi-slider>`,
            );
            expect(new FormData(form).get('vol')).toBe('40');
            await move(el, 65);
            expect(new FormData(form).get('vol')).toBe('65');
        });

        it('submits min for an untouched slider', async () => {
            const { form } = await formFixture(
                html`<hmi-slider name="vol" min="10"></hmi-slider>`,
            );
            expect(new FormData(form).get('vol')).toBe('10');
        });

        it('restores the initial value on reset, or default-value', async () => {
            const { form, el } = await formFixture(
                html`<hmi-slider name="vol" value="40"></hmi-slider>`,
            );
            await move(el, 90);
            form.reset();
            await el.updateComplete;
            expect(el.value).toBe(40);
            expect(range(el).value).toBe('40');
            const withDefault = await formFixture(
                html`<hmi-slider name="vol" default-value="25"></hmi-slider>`,
            );
            expect(withDefault.el.value).toBe(25);
            await move(withDefault.el, 90);
            withDefault.form.reset();
            await withDefault.el.updateComplete;
            expect(withDefault.el.value).toBe(25);
        });

        it('is invalid with the error text, shown below and marked on the input', async () => {
            const { el } = await formFixture(
                html`<hmi-slider name="vol" error="Too loud" hint="Hint"></hmi-slider>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Too loud');
            expect(part(el, 'error').textContent?.trim()).toBe('Too loud');
            expect(part(el, 'hint')).toBeNull();
            expect(range(el).getAttribute('aria-invalid')).toBe('true');
            expect(range(el).ariaDescribedByElements).toEqual([
                part(el, 'error'),
            ]);
        });

        it('is valid without an error', async () => {
            const { el } = await formFixture(
                html`<hmi-slider name="vol"></hmi-slider>`,
            );
            expect(el.checkValidity()).toBe(true);
        });
    });
});

describe('hmi-slider range', () => {
    const inputs = (el: HmiSlider) =>
        Array.from(
            el.shadowRoot?.querySelectorAll<HTMLInputElement>(
                'input[type="range"]',
            ) ?? [],
        ) as [HTMLInputElement, HTMLInputElement];
    const thumbs = (el: HmiSlider) =>
        Array.from(
            el.shadowRoot?.querySelectorAll<HTMLElement>('[part~="thumb"]') ??
                [],
        );

    /** Moves one thumb's native input: a key or a screen reader's step. */
    async function nudge(el: HmiSlider, which: 0 | 1, value: number) {
        const input = inputs(el)[which];
        input.value = String(value);
        input.dispatchEvent(
            new Event('input', { bubbles: true, composed: true }),
        );
        await el.updateComplete;
    }

    /** Where a value's thumb centre sits on the row, in page pixels. */
    const xOf = (el: HmiSlider, share: number, rtl = false) => {
        const r = part(el, 'base').getBoundingClientRect();
        const x = 9 + share * (r.width - 18);
        return rtl ? r.right - x : r.left + x;
    };
    const yOf = (el: HmiSlider) => {
        const r = part(el, 'base').getBoundingClientRect();
        return r.top + r.height / 2;
    };

    /** A real mouse: press at the first x, move through the rest, release. */
    async function drag(el: HmiSlider, ...xs: number[]) {
        const session = cdp();
        const y = yOf(el);
        const [first, ...rest] = xs;
        const at = (
            type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
            x: number,
        ) =>
            session.send('Input.dispatchMouseEvent', {
                type,
                x,
                y,
                button: 'left',
                buttons: type === 'mouseReleased' ? 0 : 1,
                clickCount: 1,
            });
        await at('mousePressed', first as number);
        for (const x of rest) await at('mouseMoved', x);
        await at('mouseReleased', (rest.at(-1) ?? first) as number);
        await el.updateComplete;
    }

    function record(el: HmiSlider) {
        const events: string[] = [];
        for (const type of ['hmi-input', 'hmi-change'])
            el.addEventListener(type, (e) => {
                const d = (e as CustomEvent<SliderInputDetail>).detail
                    .value as SliderRange;
                events.push(`${type}:${d.start}-${d.end}`);
            });
        return events;
    }

    it('has two thumbs from min to max, each a native range named Minimum and Maximum, in a group the label names', async () => {
        const el = await fixture(
            html`<hmi-slider range label="Price" min="10" max="90"></hmi-slider>`,
        );
        expect(el.valueStart).toBe(10);
        expect(el.valueEnd).toBe(90);
        const [start, end] = inputs(el);
        expect(start.getAttribute('aria-label')).toBe('Minimum');
        expect(end.getAttribute('aria-label')).toBe('Maximum');
        const group = part(el, 'base');
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Price');
        expect(thumbs(el)).toHaveLength(2);
        el.labelStart = 'From';
        el.labelEnd = 'To';
        await el.updateComplete;
        expect(start.getAttribute('aria-label')).toBe('From');
        expect(end.getAttribute('aria-label')).toBe('To');
    });

    it('bounds each thumb’s input by the other’s value', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="40" value-end="120" max="200"></hmi-slider>`,
        );
        const [start, end] = inputs(el);
        expect([start.min, start.max, start.value]).toEqual(['0', '120', '40']);
        expect([end.min, end.max, end.value]).toEqual(['40', '200', '120']);
    });

    it('sanitises both values, holding a start above the end at the end, without firing', async () => {
        const el = await fixture(
            html`<hmi-slider range step="10" value-start="47" value-end="300"></hmi-slider>`,
        );
        const events = record(el);
        expect([el.valueStart, el.valueEnd]).toEqual([50, 100]);
        el.valueStart = 120;
        await el.updateComplete;
        expect([el.valueStart, el.valueEnd]).toEqual([100, 100]);
        el.valueStart = 20;
        el.valueEnd = 60;
        await el.updateComplete;
        expect([el.valueStart, el.valueEnd]).toEqual([20, 60]);
        expect(events).toEqual([]);
    });

    it('draws the fill between the thumbs, and each thumb where a native thumb’s centre would be', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="25" value-end="75" style="width: 400px"></hmi-slider>`,
        );
        expect(part(el, 'base').style.getPropertyValue('--_p0')).toBe('0.25');
        expect(part(el, 'base').style.getPropertyValue('--_p1')).toBe('0.75');
        const [a, b] = thumbs(el) as [HTMLElement, HTMLElement];
        expect(centre(a)).toBeCloseTo(xOf(el, 0.25), 0);
        expect(centre(b)).toBeCloseTo(xOf(el, 0.75), 0);
        expect(a.getBoundingClientRect().width).toBe(18);
    });

    it('fires hmi-input and hmi-change with { value: { start, end } }, bubbling and composed', async () => {
        const el = await fixture(html`<hmi-slider range></hmi-slider>`);
        const seen: CustomEvent<SliderInputDetail>[] = [];
        const listen = (e: Event) =>
            seen.push(e as CustomEvent<SliderInputDetail>);
        document.addEventListener('hmi-input', listen);
        document.addEventListener('hmi-change', listen);
        try {
            await nudge(el, 0, 30);
            inputs(el)[0].dispatchEvent(new Event('change', { bubbles: true }));
        } finally {
            document.removeEventListener('hmi-input', listen);
            document.removeEventListener('hmi-change', listen);
        }
        expect(seen.map((e) => [e.type, e.detail])).toEqual([
            ['hmi-input', { value: { start: 30, end: 100 } }],
            ['hmi-change', { value: { start: 30, end: 100 } }],
        ]);
        for (const e of seen) {
            expect(e.bubbles).toBe(true);
            expect(e.composed).toBe(true);
            expect(e.cancelable).toBe(false);
        }
    });

    it('never lets the thumbs cross: a thumb stops at the other’s value', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="40" value-end="60"></hmi-slider>`,
        );
        const events = record(el);
        await nudge(el, 0, 80);
        expect([el.valueStart, el.valueEnd]).toEqual([60, 60]);
        expect(inputs(el)[0].value).toBe('60');
        await nudge(el, 1, 10);
        expect([el.valueStart, el.valueEnd]).toEqual([60, 60]);
        await nudge(el, 1, 70);
        expect([el.valueStart, el.valueEnd]).toEqual([60, 70]);
        expect(events).toEqual(['hmi-input:60-60', 'hmi-input:60-70']);
    });

    it('moves each thumb with its own keys, and stops them where they meet', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="48" value-end="50"></hmi-slider>`,
        );
        const [start, end] = inputs(el);
        start.focus();
        await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
        await el.updateComplete;
        expect([el.valueStart, el.valueEnd]).toEqual([50, 50]);
        await userEvent.keyboard('{Home}');
        await el.updateComplete;
        expect(el.valueStart).toBe(0);
        await userEvent.keyboard('{Tab}');
        expect(el.shadowRoot?.activeElement).toBe(end);
        await userEvent.keyboard('{End}');
        await el.updateComplete;
        expect([el.valueStart, el.valueEnd]).toEqual([0, 100]);
    });

    it('moves the nearer thumb on a press on the track, and carries it in a drag', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="20" value-end="80" style="width: 400px"></hmi-slider>`,
        );
        const events = record(el);
        await drag(el, xOf(el, 0.7));
        expect([el.valueStart, el.valueEnd]).toEqual([20, 70]);
        expect(el.shadowRoot?.activeElement).toBe(inputs(el)[1]);
        await drag(el, xOf(el, 0.3), xOf(el, 0.1), xOf(el, 0.05));
        expect([el.valueStart, el.valueEnd]).toEqual([5, 70]);
        expect(el.shadowRoot?.activeElement).toBe(inputs(el)[0]);
        expect(events).toEqual([
            'hmi-input:20-70',
            'hmi-change:20-70',
            'hmi-input:30-70',
            'hmi-input:10-70',
            'hmi-input:5-70',
            'hmi-change:5-70',
        ]);
    });

    it('rings a thumb for the keyboard’s focus, not for the pointer’s', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="20" value-end="80" style="width: 400px; --focus-ring: blue"></hmi-slider>`,
        );
        const ring = (i: number) =>
            getComputedStyle(thumbs(el)[i] as HTMLElement).outlineStyle;
        await drag(el, xOf(el, 0.7));
        expect(el.shadowRoot?.activeElement).toBe(inputs(el)[1]);
        expect(ring(1)).toBe('none');
        await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
        await el.updateComplete;
        expect(el.shadowRoot?.activeElement).toBe(inputs(el)[0]);
        expect(ring(0)).toBe('solid');
    });

    it('stops a dragged thumb at the other one', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="20" value-end="60" style="width: 400px"></hmi-slider>`,
        );
        await drag(el, xOf(el, 0.2), xOf(el, 0.9));
        expect([el.valueStart, el.valueEnd]).toEqual([60, 60]);
    });

    it('picks the thumb by the drag’s direction where both sit together', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="50" value-end="50" style="width: 400px"></hmi-slider>`,
        );
        await drag(el, xOf(el, 0.5), xOf(el, 0.3));
        expect([el.valueStart, el.valueEnd]).toEqual([30, 50]);
        el.valueStart = 50;
        await el.updateComplete;
        await drag(el, xOf(el, 0.5), xOf(el, 0.8));
        expect([el.valueStart, el.valueEnd]).toEqual([50, 80]);
    });

    it('mirrors the track and the pointer in right-to-left text', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.width = '400px';
        document.body.append(host);
        render(
            html`<hmi-slider range value-start="20" value-end="80"></hmi-slider>`,
            host,
        );
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        const [a] = thumbs(el) as [HTMLElement];
        expect(centre(a)).toBeCloseTo(xOf(el, 0.2, true), 0);
        await drag(el, xOf(el, 0.9, true));
        expect([el.valueStart, el.valueEnd]).toEqual([20, 90]);
    });

    it('fires no change for a press that moves nothing, and ignores the pointer when disabled', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="20" value-end="80" style="width: 400px"></hmi-slider>`,
        );
        const events = record(el);
        await drag(el, xOf(el, 0.8));
        expect(events).toEqual([]);
        el.disabled = true;
        await el.updateComplete;
        await drag(el, xOf(el, 0.5));
        expect([el.valueStart, el.valueEnd]).toEqual([20, 80]);
        expect(inputs(el).every((i) => i.disabled)).toBe(true);
    });

    it('shows both values, formatted, and reads each with its format and mark', async () => {
        const el = await fixture(
            html`<hmi-slider range label="Price" show-value format-value="€{value}" value-start="40" value-end="120" max="200" .marks=${[{ value: 40, label: 'Budget' }]}></hmi-slider>`,
        );
        expect(part(el, 'value').textContent?.trim()).toBe('€40 – €120');
        const [start, end] = inputs(el);
        expect(start.getAttribute('aria-valuetext')).toBe('€40, Budget');
        expect(end.getAttribute('aria-valuetext')).toBe('€120');
    });

    it('puts the marks between the thumbs under the fill', async () => {
        const el = await fixture(
            html`<hmi-slider range value-start="20" value-end="60" .marks=${[0, 25, 50, 75]}></hmi-slider>`,
        );
        expect(dots(el).map((d) => d.classList.contains('on'))).toEqual([
            false,
            true,
            true,
            false,
        ]);
    });

    it('moves each thumb from mark to mark when snapping, stopping at the other', async () => {
        const el = await fixture(
            html`<hmi-slider range snap-to-marks value-start="10" value-end="60" .marks=${FAN}></hmi-slider>`,
        );
        const events = record(el);
        const [start, end] = inputs(el);
        expect([el.valueStart, el.valueEnd]).toEqual([10, 60]);
        start.focus();
        await userEvent.keyboard('{ArrowRight}');
        await el.updateComplete;
        expect(el.valueStart).toBe(25);
        await userEvent.keyboard('{End}');
        await el.updateComplete;
        expect(el.valueStart).toBe(60);
        end.focus();
        await userEvent.keyboard('{ArrowRight}');
        await el.updateComplete;
        expect(el.valueEnd).toBe(100);
        expect(events).toEqual([
            'hmi-input:25-60',
            'hmi-change:25-60',
            'hmi-input:60-60',
            'hmi-change:60-60',
            'hmi-input:60-100',
            'hmi-change:60-100',
        ]);
    });

    it('describes each thumb by the hint or error, and the group by the host’s ARIA', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        render(
            html`<span id="rs-name">Band</span><span id="rs-desc">Both alarms</span>
                <hmi-slider range label="Alarm" hint="In °C" aria-labelledby="rs-name" aria-describedby="rs-desc"></hmi-slider>`,
            host,
        );
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        const group = part(el, 'base');
        expect(group.ariaLabelledByElements).toEqual([
            host.querySelector('#rs-name'),
        ]);
        expect(group.ariaDescribedByElements).toEqual([
            host.querySelector('#rs-desc'),
        ]);
        for (const input of inputs(el)) {
            expect(input.ariaDescribedByElements).toEqual([part(el, 'hint')]);
        }
        el.error = 'Too wide';
        await el.updateComplete;
        for (const input of inputs(el)) {
            expect(input.ariaDescribedByElements).toEqual([part(el, 'error')]);
            expect(input.getAttribute('aria-invalid')).toBe('true');
        }
    });

    describe('form', () => {
        async function formFixture(inner: ReturnType<typeof html>) {
            const host = document.createElement('div');
            document.body.append(host);
            render(html`<form>${inner}</form>`, host);
            const el = host.querySelector('hmi-slider') as HmiSlider;
            await el.updateComplete;
            return { form: host.querySelector('form') as HTMLFormElement, el };
        }

        it('submits each value under its own name, from name or name-start and name-end', async () => {
            const { form, el } = await formFixture(
                html`<hmi-slider range name="price" value-start="40" value-end="120" max="200"></hmi-slider>`,
            );
            expect([...new FormData(form)]).toEqual([
                ['price-start', '40'],
                ['price-end', '120'],
            ]);
            await nudge(el, 1, 150);
            expect(new FormData(form).get('price-end')).toBe('150');
            el.nameStart = 'lo';
            el.nameEnd = 'hi';
            await el.updateComplete;
            expect([...new FormData(form)]).toEqual([
                ['lo', '40'],
                ['hi', '150'],
            ]);
        });

        it('submits nothing without a name', async () => {
            const { form } = await formFixture(
                html`<hmi-slider range></hmi-slider>`,
            );
            expect([...new FormData(form)]).toEqual([]);
        });

        it('restores the initial values on reset, or the defaults', async () => {
            const { form, el } = await formFixture(
                html`<hmi-slider range name="p" value-start="30" default-value-end="70"></hmi-slider>`,
            );
            expect([el.valueStart, el.valueEnd]).toEqual([30, 70]);
            await nudge(el, 0, 10);
            await nudge(el, 1, 90);
            form.reset();
            await el.updateComplete;
            expect([el.valueStart, el.valueEnd]).toEqual([30, 70]);
            expect(inputs(el).map((i) => i.value)).toEqual(['30', '70']);
        });

        it('is invalid with the error text, anchored on the start thumb', async () => {
            const { el } = await formFixture(
                html`<hmi-slider range name="p" error="Too wide"></hmi-slider>`,
            );
            expect(el.validity.customError).toBe(true);
            expect(el.validationMessage).toBe('Too wide');
        });
    });
});

describe('Slider (React wrapper)', () => {
    it('maps onInput and onChange to the events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const inputs: number[] = [];
        const changes: number[] = [];
        await act(async () => {
            root.render(
                createElement(Slider, {
                    onInput: (e) => inputs.push(e.detail.value as number),
                    onChange: (e) => changes.push(e.detail.value as number),
                }),
            );
        });
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        await move(el, 20);
        release(el);
        expect(inputs).toEqual([20]);
        expect(changes).toEqual([20]);
        await act(async () => root.unmount());
    });

    it('takes marks and snapToMarks as props', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(Slider, {
                    value: 40,
                    marks: FAN,
                    snapToMarks: true,
                }),
            );
        });
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        expect(dots(el)).toHaveLength(5);
        expect(el.value).toBe(25);
        await act(async () => root.unmount());
    });

    it('takes formatValue as a function prop', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        await act(async () => {
            root.render(
                createElement(Slider, {
                    value: 40,
                    showValue: true,
                    formatValue: (v: number) => `${v}%`,
                }),
            );
        });
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        expect(part(el, 'value').textContent?.trim()).toBe('40%');
        await act(async () => root.unmount());
    });

    it('takes range, with both values in its events', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = createRoot(host);
        const seen: (number | SliderRange)[] = [];
        await act(async () => {
            root.render(
                createElement(Slider, {
                    range: true,
                    valueStart: 20,
                    valueEnd: 80,
                    onInput: (e) => seen.push(e.detail.value),
                }),
            );
        });
        const el = host.querySelector('hmi-slider') as HmiSlider;
        await el.updateComplete;
        expect(el.range).toBe(true);
        expect([el.valueStart, el.valueEnd]).toEqual([20, 80]);
        const end = el.shadowRoot?.querySelectorAll(
            'input',
        )[1] as HTMLInputElement;
        end.value = '90';
        end.dispatchEvent(
            new Event('input', { bubbles: true, composed: true }),
        );
        expect(seen).toEqual([{ start: 20, end: 90 }]);
        await act(async () => root.unmount());
    });
});
