import { css } from 'lit';

/* Text, the body-copy primitive. The host is the text: the structure's UI
   font at medium size, regular weight and the panel's text colour; size,
   weight, tone, alignment and single-line truncation opt in through reflected
   attributes. An inline run takes its sentence's type instead, and the rules
   after it change only what it sets. Long words break rather than overflow.
   Inside a panel that sets them, such as an ink card, the tones read the
   panel's own text, muted, link and error colours. */
export const styles = css`
    :host {
        display: block;
        font-family: var(--font-default);
        font-size: calc(var(--_base) * 1.75);
        font-weight: 400;
        line-height: 1.5;
        color: var(--on-panel, var(--on-surface));
        overflow-wrap: break-word;
    }

    /* Before the size, weight and tone rules, which override it. */
    :host([inline]) {
        display: inline;
        font: inherit;
        color: inherit;
    }

    :host([size='xsmall']) {
        font-size: calc(var(--_base) * 1.375);
    }
    :host([size='small']) {
        font-size: calc(var(--_base) * 1.5);
    }
    :host([size='medium']) {
        font-size: calc(var(--_base) * 1.75);
    }
    :host([size='large']) {
        font-size: calc(var(--_base) * 2);
    }
    :host([size='xlarge']) {
        font-size: calc(var(--_base) * 2.5);
    }

    :host([weight='regular']) {
        font-weight: 400;
    }
    :host([weight='medium']) {
        font-weight: 500;
    }
    :host([weight='semibold']) {
        font-weight: 600;
    }
    :host([weight='bold']) {
        font-weight: 700;
    }

    :host([tone='default']) {
        color: var(--on-panel, var(--on-surface));
    }
    :host([tone='muted']) {
        color: var(--on-panel-variant, var(--on-surface-variant));
    }
    :host([tone='primary']) {
        color: var(--on-panel-link, var(--primary));
    }
    :host([tone='error']) {
        color: var(--on-panel-error, var(--error));
    }
    :host([tone='inherit']) {
        color: inherit;
    }

    :host([align='start']) {
        text-align: start;
    }
    :host([align='center']) {
        text-align: center;
    }
    :host([align='end']) {
        text-align: end;
    }

    :host([truncate]) {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    /* An inline run that truncates is clipped to its line. */
    :host([inline][truncate]) {
        display: inline-block;
        max-width: 100%;
        vertical-align: bottom;
    }
`;
