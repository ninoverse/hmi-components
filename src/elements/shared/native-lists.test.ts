/// <reference types="vite/client" />
import { html, render } from 'lit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import baseCss from '../../../public/css/base.css?inline';
import defaultColour from '../../../public/css/themes/color/default.css?inline';
import constantsCss from '../../../public/css/themes/constants.css?inline';
import defaultStructure from '../../../public/css/themes/structure/default.css?inline';
import journalStructure from '../../../public/css/themes/structure/journal.css?inline';
import pixelStructure from '../../../public/css/themes/structure/pixel.css?inline';
import roundedStructure from '../../../public/css/themes/structure/rounded.css?inline';
import sharpStructure from '../../../public/css/themes/structure/sharp.css?inline';
import '../card/card.js';
import '../text/text.js';

/* base.css themes every native <ul> and <ol> outside a shadow root: the
   structure's indent, and markers in the colour of hmi-text's primary tone,
   the page's or the panel's. themes.test.ts holds that tone at 4.5:1 on the
   page and in every card in every look, so the markers are held there too.
   Every rule is at the lowest specificity, so the page's own rules win. */

const structures = {
    default: 4,
    rounded: 5,
    sharp: 3,
    pixel: 3,
    journal: 4,
} as const;

let sheets: HTMLStyleElement[] = [];

beforeEach(() => {
    sheets = [
        constantsCss,
        defaultColour,
        defaultStructure,
        roundedStructure,
        sharpStructure,
        pixelStructure,
        journalStructure,
        baseCss,
    ].map((css) => {
        const sheet = document.createElement('style');
        sheet.textContent = css;
        document.head.append(sheet);
        return sheet;
    });
});

afterEach(() => {
    for (const sheet of sheets) sheet.remove();
    document.documentElement.removeAttribute('data-structure');
    document.body.replaceChildren();
});

function mount(template: ReturnType<typeof html>): HTMLElement {
    const host = document.createElement('div');
    document.body.append(host);
    render(template, host);
    return host;
}

const marker = (li: Element) => getComputedStyle(li, '::marker');

const list = html`
    <ul>
        <li>One</li>
        <li>
            Two
            <ol>
                <li>Nested</li>
            </ol>
        </li>
    </ul>
`;

describe('native lists', () => {
    for (const [structure, base] of Object.entries(structures)) {
        it(`take the ${structure} structure's indent, nested lists included`, () => {
            document.documentElement.dataset.structure = structure;
            const host = mount(list);
            for (const el of host.querySelectorAll('ul, ol')) {
                expect(getComputedStyle(el).paddingInlineStart).toBe(
                    `${base * 8}px`,
                );
            }
        });
    }

    it('draw their markers in the primary tone, nested lists included', async () => {
        const host = mount(html`${list}<hmi-text tone="primary">x</hmi-text>`);
        const text = host.querySelector('hmi-text') as HTMLElement & {
            updateComplete: Promise<unknown>;
        };
        await text.updateComplete;
        const primary = getComputedStyle(text).color;
        for (const li of host.querySelectorAll('li')) {
            expect(marker(li).color).toBe(primary);
        }
    });

    it('take the font and colour of the text around them', () => {
        const host = mount(
            html`<div style="font: 13px serif; color: rgb(1, 2, 3)">${list}</div>`,
        );
        const li = host.querySelector('li') as HTMLElement;
        expect(getComputedStyle(li).fontSize).toBe('13px');
        expect(getComputedStyle(li).fontFamily).toBe('serif');
        expect(getComputedStyle(li).color).toBe('rgb(1, 2, 3)');
    });

    /* The page's own text, a list's included, is set at the size of
       hmi-text's body copy, so a list sits level with the paragraphs. */
    it("take the size of hmi-text's body copy from the page", async () => {
        const host = mount(html`<hmi-text>x</hmi-text>${list}`);
        const text = host.querySelector('hmi-text') as HTMLElement & {
            updateComplete: Promise<unknown>;
        };
        await text.updateComplete;
        expect(getComputedStyle(document.body).fontSize).toBe('14px');
        for (const li of host.querySelectorAll('li')) {
            expect(getComputedStyle(li).fontSize).toBe(
                getComputedStyle(text).fontSize,
            );
            expect(getComputedStyle(li).lineHeight).toBe(
                getComputedStyle(text).lineHeight,
            );
        }
    });

    /* As hmi-text, a list has no margins of its own: the layout spaces it. */
    it('have no block margins, unless the page sets them', () => {
        const host = mount(
            html`${list}<ul style="margin-block: 3px"><li>x</li></ul>`,
        );
        const [outer, nested, own] = [...host.querySelectorAll('ul, ol')];
        for (const el of [outer, nested]) {
            expect(getComputedStyle(el as Element).marginBlockStart).toBe(
                '0px',
            );
            expect(getComputedStyle(el as Element).marginBlockEnd).toBe('0px');
        }
        expect(getComputedStyle(own as Element).marginBlockStart).toBe('3px');
    });

    it('number their items in tabular figures', () => {
        const li = mount(list).querySelector('ol li') as HTMLElement;
        expect(marker(li).fontVariantNumeric).toBe('tabular-nums');
    });

    for (const variant of ['ink', 'accent']) {
        it(`draw their markers in the ${variant} card's primary tone`, async () => {
            const host = mount(html`
                <hmi-card variant=${variant}>
                    ${list}
                    <hmi-text tone="primary">x</hmi-text>
                </hmi-card>
                <hmi-text tone="primary">x</hmi-text>
            `);
            const [inCard, onPage] = [...host.querySelectorAll('hmi-text')];
            await (
                host.querySelector('hmi-card') as HTMLElement & {
                    updateComplete: Promise<unknown>;
                }
            ).updateComplete;
            const primary = getComputedStyle(inCard as Element).color;
            // The ink card sets a primary tone of its own; the accent card keeps the page's.
            if (variant === 'ink') {
                expect(primary).not.toBe(
                    getComputedStyle(onPage as Element).color,
                );
            }
            for (const li of host.querySelectorAll('li')) {
                expect(marker(li).color).toBe(primary);
            }
        });
    }

    it('indent on the right in right-to-left text', () => {
        const host = mount(html`<div dir="rtl">${list}</div>`);
        const ul = host.querySelector('ul') as HTMLElement;
        expect(getComputedStyle(ul).paddingRight).toBe('32px');
        expect(getComputedStyle(ul).paddingLeft).toBe('0px');
    });

    it("yield to any rule of the page's own", () => {
        const host = mount(html`
            <style>
                .bare {
                    padding: 0;
                    list-style: none;
                }
                li::marker {
                    color: rgb(255, 0, 0);
                }
            </style>
            <ul class="bare">
                <li>One</li>
            </ul>
        `);
        const ul = host.querySelector('ul') as HTMLElement;
        expect(getComputedStyle(ul).paddingInlineStart).toBe('0px');
        expect(marker(ul.firstElementChild as Element).color).toBe(
            'rgb(255, 0, 0)',
        );
    });

    it("leave a list in a shadow root to the browser's defaults", () => {
        const host = mount(html`<div></div>`);
        const root = (host.firstElementChild as HTMLElement).attachShadow({
            mode: 'open',
        });
        root.innerHTML = '<ul><li>One</li></ul>';
        const ul = root.querySelector('ul') as HTMLElement;
        expect(getComputedStyle(ul).paddingInlineStart).toBe('40px');
        expect(marker(ul.firstElementChild as Element).color).toBe(
            getComputedStyle(ul).color,
        );
    });
});
