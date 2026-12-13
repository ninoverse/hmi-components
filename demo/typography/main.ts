/* Every type element in running text: headings, text, links, code, keys,
   quotes and native lists, beside each other, at the ends of wrapping lines,
   on the page and inside each card variant. The words don't have to make
   sense; what matters is how each element sits in a line. Each list of values
   is a loop, so the page shows every value an element takes. */

import './typography.css';
import { html, render, type TemplateResult } from 'lit';
import '../../src/elements/blockquote/blockquote.js';
import '../../src/elements/card/card.js';
import '../../src/elements/code/code.js';
import '../../src/elements/heading/heading.js';
import '../../src/elements/kbd/kbd.js';
import '../../src/elements/link/link.js';
import '../../src/elements/text/text.js';
import type { CardVariant } from '../../src/elements/card/card.js';
import type {
    HeadingLevel,
    HeadingSize,
    HeadingTone,
} from '../../src/elements/heading/heading.js';
import type { KbdSize } from '../../src/elements/kbd/kbd.js';
import type { LinkTone, LinkUnderline } from '../../src/elements/link/link.js';
import type {
    TextSize,
    TextTone,
    TextWeight,
} from '../../src/elements/text/text.js';
import { mountShell } from '../shared/shell.js';

mountShell('typography', '../');

const app = document.getElementById('app') as HTMLElement;

const HEADING_LEVELS: readonly HeadingLevel[] = [1, 2, 3, 4, 5, 6];
const HEADING_SIZES: readonly HeadingSize[] = [
    'xsmall',
    'small',
    'medium',
    'large',
    'xlarge',
];
const HEADING_TONES: readonly HeadingTone[] = ['default', 'muted', 'primary'];
const TEXT_SIZES: readonly TextSize[] = [
    'xsmall',
    'small',
    'medium',
    'large',
    'xlarge',
];
const TEXT_WEIGHTS: readonly TextWeight[] = [
    'regular',
    'medium',
    'semibold',
    'bold',
];
const TEXT_TONES: readonly TextTone[] = [
    'default',
    'muted',
    'primary',
    'error',
];
const LINK_TONES: readonly LinkTone[] = ['primary', 'muted'];
const LINK_UNDERLINES: readonly LinkUnderline[] = ['always', 'hover', 'none'];
const KBD_SIZES: readonly KbdSize[] = ['small', 'medium'];
const CARD_VARIANTS: readonly CardVariant[] = [
    'default',
    'flat',
    'ink',
    'accent',
];
/** The widths, in --hmi-base, of the columns that force lines to wrap. */
const COLUMNS = [24, 32, 44] as const;

/** A key combination, marked up as hmi-kbd asks: keys inside a `<kbd>`. */
const keys = (names: readonly string[], size?: KbdSize) =>
    html`<kbd class="type-keys"
        >${names.map(
            (name, index) =>
                html`${index > 0 ? ' + ' : ''}<hmi-kbd size=${size ?? 'medium'}
                        >${name}</hmi-kbd
                    >`,
        )}</kbd
    >`;

/** A run of every inline element, spaced and then touching. */
const inlineRun = (size?: KbdSize) => html`open
    <hmi-link href="#type-links">the line settings</hmi-link>, set
    <hmi-code>Ti := T#24s</hmi-code> and press ${keys(['Ctrl', 'S'], size)} to
    save; then <hmi-text inline weight="semibold">wait three periods</hmi-text>
    and <hmi-text inline tone="muted">check the trend</hmi-text>. Touching:
    <hmi-link href="#type-links">link</hmi-link><hmi-code>code</hmi-code
    ><hmi-kbd size=${size ?? 'medium'}>K</hmi-kbd
    ><hmi-text inline tone="primary">text</hmi-text>.`;

