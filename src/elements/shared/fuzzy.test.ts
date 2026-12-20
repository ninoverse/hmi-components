import { describe, expect, it } from 'vitest';
import { fold, fuzzyMatch } from './fuzzy.js';

const score = (query: string, label: string) =>
    fuzzyMatch(query, label)?.score ?? 0;

describe('fold', () => {
    it('drops case and accents', () => {
        expect(fold('Café Zürich')).toBe('cafe zurich');
    });
});

describe('fuzzyMatch', () => {
    it('matches the letters in order, not necessarily side by side', () => {
        expect(fuzzyMatch('nwdoc', 'New document')).toBeDefined();
        expect(fuzzyMatch('docnew', 'New document')).toBeUndefined();
        expect(fuzzyMatch('xyz', 'New document')).toBeUndefined();
    });

    it('ignores case and accents, both ways', () => {
        expect(fuzzyMatch('cafe', 'Café menu')).toBeDefined();
        expect(fuzzyMatch('CAFÉ', 'cafe menu')).toBeDefined();
    });

    it('matches each word of the query in any order', () => {
        expect(fuzzyMatch('doc new', 'New document')).toBeDefined();
        expect(fuzzyMatch('doc xyz', 'New document')).toBeUndefined();
    });

    it('is nothing for a query of blanks', () => {
        expect(fuzzyMatch('   ', 'New document')).toBeUndefined();
    });

    it('scores the start of the text, then word starts, then letters that follow one another, above scattered letters', () => {
        expect(score('set', 'Settings')).toBeGreaterThan(
            score('set', 'Reset the view'),
        );
        expect(score('doc', 'New document')).toBeGreaterThan(
            score('doc', 'Undocked panels'),
        );
        expect(score('gs', 'Go to settings')).toBeGreaterThan(
            score('gs', 'Big setup'),
        );
        expect(score('exp', 'Export')).toBeGreaterThan(
            score('exp', 'Edit the pixels'),
        );
    });

    it('scores the whole label, then a label that starts with the query, highest', () => {
        expect(score('open', 'Open')).toBeGreaterThan(
            score('open', 'Open recent'),
        );
        expect(score('open', 'Open recent')).toBeGreaterThan(
            score('open', 'Reopen the tab'),
        );
    });

    it('matches other texts for less, by their weight', () => {
        const byKeyword = fuzzyMatch('directory', 'New folder', [
            { text: 'directory', weight: 0.85 },
        ]);
        expect(byKeyword).toBeDefined();
        expect(byKeyword?.marks).toEqual([]);
        expect(byKeyword?.score ?? 0).toBeLessThan(
            score('directory', 'Directory'),
        );
    });

    it('marks the ranges of the label that matched, merged', () => {
        expect(fuzzyMatch('nwdoc', 'New document')?.marks).toEqual([
            [0, 1],
            [2, 3],
            [4, 7],
        ]);
        expect(fuzzyMatch('cafe', 'Café menu')?.marks).toEqual([[0, 4]]);
        expect(fuzzyMatch('doc new', 'New document')?.marks).toEqual([
            [0, 3],
            [4, 7],
        ]);
    });

    it('starts a word at a capital after a small letter', () => {
        expect(score('gs', 'goSettings')).toBeGreaterThan(
            score('gs', 'gossamer'),
        );
    });
});
