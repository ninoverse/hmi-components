/* Fuzzy matching, as command menus do it: the letters of what was typed must
   appear in order in the text, not necessarily side by side, so "nwdoc" finds
   "New document". A match scores higher when its letters start words, follow
   one another, and start the text. Text is compared without case and
   accents, so "cafe" finds "Café". */

/** A range of the original text, `[start, end)`, in UTF-16 units. */
export type MatchRange = readonly [number, number];

/** A text compared with a query, and how well it matched. */
export interface FuzzyMatch {
    /** Higher is better. Always above 0. */
    score: number;
    /** The ranges of the label that matched, in order and merged, for marking them. */
    marks: MatchRange[];
}

/** One more text a query may match, such as a keyword, worth `weight` of a label match. */
export interface FuzzyField {
    text: string;
    weight: number;
}

interface Folded {
    /** The folded characters, one code point each. */
    chars: string[];
    /** Where each folded character starts in the original text. */
    start: number[];
    /** Where each folded character's original character ends. */
    end: number[];
    /** Whether each folded character starts a word. */
    wordStart: boolean[];
}

const LETTER = /[\p{L}\p{N}]/u;

/** A text without case and accents, so "zürich" and "Zurich" compare equal. */
export function fold(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function foldChars(text: string): Folded {
    const folded: Folded = { chars: [], start: [], end: [], wordStart: [] };
    let at = 0;
    let previous = '';
    for (const char of text) {
        // A word starts after a character that isn't a letter or digit, and at
        // a capital after a small letter, as in "camelCase".
        const startsWord =
            LETTER.test(char) &&
            (!LETTER.test(previous) ||
                (char !== char.toLowerCase() &&
                    previous !== previous.toUpperCase()));
        let first = true;
        for (const part of fold(char)) {
            folded.chars.push(part);
            folded.start.push(at);
            folded.end.push(at + char.length);
            folded.wordStart.push(first && startsWord);
            first = false;
        }
        previous = char;
        at += char.length;
    }
    return folded;
}

const START = 1;
const WORD_START = 0.8;
const CONSECUTIVE = 1;
const GAP = 0.3;
const PER_LETTER = 1 + START + CONSECUTIVE;

/* The best way to match one word of the query, letter by letter in order, in
   the text, by dynamic programming over (letter, position): each letter
   either follows the previous one or comes after a gap. Returns the score,
   from 0 to 1, and the positions matched, or undefined. */
function matchWord(
    word: readonly string[],
    text: Folded,
): { score: number; positions: number[] } | undefined {
    const n = text.chars.length;
    const m = word.length;
    if (m === 0 || m > n) return undefined;
    // best[i][j]: the best score with letter i of the word at position j.
    const best: Float64Array[] = [];
    const from: Int32Array[] = [];
    for (let i = 0; i < m; i++) {
        const row = new Float64Array(n).fill(Number.NEGATIVE_INFINITY);
        const back = new Int32Array(n).fill(-1);
        // The best of the previous row up to j - 2, for a match after a gap.
        let gapBest = Number.NEGATIVE_INFINITY;
        let gapFrom = -1;
        for (let j = i; j < n; j++) {
            if (i > 0 && j >= 2) {
                const previous = best[i - 1] as Float64Array;
                const candidate = previous[j - 2] as number;
                if (candidate > gapBest) {
                    gapBest = candidate;
                    gapFrom = j - 2;
                }
            }
            if (text.chars[j] !== word[i]) continue;
            const bonus =
                1 + (j === 0 ? START : text.wordStart[j] ? WORD_START : 0);
            if (i === 0) {
                // A first letter further in costs a little.
                row[j] = bonus - Math.min(GAP, j * 0.02);
                continue;
            }
            const previous = best[i - 1] as Float64Array;
            const follows = (previous[j - 1] as number) + bonus + CONSECUTIVE;
            const gapped = gapBest + bonus - GAP;
            if (follows >= gapped && follows > Number.NEGATIVE_INFINITY) {
                row[j] = follows;
                back[j] = j - 1;
            } else if (gapped > Number.NEGATIVE_INFINITY) {
                row[j] = gapped;
                back[j] = gapFrom;
            }
        }
        best.push(row);
        from.push(back);
    }
    const last = best[m - 1] as Float64Array;
    let end = -1;
    for (let j = 0; j < n; j++) {
        if (
            (last[j] as number) > Number.NEGATIVE_INFINITY &&
            (end < 0 || (last[j] as number) > (last[end] as number))
        )
            end = j;
    }
    if (end < 0) return undefined;
    const positions: number[] = [];
    for (let i = m - 1, j = end; i >= 0; i--) {
        positions.unshift(j);
        j = (from[i] as Int32Array)[j] as number;
    }
    return {
        score: Math.max(0.01, (last[end] as number) / (m * PER_LETTER)),
        positions,
    };
}

function merge(ranges: MatchRange[]): MatchRange[] {
    const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const [start, end] of sorted) {
        const last = merged.at(-1);
        if (last && start <= last[1]) last[1] = Math.max(last[1], end);
        else merged.push([start, end]);
    }
    return merged;
}

/**
 * How well `query` matches a label and, for less, other texts such as its
 * keywords and description: each word of the query, in any order, must match
 * one of them letter by letter in order. Undefined when it doesn't match, or
 * when the query has no words. A label that starts with the whole query, or
 * is it, scores higher still.
 */
export function fuzzyMatch(
    query: string,
    label: string,
    others: readonly FuzzyField[] = [],
): FuzzyMatch | undefined {
    const words = fold(query)
        .split(/\s+/u)
        .filter(Boolean)
        .map((word) => [...word]);
    if (words.length === 0) return undefined;
    const fields = [
        { text: foldChars(label), weight: 1 },
        ...others.map((field) => ({
            text: foldChars(field.text),
            weight: field.weight,
        })),
    ];
    let score = 0;
    const marks: MatchRange[] = [];
    for (const word of words) {
        let wordBest = 0;
        let wordMarks: MatchRange[] = [];
        fields.forEach((field, index) => {
            const found = matchWord(word, field.text);
            if (!found) return;
            const value = found.score * field.weight;
            if (value <= wordBest) return;
            wordBest = value;
            wordMarks =
                index === 0
                    ? found.positions.map(
                          (at) =>
                              [
                                  field.text.start[at] as number,
                                  field.text.end[at] as number,
                              ] as const,
                      )
                    : [];
        });
        if (wordBest === 0) return undefined;
        score += wordBest;
        marks.push(...wordMarks);
    }
    score /= words.length;
    const whole = fold(query).trim();
    const folded = fold(label);
    if (folded === whole) score += 1;
    else if (folded.startsWith(whole)) score += 0.5;
    return { score, marks: merge(marks) };
}