/** A long paragraph that wraps, with the inline run in its middle and a key at its end. */
const paragraph = (size?: KbdSize) => html`Before touching a gain,
    record a full shift of the process value, the setpoint and the controller
    output, ${inlineRun(size)} A loop that oscillates at a steady period is
    usually over-tuned, one that drifts is fighting a disturbance the
    controller cannot see, and a bowl that swings by four millimetres every
    forty seconds points at <hmi-code>LIC_201.Ti</hmi-code>; to undo, press
    <hmi-kbd size=${size ?? 'medium'}>Esc</hmi-kbd>`;

const section = (id: string, title: string, body: TemplateResult) => html`
    <section class="type-section" id=${id} aria-labelledby="${id}-title">
        <hmi-heading id="${id}-title" level="2">${title}</hmi-heading>
        ${body}
    </section>
`;

const headings = () => html`
    <div class="type-stack">
        ${HEADING_LEVELS.map(
            (level) => html`<hmi-heading level=${level}
                >Level ${level}, its default size, with
                <hmi-code>code</hmi-code>, <hmi-kbd>⌘</hmi-kbd>
                <hmi-kbd size="small">K</hmi-kbd> and a
                <hmi-link href="#type-headings">link</hmi-link></hmi-heading
            >`,
        )}
    </div>
    <hmi-heading level="3" size="small">Every size, at level 4</hmi-heading>
    <div class="type-stack">
        ${HEADING_SIZES.map(
            (size) => html`<hmi-heading level="4" size=${size}
                >Size ${size}: a heading long enough to wrap onto a second line
                at the narrower widths, with ${keys(['Ctrl', 'Shift', 'P'])}
                in it and inline <hmi-code>code</hmi-code> as its last
                <hmi-link href="#type-headings">word</hmi-link></hmi-heading
            >`,
        )}
    </div>
    <hmi-heading level="3" size="small">Every tone</hmi-heading>
    <div class="type-stack">
        ${HEADING_TONES.map(
            (tone) => html`<hmi-heading level="4" size="medium" tone=${tone}
                >Tone ${tone}, with <hmi-code>code</hmi-code>,
                <hmi-kbd>Enter</hmi-kbd> and a
                <hmi-link href="#type-headings">link</hmi-link></hmi-heading
            >`,
        )}
    </div>
`;

const text = () => html`
    <hmi-heading level="3" size="small">Every size</hmi-heading>
    <div class="type-stack">
        ${TEXT_SIZES.map(
            (size) => html`<hmi-text size=${size}
                ><hmi-text inline weight="bold">Size ${size}.</hmi-text>
                ${paragraph()}</hmi-text
            >`,
        )}
    </div>
    <hmi-heading level="3" size="small">Every weight</hmi-heading>
    <div class="type-stack">
        ${TEXT_WEIGHTS.map(
            (weight) => html`<hmi-text weight=${weight}
                >Weight ${weight}: ${inlineRun()}</hmi-text
            >`,
        )}
    </div>
    <hmi-heading level="3" size="small">Every tone</hmi-heading>
    <div class="type-stack">
        ${TEXT_TONES.map(
            (tone) => html`<hmi-text tone=${tone}
                >Tone ${tone}: ${inlineRun()}</hmi-text
            >`,
        )}
    </div>
    <hmi-heading level="3" size="small">Inline runs</hmi-heading>
    <hmi-text
        >A sentence with runs at every size:
        ${TEXT_SIZES.map(
            (size) =>
                html`<hmi-text inline size=${size}>${size}</hmi-text>${' '}`,
        )}
        weight:
        ${TEXT_WEIGHTS.map(
            (weight) =>
                html`<hmi-text inline weight=${weight}>${weight}</hmi-text
                    >${' '}`,
        )}
        and tone:
        ${TEXT_TONES.map(
            (tone) =>
                html`<hmi-text inline tone=${tone}>${tone}</hmi-text>${' '}`,
        )}
        then the sentence carries on, long enough to wrap, and ends on a run
        <hmi-text inline weight="bold" tone="primary"
            >that is the last thing on its line</hmi-text
        ></hmi-text
    >
`;

const links = () => html`
    <div class="type-stack">
        ${LINK_TONES.map(
            (tone) => html`<hmi-text
                >Tone ${tone}:
                ${LINK_UNDERLINES.map(
                    (underline) => html`<hmi-link
                            href="#type-links"
                            tone=${tone}
                            underline=${underline}
                            >underline ${underline}</hmi-link
                        >,${' '}`,
                )}
                and one long enough to wrap,
                <hmi-link href="#type-links" tone=${tone}
                    >a link whose words run on past the end of the line and
                    onto the next one</hmi-link
                ></hmi-text
            >`,
        )}
        <hmi-text
            >A link that holds code,
            <hmi-link href="#type-links"
                >see <hmi-code>theme-from-seed.ts</hmi-code></hmi-link
            >, one that holds a key,
            <hmi-link href="#type-links"
                >press <hmi-kbd>F1</hmi-kbd> for help</hmi-link
            >, and a long URL,
            <hmi-link href="#type-links"
                >https://example.com/plant/line-3/filler-2/level-loop/tuning-notes</hmi-link
            >.</hmi-text
        >
    </div>
    <div class="type-alone">
        ${LINK_TONES.flatMap((tone) =>
            LINK_UNDERLINES.map(
                (underline) => html`<hmi-link
                    href="#type-links"
                    tone=${tone}
                    underline=${underline}
                    >${tone}, ${underline}</hmi-link
                >`,
            ),
        )}
    </div>
`;

const code = () => html`
    <hmi-text
        >Inline code in a sentence, <hmi-code>LIC_201.Ti</hmi-code>, then
        two side by side, <hmi-code>Kp</hmi-code> <hmi-code>Ti</hmi-code>,
        then one long enough to wrap,
        <hmi-code
            >--panel-ink-error-on-surface-container-highest-in-a-liquid-card</hmi-code
        >, and one last on the line, <hmi-code>T#24s</hmi-code></hmi-text
    >
    <div class="type-alone">
        <hmi-code>alone</hmi-code>
        <hmi-code>pnpm build:demo</hmi-code>
    </div>
    <hmi-code block>LIC_201.Ti := T#24s;   (* was T#12s *)
LIC_201.Kp := 1.8;</hmi-code>
    <hmi-code block>IF LIC_201.PV &gt; LIC_201.SP + 4.0 THEN ALARM_HI := TRUE; LOG('Bowl level high on filler 2, check the inlet valve and the integral time before the next batch'); END_IF;</hmi-code>
`;

const keyboard = () => html`
    <div class="type-alone">
        ${KBD_SIZES.map(
            (size) => html`<hmi-kbd size=${size}>A</hmi-kbd>
                <hmi-kbd size=${size}>Esc</hmi-kbd>
                <hmi-kbd size=${size} label="Command">⌘</hmi-kbd>
                <hmi-kbd size=${size} label="Shift">⇧</hmi-kbd>
                <hmi-kbd size=${size} label="Up arrow">↑</hmi-kbd>
                ${keys(['Ctrl', 'Alt', 'Delete'], size)}`,
        )}
    </div>
    <div class="type-stack">
        ${KBD_SIZES.map(
            (size) => html`<hmi-text
                >Size ${size} in a sentence: press
                ${keys(['Ctrl', 'K'], size)} for the palette,
                <hmi-kbd size=${size}>↑</hmi-kbd>
                <hmi-kbd size=${size}>↓</hmi-kbd> to move,
                <hmi-kbd size=${size}>Enter</hmi-kbd> to pick and
                <hmi-kbd size=${size}>Esc</hmi-kbd> to close, and on a Mac
                ${keys(['⌘', '⇧', 'P'], size)}; the sentence runs on so that
                a combination lands at the end of a line,
                ${keys(['Ctrl', 'Shift', 'Alt', 'F12'], size)}</hmi-text
            >`,
        )}
        ${TEXT_SIZES.map(
            (size) => html`<hmi-text size=${size}
                >Text ${size}: press <hmi-kbd>Tab</hmi-kbd>
                <hmi-kbd size="small">Tab</hmi-kbd> then
                ${keys(['Ctrl', 'S'])}</hmi-text
            >`,
        )}
    </div>
`;

const quotes = () => html`
    <hmi-blockquote source="https://example.com/plant/handbook#4.2"
        >Change one parameter at a time, wait three settling periods, and
        write down what you saw: <hmi-code>Ti</hmi-code> first, then
        <hmi-code>Kp</hmi-code>, saved with ${keys(['Ctrl', 'S'])}. Anything
        faster is <hmi-link href="#type-quotes">guessing</hmi-link>.
        <span slot="cite">Plant handbook, section 4.2</span></hmi-blockquote
    >
    <hmi-blockquote
        >A quote with no source and no attribution, long enough to wrap onto a
        second line, with <hmi-kbd>Esc</hmi-kbd> as its last
        word</hmi-blockquote
    >
    <hmi-blockquote
        ><p>A quote of two paragraphs, each a native <code>p</code>.</p>
        <p>
            The second one holds <hmi-code>code</hmi-code> and a
            <hmi-link href="#type-quotes">link</hmi-link>.
        </p>
        <span slot="cite">Shift log, 9 December</span></hmi-blockquote
    >
`;

const listItems = (count: number) => html`
    <li>
        A short item with <hmi-code>code</hmi-code> and
        <hmi-kbd>F5</hmi-kbd>
    </li>
    <li>
        A long item, long enough to wrap onto a second line at every width,
        with ${keys(['Ctrl', 'K'])} and a
        <hmi-link href="#type-lists">link at its end</hmi-link>
    </li>
    ${
        count > 2
            ? html`<li>
              <hmi-text inline weight="semibold">A run</hmi-text>, then
              <hmi-text inline tone="muted">a muted one</hmi-text>
          </li>`
            : ''
    }
`;

/* In a plain block, out of the section's flex gap, so the step between a
   list and the text around it is the list's own margins. */
const lists = () => html`<div>
    <hmi-text>A paragraph, then a bulleted list straight after it.</hmi-text>
    <ul>
        ${listItems(3)}
        <li>
            A nested list:
            <ul>
                ${listItems(2)}
            </ul>
        </li>
    </ul>
    <hmi-text>A paragraph between the lists.</hmi-text>
    <ol>
        ${listItems(3)}
        <li>
            A nested numbered list:
            <ol>
                ${listItems(2)}
            </ol>
        </li>
    </ol>
    <hmi-text
        >Text that holds a list, inside the same text element:
        <ul>
            ${listItems(2)}
        </ul>
    </hmi-text>
    ${TEXT_SIZES.filter((size) => size !== 'medium').map(
        (size) => html`<hmi-text size=${size}
            >Text ${size} that holds a list:
            <ol>
                ${listItems(2)}
            </ol>
        </hmi-text>`,
    )}
</div>`;

const wrapping = () => html`
    <hmi-text tone="muted"
        >The same paragraph and heading in columns of three widths, so each
        inline element lands at the end of a line in one of them.</hmi-text
    >
    <div class="type-columns">
        ${COLUMNS.map(
            (width) => html`<div
                class="type-column"
                style="--type-column: ${width}"
            >
                <hmi-heading level="3" size="medium"
                    >${width} wide: <hmi-code>Ti</hmi-code>
                    <hmi-kbd>⌘</hmi-kbd> and a
                    <hmi-link href="#type-wrapping">link</hmi-link> in a
                    heading that wraps</hmi-heading
                >
                <hmi-text>${paragraph()}</hmi-text>
                <hmi-text size="small">${paragraph('small')}</hmi-text>
            </div>`,
        )}
    </div>
`;

const cards = () => html`
    <div class="type-cards">
        ${CARD_VARIANTS.map(
            (variant) => html`<hmi-card variant=${variant}>
                <hmi-heading slot="header" level="3" size="small"
                    >The ${variant} card, with <hmi-code>code</hmi-code> and
                    <hmi-kbd>K</hmi-kbd></hmi-heading
                >
                <div class="type-card-body">
                    <hmi-text>${paragraph()}</hmi-text>
                    <hmi-text tone="muted" size="small"
                        >Muted and small: ${inlineRun('small')}</hmi-text
                    >
                    <ul>
                        ${listItems(3)}
                    </ul>
                    <hmi-code block>LIC_201.Ti := T#24s;   (* was T#12s *)</hmi-code>
                    <hmi-blockquote
                        >Change one parameter at a time, and press
                        <hmi-kbd>Esc</hmi-kbd> to back out.
                        <span slot="cite">Plant handbook</span></hmi-blockquote
                    >
                </div>
                <hmi-link slot="footer" href="#type-cards"
                    >A footer link</hmi-link
                >
            </hmi-card>`,
        )}
    </div>
`;

const article = () => html`
    <article class="type-article">
        <hmi-heading level="3" size="xlarge"
            >Tuning a filler loop without stopping the line</hmi-heading
        >
        <hmi-text size="large"
            >Most loops on a packaging line are tuned once, at commissioning,
            and never again. Here is how we retuned
            <hmi-code>LIC_201</hmi-code> during a live shift.</hmi-text
        >
        <hmi-heading level="4" size="medium"
            >Start from what <hmi-code>LIC_201</hmi-code> is doing
            now</hmi-heading
        >
        <hmi-text>${paragraph()}</hmi-text>
        <hmi-text
            >We exported the trend with ${keys(['Ctrl', 'E'])} and kept it
            beside the faceplate; the
            <hmi-link href="#type-article">trend export guide</hmi-link>
            walks through it.</hmi-text
        >
        <hmi-blockquote
            >Change one parameter at a time, wait three settling periods, and
            write down what you saw.
            <span slot="cite">Plant handbook, section 4.2</span></hmi-blockquote
        >
        <hmi-heading level="4" size="medium">The change itself</hmi-heading>
        <hmi-text
            >We doubled the integral time and left the gain alone; the block
            takes the value without a restart:</hmi-text
        >
        <hmi-code block>LIC_201.Ti := T#24s;   (* was T#12s *)</hmi-code>
        <hmi-text>What we checked afterwards:</hmi-text>
        <ol>
            ${listItems(3)}
        </ol>
        <hmi-text size="small" tone="muted"
            >Filed under <hmi-link href="#type-article" tone="muted"
                >process control</hmi-link
            >; press <hmi-kbd size="small">?</hmi-kbd> for the
            shortcuts.</hmi-text
        >
    </article>
`;

const SECTIONS = [
    { id: 'type-headings', title: 'Headings', body: headings },
    { id: 'type-text', title: 'Text', body: text },
    { id: 'type-links', title: 'Links', body: links },
    { id: 'type-code', title: 'Code', body: code },
    { id: 'type-keys', title: 'Keys', body: keyboard },
    { id: 'type-quotes', title: 'Quotes', body: quotes },
    { id: 'type-lists', title: 'Lists', body: lists },
    { id: 'type-wrapping', title: 'Wrapping', body: wrapping },
    { id: 'type-cards', title: 'In cards', body: cards },
    { id: 'type-article', title: 'An article', body: article },
];

render(
    html`
        <div class="demo-page-head">
            <div>
                <hmi-heading level="1" size="xlarge">Typography</hmi-heading>
                <hmi-text tone="muted"
                    >Every type element in running text, beside each other
                    and at the ends of wrapping lines, on the page and in each
                    card. The words don't have to make sense.</hmi-text
                >
            </div>
        </div>
        <nav class="type-contents" aria-label="Sections">
            <ul>
                ${SECTIONS.map(
                    ({ id, title }) =>
                        html`<li><hmi-link href="#${id}">${title}</hmi-link></li>`,
                )}
            </ul>
        </nav>
        ${SECTIONS.map(({ id, title, body }) => section(id, title, body()))}
    `,
    app,
);
